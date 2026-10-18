# Final deployment checkpoint reproduction

## Receipt and source checkpoint

[`worker-deployment-evidence.json`](../worker-deployment-evidence.json) records deployment success (HTTP 200) for Worker bundle SHA-256 `cf1f97b536a680e238749fbf03d0ea0c9b0d51e249c19524183b5bd937e1eff9`. Its checkpoint archive is [`dist/runtime/releases/3db3f87fcec5bedd1ba33faebfd6baf7ab3b83ab3fa0cd8a781aca21955c3c48.zip`](../../dist/runtime/releases/3db3f87fcec5bedd1ba33faebfd6baf7ab3b83ab3fa0cd8a781aca21955c3c48.zip), SHA-256 `34e15d7987d3304bc00e89a910a63a4f8b08db6e1c16ca2927f67ba70e6c09b9`. The archive's `RELEASE_INPUTS.json` exactly matches the 136-path receipt map, and the observed archive hash matches the receipt.

Compared the 134 non-build-output paths against Git commit `1eeb7e76ea275a6731eb975e3c4fd52a4090eaae`. Every path was present and matched by SHA-256. The two generated build outputs are `dist/runtime/assets.json` and `dist/runtime/worker.mjs`.

## Offline rebuild

Extracted the checkpoint to `/tmp/aislemarker-repro-1eeb7e7.jlUobA`, outside the repository. Restored Python dependencies using `uv sync --offline --frozen --no-dev`, restored Node dependencies using `npm ci --offline --ignore-scripts`, rebuilt assets using `uv run --offline --frozen python scripts/build_worker_assets.py`, and built the Worker with Node `v24.19.0` and the locked esbuild dependency.

| Output | Rebuilt SHA-256 | Receipt SHA-256 | Result |
|---|---|---|---|
| `dist/runtime/assets.json` | `2d7aabaf6d7e8021a2083e54ab56b6d1816abd73a6231eb3591a484856c2c640` | `2d7aabaf6d7e8021a2083e54ab56b6d1816abd73a6231eb3591a484856c2c640` | Match |
| `dist/runtime/worker.mjs` | `cf1f97b536a680e238749fbf03d0ea0c9b0d51e249c19524183b5bd937e1eff9` | `cf1f97b536a680e238749fbf03d0ea0c9b0d51e249c19524183b5bd937e1eff9` | Match |

This was local offline reproduction only. No `.env` files were restored; no provider, deployment, or live catalog calls were made. Reproduction does not establish acceptance by the intended ChatGPT host; host-classifier testing remains separate.

## Development package check

Rebuilt `dist/aislemarker-development.zip` from the committed package metadata. The archive contains 19 files and its embedded manifest parses with exactly five positive and three negative reviewer cases, version `0.2.0`; archive SHA-256 is `d2d82804e730038a7368a3bca8f915dd4da053462c09929701d8a0fce9f1ee7c`. `uv run --offline --frozen --extra dev pytest -q tests/test_package_plugin.py` passed all 15 tests.
