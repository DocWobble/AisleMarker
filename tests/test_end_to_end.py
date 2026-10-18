import json

import httpx
from conftest import running_server
from fastapi.testclient import TestClient
from test_mcp import invoke
from test_providers import load

from aislemarker.main import create_app


async def test_provider_migration_restart_same_permalink(settings, store):
    # First actual HTTP MCP call with bootstrap fixture provider.
    with running_server(settings) as base:
        initial = (await invoke(base, {"query": "USB-C dock"})).structuredContent
        sid = initial["search_id"]
        async with httpx.AsyncClient() as client:
            before = await client.get(base + "/amzn/" + sid)
            assert "B000000001" in before.text and "tag=aislemarker-test-20" in before.text
    # Shut down, change only provider configuration/credentials, reuse DB and MCP schema.
    settings.catalog_provider = "amazon_creators"
    settings.creators_client_id = "TEST_ID"
    settings.creators_client_secret = "TEST_SECRET"
    settings.creators_web_content_verified = True
    settings.creators_mcp_content_verified = True
    calls = []

    def handler(request):
        calls.append(request)
        if request.url.host == "api.amazon.com":
            return httpx.Response(200, json={"access_token": "TEST_TOKEN", "expires_in": 3600})
        return httpx.Response(200, json=load("creators"))

    provider_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    with running_server(settings, client=provider_client) as base:
        async with httpx.AsyncClient() as client:
            page = await client.get(base + "/amzn/" + sid)
            assert page.status_code == 200
            assert "B000000001" in page.text
            assert "Amazon link unavailable" in page.text  # No stale bootstrap link under official provider.
            assert calls == []  # Rehydration is explicit and budgeted.
        new = (await invoke(base, {"query": "USB-C dock"})).structuredContent
        new_sid = new["search_id"]
        assert new["status"] == "success"
        assert new_sid != sid
        assert "tag=" not in json.dumps(new)
        async with httpx.AsyncClient() as client:
            current = await client.get(base + "/amzn/" + new_sid)
            assert "linkCode=ogi" in current.text
        assert len(calls) == 2  # One OAuth exchange, one SearchItems.


def test_website_telemetry_and_reload_no_credits(settings, store):
    with TestClient(create_app(settings)) as client:
        result = client.post("/api/search", json={"query": "USB-C dock"}).json()
        sid = result["search_id"]
        for _ in range(3):
            assert client.get("/amzn/" + sid).status_code == 200
        before = store.metrics()
        assert before["events"]["provider_search_completed"] == 1
        assert before["events"]["results_page_viewed"] == 3
        assert client.post("/api/events", json={"search_id": sid, "asin": "B000000001"}).status_code == 204
        assert client.post("/api/events", json={"search_id": sid, "asin": "B000000099"}).status_code == 400
        assert (
            client.post(
                "/api/events", json={"search_id": sid, "asin": "B000000001", "visitor": "secret"}
            ).status_code
            == 422
        )
        metrics = store.metrics()
        assert metrics["events"]["amazon_link_clicked"] == 1
        assert "Not inferred" in metrics["sales"]
        assert client.get("/admin").status_code == 404
        assert client.get("/amzn/" + sid + "/redirect").status_code == 404
        for route in ["/", "/privacy", "/terms", "/support", "/healthz"]:
            assert client.get(route).status_code == 200


def test_product_data_visible_and_html_escaped(settings, store):
    settings.catalog_provider = "serpapi"
    settings.serpapi_api_key = "VERY_PRIVATE_TEST_KEY"
    data = load("serpapi")
    data["organic_results"][0].update(
        {"title": "<script>alert(1)</script>", "extracted_price": 54.81, "rating": 4.6, "reviews": 1234}
    )
    client = httpx.AsyncClient(transport=httpx.MockTransport(lambda _: httpx.Response(200, json=data)))
    with TestClient(create_app(settings, client=client)) as browser:
        result = browser.post("/api/search", json={"query": "dock"}).json()
        assert result["status"] == "success"
        assert result["products"][0]["price"] == 54.81
        assert result["products"][0]["rating"] == 4.6
        assert "amazon.com" not in json.dumps(result)
        page = browser.get("/amzn/" + result["search_id"])
        assert "&lt;script&gt;alert(1)&lt;/script&gt;" in page.text
        assert "<script>alert(1)</script>" not in page.text
        assert "VERY_PRIVATE_TEST_KEY" not in page.text + json.dumps(result)
        assert "$54.81" in page.text
        assert "4.6 out of 5 stars" in page.text
        assert "rating-fill fill-6" in page.text


def test_mcp_never_returns_provider_embedded_affiliate_urls(settings, store):
    settings.catalog_provider = "serpapi"
    settings.serpapi_api_key = "VERY_PRIVATE_TEST_KEY"
    settings.serpapi_mcp_content_verified = True
    payload = load("serpapi")
    payload["organic_results"][0]["title"] = (
        "Dock https://www.amazon.com/dp/B000000001?tag=evil-20 VERY_PRIVATE_TEST_KEY"
    )
    client = httpx.AsyncClient(transport=httpx.MockTransport(lambda _: httpx.Response(200, json=payload)))
    with TestClient(create_app(settings, client=client)) as browser:
        result = browser.post("/api/search", json={"query": "dock"}).json()
        data = json.dumps(result)
        assert "amazon.com" not in data and "tag=" not in data and "VERY_PRIVATE_TEST_KEY" not in data


def test_homepage_same_origin_search_form(settings, store):
    settings.app_base_url = "http://testserver"
    with TestClient(create_app(settings)) as browser:
        assert 'id="search-form"' in browser.get("/").text
        result = browser.post(
            "/api/search", json={"query": "USB-C dock"}, headers={"Origin": "http://testserver"}
        )
        assert result.status_code == 200
        url = result.json()["results_url"]
        assert url.startswith("http://testserver/amzn/")
        assert browser.get(url).status_code == 200


async def test_serpapi_documented_shape_mcp_page_cache_and_unknown_warning(settings, store):
    settings.catalog_provider = "serpapi"
    settings.serpapi_api_key = "OFFLINE_TEST_KEY"
    settings.serpapi_web_content_verified = True
    settings.serpapi_mcp_content_verified = True
    calls = []

    def handler(request):
        calls.append(request)
        return httpx.Response(200, json=load("serpapi"))

    provider_client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    with running_server(settings, client=provider_client) as base:
        result = (await invoke(base, {"query": "dock", "required_features": ["HDMI"]})).structuredContent
        sid = result["search_id"]
        assert result["status"] == "success"
        ranked = store.search(sid).ranked
        assert len(ranked) == 2
        assert ranked[0]["match_reason"] == "Recorded specifications mention: HDMI"
        assert "Sponsorship status unverified" in ranked[1]["unverified_requirements"]
        settings.enable_live_provider_requests = False
        async with httpx.AsyncClient() as browser:
            for _ in range(2):
                page = await browser.get(base + "/amzn/" + sid)
                assert page.status_code == 200
                assert "Sponsorship status unverified" in page.text
                assert "https://www.amazon.com/dp/B000000003?tag=aislemarker-test-20" in page.text
        cached = (await invoke(base, {"query": "dock", "required_features": ["HDMI"]})).structuredContent
        assert cached["status"] == "success"
        assert cached["search_id"] != sid
        assert len(calls) == 1
        assert store.metrics()["provider_requests"][0]["state"] == "completed"
