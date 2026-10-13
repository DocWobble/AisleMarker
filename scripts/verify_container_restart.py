"""Local fixture Docker proof; never visits an Amazon URL."""

import json
import subprocess
import time
from pathlib import Path

import httpx


def ready(client):
    for _ in range(50):
        try:
            if client.get("http://127.0.0.1:8880/healthz").status_code == 200:
                return
        except httpx.HTTPError:
            pass
        time.sleep(0.1)
    raise RuntimeError("Container not ready")


def metrics():
    return json.loads(
        subprocess.run(
            ["docker", "exec", "aislemarker-validation", "/app/.venv/bin/aislemarker", "metrics"],
            capture_output=True,
            text=True,
            check=True,
        ).stdout
    )


if __name__ == "__main__":
    with httpx.Client(timeout=10) as client:
        ready(client)
        result = client.post("http://127.0.0.1:8880/api/search", json={"query": "USB-C dock"}).json()
        assert result["data_mode"] == "fixture" and result["status"] == "success"
        assert client.get(result["results_url"]).status_code == 200
        before = metrics()
        subprocess.run(["docker", "restart", "aislemarker-validation"], capture_output=True, check=True)
        ready(client)
        page = client.get(result["results_url"])
        assert page.status_code == 200 and "B000000001" in page.text
        after = metrics()
        count = before["events"]["provider_search_completed"]
        assert after["events"]["provider_search_completed"] == count
        evidence = {
            "runtime": "Docker; UID10001; persistent SQLite volume",
            "data_mode": "fixture",
            "search_id": result["search_id"],
            "permalink_survived_process_restart": True,
            "provider_searches_before": count,
            "provider_searches_after": count,
            "page_status_after": 200,
            "image_id": subprocess.run(
                ["docker", "image", "inspect", "aislemarker:0.1.0", "--format", "{{.Id}}"],
                capture_output=True,
                text=True,
                check=True,
            ).stdout.strip(),
        }
        Path("docs/docker-restart-evidence.json").write_text(json.dumps(evidence, indent=2) + "\n")
        print(json.dumps(evidence))
