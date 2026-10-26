# T04f independent verification

Verdict: **REJECT** submitted candidate `479527d` for three concrete local-operation blockers. Luna authored local service/accounting/tests; root integrated admitted policies and warning/export changes. Resumed independent Sol verifier. Final HEAD0d36234 changes only import-planning docs; implementation diff from479527d empty. No production routing/reader acceptance implied.

## Stage1/2 — findings

1. **Mixed-case opaque refs disappear during pagination.** Sorting uses localeCompare, but cursor eligibility uses codepoint `key > lastKey`. Actual isolated D1 with two schema-valid live refs product_a_0001 and product_B_0001, page_size1: first page returns product_a_0001+cursor; second returns products[]/next_cursor=null. product_B_0001 is never returned. Use one exact ordering consistently for sorting, cursor comparisons and SQL publication phase. This affects the promised complete stable pagination, not just presentation order.

2. **Historical mapping is erased when a current offer disappears.** Seeded one valid product/two offers and an original batch mapping only its first offer with actual fingerprint. Initial read returns original mapping/evidence_current=true. Remove the first offer from the still-live public product, save, then read before original batch deadline: query matches becomes[]/evidence_current=false. The false flag is correct, but original dated mapping is lost. Preserve the original historical mapping (while marking false); G2 state exchange intentionally permits absent/foreign historical refs without asserting current eligibility. Live batch product_refs may be filtered separately.

3. **Builder can mutate the supposedly frozen admitted URL policy before validation.** Actual D1 seeded admittedDestinations with original approved merchant host shop-a.example.test. A buildDestination callback mutates received merchant.destinationPolicy.hosts to ['evil.example.test'] and returns https://evil.example.test/item/stolen. Publisher validates against the mutated policy and persists that destination; publicList exposes it. Original registry policy remains shop-a.example.test. The admitted D1 policy object is not frozen/isolated before the callback. Pass immutable/isolated arguments and validate against an untouched original admitted policy. This is a failure of the promised frozen-policy check, not a claim TypeScript sandboxes arbitrary malicious adapter networking. No URL was visited and no HTTP publication deployed.

No further probe expansion performed after these findings. Source-level review also checked explicit selection/order/CAS/idempotency, original windows/deadlines, zero-call accounting, immutable envelopes, snapshot readers independent of current registry and private/public separation. Existing tests cover those positive paths; acceptance remains blocked by the findings above.

## Fresh measured checks

At479527d implementation bytes:

- `sh scripts/runtime-npm.sh run test:core -- local-workspace catalog-engine`: exit0; **2files/31tests** (11local+20engine).
- `sh scripts/runtime-npm.sh run test:worker -- v4-access`: exit0;10tests (separate T04g finding/report).
- contracts:typecheck, typecheck:core, typecheck:worker via Node24 helper: all exit0.
- `sh scripts/runtime-npm.sh run test:contracts -- v4-common v4-export`: exit0; **2files/40tests**.
- v4:contracts:check and legacy contracts:check: exit0; regenerated warning schemas coherent, v3 unchanged.
- Standalone actual Miniflare D1 probes for pagination, historical missing-offer mapping and policy-mutating builder: each exit0 and observed the exact failures above. Source bundled in memory, seeded normalized/consolidated evidence; no authored test harness reused.
- `git diff --check`: exit0.

Focused local tests independently check searchPage count0 and provider ledger0 for local operation scenarios. The direct probes make no transport request/click; all data is local synthetic fixture state. No whole-project/regression replay beyond affected suites.

SHA256 local-workspace.ts `c9438d399f1a24a9bd925c85e6809b370645c8d5d97370ef51856c736d5c672e`; accounting.ts `a3600761c0e2563e32818cc368f7eb53dd469e2e36b714dd10c245c3b23cd78b`; local-workspace.test.ts `f6d57aa3a8be12cb8e29bbff46aec0b5452181e1e055b26f6a251dc00ab8432c`; common.ts `f6563702ae07745dcba58e8c6ea70d209d539a365040f678703cc6c80f02f6ee`; engine admitted-map addition `691f879a5fc8f13ada95e3c3246d409af632586ded09b0cf8b6341d4ca0ca4b7`.

Only this report and T04g report edited. No source/test/config/ledger/audit writes, commits, installs, paid/real provider calls or deployment. Actual D1 fixtures disposed in finally.


## Repair addendum — 905af10

Current bounded verdict: **ACCEPT** candidate 905af106a5c2e882f4999b880e035be7f8ba1001 for T04f local operations. Original rejection retained above; routing/bridge/import and full T04 remain separate gates.

Stage1: codepoint comparison now consistently orders products, batches and mixed entities, matching cursor >; publication SQL explicitly uses BINARY comparison/order. Historical query matches retain original product/offer refs while missing current facts mark evidence_current false. Stage2: builder receives JSON-isolated merchant and observation values; destination approval uses the untouched admitted merchant policy.

Independent fresh evidence:

- `sh scripts/runtime-npm.sh run test:core -- local-workspace`: exit0, 1 file / **14 tests passed**.
- `sh scripts/runtime-npm.sh run test:worker -- v4-access`: exit0, 1 file / **12 tests passed** (separate access verdict).
- Standalone Node24 CommonJS stdin harness in runtime cwd, installed esbuild write:false plus actual Miniflare D1 and existing SQL migrations: exit0, **8 assertions across all four blockers**. Fixture constructors/normalization helpers extracted in memory from submitted local test; assertions and asynchronous DB wrapper independently authored. No source/test file written.
- Mixed-case refs at page_size1 returned exactly product_B_0001 then product_a_0001.
- Original missing-OFFER case: two-offer product remains live, remove first public offer and persist; read retains exact original historical mapping, evidence_current false. This separately covers offer disappearance rather than only the new missing-product regression.
- Mutate BOTH callback merchant host policy and observation destination to evil.example.test: publication rejects internal_error, actual runtime_lists count0.
- Actual runtime_provider_requests count0; no provider or URL requests.
- `git diff 905af10 -- runtime/src/core/local-workspace.ts runtime/src/worker/access.ts runtime/test/local-workspace.test.ts runtime/worker-tests/v4-access.test.ts`: empty. `git diff --check`: exit0.
- Prior accepted type/contract evidence retained; no fresh typecheck claimed. Disjoint converter/config WIP not reviewed or changed.

SHA256 local-workspace.ts: 6a9d27defac35647e74acca442bd0d2a3a23dd0a0f1a7996ce14024a608bacf8. Only assigned reports edited; no implementation/commits/network/install/deployment.
