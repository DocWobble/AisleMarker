# T04a independent verification

Verdict: **ACCEPT** shared storage/aggregate ledger candidate `1408eceb282f6151cc6b0d79e8daf179adb41c98`. Author Luna; independent resumed Sol verification lead. Full T04 remains incomplete; routing/projection/transport/engine work is not claimed here. T04c's previously WIP-blocked integrated core typecheck is now **revalidated PASS**.

## Stage 1 — specification compliance

Reviewed exact T04a card, source diff, committed RED tests and author evidence. Minimal StoredProduct carries only ref/expiry; Product retains its existing shape through extension. Workspace/WorkspaceRow/Retrieval/CoreStore preserve default Product types and legacy signatures while sharing unchanged JSON/D1 implementation. Neutral generic caller uses no fabricated Product cast. Save/publish CAS behavior, ordering and expiry cleanup are retained.

reserve appends a default-serpapi argument, validates exact bounded lowercase provider-key syntax before SQL and binds it. All daily/monthly/owner(workspace_id)/lifetime predicates now count all provider rows without state exclusions. Historical rows are not rewritten, refunded or deleted by sweep. Owner scope already travels through workspace_id; this storage change does not establish caller ownership or migrate Worker accounting projections.

## Stage 2 — quality/security

No blocking finding identified. Provider ID is never interpolated into SQL; aggregate admission remains one conditional SQLite INSERT statement, preserving atomic competition. The change intentionally constrains old and new providers under one global allowance. Types generalize stored payloads without a parallel engine or schema migration. Public serialization, source deadline selection, runtime query enforcement and full owner authorization remain their separate consumers/gates.

## Independent persisted D1 probes

Used a fresh isolated Miniflare D1 instance, applied existing migration statements, bundled actual CoreStore with esbuild write:false in memory, and invoked it directly. No authored test helper was used. Final probe **20 assertions passed**:

- Seeded SerpApi reserved + another provider possibly_consumed rows;12 simultaneous mixed-provider reservations under daily5/owner3 admitted exactly **3/12**, producing exactly5 persisted rows. Owner-a stayed within3; legacy/reservation states persisted unchanged.
- Sweep at next day preserved all5 ledger rows (no ambiguity refund).
- Omitted provider persisted serpapi. SQL-injection-looking provider, uppercase provider,81-character provider and empty provider each rejected INVALID_INPUT before insertion; count unchanged and workspaces table still usable.
- Independent monthly2 and lifetime2 probes counted legacy/new-source rows across dates and rejected the third request. Owner-a cap2 rejected while owner-b succeeded; actual new_b provider persisted for owner-b.
- A neutral nested-data shape with only ref/expiry/data (no ASIN) persisted through create/save/read/cache/publish. Exact draft/cache/publication order and publication expiry were read back from D1.
- A stale workspace version rejected CONFLICT; sweep removed the exactly-expired product, retained surviving draft/batch ref order and original surviving expiry, and purged expired publication content.

Standalone harness setup encountered four non-product failures before successful assertions: installed Miniflare v5 rejected old constructor shape and then workers lacking config; an ESM stdin harness encountered require-not-defined during runtime setup; raw D1.exec migration comments failed before statements. Corrected using installed convertV4MiniflareOptions, CommonJS stdin and comment-stripped individual migration statements. Each failed harness exited1; no product defect inferred. Corrected baseline harness exited0 with16 assertions; extended final harness exited0 with20 assertions (the latter includes all prior scenarios, not36 independent assertions). Runtime disposed in finally; all source bundling was in memory, no source files written.

## Commands/results

Worktree root `/home/director/worktrees/aislemarker-v4`:

- `sh scripts/runtime-npm.sh run test:core`: exit0; **1 file / 47 tests passed**.
- `sh scripts/runtime-npm.sh run test:worker`: exit0; **9 files / 97 tests passed**.
- `sh scripts/runtime-npm.sh run contracts:typecheck`: exit0.
- `sh scripts/runtime-npm.sh run typecheck:core`: exit0, including catalog.ts and formerly RED generic tests.
- `sh scripts/runtime-npm.sh run typecheck:worker`: exit0.
- Existing Node24 CommonJS stdin direct-D1 probe from runtime/: exit0, **20 persisted assertions / race3of12**; installed Miniflare/esbuild only, no dependency resolution/install.
- `git diff --check 1408ece^ 1408ece`: exit0.

Review started at1408ece; final HEAD `ce5246e57c9066a0aeb2138c23b1ebadc798ba76`. `git diff 1408ece HEAD -- runtime/src/core/model.ts runtime/src/core/store.ts runtime/test/core.test.ts` is empty. Concurrent fixture-inventory document was untouched.

SHA-256:

- core/model.ts: `fa2f73c5cc708148fc9c21b59829031505d18bccfea3db0f7638bf93eea9fd99`
- core/store.ts: `2341fa75ed1b93f0b4c7faa45cb54109fad8753599098439cace47a6074f394f`
- test/core.test.ts: `f16b8e1a204b6f27732fe67fdd4cf8bf52ca3688cf3667d7a2e9ec629095fbe5`

Only this report edited. No source/tests/ledger/audit/migrations, live provider requests, external network calls, installs or deployment performed. Local ephemeral D1 state is verifier test data only.
