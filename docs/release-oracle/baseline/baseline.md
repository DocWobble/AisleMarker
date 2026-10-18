# Offline baseline

- Git HEAD: `efa16b4fa1012ed91dbc93e6f2f7d678bbbc6bf0`
- Started: `2026-10-18T10:46:35Z`
- Finished: `2026-10-18T10:47:16Z`
- Offline safeguards: no live verification or deployment scripts were run; Vitest Miniflare configs route outbound traffic to HTTP 599. Python used `UV_NO_SYNC=1` to prevent package installation.
- Config review: core and Worker suites run in Miniflare with outbound traffic redirected to a local HTTP 599 response; tests use `TEST_FIXTURE` credentials and injected fetch responders. Contract tests use the local Node environment. The wrapper is not executable, so each requested npm script was invoked through `sh scripts/runtime-npm.sh` (the direct first invocation stopped with permission denied before any test ran).

## Commands and results

- `sh scripts/runtime-npm.sh run test:core` — exit `1`, `2026-10-18T10:46:35Z` to `2026-10-18T10:46:42Z`, tests: 37 passed, 1 failed (38 total); log: `runtime-test-core.log`
- `sh scripts/runtime-npm.sh run test:worker` — exit `0`, `2026-10-18T10:46:42Z` to `2026-10-18T10:46:53Z`, tests: 66 passed (2 test files); log: `runtime-test-worker.log`
- `sh scripts/runtime-npm.sh run test:contracts` — exit `0`, `2026-10-18T10:46:53Z` to `2026-10-18T10:46:54Z`, tests: 67 passed (1 test file); log: `runtime-test-contracts.log`
- `sh scripts/runtime-npm.sh run typecheck:core` — exit `0`, `2026-10-18T10:46:54Z` to `2026-10-18T10:46:54Z`, tests: n/a; log: `runtime-typecheck-core.log`
- `sh scripts/runtime-npm.sh run typecheck:worker` — exit `0`, `2026-10-18T10:46:54Z` to `2026-10-18T10:46:54Z`, tests: n/a; log: `runtime-typecheck-worker.log`
- `sh scripts/runtime-npm.sh run contracts:typecheck` — exit `0`, `2026-10-18T10:46:54Z` to `2026-10-18T10:46:54Z`, tests: n/a; log: `runtime-contracts-typecheck.log`
- `sh scripts/runtime-npm.sh run contracts:check` — exit `1`, `2026-10-18T10:46:54Z` to `2026-10-18T10:46:55Z`, tests: n/a; log: `runtime-contracts-check.log`
- `uv run pytest -q` — exit `0`, `2026-10-18T10:46:55Z` to `2026-10-18T10:47:16Z`, tests: 89 passed, 1 skipped; log: `python-pytest.log`
- `uv run ruff check` — exit `0`, `2026-10-18T10:47:16Z` to `2026-10-18T10:47:16Z`, tests: n/a; log: `python-ruff.log`

## Source drift and SHA-256 inventory

- `runtime/src` file count: 17 at start and 17 at end.
- `runtime/src` changes detected across the full run (exact change times were not captured):
  - `runtime/src/contracts/tools.ts`: `6369cb17e4f591e7b83122109b936fadd9429d35eb64b6fb4b6c8122bc6fba1a` -> `5a25349d7cdaa2d0cd2d6fc04c64c66f6c461aab60772e190f22e8d452a506cb`
  - `runtime/src/core/service.ts`: `76180d533da3916490663db17910b49a5a4f72ba170abb13befe0d2d9f5f52b6` -> `0c87997701dcbf7ee3df5f518efe6bcc49dc2036f88aff89e7ef067fe972bdf1`

All relevant start/end SHA-256 values are in `hashes-start.txt` and `hashes-end.txt` (repository-relative paths).
