"""Reproducible archive builder. Checks required public materials before packaging."""

import argparse
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

import httpx


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, default=Path("submission/aislemarker"))
    parser.add_argument("--output", type=Path, default=Path("dist/aislemarker-0.1.0.zip"))
    args = parser.parse_args()
    root = args.source.resolve()
    manifest = json.loads((root / "plugin.json").read_text())
    openai = manifest["extensions"]["com.openai"]
    interface, review = openai["interface"], openai["review"]
    gaps = []
    if not interface.get("developerName") or not manifest.get("author", {}).get("name"):
        gaps.append("verified developer/author identity")
    if len(interface["shortDescription"]) > 30:
        gaps.append("subtitle must be <=30 characters")
    if "countries" not in openai.get("publication", {}):
        gaps.append("explicit country targeting decision")
    for field in ["logo", "composerIcon"]:
        asset = interface.get(field)
        if not asset or not (root / asset).is_file() or not (root / asset).resolve().is_relative_to(root):
            gaps.append(field + " actual contained image file")
    urls = [interface.get(k) for k in ["websiteURL", "supportURL", "privacyPolicyURL", "termsOfServiceURL"]]
    urls.append(review.get("demo_recording_url"))
    urls.append(json.loads((root / "mcp.json").read_text())["mcpServers"]["aislemarker"]["url"])
    for url in urls:
        if not url or not url.startswith("https://"):
            gaps.append("public HTTPS listing/demo/MCP URL")
            continue
        try:
            with (
                httpx.Client(timeout=10, follow_redirects=True) as client,
                client.stream(
                    "GET", url, headers={"Accept": "text/event-stream"} if url.endswith("/mcp") else {}
                ) as response,
            ):
                if response.status_code >= 400:
                    gaps.append("URL inaccessible: " + url)
        except httpx.HTTPError:
            gaps.append("URL live verification failed: " + url)
    cases = review["test_cases"]
    if len(cases["positive"]) != 5 or len(cases["negative"]) != 3:
        gaps.append("five positive and three negative cases")
    if gaps:
        raise SystemExit("Archive not ready: " + "; ".join(gaps))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(args.output, "w", compression=ZIP_DEFLATED) as archive:
        for path in sorted(root.rglob("*")):
            if path.is_file():
                if not path.resolve().is_relative_to(root):
                    raise SystemExit("Package path escapes source directory")
                relative = path.relative_to(root).as_posix()
                if relative == ".app.json" or ".env" in path.name:
                    raise SystemExit("Private binding or secret file forbidden")
                info = ZipInfo("aislemarker/" + relative, date_time=(2026, 1, 1, 0, 0, 0))
                info.compress_type = ZIP_DEFLATED
                info.external_attr = 0o644 << 16
                archive.writestr(info, path.read_bytes())
    print(args.output)


if __name__ == "__main__":
    main()
