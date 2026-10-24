# T00 independent verification

Verdict: **ACCEPT** for the offline baseline prerequisite. This accepts the reported baseline evidence, not v4 behavior, the provisional T01 design, or a deployed Worker revision.

- Author: Luna `v4_baseline`. Independent verifier and acceptance authority: `sol_verifier` (`gpt-6-sol`).
- Submitted candidate: `25201aec3117743919ebe8bd4aded923ddc1ec9c` on `feat/provider-neutral-v4`; prerequisite planning commit: `86111bb` (P00). Baseline report: `docs/v4/evidence/baseline.md`, SHA-256 `84b6c2f2f04d363a9a97046dadf835a6aa1855eb02847fef4cdbbc16e0e21b0e`.
- Scope diff from `95864ed` to candidate contains only `docs/v4/ACCEPTANCE.md`, `docs/v4/DESIGN.md`, `docs/v4/STATUS.md`, `docs/v4/evidence/baseline.md` and `docs/v4/tasks/T00.md`; no application source, dependency lock, migration or tracked bundle changed. `git diff --check 25201ae^ 25201ae` exited 0. The worktree was clean before this verifier report was written.
- Independently checked SHA-256: `runtime/package-lock.json` `6c8f0fcb037f96d89ea12784bbc4c85215f44eb969ea556ab88739425053b7d9`; `runtime/package.json` `ccc5b6bdce0508078b993ec525fbc30489f7f431c6207e72ecf38e345e8747d1`; `runtime/src/worker/index.ts` `af17c20d51da9868cb80cf0ea9b866f1ca08ecec8d6c06c7619c7818875905ac`; tracked `dist/runtime/worker.mjs` `5b4a2b9d1258818d360360f983c9d3861b51234168ce67732c73f736ab6c0356`. All four migration hashes in the baseline report matched independent `sha256sum` output. These files match the primary checkout at `95864ed` where compared.
- Configuration identity for this offline gate is the unchanged package/lock and migration hashes above. No v4 provider configuration or fixture set exists at T00; no provider-call ledger delta or persisted/HTTP observation was required by this baseline card.

## Independent commands

Run from `/home/director/worktrees/aislemarker-v4`, using the repository Node 24 helper:

| Command | Exit | Observed result |
| --- | ---: | --- |
| `sh scripts/runtime-npm.sh run contracts:check` | 0 | Contract export drift check passed. |
| `sh scripts/runtime-npm.sh run test:core` | 0 | 1 file, 39 tests passed. |
| `sh scripts/runtime-npm.sh run test:worker` | 0 | 9 files, 97 tests passed. |

The author recorded the remaining T00 checks and actual exits in the linked report: contract typecheck and 67 contract tests, core/Worker typechecks, command-reference check under pinned Node 24, and 17 offline Python plugin/package tests passed. The initial Node 20 TypeScript invocation and two command invocation mistakes are recorded as failures and were corrected; they are not counted as product test passes. No real provider dispatch, deployment or merchant visit was part of this verification.

## Tracked bundle mismatch classification

I built temporary bundles from the primary checkout (`95864ed`) and the v4 worktree (`25201ae`) with the same native esbuild binary and package `build` flags, changing only the output file. Primary build SHA-256 was `5b4a2b9d1258818d360360f983c9d3861b51234168ce67732c73f736ab6c0356`, byte-identical to the tracked bundle. V4 worktree build SHA-256 was `19040ba02b6d635bb292d890bdea32ed10bb7f69d98c4a386ff7bb45cb195427`.

Both outputs contain 37,033 lines. Exactly 104 corresponding lines differ; every difference is an esbuild source-path comment for a dependency resolved through the worktree's `runtime/node_modules` symlink. V4 uses `// ../../../aislemarker/runtime/node_modules/…`; primary uses `// node_modules/…`. Replacing only that comment prefix makes the v4 bundle byte-identical to the primary build and tracked bundle. No executable bytes differ in this comparison. This explains the local hash mismatch; it does **not** prove what bytes are currently deployed or accept any future v4 bundle. Before a deployment gate, compare the exact release build and deployed bytes independently.

No T00 blocker remains. T01 remains a separate dependency gate and was not accepted by this report.
