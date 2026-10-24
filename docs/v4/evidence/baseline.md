# T00 offline baseline report

Status: submitted for independent Sol acceptance; all T00 checks and requested offline Python tests have observed outcomes. No provider calls, deployment, or merchant visits were made.

## Source identity

- Initial test candidate: `95864edd261b68bea878fc171df1c581a1bd45e8`; resumed at `628283f` (docs-only changes), branch `feat/provider-neutral-v4`.
- Initial worktree status: branch tracks `origin/feat/provider-neutral-v4`; the provided `runtime/node_modules` symlink was reported untracked; the updated task card identifies it as excluded by Git info/exclude.
- Default shell Node/npm at initial capture: `v20.19.4` / `11.13.0`. Pinned runtime Node verified this continuation: `v24.19.0`.
- SHA-256 `runtime/package-lock.json`: `6c8f0fcb037f96d89ea12784bbc4c85215f44eb969ea556ab88739425053b7d9` (rechecked before build; unchanged).
- SHA-256 `runtime/package.json` at resumed build preflight: `ccc5b6bdce0508078b993ec525fbc30489f7f431c6207e72ecf38e345e8747d1`.
- SHA-256 tracked deployed build `dist/runtime/worker.mjs`: `5b4a2b9d1258818d360360f983c9d3861b51234168ce67732c73f736ab6c0356`.
- SHA-256 migrations: `runtime/migrations/0001_runtime_core.sql` `86902995d35fe59aad7d19a8956f07c23f5b9b3de40398fd632dfe97760af857`; `0002_worker_adapter.sql` `153c67c245bca37ecee85f4341a75f5f14d1894aebc89ff13fdfc8305ad8c7ca`; `0003_workspace_budget.sql` `4223842376e7b7857df08f4e677354b9490eff358b0544f4b14e5be2884d3a53`; `0004_site_metrics.sql` `47b68bea99159929d0432b8b0f78e4b35d8db23618f8e2332d20f2e264723322`.

## Sequential checks

| Command | Result | Count/summary | Next unfinished command |
|---|---|---|---|
| `npm run contracts:typecheck` | PASS (exit 0) | `tsc -p tsconfig.contracts.json` completed with no diagnostics. | `npm run test:contracts` |
| `npm run test:contracts` | PASS (exit 0) | Vitest: 1 file passed; 67 tests passed. | `npm run contracts:check` |
| `npm run contracts:check` (initial default Node 20 attempt) | FAIL (exit 1; environment incompatibility) | `node scripts/export-contracts.ts --check` failed in Node `v20.19.4` with `ERR_UNKNOWN_FILE_EXTENSION` for `scripts/export-contracts.ts`. | Retried below with repository Node 24 helper. |
| `sh scripts/runtime-npm.sh run contracts:check` | PASS (exit 0) | Same contract export check completed without diagnostics using the repository Node 24 helper. | `sh scripts/runtime-npm.sh run typecheck:core` |
| `sh scripts/runtime-npm.sh run typecheck:core` | PASS (exit 0) | `tsc --noEmit -p tsconfig.core.json` completed with no diagnostics. | `sh scripts/runtime-npm.sh run test:core` |
| `sh scripts/runtime-npm.sh run test:core` | PASS (exit 0) | Vitest: 1 file passed; 39 tests passed. | `sh scripts/runtime-npm.sh run typecheck:worker` |
| `sh scripts/runtime-npm.sh run typecheck:worker` | PASS (exit 0) | `tsc --noEmit -p tsconfig.worker.json` completed with no diagnostics. | `sh scripts/runtime-npm.sh run test:worker` |
| `sh scripts/runtime-npm.sh run test:worker` | PASS (exit 0) | Vitest: 9 files passed; 97 tests passed. | Run command-reference check with pinned Node 24 from runtime. |
| `sh scripts/runtime-npm.sh exec -- node scripts/export-command-reference.ts --check` (mis-invoked from worktree root) | FAIL (exit 1; command invocation error) | Wrong cwd made the script resolve at repository root and fail `MODULE_NOT_FOUND`; output showed Node `v26.12.1` after an `npm exec` install warning. Not a product-check result; npm exec used an ephemeral Node package in cache outside this repository. | Run direct pinned Node 24 from `runtime/`. |
| `/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node --version` | PASS (exit 0) | Pinned Node version: `v24.19.0`. | Run command-reference check with pinned Node from runtime. |
| `/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node scripts/export-command-reference.ts --check` (runtime cwd) | PASS (exit 0) | Completed without diagnostics or output using pinned Node 24. | Build using existing esbuild flags to a temporary outfile. |
| Pinned Node invoked on `node_modules/esbuild/bin/esbuild` (initial mistaken build invocation) | FAIL (exit 1; command invocation error) | `esbuild/bin/esbuild` is a native ELF executable, not a JavaScript entrypoint; Node raised `SyntaxError: Invalid or unexpected token`. No build output was created. | Execute the esbuild binary directly. |
| `./node_modules/esbuild/bin/esbuild src/worker/index.ts --bundle --format=esm --platform=browser --target=es2023 --external:cloudflare:* --external:node:* --outfile=/tmp/aislemarker-v4-t00-baseline-worker.mjs` | PASS (exit 0) | Built 1.6 MB temporary bundle in 24 ms. | Compare SHA-256 with tracked deployed bundle. |
| `sha256sum /tmp/aislemarker-v4-t00-baseline-worker.mjs ../dist/runtime/worker.mjs` | PASS (exit 0) | Temporary source build: `19040ba02b6d635bb292d890bdea32ed10bb7f69d98c4a386ff7bb45cb195427`; tracked bundle: `5b4a2b9d1258818d360360f983c9d3861b51234168ce67732c73f736ab6c0356`. Hashes differ. | Remove only temporary output. |
| `rm /tmp/aislemarker-v4-t00-baseline-worker.mjs` | PASS (exit 0) | Removed only the temporary T00 build. | Run offline Python plugin/package tests. |
| `/home/director/aislemarker/.venv/bin/python -m pytest -q tests/test_package_plugin.py tests/test_plugin_contract.py` | PASS (exit 0) | 17 passed in 0.18s, using the existing virtualenv without installing or upgrading packages. | All T00 execution complete; awaiting independent Sol acceptance. |

## Inspection results

- `runtime/package.json` scripts expose offline checks: `contracts:check` runs `node scripts/export-contracts.ts --check`; `contracts:typecheck` runs `tsc -p tsconfig.contracts.json`; `typecheck:core` and `typecheck:worker` run `tsc --noEmit` with their project configs; `test:contracts`, `test:core`, and `test:worker` run Vitest with local configs. `build` bundles `src/worker/index.ts` as ESM for browser/es2023 and externalizes `cloudflare:*` and `node:*`. `contracts:export` writes generated files and was not run.
- Existing Python tests include `tests/test_package_plugin.py` and `tests/test_plugin_contract.py`. The selected package URL checks use `httpx.MockTransport`; contract verification compares local MCP discovery to a checked-in JSON file. These selected tests do not make live URL calls.
- Final evidence-file review: `git diff --check -- docs/v4/evidence/baseline.md` passed; the baseline has no trailing blank EOF. Git status showed only `docs/v4/evidence/baseline.md` modified (besides branch status).
