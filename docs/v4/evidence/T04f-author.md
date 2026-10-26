# T04f author evidence

Implemented the bounded local workspace read, edit, publication, and public-list methods in `runtime/src/core/local-workspace.ts`. The service reads and writes only the accepted CoreStore and seeded catalog records. Its methods do not invoke provider search or transport. Cursor bindings live in the existing private cache; publications persist a versioned immutable envelope with offer-local links and no purchase URLs in the tool response.

Added the optional private admitted merchant descriptor map to `StoredCatalogProduct` without changing consolidation. Added the focused local workspace suite to the core Vitest include and authored D1 tests that seed normalized products and original query fingerprints directly. V4 workspace warnings now accept safe backend prose, while the legacy v3 literal remains unchanged. Local edit/publish inputs are checked against registered secrets before idempotency records are created. Shared accounting reads reservation counts across providers and states; local call counters remain zero and quota values are refreshed on operation replay.

## Observed checks

- RED: `sh scripts/runtime-npm.sh run test:core -- local-workspace.test` failed before any tests ran because `runtime/src/core/local-workspace.ts` did not exist; Vitest reported 0 tests and the module resolution failure.
- GREEN: `sh scripts/runtime-npm.sh run test:core -- local-workspace.test` passed: 1 test file, 7 tests.
- `sh scripts/runtime-npm.sh run typecheck:core` passed.
- `sh scripts/runtime-npm.sh run typecheck:worker` passed.
- `sh scripts/runtime-npm.sh run test:contracts` passed: 15 files, 307 tests.
- `sh scripts/runtime-npm.sh run v4:contracts:check` passed after regenerating the V4 contract artifacts.
- `git diff --check` passed.
- Tests assert zero provider search calls and zero provider request rows across read/edit/publish/public-list operations. No live provider calls were made.

Coverage includes exact expiry behavior without cleanup, saved-query fingerprint freshness, ordered edits and CAS, combined pagination and cursor binding, distinct immutable publication URLs and idempotent replay, mixed merchant links and affiliate handling, private destination rejection, operation-finish failure without duplicate publication, registry-independent snapshot reads, exact public-list expiry, asynchronous deadline crossing, encoded private secrets in inputs, fresh all-provider quota projection on replay, and outputs bound to the original CAS write.
