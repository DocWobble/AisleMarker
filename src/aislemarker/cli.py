import argparse
import asyncio
import csv
import hashlib
import json
from pathlib import Path

from sqlalchemy import delete, select

from aislemarker.config import Settings
from aislemarker.persistence import CacheLease, ContentCache, Event, ProviderSnapshot, SearchRecord, Store


def main():
    parser = argparse.ArgumentParser(description="Local operator tools; no public administration route")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("metrics")
    export = sub.add_parser("export-provider-response")
    export.add_argument("snapshot_id")
    export.add_argument("destination")
    sub.add_parser("prune")
    sub.add_parser("refresh").add_argument("search_id")
    sub.add_parser("delete-search").add_argument("search_id")
    sub.add_parser("backup").add_argument("destination")
    sub.add_parser("import-associates").add_argument("csv_file")
    args = parser.parse_args()
    settings = Settings()
    store = Store(settings.database_url)
    if args.command == "metrics":
        print(json.dumps(store.metrics(), indent=2))
    elif args.command == "export-provider-response":
        snapshot = store.snapshot(args.snapshot_id)
        if snapshot is None:
            parser.error("Provider response unavailable or expired")
        # Exclusive private output: never overwrite an existing operator file.
        import os

        fd = os.open(args.destination, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w") as output:
            json.dump(
                {
                    "id": snapshot.id,
                    "provider": snapshot.provider,
                    "operation": snapshot.operation,
                    "parameters": snapshot.parameters,
                    "payload": snapshot.payload,
                    "http_status": snapshot.http_status,
                    "content_type": snapshot.content_type,
                    "created_at": snapshot.created_at,
                    "expires": snapshot.expires,
                },
                output,
                indent=2,
            )
        print("Private provider response exported")
    elif args.command == "prune":
        store.prune(settings.event_retention_days)
    elif args.command == "refresh":
        import httpx

        from aislemarker.providers import make_provider
        from aislemarker.search_service import SearchService

        async def refresh():
            async with httpx.AsyncClient(
                timeout=settings.provider_timeout_seconds, follow_redirects=False
            ) as client:
                service = SearchService(settings, store, make_provider(settings, client, store))
                return await service.refresh(args.search_id)

        print(json.dumps({"refreshed": asyncio.run(refresh())}))
    elif args.command == "delete-search":
        with store.transaction(locked=True) as session:
            record = session.get(SearchRecord, args.search_id)
            if record:
                key = record.cache_key
                session.delete(record)
                session.flush()
                session.execute(delete(Event).where(Event.search_id == args.search_id))
                if not session.scalar(select(SearchRecord.id).where(SearchRecord.cache_key == key).limit(1)):
                    cache = session.get(ContentCache, key)
                    if cache and cache.snapshot_id:
                        session.execute(
                            delete(ProviderSnapshot).where(ProviderSnapshot.id == cache.snapshot_id)
                        )
                    session.execute(delete(ContentCache).where(ContentCache.key == key))
        print("Deletion complete")
    elif args.command == "backup":
        import sqlite3

        if store.engine.dialect.name != "sqlite":
            parser.error("Use pg_dump for PostgreSQL backups")
        target = Path(args.destination)
        if target.exists():
            parser.error("Backup destination already exists")
        source = store.engine.raw_connection()
        with sqlite3.connect(target) as destination:
            source.driver_connection.backup(destination)
        source.close()
        # Backups retain durable metadata only, never copies of expiring licensed content.
        backup_store = Store(f"sqlite:///{target}")
        with backup_store.transaction(locked=True) as session:
            session.execute(delete(ContentCache))
            session.execute(delete(ProviderSnapshot))
            session.execute(delete(CacheLease))
            for record in session.scalars(select(SearchRecord)):
                record.ranked = [
                    {
                        "asin": r["asin"],
                        "score": r["score"],
                        "match_reason": "Restore requires content refresh",
                        "unverified_requirements": [],
                    }
                    for r in record.ranked
                ]
                record.content_expires = 0
        with backup_store.engine.connect().execution_options(isolation_level="AUTOCOMMIT") as connection:
            connection.exec_driver_sql("VACUUM")
        backup_store.engine.dispose()
        target.chmod(0o600)
        print("Backup created; expire within 30 days")
    elif args.command == "import-associates":
        # Operator-normalized aggregate report format; no invented Amazon reporting API.
        data = Path(args.csv_file).read_bytes()
        rows = list(csv.DictReader(data.decode("utf-8-sig").splitlines()))
        required = {"period", "ordered_items", "shipped_items", "commission", "currency"}
        if not rows or set(rows[0]) != required:
            parser.error("Normalize CSV to period,ordered_items,shipped_items,commission,currency")
        from decimal import Decimal

        total = Decimal(0)
        for row in rows:
            if int(row["ordered_items"]) < 0 or int(row["shipped_items"]) < 0:
                parser.error("Negative item counts")
            total += Decimal(row["commission"])
        if len({row["currency"] for row in rows}) != 1:
            parser.error("Import one currency at a time")
        report = {
            "source_sha256": hashlib.sha256(data).hexdigest(),
            "rows": rows,
            "reported_commission": str(total),
            "settled_money": "unverified",
            "individual_search_attribution": "unavailable",
        }
        destination = Path("operator-reports")
        destination.mkdir(mode=0o700, exist_ok=True)
        output = destination / f"{report['source_sha256']}.json"
        output.write_text(json.dumps(report, indent=2))
        output.chmod(0o600)
        print(
            json.dumps(
                {"imported": len(rows), "reported_commission": str(total), "settled_money": "unverified"}
            )
        )
