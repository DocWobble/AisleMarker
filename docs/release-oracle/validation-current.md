# Final local validation and metadata postwave

Postwave checks were run 2026-10-18 15:55:35–15:55:52 UTC against Git HEAD `f7025452525bb825c326ede2555b424c0a9c57b0` (current at capture). They were offline: no provider calls, live verification, or deployment.

## Full validation wave

Previously completed against the same source candidate before the final metadata correction: core 39/39, Worker 96/96, contracts 67/67, Python 97 passed / 1 skipped / 1 warning; all three TypeScript typechecks, `contracts:check`, Node 24 command-reference check, Ruff, and `git diff --check` passed. Logs are in [validation-current](validation-current/). Start/end hashes are recorded there. After that wave, `publish_list` changed only its `destructiveHint` from `true` to `false`, with an explanatory source comment and regenerated contract/command references; its immutable publication appends a snapshot and does not destroy prior data.

## Metadata postwave

- `sh ../scripts/runtime-npm.sh run test:contracts` — exit 0, 67/67 passed. The stale contract assertion was updated to expect `destructiveHint: false` and renamed to describe immutable publication.
- `sh ../scripts/runtime-npm.sh run contracts:check` — exit 0.
- `sh ../scripts/runtime-npm.sh exec -- vitest run --config vitest.worker.config.ts worker-tests/integration.test.ts worker-tests/oauth-oracle.test.ts` — exit 0, 33/33 passed.
- Node 24 `runtime/scripts/export-command-reference.ts --check` — exit 0.

Exact postwave logs: [contracts](validation-current/postwave-contracts-tests.log), [generated contract check](validation-current/postwave-contracts-check.log), [Worker integration and OAuth tests](validation-current/postwave-worker-schema-oauth.log), and [command reference](validation-current/postwave-command-reference-check.log). Current focused hashes (including source, generated contracts, Worker bundle and asset index) are in [postwave start](validation-current/postwave-target-hashes-start.txt) and [postwave end](validation-current/postwave-target-hashes-end.txt). The only source change in this final postwave was the test expectation/name; production and generated contract hashes matched across the focused start/end snapshots.
