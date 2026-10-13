import time

from sqlalchemy import select, update

from aislemarker.persistence import ContentCache, Event, SearchRecord, Store
from aislemarker.schemas import ProductSearchRequest
from aislemarker.telemetry import trend_label


async def test_expiry_prune_retains_route_and_order(service, settings, store):
    result = await service.search(ProductSearchRequest(query="dock"))
    record = store.search(result.search_id)
    with store.transaction() as session:
        session.execute(update(ContentCache).values(expires=time.time() - 1))
        session.execute(update(SearchRecord).values(content_expires=time.time() - 1))
    store.prune(30)
    reopened = Store(settings.database_url)
    record = reopened.search(result.search_id)
    assert record.id == result.search_id
    assert [r["asin"] for r in record.ranked] == ["B000000001", "B000000002"]
    page = service.page(record)
    assert page["expired"]
    assert page["items"][0]["attributes"] == {}
    assert page["items"][0]["link"] is None
    with store.transaction() as session:
        assert session.scalars(select(ContentCache)).all() == []


async def test_trends_closed_vocabulary_threshold_and_retention(service, store):
    for query in ["usb-c dock"] * 4 + [
        "Alice Smith 123 Main Street",
        "HIV medication",
        "password john@example.com",
        "buy a firearm",
    ] * 8:
        await service.search(ProductSearchRequest(query=query))
    assert store.trends(5) == []
    await service.search(ProductSearchRequest(query="USB C docking stations"))
    assert store.trends(5) == [("USB-C docking stations", 5)]
    assert trend_label(ProductSearchRequest(query="usb-c dock", required_features=["Alice"])) is None
    with store.transaction() as session:
        rows = session.scalars(select(Event).where(Event.trend.is_not(None))).all()
        assert {r.trend for r in rows} == {"USB-C docking stations"}
        session.execute(update(Event).values(created_at=time.time() - 31 * 86400))
    store.prune(30)
    assert store.trends(5) == []
