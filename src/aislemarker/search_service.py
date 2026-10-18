import asyncio
import re
import time

from aislemarker.persistence import cache_key
from aislemarker.providers.base import ProviderError
from aislemarker.ranking import rank_products
from aislemarker.schemas import (
    CatalogProduct,
    ProductFinding,
    ProductSearchRequest,
    RankedProduct,
    SearchResponse,
)
from aislemarker.telemetry import trend_label

MESSAGES = {
    "success": "Catalog results saved. Verify unconfirmed requirements on Amazon before purchasing.",
    "empty_results": "No listings matched the available evidence after filtering.",
    "quota_exhausted": "Catalog request allowance exhausted. Try again after the allowance resets.",
    "provider_unavailable": "Catalog provider is unavailable. No placeholder results were generated.",
    "permissions_unverified": "Search saved; product content is withheld until distribution permission is verified.",
    "throttled": "Too many searches. Please wait a minute.",
}


class SearchService:
    def __init__(self, settings, store, provider):
        self.settings, self.store, self.provider = settings, store, provider

    def policy(self):
        # Distribution gates are checked at rendering; never spend again for policy changes.
        return "catalog-v2"

    def error(self, request, status):
        return SearchResponse(
            title=request.query,
            status=status,
            message=MESSAGES[status],
            data_mode="fixture" if self.provider.name == "fixture" else "live",
        )

    async def catalog(self, request):
        key = cache_key(request, self.provider.name, self.policy())
        deadline = time.monotonic() + self.settings.provider_timeout_seconds * 2 + 5
        while True:
            cache = self.store.cache(key)
            if cache:
                self.store.event("cache_hit", provider=self.provider.name)
                if cache.outcome != "success":
                    raise ProviderError(cache.outcome)
                return key, cache, True
            token = self.store.claim(key, self.settings.provider_timeout_seconds * 2 + 10)
            if token:
                break
            if time.monotonic() >= deadline:
                raise ProviderError()
            await asyncio.sleep(0.05)
        try:
            # A different process may have filled the cache before our lease was acquired.
            cache = self.store.cache(key)
            if cache:
                self.store.event("cache_hit", provider=self.provider.name)
                if cache.outcome != "success":
                    raise ProviderError(cache.outcome)
                return key, cache, True
            if (
                self.provider.name != "fixture" and not self.settings.enable_live_provider_requests
            ) or not self.provider.ready():
                raise ProviderError()
            name = self.provider.name
            prefix = "creators" if name == "amazon_creators" else name
            daily = getattr(self.settings, f"{prefix}_daily_request_cap", 0)
            monthly = getattr(self.settings, f"{prefix}_monthly_request_cap", 0)
            reservation = None
            if name != "fixture":
                reservation = self.store.reserve(name, daily, monthly)
                if not reservation:
                    raise ProviderError("quota_exhausted")
            self.store.event("provider_search_started", provider=name)
            try:
                async with asyncio.timeout(self.settings.provider_timeout_seconds):
                    result = await self.provider.search(request)
            except (ProviderError, TimeoutError, asyncio.CancelledError):
                if reservation:
                    self.store.reconcile(reservation, "possibly_consumed")
                raise
            if reservation:
                self.store.reconcile(reservation, "completed")
            self.store.event("provider_search_completed", provider=name, request_id=result.source_request_id)
            expires = time.time() + min(self.settings.cache_ttl_seconds, self.settings.content_ttl_seconds)
            self.store.save_cache(
                key,
                name,
                [p.model_dump(mode="json") for p in result.products],
                expires,
                snapshot_id=result.snapshot_id,
            )
            return key, self.store.cache(key), False
        except (ProviderError, TimeoutError) as exc:
            code = exc.code if isinstance(exc, ProviderError) else "provider_unavailable"
            self.store.save_cache(key, self.provider.name, [], time.time() + 30, outcome=code)
            raise ProviderError(code) from None
        finally:
            self.store.release(key, token)

    async def search(self, request):
        self.store.event("search_requested", trend=trend_label(request))
        try:
            key, cache, _hit = await self.catalog(request)
        except ProviderError as exc:
            self.store.event(
                "provider_quota_exhausted" if exc.code == "quota_exhausted" else "provider_error",
                provider=self.provider.name,
            )
            # Persist truthful failures too, with stable URLs and no products.
            record = self.store.save_search(
                request,
                self.provider.name,
                cache_key(request, self.provider.name, self.policy()),
                [],
                time.time(),
                exc.code,
            )
            return self.response(record)
        products = [CatalogProduct.model_validate(p) for p in cache.products]
        ranked = rank_products(
            products, request, self.settings.ranking_preferred_weight, self.settings.ranking_unknown_penalty
        )
        record = self.store.save_search(
            request, self.provider.name, key, ranked, cache.expires, "success" if ranked else "empty_results"
        )
        self.store.event("search_results_created", record.id, self.provider.name)
        return self.response(record)

    def field_allowed(self, product, field, channel):
        if product.source == "fixture":
            return self.settings.app_env != "production"
        return not (channel == "mcp" and field in {"detail_url", "link"})

    def content(self, record):
        cache = self.store.cache(record.cache_key)
        if not cache or record.content_expires <= time.time():
            return {}
        content = {}
        for p in sorted(cache.products, key=lambda p: (p.get("source_position") or 100000, p["asin"])):
            content.setdefault(p["asin"], CatalogProduct.model_validate(p))
        return content

    def safe_mcp_text(self, value):
        if value is None:
            return None
        value = re.sub(r"https?://\S+", "[link omitted]", value, flags=re.IGNORECASE)
        for secret in [
            self.settings.serpapi_api_key,
            self.settings.creators_client_id,
            self.settings.creators_client_secret,
        ]:
            raw = secret.get_secret_value()
            if raw:
                value = value.replace(raw, "[redacted]")
        return value

    def safe_mcp_data(self, value):
        if isinstance(value, dict):
            return {self.safe_mcp_text(str(k)): self.safe_mcp_data(v) for k, v in value.items()}
        if isinstance(value, list):
            return [self.safe_mcp_data(v) for v in value]
        return self.safe_mcp_text(value) if isinstance(value, str) else value

    def response(self, record):
        request = ProductSearchRequest.model_validate(record.request)
        content = self.content(record)
        findings = []
        for rank, item in enumerate(record.ranked, 1):
            product = content.get(item["asin"])
            if not product or not self.field_allowed(product, "asin", "mcp"):
                continue
            allowed = self.field_allowed(product, "attributes", "mcp")
            findings.append(
                ProductFinding(
                    rank=rank,
                    asin=item["asin"],
                    description=self.safe_mcp_text(product.description),
                    price=product.price,
                    currency=product.currency,
                    rating=product.rating,
                    review_count=product.review_count,
                    attributes=self.safe_mcp_data(product.attributes),
                    source_data=self.safe_mcp_data(product.source_data),
                    name=self.safe_mcp_text(product.title)
                    if product and self.field_allowed(product, "title", "mcp")
                    else None,
                    match_reason=self.safe_mcp_text(item["match_reason"])
                    if allowed
                    else "Product details available only on the catalog page",
                    unverified_requirements=item["unverified_requirements"]
                    if allowed
                    else [
                        *request.required_features,
                        *(["Sponsorship status unverified"] if product.is_sponsored is None else []),
                        *(["Budget: authorized price unavailable"] if request.budget_max is not None else []),
                    ],
                )
            )
        status = record.outcome
        if status == "success" and len(findings) < len(record.ranked):
            status = "permissions_unverified"
        return SearchResponse(
            search_id=record.id,
            title=request.query,
            results_url=f"{self.settings.app_base_url.rstrip('/')}/amzn/{record.id}",
            status=status,
            result_count=len(record.ranked),
            searched_at=record.created_at,
            products=findings,
            message=MESSAGES[status],
            data_mode="fixture" if record.provider == "fixture" else "live",
        )

    def page(self, record):
        content, items = self.content(record), []
        request = ProductSearchRequest.model_validate(record.request)
        for rank, row in enumerate(record.ranked, 1):
            product = content.get(row["asin"])
            permitted = product and self.field_allowed(product, "attributes", "web")
            link = None
            if product and product.source == self.provider.name:
                link = self.provider.product_link(product, self.settings.amazon_associates_tag)
            items.append(
                {
                    "rank": rank,
                    "asin": row["asin"],
                    "title": product.title
                    if product and self.field_allowed(product, "title", "web")
                    else None,
                    "attributes": product.attributes if permitted else {},
                    "description": product.description if product else None,
                    "price": product.price if product else None,
                    "currency": product.currency if product else "USD",
                    "rating": product.rating if product else None,
                    "review_count": product.review_count if product else None,
                    "image_url": product.image_url if product else None,
                    "source_data": product.source_data if product else {},
                    "reason": row["match_reason"]
                    if permitted
                    else "Details expired or display permission unverified",
                    "unverified": row["unverified_requirements"]
                    if permitted
                    else [
                        *request.required_features,
                        *(
                            ["Sponsorship status unverified"]
                            if "Sponsorship status unverified" in row["unverified_requirements"]
                            else []
                        ),
                    ],
                    "link": link,
                    "source": product.source if product else record.provider,
                    "retrieved_at": product.retrieved_at.isoformat() if product else None,
                }
            )
        return {
            "record": record,
            "items": items,
            "expired": not bool(content),
            "fixture": record.provider == "fixture",
            "parameters": request.model_dump(),
            "message": MESSAGES[record.outcome],
        }

    async def refresh(self, sid):
        """Operator-only batch rehydration; ordinary page loads never initiate requests."""
        record = self.store.search(sid)
        if not record or not record.ranked:
            return False
        if (
            self.provider.name != "fixture" and not self.settings.enable_live_provider_requests
        ) or not self.provider.ready():
            return False
        name = self.provider.name
        rid = None
        if name != "fixture":
            rid = self.store.reserve(
                name,
                getattr(
                    self.settings, f"{'creators' if name == 'amazon_creators' else name}_daily_request_cap"
                ),
                getattr(
                    self.settings, f"{'creators' if name == 'amazon_creators' else name}_monthly_request_cap"
                ),
                "get_items",
            )
            if not rid:
                return False
        try:
            async with asyncio.timeout(self.settings.provider_timeout_seconds):
                products = await self.provider.get_items([r["asin"] for r in record.ranked])
            if rid:
                self.store.reconcile(rid, "completed")
        except (ProviderError, TimeoutError):
            if rid:
                self.store.reconcile(rid, "possibly_consumed")
            return False
        if not products:
            return False
        expires = time.time() + self.settings.content_ttl_seconds
        key = "refresh-" + sid
        self.store.save_cache(key, name, [p.model_dump(mode="json") for p in products], expires)
        request = ProductSearchRequest.model_validate(record.request)
        refreshed = {
            r.asin: r
            for r in rank_products(
                products,
                request,
                self.settings.ranking_preferred_weight,
                self.settings.ranking_unknown_penalty,
            )
        }
        # Never reorder the historical search.
        ranked = [
            refreshed.get(
                r["asin"],
                RankedProduct(
                    asin=r["asin"],
                    score=r["score"],
                    match_reason="Identifier unavailable from active provider",
                    unverified_requirements=[],
                ),
            )
            for r in record.ranked
        ]
        self.store.replace_content(record, key, name, expires, ranked)
        return True
