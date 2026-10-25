# T02f author evidence

Status: RED observed; awaiting coordinator checkpoint before implementation.

## RED

- Candidate HEAD at RED: `996acc3` (task assignment candidate: `9918be0`); prerequisites accepted per task card: common `37d441f`, operations `c8056b8`, tools `dcdcf76`, exchange `46aad13`, examples `ba1c5e8`.
- Added `runtime/contracts-tests/v4-export.test.ts` for explicit-directory inventory and schema parity, metadata/rule collection, determinism, read-only check behavior, stale/missing artifacts, strict CLI arguments, barrel exports, and requested package/typecheck entries.
- Command: `sh scripts/runtime-npm.sh run test:contracts -- v4-export` from the worktree root.
- Result: exit 1; Vitest ran 7 tests, 6 failed and 1 passed. The export invocations reported Node v24.19.0 `MODULE_NOT_FOUND` for `runtime/scripts/export-v4-contracts.ts`; barrel import also failed because `index.ts` was absent; package-script assertion observed the requested scripts were absent. The unknown-argument test passed only because the missing exporter exits nonzero.
- No exporter, barrel, package/config changes, or default/generated artifacts were created before RED. No network/install/provider activity or commits were performed.

Next: coordinator checkpoint of the RED test and evidence; then implement the exact T02f exporter and barrel.
