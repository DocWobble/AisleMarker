import asyncio
import logging
import time
from collections import OrderedDict, deque
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI
from fastapi.responses import JSONResponse
from sqlalchemy import text
from starlette.middleware.base import BaseHTTPMiddleware

from aislemarker.config import Settings
from aislemarker.mcp_server import create_mcp
from aislemarker.persistence import Store
from aislemarker.providers import make_provider
from aislemarker.search_service import SearchService
from aislemarker.web.routes import register_routes


class BodyLimit:
    """Bound streamed/chunked requests before JSON or MCP parsing."""

    def __init__(self, app, limit=16384):
        self.app, self.limit = app, limit

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in {"POST", "PUT", "PATCH"}:
            return await self.app(scope, receive, send)
        chunks, size = [], 0
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            size += len(message.get("body", b""))
            if size > self.limit:
                response = JSONResponse(
                    {"status": "invalid_input", "message": "Request too large"}, status_code=413
                )
                return await response(scope, receive, send)
            chunks.append(message.get("body", b""))
            if not message.get("more_body", False):
                break
        body = b"".join(chunks)
        delivered = False

        async def replay():
            nonlocal delivered
            if not delivered:
                delivered = True
                return {"type": "http.request", "body": body, "more_body": False}
            return await receive()

        return await self.app(scope, replay, send)


class RequestGuard(BaseHTTPMiddleware):
    def __init__(self, app, settings):
        super().__init__(app)
        self.settings = settings
        self.windows = OrderedDict()

    async def dispatch(self, request, call_next):
        if request.method == "POST" and request.url.path in {"/api/search", "/api/events", "/mcp"}:
            origin = request.headers.get("origin")
            if origin and origin.rstrip("/") != self.settings.app_base_url.rstrip("/"):
                return JSONResponse(
                    {"status": "invalid_input", "message": "Origin rejected"}, status_code=403
                )
            # Proxy headers must be trusted only from the configured reverse proxy.
            key = request.client.host if request.client else "unknown"
            now = time.monotonic()
            window = self.windows.setdefault(key, deque())
            self.windows.move_to_end(key)
            while window and window[0] < now - 60:
                window.popleft()
            if len(window) >= self.settings.throttle_per_minute:
                return JSONResponse(
                    {"status": "throttled", "message": "Wait one minute"},
                    status_code=429,
                    headers={"Retry-After": "60"},
                )
            window.append(now)
            if len(self.windows) > 10000:
                self.windows.popitem(last=False)
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https://m.media-amazon.com https://*.ssl-images-amazon.com; "
            "connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
        )
        if self.settings.app_env == "production":
            response.headers["Strict-Transport-Security"] = "max-age=31536000"
        return response


def create_app(settings=None, provider=None, client=None):
    settings = settings or Settings()
    store = Store(settings.database_url)
    client = client or httpx.AsyncClient(
        timeout=settings.provider_timeout_seconds,
        follow_redirects=False,
        transport=httpx.AsyncHTTPTransport(retries=0),
    )
    service = SearchService(settings, store, provider or make_provider(settings, client, store))
    mcp = create_mcp(service, settings)
    mcp_app = mcp.streamable_http_app()

    async def cleanup():
        while True:
            await asyncio.sleep(60)
            store.prune(settings.event_retention_days)

    @asynccontextmanager
    async def lifespan(app):
        # Schema migrations are an explicit deploy/start step, never implicit create_all in production.
        with store.engine.connect() as connection:
            connection.execute(text("SELECT version FROM transaction_lock WHERE id = 1")).one()
        store.prune(settings.event_retention_days)
        task = asyncio.create_task(cleanup())
        async with mcp.session_manager.run():
            yield
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass
        await client.aclose()
        store.engine.dispose()

    app = FastAPI(title="AisleMarker", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    app.state.service, app.state.store, app.state.settings, app.state.mcp = service, store, settings, mcp
    app.add_middleware(RequestGuard, settings=settings)
    app.add_middleware(BodyLimit)
    register_routes(app)
    # Mount the SDK routes directly so /mcp doesn't need a trailing-slash redirect.
    app.router.routes.extend(mcp_app.routes)
    # Never enable HTTP client debug logging: request URLs can contain provider credentials.
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)
    return app


app = create_app()
