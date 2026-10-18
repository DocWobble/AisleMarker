import hashlib
import json
import logging
import secrets
import time
from contextlib import contextmanager
from datetime import timedelta

from sqlalchemy import JSON, Float, Integer, String, create_engine, delete, func, select, update
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column

from aislemarker.schemas import normalize, utcnow


class Base(DeclarativeBase):
    pass


class SearchRecord(Base):
    __tablename__ = "searches"
    id: Mapped[str] = mapped_column(String(24), primary_key=True)
    request: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[str] = mapped_column(String(40))
    provider: Mapped[str] = mapped_column(String(32))
    cache_key: Mapped[str] = mapped_column(String(64))
    ranked: Mapped[list] = mapped_column(JSON)
    outcome: Mapped[str] = mapped_column(String(32))
    content_expires: Mapped[float] = mapped_column(Float)


class ContentCache(Base):
    __tablename__ = "content_cache"
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    provider: Mapped[str] = mapped_column(String(32))
    products: Mapped[list] = mapped_column(JSON)
    outcome: Mapped[str] = mapped_column(String(32), default="success", server_default="success")
    expires: Mapped[float] = mapped_column(Float)
    snapshot_id: Mapped[str | None] = mapped_column(String(32))


class ProviderSnapshot(Base):
    __tablename__ = "provider_snapshots"
    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    provider: Mapped[str] = mapped_column(String(32))
    operation: Mapped[str] = mapped_column(String(32))
    parameters: Mapped[dict] = mapped_column(JSON)
    payload: Mapped[dict | list | str] = mapped_column(JSON)
    http_status: Mapped[int] = mapped_column(Integer)
    content_type: Mapped[str] = mapped_column(String(200))
    created_at: Mapped[str] = mapped_column(String(40))
    expires: Mapped[float] = mapped_column(Float, index=True)


class CacheLease(Base):
    __tablename__ = "cache_leases"
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    token: Mapped[str] = mapped_column(String(32))
    expires: Mapped[float] = mapped_column(Float)


class Event(Base):
    __tablename__ = "events"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(64), index=True)
    search_id: Mapped[str | None] = mapped_column(String(24), index=True)
    provider: Mapped[str | None] = mapped_column(String(32))
    request_id: Mapped[str | None] = mapped_column(String(80))
    created_at: Mapped[float] = mapped_column(Float, index=True)
    # Approved generic trend labels only. No prompt, IP, session, or visitor identity.
    trend: Mapped[str | None] = mapped_column(String(100))


class Reservation(Base):
    __tablename__ = "provider_reservations"
    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    provider: Mapped[str] = mapped_column(String(32), index=True)
    created_at: Mapped[str] = mapped_column(String(40), index=True)
    state: Mapped[str] = mapped_column(String(24))
    operation: Mapped[str] = mapped_column(String(24))


class TransactionLock(Base):
    __tablename__ = "transaction_lock"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    version: Mapped[int] = mapped_column(Integer, default=0)


