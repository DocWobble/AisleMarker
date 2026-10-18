# Candidate local validation

- Git HEAD: `efa16b4fa1012ed91dbc93e6f2f7d678bbbc6bf0`
- Validation wave: `2026-10-18T11:02:25Z`–`2026-10-18T11:03:10Z`; OAuth integration rerun: `2026-10-18T11:03:19Z`–`2026-10-18T11:03:27Z`.
- Scope: local tests, typechecks, contract freshness, Python tests/lint, and whitespace validation. `UV_NO_SYNC=1` prevented package synchronization. No live verification, provider, browser, or deployment command ran.

## Commands and results

- `sh scripts/runtime-npm.sh run test:core` — exit `0`; 39/39 tests passed; [log](test-core.log).
- `sh scripts/runtime-npm.sh run test:worker` — exit `0`; 91/91 tests passed; [log](test-worker.log).
- `sh scripts/runtime-npm.sh run test:contracts` — exit `0`; 67/67 tests passed; [log](test-contracts.log).
- `sh scripts/runtime-npm.sh run typecheck:core` — exit `0`; [log](typecheck-core.log).
- `sh scripts/runtime-npm.sh run typecheck:worker` — exit `0`; [log](typecheck-worker.log).
- `sh scripts/runtime-npm.sh run contracts:typecheck` — exit `0`; [log](contracts-typecheck.log).
- `sh scripts/runtime-npm.sh run contracts:check` — exit `1`; stale `docs/runtime-contracts/open_workspace.output.schema.json`; [log](contracts-check.log).
- `UV_NO_SYNC=1 uv run pytest -q` — exit `0`; 89 passed, 1 skipped, 1 warning; [log](python-pytest.log).
- `UV_NO_SYNC=1 uv run ruff check` — exit `0`; [log](python-ruff.log).
- `git diff --check` — exit `0`; [log](git-diff-check.log).
- `bash ../scripts/runtime-npm.sh exec -- vitest run --config vitest.worker.config.ts worker-tests/integration.test.ts` (from `runtime/`) — exit `0`; 29/29 tests passed; [log](integration-oauth.log).

## Source drift

SHA-256 inventories cover 115 files in the selected runtime and Python source/test directories. One source file changed during the main validation wave: `runtime/worker-tests/security-oracle.test.ts`, from `0fe6a1ab7168eb7474f0ed8fdaa89c36b46e61e207ed5573e540eafd4b605fd5` to `85baef05fd1f0c56bcfe3853f933a440f4347d87629ae0ced7247634f6627e85`. Full inventories: [start](source-hashes-start.txt) and [end](source-hashes-end.txt).
