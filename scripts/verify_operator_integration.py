"""Exercise deployed MCP operators and publication; one explicitly enabled retrieval.

No automatic retries. The default permits cache hits only. Session correlation
stays in process memory and is excluded from the evidence file.
"""
import argparse
import json
from datetime import UTC, datetime
from html.parser import HTMLParser
from pathlib import Path
from uuid import uuid4

import httpx

BASE = "https://aislemarker.xyz"
ROOT = Path(__file__).resolve().parents[1]


class PurchaseLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []

    def handle_starttag(self, tag, attrs):
        attr = dict(attrs)
        if tag == "a" and "amazon.com/" in attr.get("href", ""):
            self.links.append(attr["href"])


def verify(maximum):
    session = uuid4().hex
    evidence = {
        "verified_at": datetime.now(UTC).isoformat(),
        "maximum_provider_calls": maximum,
        "query": {"query": "rolled oats", "delivery_zip": "90042", "sort": "price_asc"},
        "preflight": {
            "sources": ["https://serpapi.com/amazon-search-api", "https://serpapi.com/amazon-filters", "https://serpapi.com/amazon-organic-results"],
            "fixed_before_live_query": "Documented sponsored /sspa/click wrappers were incorrectly rejected, even with explicit ad inclusion.",
            "local_filter_boundary": "Store/SNAP/badge inputs require explicit returned booleans within the retrieved subset. No exhaustive store inventory claim.",
            "format_checks": "Five sorts, US/ZIP, keyword/category composition, single-encoded comma-separated department/Prime refinements; no invented provider flags.",
        },
        "checks": [],
    }
    path = ROOT / "docs/operator-integration-evidence.json"
    if path.exists():
        previous = json.loads(path.read_text())
        evidence["previous_run_observations"] = previous.get("previous_run_observations", []) + [
            {"verified_at": previous["verified_at"], "checks": previous["checks"], "completed": previous.get("status") == "passed"}
        ]

    def check(name, **details):
        evidence["checks"].append({"check": name, **details})
        path.write_text(json.dumps(evidence, indent=2) + "\n")

    with httpx.Client(timeout=45, follow_redirects=False) as client:
        def call(name, args, correlation=session):
            response = client.post(BASE + "/mcp", headers={"accept": "application/json, text/event-stream", "mcp-protocol-version": "2025-03-26"}, json={"jsonrpc": "2.0", "id": uuid4().hex, "method": "tools/call", "params": {"name": name, "arguments": args, "_meta": {"openai/session": correlation}}})
            response.raise_for_status()
            try:
                message = response.json()
            except ValueError:
                message = next(json.loads(line[5:]) for line in response.text.splitlines() if line.startswith("data:"))
            return message["result"]["structuredContent"]

        def mutation(**args):
            return {"contract_version": "2.0.0", "client_request_id": uuid4().hex, **args}

        query = {"query_id": uuid4().hex, "query": "rolled oats", "marketplace": "US", "delivery_zip": "90042", "sort": "price_asc", "max_results": 100, "exclude_sponsored": False}
        search_args = mutation(expected_draft_version=0, queries=[query], max_upstream_calls=maximum)
        baseline = call("search_products", search_args)
        check("initial_search_observed", status=baseline["status"], accounting=baseline["accounting"])
        assert baseline["status"] == "success", baseline.get("error")
        products = baseline["products"]
        assert len(products) >= 2
        prices = [p["price"] for p in products if p["price"] is not None]
        assert prices == sorted(prices)
        assert not any(p["price"] is None for p in products[:len(prices)])
        assert not any(url in json.dumps(baseline) for url in ["https://www.amazon.com/", "https://amazon.com/", "https://amzn.to/"])
        assert all((datetime.fromisoformat(p["expires_at"]) - datetime.fromisoformat(p["retrieved_at"])).total_seconds() == 86400 for p in products)
        check("normalized_baseline", products=len(products), sponsored=sum(p["sponsored"] is True for p in products), unknown_sponsorship=sum(p["sponsored"] is None for p in products), ascending_prices=True, source_ttl_seconds=86400, model_destinations_absent=True)
        replay = call("search_products", search_args)
        assert replay["status"] == "success" and replay["products"] == products
        assert replay["accounting"]["dispatched_calls"] == 0
        assert replay["workspace"]["draft_version"] == baseline["workspace"]["draft_version"]
        check("identical_request_replay", provider_calls=0, unchanged_draft=True)
        changed = call("search_products", {**search_args, "max_upstream_calls": 1 - maximum})
        check("changed_body_same_request_id_observed", status=changed["status"], error=changed.get("error"), accounting=changed["accounting"])
        assert changed["error"]["code"] == "idempotency_mismatch", changed.get("error")
        check("changed_body_same_request_id", error="idempotency_mismatch", provider_calls=changed["accounting"]["dispatched_calls"])
        foreign = call("get_list_state", {"contract_version": "2.0.0", "workspace_id": baseline["workspace"]["workspace_id"]}, uuid4().hex)
        assert foreign["error"]["code"] == "capability_required"
        check("foreign_session_selector", error="capability_required")
        invalid = call("search_products", mutation(expected_draft_version=baseline["workspace"]["draft_version"], queries=[{**query, "rh": "n:123"}], max_upstream_calls=0))
        assert invalid["error"]["code"] == "invalid_input" and invalid["accounting"]["dispatched_calls"] == 0
        check("raw_provider_argument_rejected", error="invalid_input", provider_calls=0)
        current = baseline
        cases = [
            ("exclude_sponsored", {"exclude_sponsored": True}, lambda p: p["sponsored"] is not True),
            ("unknown_sponsorship", {"unknown_sponsorship": "exclude"}, lambda p: p["sponsored"] is not None),
            ("fresh", {"store": "fresh"}, lambda p: p["amazon_fresh"] is True),
            ("whole_foods", {"store": "whole_foods"}, lambda p: p["whole_foods_market"] is True),
            ("snap_ebt", {"snap_ebt_only": True}, lambda p: p["snap_ebt_eligible"] is True),
            ("amazon_brand", {"amazon_brand_only": True}, lambda p: p["amazon_brand"] is True),
            ("top_rated", {"top_rated_only": True}, lambda p: p["top_rated"] is True),
            ("featured_offer", {"featured_offer_only": True}, lambda p: p["no_featured_offers_available"] is False),
            ("climate", {"climate_pledge_friendly_only": True}, lambda p: p["climate_pledge_friendly"] is True),
            ("small_business", {"small_business_only": True}, lambda p: p["small_business"] is True),
            ("alexa", {"works_with_alexa_only": True}, lambda p: p["works_with_alexa"] is True),
            ("inclusive_rating", {"min_rating": 4, "rating_comparison": "gte"}, lambda p: p["rating"] is not None and p["rating"] >= 4),
            ("exclusive_rating", {"min_rating": 4, "rating_comparison": "gt"}, lambda p: p["rating"] is not None and p["rating"] > 4),
            ("reviews", {"min_review_count": 100}, lambda p: p["review_count"] is not None and p["review_count"] >= 100),
            ("budget", {"budget_min": 1, "budget_max": 20}, lambda p: p["price"] is not None and 1 <= p["price"] <= 20),
            ("combined", {"snap_ebt_only": True, "min_rating": 4, "budget_max": 20}, lambda p: p["snap_ebt_eligible"] is True and p["rating"] is not None and p["rating"] >= 4 and p["price"] is not None and p["price"] <= 20),
        ]
        for name, patch, predicate in cases:
            args = mutation(expected_draft_version=current["workspace"]["draft_version"], queries=[{**query, "query_id": uuid4().hex, **patch}], max_upstream_calls=0, draft_mode="keep")
            current = call("search_products", args)
            assert current["status"] == "success", (name, current.get("error"))
            assert current["accounting"]["dispatched_calls"] == 0
            actual = [p["asin"] for p in current["products"]]
            expected = [p["asin"] for p in products if predicate(p)]
            assert actual == expected, (name, actual, expected)
            assert current["workspace"]["draft_product_refs"] == baseline["workspace"]["draft_product_refs"]
            check(name, expected_count=len(expected), actual_count=len(actual), provider_calls=0, cache_hits=current["accounting"]["cache_hits"], coverage=current["results"][0]["coverage"])
        required = call("search_products", mutation(expected_draft_version=current["workspace"]["draft_version"], queries=[{**query, "query_id": uuid4().hex, "required_features": ["TEST_UNAVAILABLE_FEATURE"]}], max_upstream_calls=0, draft_mode="keep"))
        assert required["status"] == "success" and required["accounting"]["dispatched_calls"] == 0
        assert all("Required feature unverified: TEST_UNAVAILABLE_FEATURE" in p["unverified_requirements"] for p in required["products"])
        check("missing_required_feature_disclosed", products=len(required["products"]), provider_calls=0, all_requirements_marked_unverified=True)
        current = required
        stale = call("edit_list", mutation(expected_draft_version=0, product_refs=[]))
        assert stale["error"]["code"] == "conflict"
        check("stale_edit", error="conflict")
        selected = [products[-1], products[0]]
        edit_args = mutation(expected_draft_version=current["workspace"]["draft_version"], product_refs=[p["product_ref"] for p in selected], label="AisleMarker — grocery integration test")
        edited = call("edit_list", edit_args)
        assert edited["status"] == "success"
        pub_args = mutation(expected_draft_version=edited["workspace"]["draft_version"], expected_revision=0)
        published = call("publish_list", pub_args)
        assert published["status"] == "success", published.get("error")
        publication = published["publication"]
        repeated = call("publish_list", pub_args)
        assert repeated["publication"] == publication and repeated["accounting"]["dispatched_calls"] == 0
        assert publication["item_count"] == 2
        source_deadline = min(p["expires_at"] for p in selected)
        assert publication["expires_at"] == min(source_deadline, baseline["workspace"]["expires_at"])
        pages = [client.get(publication["results_url"]) for _ in range(2)]
        assert all(p.status_code == 200 for p in pages) and pages[0].content == pages[1].content
        parser = PurchaseLinks()
        parser.feed(pages[0].text)
        assert parser.links == [f"https://www.amazon.com/dp/{p['asin']}?tag=aislemarker-20" for p in selected]
        assert "As an Amazon Associate" in pages[0].text
        check("ordered_selection_publication", results_url=publication["results_url"], selected_asins=[p["asin"] for p in selected], item_count=2, expires_at=publication["expires_at"], replay_same_publication=True, page_statuses=[p.status_code for p in pages], identical_pages=True, ordered_website_affiliate_links=True)
        state = call("get_list_state", {"contract_version": "2.0.0"})
        assert state["workspace"]["workspace_id"] == baseline["workspace"]["workspace_id"]
        assert state["workspace"]["draft_product_refs"] == [p["product_ref"] for p in selected]
        assert state["workspace"]["active_list_id"] == publication["list_id"]
        assert state["accounting"]["dispatched_calls"] == 0
        check("next_request_persisted_state", ordered_selection_retained=True, active_publication_retained=True, provider_calls=0)
        evidence["final_quota"] = state["accounting"]["quota_remaining"]
        evidence["status"] = "passed"
        path.write_text(json.dumps(evidence, indent=2) + "\n")
        print(json.dumps({"status": "passed", "checks": len(evidence["checks"]), "products": len(products), "results_url": publication["results_url"], "initial_accounting": baseline["accounting"], "final_quota": evidence["final_quota"]}, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--max-upstream-calls", type=int, choices=[0, 1], default=0)
    verify(parser.parse_args().max_upstream_calls)
