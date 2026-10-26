# T04e bounded search repair acceptance

Current verdict: **ACCEPT bounded search service** candidate `404dc607cc2ed95a94ca407891bb207eab8cda16`. Root/Luna repair authors as recorded; resumed independent Sol verifier. Prior rejected candidate and counterexamples retained below. This unlocks later local operations integration, **not full T04, Worker wiring, access cutover, state evidence-current evaluation, publication HTTP or deployment**.

## Stage1 — repair compliance

Exact source review confirms effective min(configTTL,descriptorTTL) participates in page-cache fingerprint. Native normalization rejectedCount persists per page, aggregates through pages/cache hits/partial outcomes and becomes explicit fixed local coverage. Final coverage bounds preserve all substantive rows, removing only the exact synthetic query-summary row and then synthetic sort-summary row as needed. The new maximum case retains20 required constraint rows, normalization and offer_limit counts, category and delivery within30 rows.

Global EngineFault now carries a copied per-request Usage. After a confirmed workspace CAS, completion failures become outcome_unknown; best-effort failure persistence cannot mask the original closed error/usage. Failed stored operations replay with current attempted0/replayedtrue. This closes the previously noted wire-accounting API obligation without claiming the future wire mapper already exists.

## Stage2 — independent actual-D1 recheck

Fresh standalone Miniflare actual-D1 probe passed **10 assertions / 4 exactly counted injected fetches**:

- Original TTL counterexample: after60s-policy cache and clock+2s, new1s-policy/max0 request gives structured error, no product/cache hit/new fetch, workspace version unchanged1. Explicit paid refresh produces new1s deadline without renewing original response's old60s deadline.
- Original mismatched-currency row is still safely omitted, now with normalization excluded_count1/unknown_count0. A new correlation ID/max0 cache replay retains the exact omission count with no additional fetch.
- Injected final finish failure after a paid call and successful workspace CAS produces outcome_unknown with attempted1/confirmed1. Persisted workspace version1 proves commit; best-effort failed-operation row retains attempted1.
- Mutating returned error.usage cannot change persisted failure usage. Repeating the same request returns outcome_unknown with attempted0/replayedtrue and no new fetch.

No remaining blocking finding identified in the submitted repair. Retained previous independent20 engine assertions and18 encoded-broker forms cover unchanged strict/broad eligibility, prior-offer exclusion, two-search append, scopes, idempotency, CAS, byte bounds and input secrecy. No unrelated tests rerun for these unchanged surfaces.

## Fresh integrated checks

At HEAD/candidate404dc60, root `/home/director/worktrees/aislemarker-v4`:

- `sh scripts/runtime-npm.sh run test:core`: exit0; **3files / 78tests**, including20engine and11broker. Full core run chosen once because failure handling around CAS changed.
- `sh scripts/runtime-npm.sh run typecheck:core`: exit0.
- `sh scripts/runtime-npm.sh run typecheck:worker`: exit0.
- Existing Node24 CommonJS standalone in-memory-bundled actual D1 repair probe: exit0; **10 asserted decisions**,4 exactly counted mock transport dispatches.
- `git diff --check 404dc60^ 404dc60`: exit0.

Source SHA256 engine `3121af1d7731d6b8b7776cb118c58c90e0baa8d770575560ab9664daa7c8d069`; engine test `187db13359e1bb3c6f322cb7a43c9596c077cc3b230b1f27f9e326cce8b11438`.

Accepted306-contract/97-v3Worker evidence reused; no replay of unaffected suites. Only this report edited; no source/test/config/ledger/audit changes, installs, real providers/external network or deployment. D1 fixture instances disposed in finally. Upcoming local operations tests were not activated or inspected as submitted source by this verification.

---

# T04e combined neutral-search verification

Verdict: **REJECT** engine/encoded-broker candidate `c8bcc3c459fc522943d7c01dbb32abe54c9656f4` (base engine3c4b010). Root authored service; Luna authored adverse tests; resumed independent Sol verifier. No engine consumer accepted. Full T04 remains incomplete; no Worker wiring/edit/state/publish/access-cutover/neutral nested cleanup claimed.

## Stage1 — concrete blockers

### Effective configured TTL missing from page-cache identity

Independent actual-D1 probe: first engine config.ttlMs=60000, one unchanged registered fixture provider, one counted dispatch caches a query at1792886400000. Advance clock2000ms; construct second engine over same DB/registry with config.ttlMs=1000, then same business query/new correlation ID/maxcalls0. Observed success, cacheHits1, attempted0, total fetches still1, and expiry1792886460000 (original60s). Original retrieval plus newly tightened TTL is1792886401000, already before current1792886402000.

