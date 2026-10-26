# T04h pure legacy converter author evidence

## Scope

Implemented the pure converter in `runtime/src/core/legacy-workspace.ts` and its focused tests in `runtime/test/legacy-workspace.test.ts`, included explicitly in `runtime/vitest.core.config.ts`. No source-row mutation, provider request, storage call, Access/SQL/registry edit, schema migration, commit, or production import was performed.

The converter validates the bounded outer envelope before projecting data. It reuses the legacy product projection and accepted v4 `normalizeObservation`/`consolidateProduct` path. Search-only products with valid ASINs are mapped to an unmonetized `amazon_us` offer, with original fetched time and an expiry clipped to the source expiry, original admission deadline, and 24-hour source lifetime. Only explicit booleans and numeric facts are retained. Missing availability stays unknown. No query criteria, reviews, GTIN, manufacturer, or model identity are inferred.

Nonempty `details` are dropped as `legacy_provenance_unavailable`. Expired, malformed, invalid-region, or invalid-currency evidence gets an explicit dropped-reference reason and is pruned from draft/batch refs. Batch IDs, order, labels, and creation timestamps are retained when valid; old batch labels become query labels and query matches remain empty. The old active-list value is returned separately and `state.activeList` is null. Converted offers carry a frozen credential-free Amazon US merchant descriptor; generated destinations use only the validated uppercase ASIN. Thumbnail admission first applies the old image URL schema, then pins the exact validated Amazon image hostname and `/images/I/` path policy.

Known broker secrets are cleaned before projection. Secret-bearing stable IDs (workspace ID, active-list ID, product keys/refs, batch IDs/refs, and draft refs) or ASINs fail with the deterministic `legacy_import_invalid` fault. Display labels and warnings are sanitized with the accepted catalog text cleaner, including bare-domain removal. Nested shared objects in otherwise JSON-serializable converted state are counted once per branch, while actual cycles, excessive node/depth counts, and over-1MB input/output are rejected. Byte accounting uses JSON scalar byte lengths, including the five-byte `false` literal.

## RED and GREEN

The original focused run produced **3 failed / 1 passed**. It exposed shared immutable merchant policy objects counted as cycles and two invalid fixtures (a supposed secret ASIN that did not equal its configured secret, and an admission window still within the 24-hour maximum). After correcting these, the focused core run passed 4/4. A second RED run with the added region/currency, bare-domain label, and stable-ID regressions produced **2 failed / 4 passed**: unsupported marketplace/currency were accepted, and credential-bearing stable identifiers were not rejected. The final focused core run passed **6 / 6**.

Final focused command:

```text
sh scripts/runtime-npm.sh run test:core -- legacy-workspace
Test Files 1 passed (1)
Tests 6 passed (6)
```

## Type checks

- `sh scripts/runtime-npm.sh run typecheck:core` — passed.
- `sh scripts/runtime-npm.sh run typecheck:worker` — passed.
- `sh scripts/runtime-npm.sh run contracts:typecheck` — passed after the concurrent provider SDK protocol fixture author supplied the missing `ProviderReply.headers` mock fields. The earlier placement of this test under `contracts-tests` also brought its `broker.ts`/`projection.ts` import graph into the NodeNext contract typecheck, producing extension and dependent type diagnostics; moving it into `runtime/test` removed those newly reached errors.

- `sh scripts/runtime-npm.sh run typecheck:core` — passed.
- `sh scripts/runtime-npm.sh run typecheck:worker` — passed.

The admission bridge remains unimplemented here and must independently verify the original authenticated session/access proof and source version before admitting this pure conversion result.
