import base64
import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_privacy_output_cli_emits_only_current_privacy_response(tmp_path):
    output = tmp_path / "privacy.generated.json"
    default_bundle = ROOT / "dist/runtime/assets.json"
    bundle_before = default_bundle.read_bytes() if default_bundle.exists() else None
    env = os.environ.copy()
    env["PYTHONPATH"] = str(ROOT / "src") + os.pathsep + env.get("PYTHONPATH", "")

    subprocess.run(
        [sys.executable, str(ROOT / "scripts/build_worker_assets.py"), "--privacy-output", str(output)],
        cwd=ROOT,
        env=env,
        check=True,
        capture_output=True,
        text=True,
    )

    asset = json.loads(output.read_text())
    assert asset["type"] == "text/html; charset=utf-8"
    html = base64.b64decode(asset["body"]).decode()
    assert "validated merchant-link clicks" in html
    assert "No visitor or product identifiers are stored in these counters." in html
    assert "The merchant receives your browser request and website origin" in html
    assert "validated Amazon-link clicks" not in html
    assert {path.name for path in tmp_path.iterdir()} == {output.name}
    assert (default_bundle.read_bytes() if default_bundle.exists() else None) == bundle_before
