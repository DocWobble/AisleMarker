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
        assert dict(request.url.params) == {
            "engine": "amazon",
            "amazon_domain": "amazon.com",
            "k": "dock",
            "api_key": "TEST_SECRET",
        }
        return httpx.Response(200, json=load("serpapi"))

    settings.serpapi_api_key = "TEST_SECRET"
    settings.serpapi_web_content_verified = True
    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        provider = SerpApiCatalogProvider(settings, client)
        result = await provider.search(ProductSearchRequest(query="dock"))
        assert [p.asin for p in result.products] == ["B000000001", "B000000001", "B000000003"]
        assert result.products[0].attributes == {"ports": "USB-C HDMI"}
        assert result.products[-1].is_sponsored is None
        assert "price" not in result.products[0].attributes
        assert result.products[0].rating == 5
        assert result.products[0].source_data["price"] == "$1"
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


async def test_creators_current_oauth_search_and_batch(settings, store):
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
            return httpx.Response(
                200, json={"itemsResult": load("creators")["searchResult"], "debug": "TEST_TOKEN"}
            )
        assert payload["keywords"] == "dock"
        return httpx.Response(200, json={**load("creators"), "debug": "TEST_TOKEN"})

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        provider = AmazonCreatorsCatalogProvider(settings, client, store)
        assert len((await provider.search(ProductSearchRequest(query="dock"))).products) == 2
        assert len(await provider.get_items(["B000000001"])) == 2
    assert len(calls) == 3  # One cached token + two catalog operations. No per-item detail calls.
    from sqlalchemy import select

    from aislemarker.persistence import ProviderSnapshot

    with store.transaction() as session:
        snapshots = session.scalars(select(ProviderSnapshot)).all()
        assert len(snapshots) == 2  # OAuth response is never persisted.
        assert all("TEST_TOKEN" not in json.dumps(row.payload) for row in snapshots)
        assert all(row.parameters["resources"] for row in snapshots)


@pytest.mark.parametrize(
    "payload",
    [
        [],
        {"organic_results": None},
        {"organic_results": {}},
        {"search_parameters": None},
        {"search_metadata": []},
        {"search_metadata": {"status": "Processing"}},
        {"search_parameters": {"amazon_domain": "amazon.co.uk"}},
    ],
)
def test_serpapi_malformed_envelopes_fail_safely(settings, payload):
    with pytest.raises(ProviderError):
        SerpApiCatalogProvider(settings, None).normalize_response(payload)


@pytest.mark.parametrize(
    "link",
    [
        "https://www.amazon.com/sspa/click?url=/dp/B000000001",
        "https://www.amazon.com/dp/B000000002",
        "https://amazon.com.evil.example/dp/B000000001",
        "http://www.amazon.com/dp/B000000001",
        "https://user@www.amazon.com/dp/B000000001",
        123,
    ],
)
def test_serpapi_invalid_or_ad_links_rejected_even_with_clean_link(settings, link):
    payload = {
        "organic_results": [
            {
                "asin": "B000000001",
                "sponsored": False,
                "link": link,
                "link_clean": "https://www.amazon.com/dp/B000000001",
            }
        ]
    }
    assert not SerpApiCatalogProvider(settings, None).normalize_response(payload).products


async def test_serpapi_key_alone_never_makes_request(settings):
    settings.serpapi_api_key = "TEST_SECRET"
    settings.enable_live_provider_requests = False
    calls = []
    async with httpx.AsyncClient(
        transport=httpx.MockTransport(
            lambda request: calls.append(request) or httpx.Response(200, json=load("serpapi"))
        )
    ) as client:
        provider = SerpApiCatalogProvider(settings, client)
        assert not provider.ready()
        with pytest.raises(ProviderError):
            await provider.search(ProductSearchRequest(query="dock"))
    assert not calls


async def test_serpapi_timeout_does_not_retry(settings):
    settings.serpapi_api_key = "TEST_SECRET"
    calls = []

    def handler(request):
        calls.append(request)
        raise httpx.ReadTimeout("TEST_SECRET", request=request)

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        with pytest.raises(ProviderError) as exc:
            await SerpApiCatalogProvider(settings, client).search(ProductSearchRequest(query="dock"))
    assert str(exc.value) == "provider_unavailable"
    assert len(calls) == 1


def test_serpapi_empty_collection_is_not_error(settings):
    result = SerpApiCatalogProvider(settings, None).normalize_response(
        {
            "search_metadata": {"id": "offline-empty", "status": "Success"},
            "organic_results": [],
        }
    )
    assert result.products == []
    assert result.source_request_id == "offline-empty"
