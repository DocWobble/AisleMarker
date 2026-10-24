# T00 offline baseline report

Status: submitted for independent Sol acceptance. No provider calls, deployment, or merchant visits were made.

## Source identity

- Candidate: `95864edd261b68bea878fc171df1c581a1bd45e8` (`feat/provider-neutral-v4`)
- Initial worktree status: branch tracks `origin/feat/provider-neutral-v4`; only `?? runtime/node_modules` was reported (the provided ignored dependency symlink).
- Node: `v20.19.4`; npm: `11.13.0`.
- SHA-256 `runtime/package-lock.json`: `6c8f0fcb037f96d89ea12784bbc4c85215f44eb969ea556ab88739425053b7d9`.
- SHA-256 tracked deployed build `dist/runtime/worker.mjs`: `5b4a2b9d1258818d360360f983c9d3861b51234168ce67732c73f736ab6c0356`.
- SHA-256 migrations: `runtime/migrations/0001_runtime_core.sql` `86902995d35fe59aad7d19a8956f07c23f5b9b3de40398fd632dfe97760af857`; `0002_worker_adapter.sql` `153c67c245bca37ecee85f4341a75f5f14d1894aebc89ff13fdfc8305ad8c7ca`; `0003_workspace_budget.sql` `4223842376e7b7857df08f4e677354b9490eff358b0544f4b14e5be2884d3a53`; `0004_site_metrics.sql` `47b68bea99159929d0432b8b0f78e4b35d8db23618f8e2332d20f2e264723322`.

## Sequential checks

| Command | Result | Count/summary | Next unfinished command |
|---|---|---|---|
| `npm run contracts:typecheck` | PASS (exit 0) | `tsc -p tsconfig.contracts.json` completed with no diagnostics. | `npm run test:contracts` |
| `npm run test:contracts` | PASS (exit 0) | Vitest: 1 file passed; 67 tests passed. | `npm run contracts:check` |
| `npm run contracts:check` | FAIL (exit 1; unexpected, stopped per card) | `node scripts/export-contracts.ts --check` failed in Node `v20.19.4` with `ERR_UNKNOWN_FILE_EXTENSION` for `scripts/export-contracts.ts`; no generated or source files were changed. | Stopped; next unrun command was `npm run typecheck:core`. |

