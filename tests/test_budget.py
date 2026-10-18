import asyncio
from concurrent.futures import ThreadPoolExecutor

from aislemarker.providers.base import ProviderError
from aislemarker.providers.fixture import FixtureCatalogProvider
from aislemarker.schemas import ProductSearchRequest
from aislemarker.search_service import SearchService


class CountedProvider(FixtureCatalogProvider):
    name = "serpapi"

    def __init__(self, failing=False):
        self.calls, self.failing = 0, failing

    async def search(self, request):
        self.calls += 1
        await asyncio.sleep(0.03)
        if self.failing:
            raise ProviderError()
        return await super().search(request)


async def test_concurrent_identical_queries_one_credit(settings, store):
    provider = CountedProvider()
    services = [SearchService(settings, store, provider) for _ in range(8)]
    results = await asyncio.gather(*(s.search(ProductSearchRequest(query="USB-C DOCK")) for s in services))
    assert provider.calls == 1
    assert len({r.search_id for r in results}) == 8
    assert store.metrics()["events"]["cache_hit"] == 7
    await services[0].search(ProductSearchRequest(query="  usb-c dock  "))
    assert provider.calls == 1


async def test_unique_concurrent_queries_cannot_overspend(settings, store):
    settings.serpapi_daily_request_cap = 3
    settings.serpapi_monthly_request_cap = 3
    provider = CountedProvider()
    service = SearchService(settings, store, provider)
    results = await asyncio.gather(
        *(service.search(ProductSearchRequest(query=f"dock {i}")) for i in range(12))
    )
    assert provider.calls == 3
    assert sum(r.status == "quota_exhausted" for r in results) == 9


def test_atomic_budget_independent_connections(settings, store):
    from aislemarker.persistence import Store

    def reserve(_):
        other = Store(settings.database_url)
        try:
            return other.reserve("serpapi", 3, 3)
        finally:
            other.engine.dispose()

    with ThreadPoolExecutor(max_workers=8) as executor:
        reservations = list(executor.map(reserve, range(24)))
    assert sum(r is not None for r in reservations) == 3


async def test_ambiguous_outage_consumes_reservation(settings, store):
    settings.serpapi_daily_request_cap = 1
    provider = CountedProvider(failing=True)
    service = SearchService(settings, store, provider)
    assert (await service.search(ProductSearchRequest(query="dock"))).status == "provider_unavailable"
    assert (await service.search(ProductSearchRequest(query="another dock"))).status == "quota_exhausted"
    assert provider.calls == 1
    assert store.metrics()["provider_requests"][0]["state"] == "possibly_consumed"


async def test_concurrent_identical_outages_share_one_consumed_request(settings, store):
    provider = CountedProvider(failing=True)
    services = [SearchService(settings, store, provider) for _ in range(8)]
    results = await asyncio.gather(*(s.search(ProductSearchRequest(query="dock")) for s in services))
    assert all(r.status == "provider_unavailable" for r in results)
    assert provider.calls == 1
    assert store.metrics()["events"]["cache_hit"] == 7


async def test_timeout_stays_counted(settings, store):
    settings.provider_timeout_seconds = 0.01
    provider = CountedProvider()
    service = SearchService(settings, store, provider)
    assert (await service.search(ProductSearchRequest(query="dock"))).status == "provider_unavailable"
    assert store.metrics()["provider_requests"][0]["state"] == "possibly_consumed"


async def test_disabled_live_requests_do_not_reserve_or_call(settings, store):
    settings.enable_live_provider_requests = False
    provider = CountedProvider()
    service = SearchService(settings, store, provider)
    result = await service.search(ProductSearchRequest(query="dock"))
    assert result.status == "provider_unavailable"
    assert provider.calls == 0
    assert store.metrics()["provider_requests"] == []
