# T02a author evidence

Status: T02a implementation submitted for independent Sol review; focused tests and contracts typecheck pass.

## RED

- Candidate: `ad1216e80fade67bb1b1b74aa28112a68c11286d`.
- Added the new focused test file importing `../src/contracts/v4/common.ts` before that module existed.
- Command: `sh scripts/runtime-npm.sh run test:contracts -- v4-common` (from repository root).
- Result: exit 1; Vitest reported one failed suite, zero tests, `Cannot find module '../src/contracts/v4/common.ts'` imported from `contracts-tests/v4-common.test.ts`.
- No providers, network, package installation, deployment, or v3 edits.

## Structural-schema RED

- After authoring positive/negative neutral-contract cases, a minimal strict-object schema surface was added to let behavior assertions execute.
- Command: `sh scripts/runtime-npm.sh run test:contracts -- v4-common`.
- Result: exit 1; 6 tests failed and 3 passed. Failures exposed missing key syntax, identity-basis refinement, source/freshness/thumbnail deadline containment, duplicate-signal/listing rejection, interval ordering/24-hour limits, and publication host/expiry rules. This is an intermediate RED checkpoint; implementation is in progress.

## Full-bound RED

- Expanded the tests before adding validation for exact provider/currency/country syntax, identity basis and GTIN format, per-field freshness, all product/offer collection limits, freshness/source interval deadlines, duplicate keys/listings, thumbnail URL restrictions, publication host and TTL, and JSON Schema generation.
- Re-ran `sh scripts/runtime-npm.sh run test:contracts -- v4-common`.
- Result: exit 1; 7 tests failed and 3 passed. First failing assertions in each group confirmed permissive key syntax, identity basis, deadline containment, duplicate signals/listings, currency format, interval ordering, and foreign publication host acceptance. Other limits in each group are exercised by the authored assertions.

## GREEN focused tests and typecheck attempt

- Command: `sh scripts/runtime-npm.sh run test:contracts -- v4-common`.
- Result: exit 0; 1 test file and 10 tests passed, including strict fields, exact bounds, URLs, freshness, identity, deadlines, publication and JSON Schema export.
- Command: `sh scripts/runtime-npm.sh run contracts:typecheck`.
- Result: exit 1 with `contracts-tests/provider-identity.test.ts(2,50): error TS2307: Cannot find module '../src/providers/identity.ts' or its corresponding type declarations.` This file is outside T02a writable scope; no T02b work was changed.

## Retailer-domain text RED

- Amended T02a requires provider-neutral safe text, so the suite now tests bare retailer-domain path text in a product title and bare retailer-domain query text in a signal value and merchant native ID.
- Command: `sh scripts/runtime-npm.sh run test:contracts -- v4-common`.
- Result: exit 1; 3 targeted tests failed (`homedepot.com/p/...` title, `shop.example.org?item=...` signal value, and native ID), while the other 10 passed. The current v4 import still reuses the Amazon-shaped v3 text helper.

Next: replace v4 text with the specified neutral validator, rerun focused tests, then rerun typecheck after the external missing identity module is resolved.


## Neutral text GREEN

- Added RED assertions for bare retailer URL syntax in product title, provider signal value, merchant native ID, fault message, and workspace label. A single run showed all five tests failing against the inherited legacy text validator.
- Implemented local v4 text validation and applied it only to fault.message and workspace.label via legacy safeExtend; retained legacy workspace interval checks and error code/retry shape.
- An initial focused run exposed duplicate named exports, then the corrected run exposed an overly broad domain regex that rejected dotted provider identity values. Both issues were corrected in the authorized files.
- Final command: `sh scripts/runtime-npm.sh run test:contracts -- v4-common`.
- Result: exit 0; 1 file and 16 tests passed.
- `contracts:typecheck` remains unverified after these final edits because its last run failed on missing `runtime/src/providers/identity.ts` imported by out-of-scope `runtime/contracts-tests/provider-identity.test.ts`.

## Amended-scope verification

- The coordinator added fault-message and workspace-label coverage. The three provider-facing text REDs and these two additional RED cases were observed: 5 tests failed, 10 passed under the legacy validator.
- Implemented v4-local neutral text filtering and applied it to title/description/attributes/reviews/signals/offer native IDs, fault messages, workspace labels, and other schema fields using the same v4 text helper. The v4 fault and workspace use legacy `safeExtend`, retaining the legacy enum/shape and workspace lifetime rule.
- Focused tests initially caught an overly broad dotted-domain match against canonical ID `pump.model-1`; it was narrowed. A subsequent URL-structure regression showed `URL.port` normalizes explicit default `:443`; the regex was tightened to reject ports structurally while allowing generic DNS and bracketed IPv6 hosts.
- Latest command: `sh scripts/runtime-npm.sh run test:contracts -- v4-common`. Result: exit 0; 1 file and 16 tests passed.
- Latest contracts typecheck attempt: `sh scripts/runtime-npm.sh run contracts:typecheck`; exit 1 only at out-of-scope `contracts-tests/provider-identity.test.ts(91,12)` with TS7053 (`"authority" | "model"` indexing `CanonicalIdentity`; `authority` missing). Earlier the same concurrent task first produced TS2307 for its missing identity module. No T03a files were changed.

## Final typecheck

- After the T03a owner resolved its test typing issue, reran `sh scripts/runtime-npm.sh run contracts:typecheck` from the worktree root.
- Result: exit 0; `tsc -p tsconfig.contracts.json` completed without diagnostics.
- The preceding failed check is retained above as an observed cross-task type error; no T03a files were edited for this task.

Submitted for independent Sol review; no self-acceptance or commit/push was performed.
