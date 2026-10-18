"""Export the same Jinja presentation for the public, catalog-disconnected alpha.

The edge wrapper is a temporary presentation host, not a replacement catalog backend.
Set BACKEND_ORIGIN to route dynamic requests to the Python service when available.
"""

import base64
import json
import mimetypes
from pathlib import Path

from fastapi.testclient import TestClient

from aislemarker.config import Settings
from aislemarker.main import create_app

ROOT = Path(__file__).resolve().parents[1]
STATIC = ROOT / "src/aislemarker/web/static"


def build():
    settings = Settings(
        _env_file=None,
        app_env="production",
        catalog_provider="serpapi",
        app_base_url="https://aislemarker.xyz",
        amazon_associates_tag="",
        support_email="hello@aislemarker.xyz",
        database_url="sqlite://",
        enable_live_provider_requests=False,
    )
    app = create_app(settings)
    app.state.store.trends = lambda *args, **kwargs: []
    browser = TestClient(app)
    assets = {}
    for route in ["/", "/about", "/privacy", "/terms", "/support"]:
        response = browser.get(route)
        response.raise_for_status()
        assets[route] = {
            "type": "text/html; charset=utf-8",
            "body": base64.b64encode(response.content).decode(),
        }
    for path in STATIC.rglob("*"):
        if path.is_file():
            assets["/static/" + str(path.relative_to(STATIC))] = {
                "type": mimetypes.guess_type(path.name)[0] or "application/octet-stream",
                "body": base64.b64encode(path.read_bytes()).decode(),
            }
    target = ROOT / "dist/frontend-alpha"
    target.mkdir(parents=True, exist_ok=True)
    script = "const ASSETS = " + json.dumps(assets, separators=(",", ":")) + ";\n"
    script += (ROOT / "deploy/frontend-alpha/worker.js").read_text()
    (target / "worker.mjs").write_text(script)
    print(f"Built {len(assets)} same-origin assets; {len(script.encode())} bytes")


if __name__ == "__main__":
    build()
