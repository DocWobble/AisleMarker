import re

from aislemarker.schemas import RankedProduct, normalize


def evidence_matches(term, evidence):
    # Phrase evidence, not fuzzy technical equivalence or substring matches (USB != USB-C).
    return bool(re.search(r"(?<!\w)" + re.escape(normalize(term)) + r"(?!\w)", normalize(evidence)))


def contradicted(term, evidence):
    term = re.escape(normalize(term))
    text = normalize(evidence)
    return bool(
        re.search(
            r"\b(?:no|not|without|unsupported)\s+(?:support(?:s|ed)?\s+(?:for\s+)?)?" + term + r"(?!\w)", text
        )
        or re.search(r"(?<!\w)" + term + r"\s*[:=-]?\s*(?:no|not supported|unsupported|absent)\b", text)
    )


def rank_products(products, request, preferred_weight=5, unknown_penalty=1):
    seen, ranked = set(), []
    for product in sorted(products, key=lambda p: (p.source_position or 100000, p.asin)):
        identity = (product.marketplace, product.asin)
        if product.is_sponsored is True or identity in seen:
            continue
        seen.add(identity)
        evidence = " ".join([product.title or "", product.brand or "", *product.attributes.values()])
        if any(evidence_matches(term, evidence) for term in request.excluded_terms):
            continue
        # Hard features must be evidenced in specifications, never inferred from marketing titles.
        specs = " ".join(product.attributes.values())
        if any(contradicted(f, specs) for f in request.required_features):
            continue
        matched = [f for f in request.required_features if evidence_matches(f, specs)]
        unknown = [f for f in request.required_features if f not in matched]
        if product.is_sponsored is None:
            unknown.append("Sponsorship status unverified")
        if request.budget_max is not None:
            if product.price is None:
                unknown.append(f"Budget ≤ ${request.budget_max:g}: price unavailable")
            elif product.price > request.budget_max:
                continue
        if request.category and not evidence_matches(request.category, evidence):
            unknown.append(f"Category: {request.category}")
        preferred = [
            f for f in request.preferred_features if evidence_matches(f, specs) and not contradicted(f, specs)
        ]
        score = preferred_weight * len(preferred) - unknown_penalty * len(unknown)
        reason = (
            "Recorded specifications mention: " + ", ".join(matched + preferred)
            if matched or preferred
            else "Provider relevance order; insufficient specifications to rerank"
        )
        ranked.append(
            (
                product.source_position or 100000,
                RankedProduct(
                    asin=product.asin, score=score, match_reason=reason, unverified_requirements=unknown
                ),
            )
        )
    ranked.sort(key=lambda pair: (-pair[1].score, pair[0], pair[1].asin))
    return [r for _, r in ranked[: request.max_results]]
