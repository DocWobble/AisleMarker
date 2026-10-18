import socket
import threading
import time
from contextlib import contextmanager
from pathlib import Path

import pytest
import uvicorn
from alembic.config import Config

from aislemarker.config import Settings
from aislemarker.main import create_app
from aislemarker.persistence import Store
from aislemarker.providers.fixture import FixtureCatalogProvider
from alembic import command


@pytest.fixture
def settings(tmp_path):
    return Settings(
        _env_file=None,
        app_env="test",
        catalog_provider="fixture",
        enable_live_provider_requests=True,  # Offline provider test doubles only.
        database_url=f"sqlite:///{tmp_path}/test.db",
        amazon_associates_tag="aislemarker-test-20",
        throttle_per_minute=1000,
    )


@pytest.fixture
def store(settings, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", settings.database_url)
    monkeypatch.setenv("CATALOG_PROVIDER", "fixture")
    cfg = Config(str(Path(__file__).parents[1] / "alembic.ini"))
    command.upgrade(cfg, "head")
    return Store(settings.database_url)


@pytest.fixture
def service(settings, store):
    from aislemarker.search_service import SearchService

    return SearchService(settings, store, FixtureCatalogProvider())


@contextmanager
def running_server(settings, provider=None, client=None):
    sock = socket.socket()
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
    server = uvicorn.Server(
        uvicorn.Config(
            create_app(settings, provider, client),
            host="127.0.0.1",
            port=port,
            log_level="warning",
            access_log=False,
        )
    )
    thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
    thread.start()
    deadline = time.time() + 5
    while not server.started and thread.is_alive() and time.time() < deadline:
        time.sleep(0.01)
    if not server.started:
        raise RuntimeError("Test server failed to start")
    try:
        yield f"http://127.0.0.1:{port}"
    finally:
        server.should_exit = True
        thread.join(timeout=5)
        sock.close()
