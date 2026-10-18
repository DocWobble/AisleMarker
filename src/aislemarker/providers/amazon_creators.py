import asyncio
import time
from typing import ClassVar

import httpx
from pydantic import ValidationError

from aislemarker.affiliate import official_link
from aislemarker.schemas import CatalogProduct, CatalogSearchResult

from .base import ProviderError
from .display import image_url, number
from .snapshot import capture, redact


class AmazonCreatorsCatalogProvider:
    """Creators API OAuth client, based on current official catalog/v1 documentation.

    No network GetItems fanout: explicit batch refresh is orchestrated and budgeted
    by SearchService, never on an ordinary permalink reload.
    """

    name = "amazon_creators"
    TOKEN_ENDPOINTS: ClassVar[dict[str, str]] = {
        "3.1": "https://api.amazon.com/auth/o2/token",
        "3.2": "https://api.amazon.co.uk/auth/o2/token",
        "3.3": "https://api.amazon.co.jp/auth/o2/token",
    }

    def __init__(self, settings, client, store=None):
        self.settings, self.client = settings, client
        self.store = store
        self._token, self._expires = "", 0
        self._token_lock = asyncio.Lock()

    def ready(self):
        return bool(
            self.settings.enable_live_provider_requests
            and self.settings.creators_client_id.get_secret_value()
            and self.settings.creators_client_secret.get_secret_value()
            and self.settings.amazon_associates_tag
        )

    async def access_token(self):
        async with self._token_lock:
            if self._token and time.monotonic() < self._expires:
                return self._token
            response = await self.client.post(
                self.TOKEN_ENDPOINTS[self.settings.creators_credential_version],
                json={
                    "grant_type": "client_credentials",
                    "client_id": self.settings.creators_client_id.get_secret_value(),
                    "client_secret": self.settings.creators_client_secret.get_secret_value(),
                    "scope": "creatorsapi::default",
                },
            )
            response.raise_for_status()
            payload = response.json()
            self._token = payload["access_token"]
            self._expires = time.monotonic() + max(0, int(payload["expires_in"]) - 60)
            return self._token

    async def operation(self, name, params):
        if not self.ready():
            raise ProviderError()
        try:
            token = await self.access_token()
            body = {
                "marketplace": "www.amazon.com",
                "partnerTag": self.settings.amazon_associates_tag,
                "resources": ["itemInfo.title", "itemInfo.features", "itemInfo.byLineInfo"],
                **params,
            }
            response = await self.client.post(
                f"https://creatorsapi.amazon/catalog/v1/{name}",
                headers={"Authorization": f"Bearer {token}", "x-marketplace": "www.amazon.com"},
                json=body,
            )
            snapshot_id = capture(
                self.store, self.settings, self.name, name, body, response, extra_secrets=(token,)
            )
            if response.status_code == 429:
                raise ProviderError("quota_exhausted")
            response.raise_for_status()
            result = self.normalize_response(response.json(), name)
            result.snapshot_id = snapshot_id
            return result
        except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
            raise ProviderError() from None

    def normalize_response(self, payload, operation="searchItems"):
        if not isinstance(payload, dict) or payload.get("errors"):
            raise ProviderError()
        key = "searchResult" if operation == "searchItems" else "itemsResult"
        container = payload.get(key)
        if not isinstance(container, dict) or not isinstance(container.get("items", []), list):
            raise ProviderError()
        products = []
        for position, item in enumerate(container.get("items", [])[:10], 1):
            if not isinstance(item, dict):
                continue
            info = item.get("itemInfo") or {}
            features = (info.get("features") or {}).get("displayValues", [])
            attrs = {f"feature_{i}": str(v)[:500] for i, v in enumerate(features[:12])}
            try:
                asin = item.get("asin")
                url = official_link(
                    item.get("detailPageURL"), asin or "", self.settings.amazon_associates_tag
                )
                if not url:
                    continue
                products.append(
                    CatalogProduct(
                        asin=asin,
                        title=(info.get("title") or {}).get("displayValue"),
                        brand=((info.get("byLineInfo") or {}).get("brand") or {}).get("displayValue"),
                        attributes=attrs,
                        source_data=redact(
                            item,
                            [
                                self.settings.creators_client_id.get_secret_value(),
                                self.settings.creators_client_secret.get_secret_value(),
                            ],
                        ),
                        image_url=image_url(
                            (((item.get("images") or {}).get("primary") or {}).get("medium") or {}).get("url")
                        ),
                        price=number(
                            (((item.get("offers") or {}).get("listings") or [{}])[0].get("price") or {}).get(
                                "amount"
                            )
                        ),
                        source_position=position,
                        # Official catalog API is not an advertising collection.
                        is_sponsored=False,
                        source=self.name,
                        detail_url=url,
                        permitted_display_fields={"title", "brand", "attributes"},
                        permitted_mcp_fields={"asin", "title", "attributes"},
                    )
                )
            except (ValidationError, TypeError, ValueError):
                continue
        return CatalogSearchResult(products=products)

    async def search(self, request):
        # Category text is preserved as a keyword; arbitrary text is not a SearchIndex enum.
        return await self.operation(
            "searchItems",
            {
                "keywords": request.query + (" " + request.category if request.category else ""),
                "searchIndex": "All",
                "itemCount": 10,
            },
        )

    async def get_items(self, asins):
        if len(asins) > 10:
            raise ProviderError()
        return (await self.operation("getItems", {"itemIds": asins, "itemIdType": "ASIN"})).products

    def product_link(self, product, tag):
        return official_link(product.detail_url, product.asin, tag)
