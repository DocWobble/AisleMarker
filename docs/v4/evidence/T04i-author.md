# T04i author implementation evidence

Added an opt-in synchronous product-pruning callback to generic `CoreStore.sweep` and the private catalog evidence pruning helper.

- `sweep(now)` retains its previous behavior. `sweep(now, callback)` invokes the callback only for products whose parent expiry is greater than `now`.
- An unchanged reference is a no-op; a replacement saves the workspace through the existing compare-and-swap even when the product count stays constant. A `null` result removes the product and prunes draft/batch refs. Callback exceptions propagate before that workspace is saved. Existing conflict handling, SQL paging, cache/snapshot/operation cleanup and reservation/lease retention remain in place.
- `pruneCatalogEvidence` returns `null` for an expired parent, the same reference when all observations remain live, or a shallow product copy with only observations whose original expiry is strictly greater than `now`. It does not mutate observations or rebuild public data.
- No Worker cron consumer or routing was added.

Validation performed with Node 24 through `sh scripts/runtime-npm.sh`:

- RED: focused retention test failed because `core/catalog-retention` did not yet exist.
- GREEN: `run test:core -- catalog-retention.test.ts` passed all 5 actual-D1 tests.
- `run typecheck:core`, `run typecheck:worker`, and `git diff --check` passed.

No provider network calls were made. Files changed for this task: `runtime/src/core/store.ts`, `runtime/src/core/catalog-retention.ts`, `runtime/test/catalog-retention.test.ts`, `runtime/vitest.core.config.ts` (added the test include while preserving the converter include), and this evidence file.
