import json
import sys
import time

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, update
from test_providers import load

from aislemarker.cli import main
from aislemarker.main import create_app
from aislemarker.persistence import ProviderSnapshot, Store
from aislemarker.providers.serpapi import SerpApiCatalogProvider


def test_full_snapshot_then_channel_projection_and_local_reranking(settings, store, tmp_path, monkeypatch):
    settings.catalog_provider = "serpapi"
    settings.serpapi_api_key = "SNAPSHOT_SECRET"
    settings.serpapi_web_content_verified = True
    settings.serpapi_mcp_content_verified = True
    payload = load("serpapi")
    payload["future_section"] = {
        "nested": [{"attribute": "preserve entire response", "api_key": "SNAPSHOT_SECRET"}]
    }
    payload["opaque_url"] = "https://example.invalid/?api_key=SNAPSHOT_SECRET"
    payload["organic_results"][0]["specs"] = {"ports": "HDMI USB-C"}
    calls = []

    def handler(request):
        calls.append(request)
        return httpx.Response(200, json=payload)

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    with TestClient(create_app(settings, client=client)) as browser:
        first = browser.post("/api/search", json={"query": "dock", "max_results": 1}).json()
        record = store.search(first["search_id"])
        cached = store.cache(record.cache_key)
        saved = store.snapshot(cached.snapshot_id)
        assert saved.payload["future_section"]["nested"][0]["attribute"] == "preserve entire response"
        assert saved.payload["organic_results"][0]["price"] == "$1"
        assert saved.payload["product_ads"] == payload["product_ads"]
        assert "SNAPSHOT_SECRET" not in json.dumps(saved.payload)
        assert "api_key" not in saved.parameters
        second = browser.post(
            "/api/search",
            json={
                "query": "DOCK",
                "max_results": 10,
                "required_features": ["HDMI"],
                "budget_max": 500,
            },
        ).json()
        assert len(calls) == 1
        assert second["search_id"] != first["search_id"]
        assert second["products"][0]["match_reason"] == "Recorded specifications mention: HDMI"
        # Legacy content flags no longer suppress returned product data.
        settings.serpapi_mcp_content_verified = False
        third = browser.post("/api/search", json={"query": "dock"}).json()
        assert third["products"][0]["rating"] == 5
        assert "amazon.com" not in json.dumps(third["products"])
        assert len(calls) == 1
        assert store.cache(store.search(third["search_id"]).cache_key).snapshot_id == saved.id
        page = browser.get("/amzn/" + first["search_id"]).text
        assert "future_section" not in page
        assert "SNAPSHOT_SECRET" not in page
        assert "preserve entire response" not in page
        assert len(calls) == 1
    restarted = Store(settings.database_url)
    assert restarted.snapshot(saved.id).payload == saved.payload
    restarted.engine.dispose()

    output = tmp_path / "provider-response.json"
    monkeypatch.setattr(
        sys,
        "argv",
        [
            "aislemarker",
            "export-provider-response",
            saved.id,
            str(output),
        ],
    )
    main()
    assert output.stat().st_mode & 0o777 == 0o600
    assert json.loads(output.read_text())["payload"] == saved.payload
    # Backups cannot preserve raw licensed content beyond its lifetime.
    monkeypatch.setattr(sys, "argv", ["aislemarker", "backup", str(tmp_path / "backup.db")])
    main()
    restored = Store("sqlite:///" + str(tmp_path / "backup.db"))
    with restored.transaction() as session:
        assert session.scalars(select(ProviderSnapshot)).all() == []
    restored.engine.dispose()
    with store.transaction() as session:
        session.execute(update(ProviderSnapshot).values(expires=time.time() - 1))
    assert store.snapshot(saved.id) is None
    store.prune(30)
    with store.transaction() as session:
        assert session.scalars(select(ProviderSnapshot)).all() == []
    assert store.search(first["search_id"]).id == first["search_id"]


async def test_failed_normalization_still_captures_response(settings, store):
    settings.serpapi_api_key = "SNAPSHOT_SECRET"
    payload = {"error": "SNAPSHOT_SECRET", "unexpected_section": {"retained": True}}
    client = httpx.AsyncClient(transport=httpx.MockTransport(lambda _: httpx.Response(200, json=payload)))
    from aislemarker.providers.base import ProviderError
    from aislemarker.schemas import ProductSearchRequest

    async with client:
        with pytest.raises(ProviderError):
            await SerpApiCatalogProvider(settings, client, store).search(ProductSearchRequest(query="dock"))
    with store.transaction() as session:
        snapshot = session.scalars(select(ProviderSnapshot)).one()
        assert snapshot.payload["unexpected_section"]["retained"]
        assert snapshot.payload["error"] == "[redacted]"
