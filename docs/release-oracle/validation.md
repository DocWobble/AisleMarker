# Candidate local validation

- Git HEAD: `efa16b4fa1012ed91dbc93e6f2f7d678bbbc6bf0`
- Started: `2026-10-18T10:56:34Z`
- Finished: `2026-10-18T10:57:17Z`
- Scope: local test suites, typechecks, contract freshness, Python tests/lint, and whitespace validation only. `UV_NO_SYNC=1` prevented package sync/install; no live verification, network provider, or deployment command ran.

## Commands and results

- `sh scripts/runtime-npm.sh run test:core` — exit `0`, 2026-10-18T10:56:34Z–2026-10-18T10:56:41Z; tests: 39 passed (39 total); log: `test-core.log`
- `sh scripts/runtime-npm.sh run test:worker` — exit `0`, 2026-10-18T10:56:41Z–2026-10-18T10:56:54Z; tests: 86 passed (86 total); log: `test-worker.log`
- `sh scripts/runtime-npm.sh run test:contracts` — exit `0`, 2026-10-18T10:56:54Z–2026-10-18T10:56:54Z; tests: 67 passed (67 total); log: `test-contracts.log`
- `sh scripts/runtime-npm.sh run typecheck:core` — exit `0`, 2026-10-18T10:56:54Z–2026-10-18T10:56:55Z; log: `typecheck-core.log`
- `sh scripts/runtime-npm.sh run typecheck:worker` — exit `0`, 2026-10-18T10:56:55Z–2026-10-18T10:56:55Z; log: `typecheck-worker.log`
- `sh scripts/runtime-npm.sh run contracts:typecheck` — exit `0`, 2026-10-18T10:56:55Z–2026-10-18T10:56:55Z; log: `contracts-typecheck.log`
- `sh scripts/runtime-npm.sh run contracts:check` — exit `1`, 2026-10-18T10:56:55Z–2026-10-18T10:56:55Z; log: `contracts-check.log`
- `uv run pytest -q` — exit `0`, 2026-10-18T10:56:55Z–2026-10-18T10:57:17Z; tests: 89 passed, 1 skipped, 1 warning; log: `python-pytest.log`
- `uv run ruff check` — exit `0`, 2026-10-18T10:57:17Z–2026-10-18T10:57:17Z; log: `python-ruff.log`
- `git diff --check` — exit `0`, 2026-10-18T10:57:17Z–2026-10-18T10:57:17Z; log: `git-diff-check.log`

## Source hashes and drift

- Hashed files: 77 at start; 77 at end across `runtime/src, src/aislemarker, runtime/test, runtime/worker-tests, runtime/contracts-tests, tests`.
- Source files whose hashes changed during the run:
  - `runtime/src/contracts/common.ts`: `6336c8432a2716e74bb644bbd258af5bd89d8df6b76f5a6d3797780a35885343` → `a06409838d6454e7201003f342a84146ce4899834d52d75f3751a273492e199f`

Full per-file SHA-256 inventories are in `source-hashes-start.txt` and `source-hashes-end.txt`.
