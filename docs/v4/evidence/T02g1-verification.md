# T02g1 repair acceptance

Current verdict: **ACCEPT bounded G1 schema revision** candidate `14e0c4bbb7ccdcee89b7a82e990016b754d71b4d`. Luna author; resumed independent Sol verifier. G2 may now consume this exact revision. **Integrated T02 remains reopened** until exchange/examples/projections/exports are revised and independently verified. Prior rejection retained below.

## Stage1 — repaired specification review

Offer now enforces its thumbnail/source date relation locally and exports stable `v4.offer.thumbnail-after-source-retrieval` metadata. Product still bounds whole-projection expiry by every included offer thumbnail. Independent original standalone expired-thumbnail probe rejects; a valid later thumbnail accepts; actual exported offer metadata includes the exact date rule. JSON Schema is not claimed to execute cross-date arithmetic.

QueryOutcome exports standard conditionals enforcing empty product_refs implies empty matches, empty matches implies empty product_refs, and error implies empty matches. Exact nonempty ordered equality remains a named runtime relational check. Independent Draft202012Validator/runtime decisions match in **7/7** cases: original error counterexample rejected by both; valid error/empty success accepted; both directions of empty mismatch rejected; valid matched success accepted; duplicate offer refs rejected.

State retains original query criteria/mapping and explicitly unproven evidence_current boolean semantics. Keyed uniqueness runtime rules remain documented; actual fingerprint freshness and cross-pool membership remain G2/engine responsibilities. Old incompatible fixtures/exports were intentionally not accepted or rewritten in this schema-only phase.

## Stage2 — quality/security

No remaining blocker identified in the narrow repair. Nested strict facts, bounded strings/arrays, open neutral identifiers and source lifetime semantics remain intact. The source diff moves local date authority onto the exported offer rather than weakening product containment, and adds only expressible empty-array JSON Schema constraints. No query/SDK input schema change.

## Fresh checks

At HEAD/candidate14e0c4b:

- `sh scripts/runtime-npm.sh run test:contracts -- catalog-filter v4-offer-matches`: exit0; **33 tests/2files, including5G1**.
- `sh scripts/runtime-npm.sh run contracts:typecheck`: successful, no diagnostics.
- `sh scripts/runtime-npm.sh run typecheck:worker`: successful, no diagnostics.
- Existing Node24 direct offer-date invalid/valid + actual exported metadata assertions: exit0.
- Existing Node24 exported query schemas piped to Python Draft202012Validator, comparing expected/runtime/export decisions: exit0; **7/7** cases matched.
- `git diff --check 14e0c4b^ 14e0c4b`: exit0.

SHA256 common.ts `0b6126a3dd81f5e8c4a8c0a4fce98554ae59d99a4c2fedf2b9a0f62e679d7294`; operations.ts `911021018599ffa2215089e4382c74f16e73693609c68271ee9f7f3006c80628`; test `a01f69ad1632bd4ea3316da383fc0f44b300f35f277a3f3f351dc236adffbf7a`.

Only this report edited for G1 re-review. No source/test/config/ledger/audit edits, installs/network/providers/deployment.

---

# T02g1 independent verification

Verdict: **REJECT** bounded contract candidate `a9b20b04c8aef69f563d3c6acaa8250146e0a08b`. Luna author; resumed independent Sol verifier. Integrated T02 remains reopened; G2 consumers must wait for repaired G1 acceptance.

## Stage 1 — specification findings

1. **Standard-expressible empty-match export constraint omitted.** An error outcome with product_refs=[] but matches=[{product_ref:'product_test_001',offer_refs:['offer_test_0001']}] is rejected by runtime queryOutcome but accepted by actual Python Draft202012Validator against z.toJSONSchema(queryOutcome). Existing error conditional constrains product_refs maxItems0 but not matches. Empty successful refs likewise imply empty matches in runtime; the zero-length implication is expressible with JSON Schema conditionals and should be exported. General ordered cross-array equality correctly remains named runtime metadata; the expressible empty/error parts should not disappear into metadata.

2. **Standalone offer does not enforce its own thumbnail/source date rule.** Independent offer.safeParse accepts facts.thumbnail.expires_at='2025-12-31T23:59:59Z' with source.retrieved_at='2026-01-01T00:00:00Z'. The enclosing product rejects this, but offer itself has no refine/metadata for the new own-field date rule. The card says an offer fact thumbnail must expire after its source retrieval, and offer is a separately exported runtime/schema artifact. Localize that cross-date rule and named executable metadata to offer; retain product's whole-projection expiry containment. No standard JSON Schema cross-date arithmetic is requested.

The product-level new thumbnail containment works in focused tests. Safe strict listingFacts, nullable fields, numeric/text bounds, per-merchant conflicting ratings, match bounds/uniqueness/runtime order and saved state uniqueness otherwise align. Saved evidence_current declaration accurately says schema shape alone does not prove fingerprints; actual current-evidence semantics remain engine/state work. Cross-pool offer membership is properly reserved for G2 exchange, not falsely certified here.

## Stage 2 — quality/security

No additional blocker identified. listingFacts reuses the exact previous product-summary safe field schemas; summary semantics unchanged. Query/SDK inputs are unchanged. State can represent stale historical mapping without claiming it current. New constraints have bounded arrays and strict nested shapes. Existing examples/exchange/consolidation/export fixtures are intentionally incompatible until G2; their failures are not demanded as G1 fixes and were not used as rejection evidence.

## Independent checks/results

At review HEAD320d97b:

- `sh scripts/runtime-npm.sh run test:contracts -- catalog-filter v4-offer-matches`: exit0; **32 tests/2files**, including **5 G1 tests**.
- `sh scripts/runtime-npm.sh run contracts:typecheck`: exit0; Worker typecheck exit0.
- Core typecheck exit1 solely intentional missing catalog-engine module/RED-test consequences; no G1 diagnostic.
- Node24 runtime error-outcome probe piped into Python Draft202012Validator: exit0; runtime false / JSON Schema true for the counterexample above.
- Independent actual JSON Schema/runtime corpus: **5/5 matching decisions** for valid listing, missing required rating, URL-bearing title, duplicate offer refs and empty offer refs. This confirms those expressible constraints survive export, but does not close finding1.
- Standalone Node24 offer-date counterexample: exit0; accepted=true as stated.
- `git diff --check a9b20b0^ a9b20b0`: exit0.

SHA256 common.ts `ab37e1666606cea57bd1fcb954c08208f8a44d8049643fbf06ffc19101385b2e`; operations.ts `352b252f235115c79fb6dee374c916b950af0d70e17d4b8fa8af3dfae159d277`; new test `467792772b01e154f9e2500beeb3a2eb89be050cf021495dc2c3a9772a79fe28`.

Only this report edited for G1. No source/test/config/ledger/audit edits, installs, providers/network or deployment.
