import json
from pathlib import Path

import httpx
import pytest

from aislemarker.providers.amazon_creators import AmazonCreatorsCatalogProvider
from aislemarker.providers.base import ProviderError
from aislemarker.providers.serpapi import SerpApiCatalogProvider
from aislemarker.schemas import ProductSearchRequest

FIXTURES = Path(__file__).parent / "fixtures"


def load(name):
    return json.loads((FIXTURES / f"{name}.json").read_text())


async def test_serpapi_one_request_and_safe_fields(settings):
    calls = []

    def handler(request):
        calls.append(request)
        assert request.url.params["engine"] == "amazon"
        return httpx.Response(200, json=load("serpapi"))

    settings.serpapi_api_key = "TEST_SECRET"
    settings.serpapi_web_content_verified = True
    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        provider = SerpApiCatalogProvider(settings, client)
        result = await provider.search(ProductSearchRequest(query="dock"))
        assert [p.asin for p in result.products] == ["B000000001", "B000000001"]
        assert "price" not in result.products[0].attributes
        assert "rating" not in result.products[0].model_dump()
        assert await provider.get_items(["B000000001"]) == []
        assert len(calls) == 1


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(429),
        httpx.Response(500),
        httpx.Response(200, json={"error": "TEST_SECRET"}),
        httpx.Response(200, content="bad-json"),
    ],
)
async def test_upstream_errors_never_leak(settings, response):
    settings.serpapi_api_key = "TEST_SECRET"
    async with httpx.AsyncClient(transport=httpx.MockTransport(lambda _: response)) as client:
        with pytest.raises(ProviderError) as exc:
            await SerpApiCatalogProvider(settings, client).search(ProductSearchRequest(query="dock"))
        assert "TEST_SECRET" not in str(exc.value)


async def test_creators_current_oauth_search_and_batch(settings):
    settings.creators_client_id = "TEST_ID"
    settings.creators_client_secret = "TEST_SECRET"
    settings.creators_web_content_verified = True
    calls = []

    def handler(request):
        calls.append(request)
        payload = json.loads(request.content)
        if request.url.host == "api.amazon.com":
            assert payload["scope"] == "creatorsapi::default"
            assert payload["grant_type"] == "client_credentials"
            return httpx.Response(200, json={"access_token": "TEST_TOKEN", "expires_in": 3600})
        assert request.headers["Authorization"] == "Bearer TEST_TOKEN"
        assert request.headers["x-marketplace"] == "www.amazon.com"
        assert payload["partnerTag"] == "aislemarker-test-20"
        if request.url.path.endswith("getItems"):
            assert payload["itemIds"] == ["B000000001"]
            return httpx.Response(200, json={"itemsResult": load("creators")["searchResult"]})
        assert payload["keywords"] == "dock"
        return httpx.Response(200, json=load("creators"))

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        provider = AmazonCreatorsCatalogProvider(settings, client)
        assert len((await provider.search(ProductSearchRequest(query="dock"))).products) == 2
        assert len(await provider.get_items(["B000000001"])) == 2
    assert len(calls) == 3  # One cached token + two catalog operations. No per-item detail calls.