Page fingerprint includes descriptor TTL/policies/credentials/criteria but omits effective configured TTL. Consequently source-policy tightening reuses data outside the new policy. Include effective min(config.ttlMs,descriptor.ttlMs) in cache policy identity (or equivalent validated rejection) and recheck fixed original deadlines; do not renew dates. Coordinator acknowledged this is not an intentional nonretroactive policy exception.

### Normalization losses omitted from source coverage

Independent actual-D1 fixture: USD-only registered source returns exactly one native record with currency EUR for a USD query. Normalizer correctly drops it. Engine reports success, zero products, and only query/sponsored coverage rows both unknown_count0/excluded_count0, with no normalization omission count/reason. One actual fetch/charged row observed.

T04e notes permit invalid native rows to drop only with truthful retrieved-normalized-subset coverage. Current implementation silently turns discarded evidence into a clean-looking zero-match source page. Add bounded normalization loss coverage and preserve total<=30, without falsely claiming a provider capability failure for every discarded row. This finding is about missing exclusion evidence/counts, not requiring nonempty matches for success.

## Stage2 — functional/security probes

Independent standalone Miniflare actual-D1 harness bundled submitted classes in memory, applied existing migrations and injected independent counted transport (no authored harness). **20 assertions passed**:

- One GTIN with newest summary rating2, merchant A rating5/SNAPtrue/unsponsored and B rating2/SNAPfalse/sponsored: strict query maps onlyA, broad mapsA+B, with own offer facts.
- Later strict search exposes onlyA while retaining B's valid private observation; no prior-offer resurrection.
- A genuinely different second product search with append keeps exact prior draft ref before new distinct ref.
- Same request replay returns attempted0/replayed and no new call; changed body rejects idempotency_mismatch before dispatch.
- Unsupported EUR scope returns error with empty sources/no new dispatch; stale expected version closes conflict with no new dispatch.
- Raw, percent-encoded and JSON-escaped configured query secret variants reject invalid_input before ledger/fetch; persisted row count unchanged.
- A20-product/12KB-description response exceeds400KB result guard, closes response_too_large after exactly1 counted fetch and preserves workspace version0.

Normal flow counted6 actual injected fetches; bulky case1 additional. Existing16 authored cases separately cover page2 partial/no page3, coalescing, abandoned lease, owner caps, expired cache and offer limit. They all pass in the full final run.

Independent broker.clean corpus passes **18 encoded forms** across ASCII, quote/slash/plus/accent and astral-Unicode secrets: raw, one/two/three URI encoding layers, JSON-quoted and Unicode-escaped variants. A>2MB clean string returns omitted. Source text decoding is bounded3 passes and does not claim arbitrary obfuscation detection.

Deferred API obligation: paid global failures currently throw EngineFault without budget.usage. D1 charge remains conserved, but future wire accounting needs an explicit per-request failure usage channel; owner-wide SQL deltas cannot safely reconstruct it under concurrency. Coordinator notified before T06. This report's current rejection is the two concrete cache/coverage findings above.

## Fresh commands/results

At HEAD/candidatec8bcc3c, worktree root:

- `sh scripts/runtime-npm.sh run test:core`: exit0; **3files/74tests**, including16engine+11broker.
- `sh scripts/runtime-npm.sh run typecheck:core`: exit0.
- `sh scripts/runtime-npm.sh run typecheck:worker`: exit0.
- Existing Node24 CommonJS stdin actual-D1 TTL-policy counterexample: exit0, exact observations above.
- Same actual-D1 multi-query/second-search/idempotency/currency/CAS/secret/bytebound assertion harness: exit0; **20 assertions**.
- Separate actual-D1 native-currency normalization-loss probe: exit0; success0products, coverage counts0 as stated.
- Independent encoded broker clean probe: exit0; **18 forms plus oversized-text bound**.

Reuse accepted integrated306-contract and unchanged97-v3Worker evidence; no unrelated rerun. Prior read-only/ledger/consolidation/helper evidence retained. No source changes between measured candidate and report.

SHA256 engine.ts `440cd8659c36e96ba5d52393f5134fc7cbc939308d1d875fabb398f79c05cb9a`; broker.ts `756f79190bdefd565efd72eecadd80cde6dc930bbdb8e383f0f42535caef3b7b`; engine.test.ts `fb7f478117d936074ca3fc9ad035be4f80e03e3df39786e4485e10671f1f1ac6`; broker.test.ts `7e85ea80191da767c447ead6f4be19bb39ae1249d46a01840faf17f580064306`.

Only this report and the broker report validation addendum edited. No source/tests/config/ledger/audit changes, installs, live providers/external network or deployment. LocalD1 disposed in finally; no full T04/real MCP or public-reader acceptance.
