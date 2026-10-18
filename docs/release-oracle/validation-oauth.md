# Final local candidate validation

- Git HEAD: `efa16b4fa1012ed91dbc93e6f2f7d678bbbc6bf0`
- Started: `2026-10-18T11:03:51Z`; finished: `2026-10-18T11:04:36Z`.
- Scope: local tests, typechecks, generated contract and command-reference checks, production dependency audit, Python tests/lint, and whitespace validation. Python ran with `UV_NO_SYNC=1`; no package synchronization, provider calls, live verification, browser, or deployment command ran.

## Commands and results

- `sh scripts/runtime-npm.sh run test:core` — exit `0`; 39/39 passed; [log](validation-oauth/test-core.log).
- `sh scripts/runtime-npm.sh run test:worker` — exit `0`; 91/91 passed; [log](validation-oauth/test-worker.log).
- `sh scripts/runtime-npm.sh run test:contracts` — exit `0`; 67/67 passed; [log](validation-oauth/test-contracts.log).
- `sh scripts/runtime-npm.sh run typecheck:core` — exit `0`; [log](validation-oauth/typecheck-core.log).
- `sh scripts/runtime-npm.sh run typecheck:worker` — exit `0`; [log](validation-oauth/typecheck-worker.log).
- `sh scripts/runtime-npm.sh run contracts:typecheck` — exit `0`; [log](validation-oauth/contracts-typecheck.log).
- `sh scripts/runtime-npm.sh run contracts:check` — exit `0`; [log](validation-oauth/contracts-check.log).
- Node 24 `runtime/scripts/export-command-reference.ts --check` — exit `0`; [log](validation-oauth/command-reference-check.log).
- `sh scripts/runtime-npm.sh audit --omit=dev` — exit `0`; zero vulnerabilities reported; [log](validation-oauth/npm-audit.log).
- `UV_NO_SYNC=1 uv run pytest -q` — exit `0`; 89 passed, 1 skipped, 1 warning; [log](validation-oauth/python-pytest.log).
- `UV_NO_SYNC=1 uv run ruff check` — exit `0`; [log](validation-oauth/python-ruff.log).
- `git diff --check` — exit `0`; [log](validation-oauth/git-diff-check.log).

SHA-256 inventories include 115 files across runtime source, runtime test/export scripts, and Python source/tests. No hash changes were observed between the start and end inventories: [start](validation-oauth/source-hashes-start.txt), [end](validation-oauth/source-hashes-end.txt).
