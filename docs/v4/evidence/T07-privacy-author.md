# T07 privacy asset author evidence

Used the existing primary-checkout environment with `PYTHONPATH=/home/director/worktrees/aislemarker-v4/src`; FastAPI 0.143.0 and httpx 0.28.1 imported successfully. No dependencies were installed.

Ran:

```text
PYTHONPATH=/home/director/worktrees/aislemarker-v4/src /home/director/aislemarker/.venv/bin/python scripts/build_worker_assets.py --privacy-output runtime/src/worker/privacy.generated.json
```

Observed exit 0 and the generated JSON at the requested path. Its decoded response is the current `/privacy` route, with MIME type `text/html; charset=utf-8`. The text describes anonymous daily totals of active list-page views and validated merchant-link clicks, states that visitor and product identifiers are not stored in those counters, and identifies the merchant as receiving the browser request and website origin after deliberate link following.

Ran the focused CLI regression:

```text
PYTHONPATH=/home/director/worktrees/aislemarker-v4/src /home/director/aislemarker/.venv/bin/python -m pytest -q tests/test_worker_privacy_asset.py
```

Observed exit 0: **1 passed**. The test decodes the explicit output, checks the current privacy wording and MIME type, verifies the output directory contains only the requested JSON, and confirms the existing default `dist/runtime/assets.json` bytes are unchanged. The generator emitted a Starlette deprecation warning about httpx TestClient; no dependency changes were made.

## Coordinator dependency verification

Coordinator independently inspected the generator/canonical-copy diff and reran `PYTHONPATH=/home/director/worktrees/aislemarker-v4/src /home/director/aislemarker/.venv/bin/python -m pytest -q tests/test_worker_privacy_asset.py`: exit0, 1 passed. The explicit privacy-only branch returns before legacy asset collection; default generation remains unchanged. Accepted this bounded generated-asset dependency for HTTP integration; parent combined Sol review still required.
