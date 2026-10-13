import sqlite3
import sys

from aislemarker.cli import main
from aislemarker.persistence import Store
from aislemarker.schemas import ProductSearchRequest


async def test_backup_strips_ephemeral_content_and_restores_metadata(service, store, tmp_path, monkeypatch):
    result = await service.search(ProductSearchRequest(query="dock"))
    path = tmp_path / "backup.db"
    monkeypatch.setattr(sys, "argv", ["aislemarker", "backup", str(path)])
    main()
    assert path.stat().st_mode & 0o777 == 0o600
    data = path.read_bytes()
    assert b"TEST FIXTURE USB-C dock" not in data
    restored = Store("sqlite:///" + str(path))
    record = restored.search(result.search_id)
    assert record.id == result.search_id
    assert record.content_expires == 0
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT COUNT(*) FROM content_cache").fetchone()[0] == 0
    restored.engine.dispose()


async def test_deletion_removes_search_events_and_orphaned_cache(service, store, monkeypatch):
    result = await service.search(ProductSearchRequest(query="dock"))
    record = store.search(result.search_id)
    store.event("results_page_viewed", record.id)
    monkeypatch.setattr(sys, "argv", ["aislemarker", "delete-search", record.id])
    main()
    assert store.search(record.id) is None
    assert store.cache(record.cache_key) is None
