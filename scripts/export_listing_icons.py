#!/usr/bin/env python3
"""Derive square listing icons from the existing AisleMarker wordmark glyph."""

from __future__ import annotations

import hashlib
import re
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "src/aislemarker/web/static/wordmark.svg"
ASSETS = ROOT / "submission/aislemarker/assets"
FFMPEG = "/usr/bin/ffmpeg"


def first_a_paths(svg: str) -> str:
    match = re.search(r'<g fill="#eefff0">(.*?)</g>', svg, re.DOTALL)
    if not match:
        raise ValueError("Existing wordmark white glyph group was not found")
    paths = re.findall(r'<path d="([^"]+)"\s*/>', match.group(1))
    first_glyph = [path for path in paths if (m := re.match(r"M(-?\d+(?:\.\d+)?)", path)) and float(m.group(1)) < 50]
    if not first_glyph or any(float(re.match(r"M(-?\d+(?:\.\d+)?)", path).group(1)) >= 50 for path in first_glyph):
        raise ValueError("Could not isolate the existing first A glyph")
    # A single compound path prevents rasterizer hairlines between adjacent
    # pixel rectangles while preserving the exact source glyph geometry.
    return f'<path d="{" ".join(first_glyph)}"/>'


def make_svg(paths: str) -> str:
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 96 96" role="img" aria-label="AisleMarker">
<rect x="3" y="3" width="90" height="90" rx="12" fill="#04180e" stroke="#e6ffeb" stroke-width="4"/>
<g fill="#eefff0" transform="translate(.55 -13.75) scale(1.3)">
{paths}
</g>
</svg>
'''


def render(svg_path: Path, output: Path, size: int) -> None:
    subprocess.run([
        FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-i", str(svg_path),
        "-vf", f"scale={size}:{size}:flags=lanczos", "-frames:v", "1", str(output),
    ], check=True)
    with Image.open(output) as image:
        if image.format != "PNG" or image.size != (size, size):
            raise ValueError(f"Unexpected raster output {output}: {image.format} {image.size}")
        image.save(output, format="PNG", optimize=True)


def main() -> None:
    if not Path(FFMPEG).is_file():
        raise FileNotFoundError(f"Required SVG renderer not found: {FFMPEG}")
    ASSETS.mkdir(parents=True, exist_ok=True)
    svg = make_svg(first_a_paths(SOURCE.read_text(encoding="utf-8")))
    vector_path = ASSETS / "logo.svg"
    vector_path.write_text(svg, encoding="utf-8")
    with tempfile.TemporaryDirectory(prefix="aislemarker-icons-") as temp:
        temporary_svg = Path(temp) / "logo.svg"
        temporary_svg.write_text(svg, encoding="utf-8")
        render(temporary_svg, ASSETS / "logo.png", 512)
        render(temporary_svg, ASSETS / "composer.png", 64)
    for path, maximum in ((ASSETS / "logo.png", 5 * 1024 * 1024), (ASSETS / "composer.png", 10 * 1024)):
        if path.stat().st_size > maximum:
            raise ValueError(f"{path} exceeds {maximum} bytes")
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        print(f"{path.relative_to(ROOT)}\t{path.stat().st_size} bytes\tsha256:{digest}")


if __name__ == "__main__":
    main()