class Store:
    def __init__(self, url):
        kw = {"connect_args": {"check_same_thread": False, "timeout": 30}} if url.startswith("sqlite") else {}
        self.engine = create_engine(url, **kw)

    @contextmanager
    def transaction(self, locked=False):
        with Session(self.engine, expire_on_commit=False) as session, session.begin():
            if locked:
                # SQLite write lock / PostgreSQL row lock serializes quota and leases across processes.
                session.execute(
                    update(TransactionLock)
                    .where(TransactionLock.id == 1)
                    .values(version=TransactionLock.version + 1)
                )
            yield session

    def event(self, name, search_id=None, provider=None, trend=None, request_id=None):
        with self.transaction() as session:
            session.add(
                Event(
                    name=name,
                    search_id=search_id,
                    provider=provider,
                    trend=trend,
                    request_id=request_id,
                    created_at=time.time(),
                )
            )

        logging.getLogger("aislemarker.events").info(
            json.dumps({"event": name, "search_id": search_id, "provider": provider})
        )

    def cache(self, key):
        with self.transaction() as session:
            cache = session.get(ContentCache, key)
            return cache if cache and cache.expires > time.time() else None

    def claim(self, key, ttl):
        with self.transaction(locked=True) as session:
            lease = session.get(CacheLease, key)
            if lease and lease.expires > time.time():
                return None
            token = secrets.token_hex(16)
            session.merge(CacheLease(key=key, token=token, expires=time.time() + ttl))
            return token

    def release(self, key, token):
        with self.transaction(locked=True) as session:
            session.execute(delete(CacheLease).where(CacheLease.key == key, CacheLease.token == token))

    def save_snapshot(self, provider, operation, parameters, payload, http_status, content_type, expires):
        sid = secrets.token_hex(16)
        with self.transaction() as session:
            session.add(
                ProviderSnapshot(
                    id=sid,
                    provider=provider,
                    operation=operation,
                    parameters=parameters,
                    payload=payload,
                    http_status=http_status,
                    content_type=content_type[:200],
                    created_at=utcnow().isoformat(),
                    expires=expires,
                )
            )
        return sid

    def snapshot(self, sid):
        with self.transaction() as session:
            row = session.get(ProviderSnapshot, sid)
            return row if row and row.expires > time.time() else None

    def save_cache(self, key, provider, products, expires, outcome="success", snapshot_id=None):
        with self.transaction() as session:
            session.merge(
                ContentCache(
                    key=key,
                    provider=provider,
                    products=products,
                    expires=expires,
                    outcome=outcome,
                    snapshot_id=snapshot_id,
                )
            )

    def reserve(self, provider, daily_cap, monthly_cap, operation="search"):
        now = utcnow().isoformat()
        with self.transaction(locked=True) as session:
            month = session.scalar(
                select(func.count())
                .select_from(Reservation)
                .where(Reservation.provider == provider, Reservation.created_at >= now[:7])
            )
            day = session.scalar(
                select(func.count())
                .select_from(Reservation)
                .where(Reservation.provider == provider, Reservation.created_at >= now[:10])
            )
            if month >= monthly_cap or day >= daily_cap:
                return None
            rid = secrets.token_hex(16)
            session.add(
                Reservation(id=rid, provider=provider, created_at=now, state="reserved", operation=operation)
            )
            return rid

    def reconcile(self, rid, state):
        with self.transaction() as session:
            session.execute(update(Reservation).where(Reservation.id == rid).values(state=state))

    def save_search(self, request, provider, key, ranked, expires, outcome):
        with self.transaction() as session:
            record = SearchRecord(
                id=secrets.token_urlsafe(9),
                request=request.canonical(),
                created_at=utcnow().isoformat(),
                provider=provider,
                cache_key=key,
                ranked=[r.model_dump() for r in ranked],
                content_expires=expires,
                outcome=outcome,
            )
            session.add(record)
            session.flush()
            return record

    def search(self, sid):
        with self.transaction() as session:
            return session.get(SearchRecord, sid)

    def replace_content(self, record, key, provider, expires, ranked):
        with self.transaction() as session:
            session.execute(
                update(SearchRecord)
                .where(SearchRecord.id == record.id)
                .values(
                    cache_key=key,
                    provider=provider,
                    content_expires=expires,
                    ranked=[r.model_dump() for r in ranked],
                )
            )

    def trends(self, minimum, limit=10):
        with self.transaction() as session:
            return session.execute(
                select(Event.trend, func.count())
                .where(
                    Event.name == "search_requested",
                    Event.trend.is_not(None),
                    Event.created_at >= time.time() - 30 * 86400,
                )
                .group_by(Event.trend)
                .having(func.count() >= minimum)
                .order_by(func.count().desc(), Event.trend)
                .limit(limit)
            ).all()

    def metrics(self):
        with self.transaction() as session:
            counts = dict(session.execute(select(Event.name, func.count()).group_by(Event.name)).all())
            reserved = session.execute(
                select(Reservation.provider, Reservation.state, func.count()).group_by(
                    Reservation.provider, Reservation.state
                )
            ).all()
            searches = session.scalar(select(func.count()).select_from(SearchRecord))
            return {
                "events": counts,
                "search_records": searches,
                "provider_requests": [{"provider": p, "state": s, "count": n} for p, s, n in reserved],
                "cache_hit_rate": counts.get("cache_hit", 0) / max(1, counts.get("search_requested", 0)),
                "sales": "Not inferred; import aggregate Associates reports separately",
            }

    def prune(self, days):
        with self.transaction(locked=True) as session:
            session.execute(delete(Event).where(Event.created_at < time.time() - days * 86400))
            session.execute(delete(ContentCache).where(ContentCache.expires <= time.time()))
            session.execute(delete(ProviderSnapshot).where(ProviderSnapshot.expires <= time.time()))
            session.execute(delete(CacheLease).where(CacheLease.expires <= time.time()))
            # Explanations may derive from licensed content and must expire with it.
            for record in session.scalars(
                select(SearchRecord).where(SearchRecord.content_expires <= time.time())
            ):
                record.ranked = [
                    {
                        "asin": r["asin"],
                        "score": r["score"],
                        "match_reason": "Content expired; recorded identifier retained",
                        "unverified_requirements": [],
                    }
                    for r in record.ranked
                ]
            # Quota ledger keeps current/previous month, never deletes current usage.
            cutoff = (utcnow().replace(day=1) - timedelta(days=32)).strftime("%Y-%m")
            session.execute(delete(Reservation).where(Reservation.created_at < cutoff))


def cache_key(request, provider, policy="catalog-v2"):
    return hashlib.sha256(
        json.dumps(
            {
                "request": {
                    "query": normalize(request.query + (" " + request.category if request.category else "")),
                    "marketplace": request.marketplace,
                },
                "provider": provider,
                "policy": policy,
            },
            sort_keys=True,
        ).encode()
    ).hexdigest()
