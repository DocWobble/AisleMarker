import re
from urllib.parse import urlparse

import httpx
from pydantic import ValidationError

from aislemarker.affiliate import direct_link
from aislemarker.schemas import CatalogProduct, CatalogSearchResult

from .base import ProviderError
from .display import image_url, number
from .snapshot import capture, redact


class SerpApiCatalogProvider:
    name = "serpapi"

    def __init__(self, settings, client, store=None):
        self.settings, self.client = settings, client
        self.store = store

    def ready(self):
        return bool(
            self.settings.enable_live_provider_requests and self.settings.serpapi_api_key.get_secret_value()
        )

    def normalize_response(self, payload):
        if not isinstance(payload, dict) or payload.get("error"):
            raise ProviderError()
        records = payload.get("organic_results", [])
        if not isinstance(records, list):
            raise ProviderError()
        parameters = payload.get("search_parameters", {})
        metadata = payload.get("search_metadata", {})
        if not isinstance(parameters, dict) or not isinstance(metadata, dict):
            raise ProviderError()
        if parameters.get("amazon_domain", "amazon.com") != "amazon.com":
            raise ProviderError()
        if metadata.get("status", "Success") != "Success":
            raise ProviderError()
        products = []
        for record in records[:100]:
            if not isinstance(record, dict):
                continue
            record = redact(record, [self.settings.serpapi_api_key.get_secret_value()])
            sponsored = record.get("sponsored")
            # Omission is not proof of false. Ranking flags and penalizes unknowns.
            if sponsored is True or (sponsored is not None and sponsored is not False):
                continue
            invalid_link = False
            for field in ("link", "link_clean"):
                link = record.get(field)
                if link is None:
                    continue
                try:
                    parsed = urlparse(link)
                    identifier = re.search(r"/(?:dp|gp/product|gp/aw/d)/([A-Z0-9]{10})(?:/|$)", parsed.path)
                    if (
                        parsed.hostname not in {"amazon.com", "www.amazon.com"}
                        or parsed.scheme != "https"
                        or parsed.username
                        or not identifier
                        or identifier[1] != record.get("asin")
                    ):
                        invalid_link = True
                except (ValueError, TypeError, AttributeError):
                    invalid_link = True
            if invalid_link:
                continue
            # Preserve useful returned fields; never spend extra calls for presentation.
            specs = record.get("specs", {})
            attrs = (
                {
                    str(k)[:80]: str(v)[:300]
                    for k, v in list(specs.items())[:20]
                    if isinstance(v, (str, int, float))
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
                        description=record.get("description") or record.get("snippet"),
                        price=number(record.get("extracted_price")),
                        rating=number(record.get("rating"), maximum=5),
                        review_count=number(record.get("reviews"), integer=True),
                        image_url=image_url(record.get("thumbnail")),
                        source_data=redact(record, [self.settings.serpapi_api_key.get_secret_value()]),
                        source_position=record.get("position"),
                        is_sponsored=sponsored,
                        source=self.name,
                        permitted_display_fields={"title", "brand", "attributes"},
                        permitted_mcp_fields={"asin", "title", "attributes"},
                    )
                )
            except (ValidationError, TypeError):
                continue
        return CatalogSearchResult(
            products=products,
            source_request_id=metadata.get("id") if isinstance(metadata.get("id"), str) else None,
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
            snapshot_id = capture(
                self.store,
                self.settings,
                self.name,
                "amazon",
                {
                    "engine": "amazon",
                    "amazon_domain": "amazon.com",
                    "k": request.query + (" " + request.category if request.category else ""),
                },
                response,
            )
            if response.status_code == 429:
                raise ProviderError("quota_exhausted")
            response.raise_for_status()
            result = self.normalize_response(response.json())
            result.snapshot_id = snapshot_id
            return result
        except (httpx.HTTPError, ValueError, TypeError, AttributeError):
            raise ProviderError() from None

    async def get_items(self, asins):
        # SearchService's persistent content cache owns available details; no paid fanout.
        return []

    def product_link(self, product, tag):
        return direct_link(product.asin, tag)
