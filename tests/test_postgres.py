"""Optional real PostgreSQL integration; never connects without an explicit test database."""

import asyncio
import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest
from alembic.config import Config
from sqlalchemy import delete
from test_budget import CountedProvider

from aislemarker.config import Settings
from aislemarker.persistence import (
    CacheLease,
    ContentCache,
    Event,
    ProviderSnapshot,
    Reservation,
    SearchRecord,
    Store,
)
from aislemarker.schemas import ProductSearchRequest
from aislemarker.search_service import SearchService
from alembic import command


@pytest.mark.skipif(
    not os.environ.get("AISLEMARKER_TEST_POSTGRES"), reason="Explicit disposable PostgreSQL required"
)
async def test_postgres_quota_cache_and_restart(monkeypatch):
    url = os.environ["AISLEMARKER_TEST_POSTGRES"]
    monkeypatch.setenv("DATABASE_URL", url)
    monkeypatch.setenv("CATALOG_PROVIDER", "fixture")
    command.upgrade(Config(str(Path(__file__).parents[1] / "alembic.ini")), "head")
    settings = Settings(
        _env_file=None,
        app_env="test",
        database_url=url,
        catalog_provider="fixture",
        enable_live_provider_requests=True,  # Offline provider test doubles only.
        serpapi_daily_request_cap=3,
        serpapi_monthly_request_cap=3,
    )
    store = Store(url)
    assert store.engine.url.database.startswith("aislemarker_test"), "Use a disposable test database only"
    with store.transaction(locked=True) as session:
        for model in [Event, SearchRecord, ContentCache, CacheLease, ProviderSnapshot, Reservation]:
            session.execute(delete(model))
    provider = CountedProvider()
    service = SearchService(settings, store, provider)
    results = await asyncio.gather(
        *(service.search(ProductSearchRequest(query=f"postgres dock {i}")) for i in range(8))
    )
    assert provider.calls == 3
    assert sum(r.status == "quota_exhausted" for r in results) == 5
    sid = results[0].search_id
    store.engine.dispose()
    reopened = Store(url)
    assert reopened.search(sid).id == sid
    assert reopened.search(sid).ranked

    def reserve(_):
        other = Store(url)
        try:
            return other.reserve("parallel-test", 2, 2)
        finally:
            other.engine.dispose()

    with ThreadPoolExecutor(max_workers=8) as executor:
        assert sum(v is not None for v in executor.map(reserve, range(16))) == 2
    reopened.engine.dispose()
