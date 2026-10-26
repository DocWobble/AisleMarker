# T04e adverse D1 tests: author evidence

Candidate observed: `3c4b010c1e2e041cbc6a5063bd6aafc39df5d1eb`.

## Scope

Added adverse cases to `runtime/test/catalog-engine.test.ts` using the local D1 test database and injected counted fetches. The small fixture provider borrows the accepted SDK descriptor factory, constrains destinations and API calls to fixed test hosts, advertises `eligibility.snap:eq`, and parses synthetic `{items: NativeCatalogItem[]}` payloads with ratings, sponsorship, signals, and attributes. The six pre-existing engine tests remain in place.

The added cases cover:

- Two merchant offers for one GTIN, with strict minimum-rating/default sponsorship filtering and a broader sponsored-inclusive query; asserts one product, both offer facts, and query-specific offer refs.
- Newer observation for the same merchant/native listing replacing an older high-rating observation before rating filtering.
- Page one retained as partial after page two returns HTTP 500, with exactly two dispatched calls and no page-three dispatch.
- Concurrent identical business queries in separate workspaces coalescing to one provider call while producing distinct workspace product refs.
- An expired abandoned lease remaining unclaimed and producing no provider call.
- Trusted-owner quota shared across workspaces; a different owner succeeds under its own cap while the global cap remains enforced.
- Expired source cache with zero call budget returning no content, renewing no deadline, and making no new call.
- Seventeen same-merchant listings for one physical GTIN retaining sixteen offers and requiring explicit omission coverage.
- Cache-backed explicit refresh preserving the original private batch fingerprints and expiry.
- Raw and URI-encoded registered fixture API secrets in query text, asserting invalid-input rejection before provider ledger/fetch and no persisted history echo.

## Verification

Command: `sh scripts/runtime-npm.sh run test:core -- catalog-engine`

Observed: 1 test file, 16 tests; 14 passed and 2 failed. The seventeenth-listing case retains 16 offers but returns no `offer_limit` coverage row; the required row has local enforcement, `unknown_count: 0`, `excluded_count: 1`, and an omission note naming the count. For both raw and URI-encoded secret variants, the engine returned success, dispatched one fetch, inserted one provider-request ledger row, and persisted history containing the secret; the test requires `invalid_input`, zero calls/ledger rows, and no echo. The other 14 tests passed, including all six existing tests and the remaining adverse cases.

No engine implementation was changed. No external provider/API calls or commits were made.
