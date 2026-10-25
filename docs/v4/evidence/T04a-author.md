# T04a author verification

## RED

Added D1 tests in `runtime/test/core.test.ts` that directly seed `runtime_provider_requests` with `serpapi` and a second provider name, including `reserved` and `possibly_consumed` states. The tests exercise concurrent daily reservations, month and lifetime limits, per-workspace limits for distinct owners, retention through sweep, and the shared persisted count. A generic no-ASIN storage test covers create, save, read, cache, publish and sweep with draft/batch order and product expiry assertions.

Before source changes, `sh scripts/runtime-npm.sh run test:core` exited 1: 46 tests total, 5 failed and 41 passed. The failures showed that a second concurrent reservation was admitted and that mixed-provider monthly, lifetime, workspace and post-sweep rows did not block reservations. The generic neutral D1 storage case passed against the existing JSON implementation.

Before source changes, `sh scripts/runtime-npm.sh run typecheck:core` exited 1 with TS2558 because `CoreStore` accepted no type argument and TS2345 because neutral products were rejected by `Retrieval<Product>` and the publication `Json` parameter.

## GREEN

`CoreStore` now defaults its generic product parameter to existing `Product`; `Workspace`, `WorkspaceRow`, and `Retrieval` likewise default to `Product`. The minimal `StoredProduct` contract contains `ref` and `expiresAt`. Generic create/read/save/cache/publish/sweep paths share the existing D1 tables and implementation. Sweep retains its original `Object.fromEntries` filtering behavior while requiring only the generic expiry field.

`CoreStore.reserve` keeps the existing positional arguments and appends `provider = 'serpapi'`. It validates the provider against the lowercase bounded key syntax before SQL and binds that value. Daily, monthly, workspace and lifetime predicates count all provider rows, without filtering state or rewriting historical rows.

Final checks, each run from the repository root:

```text
sh scripts/runtime-npm.sh run test:core
sh scripts/runtime-npm.sh run typecheck:core
sh scripts/runtime-npm.sh run typecheck:worker
sh scripts/runtime-npm.sh run contracts:typecheck
```

Observed exits 0: core tests 1 file/47 passed; core, Worker and contracts typechecks completed with no diagnostics. The tests now call the added provider argument directly and instantiate `CoreStore<NeutralStoredProduct>` without casts to `Product`. Existing v3 callers use the default SerpApi provider. No migration, production engine change, network call, dependency install or commit was made. This candidate is submitted for independent review, not self-acceptance.
