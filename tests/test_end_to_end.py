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
        assert new["status"] == "success"
        assert new["search_id"] != sid
        assert "tag=" not in json.dumps(new)
        async with httpx.AsyncClient() as client:
            current = await client.get(base + "/amzn/" + new["search_id"])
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


def test_permissions_fail_closed_and_html_escaping(settings, store):
    settings.catalog_provider = "serpapi"
    settings.serpapi_api_key = "VERY_PRIVATE_TEST_KEY"
    data = load("serpapi")
    data["organic_results"][0]["title"] = "<script>alert(1)</script>"
    client = httpx.AsyncClient(transport=httpx.MockTransport(lambda _: httpx.Response(200, json=data)))
    with TestClient(create_app(settings, client=client)) as browser:
        result = browser.post("/api/search", json={"query": "dock"}).json()
        assert result["status"] == "permissions_unverified"
        assert result["products"] == []
        assert "B000000001" not in json.dumps(result)
        page = browser.get("/amzn/" + result["search_id"])
        assert "<script>alert(1)</script>" not in page.text
        assert "VERY_PRIVATE_TEST_KEY" not in page.text + json.dumps(result)
        assert "price" not in page.text.lower()
        settings.serpapi_web_content_verified = True
        result = browser.post("/api/search", json={"query": "dock"}).json()
        page = browser.get("/amzn/" + result["search_id"])
        assert "&lt;script&gt;alert(1)&lt;/script&gt;" in page.text
        assert "<script>alert(1)</script>" not in page.text
        # Current permissions take precedence over cached permissions.
        settings.serpapi_web_content_verified = False
        assert "alert(1)" not in browser.get("/amzn/" + result["search_id"]).text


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
