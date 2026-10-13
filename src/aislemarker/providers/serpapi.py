from urllib.parse import urlparse

import httpx
from pydantic import ValidationError

from aislemarker.affiliate import direct_link
from aislemarker.schemas import CatalogProduct, CatalogSearchResult

from .base import ProviderError


class SerpApiCatalogProvider:
    name = "serpapi"

    def __init__(self, settings, client):
        self.settings, self.client = settings, client

    def ready(self):
        return bool(self.settings.serpapi_api_key.get_secret_value())

    def normalize_response(self, payload):
        if not isinstance(payload, dict) or payload.get("error"):
            raise ProviderError()
        records = payload.get("organic_results", [])
        if not isinstance(records, list):
            raise ProviderError()
        if payload.get("search_parameters", {}).get("amazon_domain", "amazon.com") != "amazon.com":
            raise ProviderError()
        products = []
        for record in records[:100]:
            if not isinstance(record, dict) or record.get("sponsored") is not False:
                continue
            link = record.get("link_clean") or record.get("link")
            if link and (
                urlparse(link).hostname not in {"amazon.com", "www.amazon.com"}
                or urlparse(link).scheme != "https"
            ):
                continue
            # Never collect prices, availability, reviews, ratings or image URLs.
            specs = record.get("specifications", {})
            attrs = (
                {
                    str(k)[:80]: str(v)[:300]
                    for k, v in list(specs.items())[:20]
                    if isinstance(v, (str, int, float))
                    and str(k).casefold() not in {"price", "rating", "reviews", "availability", "stock"}
                }
                if isinstance(specs, dict)
                else {}
            )
            try:
                products.append(
                    CatalogProduct(
                        asin=record.get("asin"),
                        title=record.get("title"),
                        brand=record.get("brand"),
                        attributes=attrs,
                        source_position=record.get("position"),
                        is_sponsored=False,
                        source=self.name,
                        permitted_display_fields={"title", "brand", "attributes"}
                        if self.settings.serpapi_web_content_verified
                        else set(),
                        permitted_mcp_fields={"asin", "title", "attributes"}
                        if self.settings.serpapi_mcp_content_verified
                        else set(),
                    )
                )
            except (ValidationError, TypeError):
                continue
        return CatalogSearchResult(
            products=products, source_request_id=payload.get("search_metadata", {}).get("id")
        )

    async def search(self, request):
        if not self.ready():
            raise ProviderError()
        try:
            response = await self.client.get(
                "https://serpapi.com/search.json",
                params={
                    "engine": "amazon",
                    "amazon_domain": "amazon.com",
                    "k": request.query + (" " + request.category if request.category else ""),
                    "api_key": self.settings.serpapi_api_key.get_secret_value(),
                },
            )
            if response.status_code == 429:
                raise ProviderError("quota_exhausted")
            response.raise_for_status()
            return self.normalize_response(response.json())
        except (httpx.HTTPError, ValueError, TypeError, AttributeError):
            raise ProviderError() from None

    async def get_items(self, asins):
        # SearchService's persistent content cache owns available details; no paid fanout.
        return []

    def product_link(self, product, tag):
        return direct_link(product.asin, tag)
