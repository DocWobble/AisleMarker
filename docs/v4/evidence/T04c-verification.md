# T04c independent verification

Verdict: **ACCEPT** pure helper candidate `50672e53492b92eb459533935831719071f12eac`. Author coordinator/root; independent resumed Sol verification lead (not author). Prerequisite full T03 accepted84accf3. This accepts only pure consolidation/projection, not full T04 or engine/storage/routing.

## Stage 1 — specification compliance

Reviewed exact T04c card, source, committed RED tests and author evidence. Same canonical identity groups are required after expired/future observations are excluded. Newest evidence wins per source/merchant/native key with deterministic serialized-hash ties. Same listing across sources becomes one displayed offer with source-ID tie breaking while competing valid source observations remain private. Public primary facts come from one newest observation without rating/spec blending. Offer refs hash product ref+merchant/native, remaining stable across source updates and differing across product namespaces.

Only primary fields and displayed offers constrain retrieved_at/expires_at, with workspace and24h bounds; an unused conflicting source does not shorten displayed product lifetime. Private observations never spread into public data; shared public schema actually parses the result. Limits128 inputs/16 listings reject overflow. Public Zod parse clones nested facts; private structuredClone isolates retained evidence.

Independent **17 assertions/probes** passed:

- Reversed inputs produce identical public projection; two listings with competing source yield two offers and three private observations.
- Expiry ignores a discarded old same-listing source expiring10ms after now, while honoring the older included second merchant source; rating is unblended newest primary5.
- Schema parses; public output has no private destination/merchant URL; hostile script-like title remains inert data with URL redacted.
- Repeating at now+1 does not renew deadline; refs stable across rerun and differ when product ref changes.
- Mutating original input after return cannot change public/private snapshots; private identity mutation cannot change public identity; public nested attribute mutation cannot change private evidence.
- Source-ID tie selects source_a deterministically; workspace deadline at now returns null.
- Duplicate same-source/listing observations retain only newest; equal-time conflicting same-source facts give byte-identical full result when input order reverses.

## Stage 2 — quality/security

No blocking finding identified. Bounded parsed-normalized inputs are caller-grouped; helper performs no network/storage/action. Deterministic local hash implementation avoids dragging v3 extensionless model imports into NodeNext contract checks. JSON facts, not private destinations, enter public product parsing. Rendering/escaping, query enforcement, grouping callers and persistence remain separate gates. This helper does not claim arbitrary malformed JS is already normalized; callers must use the accepted normalizer rather than cast provider raw data into its input type.

## Commands/results

Worktree `/home/director/worktrees/aislemarker-v4`; review HEAD `2ec7e5f0b1eb7012e2405c05cecb5bfc2e4f005c`. `git diff 50672e5 HEAD -- runtime/src/core/catalog.ts runtime/contracts-tests/catalog-consolidation.test.ts` is empty, so exact candidate bytes reviewed.

- `sh scripts/runtime-npm.sh run test:contracts -- catalog-consolidation`: exit0; **1 file / 3 tests passed**.
- `sh scripts/runtime-npm.sh run contracts:typecheck`: exit0.
- `sh scripts/runtime-npm.sh run typecheck:worker`: exit0.
- `sh scripts/runtime-npm.sh run typecheck:core`: exit1 solely in concurrent T04a RED `test/core.test.ts`: TS2558 line133 (CoreStore generic not yet implemented), TS2345 line156 (neutral product not v3 Retrieval), TS2345 line161 (neutral typed records not Json). No catalog.ts diagnostic. These failures are the other author's intentional unimplemented persistence tests, not this accepted source dependency.
- Independent existing Node24 direct consolidation assertions: exit0, **15 assertions**; separate same-source newest/hash-tie probe: exit0, **2 probes**.
- `git diff --check 50672e5^ 50672e5`: exit0.

SHA-256:

- core/catalog.ts: `e6b89a87e2fd4f6b5629a2d9211b23b6a160d41c69645e31a268a2c4cce23e7b`
- catalog-consolidation.test.ts: `3fc49d72abadfc2afca7a68852899a501ebfbdd5af34de4abce8eb4e4c13aa9e`

Only this report edited. No source/tests/ledger/audit changes, providers/network calls, installs or deployment. T04a WIP files were read-only and not repaired.
