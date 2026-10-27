"""Compile the approved Jinja chrome and assets for the single Worker service."""
import argparse
import base64
import json
import mimetypes
from pathlib import Path

from fastapi.testclient import TestClient

from aislemarker.config import Settings
from aislemarker.main import create_app
from aislemarker.web.routes import TEMPLATES

ROOT = Path(__file__).resolve().parents[1]


def build(privacy_output=None):
    settings = Settings(
        _env_file=None, app_env="production", catalog_provider="serpapi",
        app_base_url="https://aislemarker.xyz", amazon_associates_tag="aislemarker-20",
        support_email="hello@aislemarker.xyz", database_url="sqlite://",
        enable_live_provider_requests=False,
    )
    app = create_app(settings)
    app.state.store.trends = lambda *a, **k: []
    client = TestClient(app)
    if privacy_output is not None:
        response = client.get("/privacy")
        response.raise_for_status()
        output = Path(privacy_output)
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps({
            "type": "text/html; charset=utf-8",
            "body": base64.b64encode(response.content).decode(),
        }, separators=(",", ":")))
        print(f"Compiled current privacy response to {output}")
        return

    assets = {}
    for route in ["/", "/about", "/privacy", "/terms", "/support"]:
        response = client.get(route)
        response.raise_for_status()
        assets[route] = {"type": "text/html; charset=utf-8", "body": base64.b64encode(response.content).decode()}
    for path in (ROOT / "src/aislemarker/web/static").rglob("*"):
        if path.is_file():
            assets["/static/" + str(path.relative_to(ROOT / "src/aislemarker/web/static"))] = {
                "type": mimetypes.guess_type(path.name)[0] or "application/octet-stream",
                "body": base64.b64encode(path.read_bytes()).decode(),
            }
    # Use the actual approved results template for all page chrome and empty/expired states.
    shell = TEMPLATES.env.get_template("results.html").render(
        settings=settings, title="__AM_LABEL__", parameters={"query": "__AM_LABEL__"},
        items=[], record={"id": "__AM_SLUG__"}, message="__AM_MESSAGE__", fixture=False, expired=False,
    )
    target = ROOT / "dist/runtime"
    target.mkdir(parents=True, exist_ok=True)
    (target / "assets.json").write_text(json.dumps({"assets": assets, "resultsShell": shell}, separators=(",", ":")))
    print(f"Compiled approved templates and {len(assets)} assets")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--privacy-output", metavar="PATH",
        help="write only the current /privacy response as a Worker asset JSON object",
    )
    build(privacy_output=parser.parse_args().privacy_output)
