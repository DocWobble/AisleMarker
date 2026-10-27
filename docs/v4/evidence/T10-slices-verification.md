# T10 independent adapter slice verification

This report records separate adapter verdicts. It does not accept parent T10 registration, configuration, federation, replacement, compiled integration or deployment. No source edits, live API calls or merchant visits were performed. The intentional RED provider-configuration tests were not run or counted as a baseline failure. No full core/Worker suites were run.

## Retailer fixture — REJECT 5e0b0f0

Candidate: `5e0b0f0fc3442ea0d0b8bd19cdd05ccf383dc770`. Reviewed only submitted retailer source/tests/card/author evidence and accepted SDK dependencies; did not inspect the then-unsubmitted Creators WIP.

Observed focused commands, all exit 0:

- `sh scripts/runtime-npm.sh run test:worker -- worker-tests/retailer-adapter.test.ts` — one file, 7 tests passed.
- `sh scripts/runtime-npm.sh run typecheck:worker` — passed.
- `/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node runtime/scripts/freeze-v4-client.ts --check` — 55 frozen files plus archive/discovery/instructions verified.

Two independently reproduced card mismatches prevent slice acceptance:

1. With one valid record and `{inventory:{records:[record],total:50}}` at page 1, absent next_page throws PROVIDER_UNAVAILABLE and discards the valid current page. The card says absent continuation yields nextCursor null and exhausted true only when explicit null/total proves completion. Coordinator confirmed the intended unknown-continuation result is retained valid items, nextCursor null, exhausted false; the current throwing test encodes the wrong interpretation. This is a narrow fixture-protocol rule, not a request for broader fictional API capability.
2. SKU `ftp://localhost/item` and `custom://localhost/item` each pass safeSku and produce an adapter record with a constructed encoded destination. Card requires URL-shaped IDs be rejected before destination construction. Accepted SDK normalization rejects both resulting records to null, so this probe found no public URL leak; the adapter's own input projection boundary still violates its card. HTTP/domain/whitespace examples are already rejected.

Independent Node24 probes otherwise passed exact request URL through approvedUrl, one Bearer-header catalog call, category folded into term, checksum GTIN canonicalization and invalid-checksum scoped fallback, zero/minor-unit USD/EUR conversion, invalid/string/negative/unsafe/nonfinite amount to null, missing currency preserving requested currency with unknown price, unknown stock/sponsored values, foreign image removal through SDK policy, approved unmonetized destination and original one-hour TTL. A first probe used a too-short query ID and stopped in contract parsing; correcting the probe ID produced the observations above. No application failure is inferred from that probe setup error.

Submitted SHA-256:

- runtime/src/providers/retailer-fixture.ts: `7f3a4757d1875569b57315d3d3f1176d832ef410ddf44840ac60c36160799d59`.
- runtime/worker-tests/retailer-adapter.test.ts: `652cc760765bc94d6acae39663ae95b820462de1b0f561e21a880704ee26b9f4`.

Coordinator acknowledged both findings and requested bounded repair. Retailer remains rejected pending the repaired candidate and focused follow-up.

## Creators adapter — ACCEPT 920b70b

Candidate: `920b70b6bddb209aa40aa4f3643ded0e823af2e3`. Reviewed submitted Creators source/tests/card/author evidence, core-config inclusion and relevant accepted broker/normalization/link helpers. This is offline slice acceptance, not real API eligibility/response or full SDK/Worker integration acceptance.

Observed focused commands, all exit 0:

- `sh scripts/runtime-npm.sh run test:core -- test/providers/creators-amazon.test.ts` — one file, 9 tests passed.
- `sh scripts/runtime-npm.sh run typecheck:core` — passed.
- `sh scripts/runtime-npm.sh run typecheck:worker` — passed.
- `/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node runtime/scripts/freeze-v4-client.ts --check` — 55 frozen files plus archive/discovery/instructions verified.

Resolved the card's primary documentation URLs read-only. The NA3.1 token endpoint, JSON client-credentials body and catalog Bearer/marketplace headers match [Amazon's direct HTTP guide](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/get-started/using-curl). Lower-camel request/resource names, stock inclusion and supported native price sorting match [SearchItems documentation](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/api-reference/operations/search-items). Explicit stock type mapping agrees with documented values and example spelling in [OffersV2](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/api-reference/resources/offersV2). These were documentation reads only, not real catalog/auth requests.

Code and focused tests establish one metered context.request auth then one catalog request per requested page; zero requests for invalid config/ZIP/region/currency/required constraint/sort/page/cursor; no global fetch/token cache/retry/details; exact resource/request shape and bounded numeric cursors. Return projection uses documented item fields and retains only one unique explicit BuyBox listing, otherwise a sole listing, otherwise unknown price/availability. It does not mix fields across listings. Any explicit foreign listing currency fails the page. Price zero survives; malformed price and unknown stock remain unknown. GTIN identity requires one unique checksum-normalized candidate, with conflicts falling back scoped; no manufacturer/model identity inference. Unknown eligibility/rating/review facts remain unknown. Pure selected-only affiliate construction uses the configured tag and makes no request.

Additional independent Node24 probe bundled the submitted module and accepted Broker in memory (no source files written), then used real Broker with a fake store and intercepted local responses:

- Budget maximum1 made exactly one auth transport call/reservation/settlement, then stopped before catalog dispatch. Budget maximum2 made exactly two auth/catalog calls/reservations/settlements and confirmed two consumed attempts.
- Both actual outbound URLs passed descriptor approvedUrl policy. Persisted snapshot arguments contained none of configured client ID/client secret or dynamic auth token. The broker omits auth response bodies and sanitizes catalog transport headers; no live token was used.
- Explicit zero-price out-of-stock BuyBox winner retained price0/availablefalse despite a conflicting nonwinner; two winners yielded unknown price/availability. Agreement/conflict GTIN cases behaved as specified. Explicit EUR on an unselected listing failed. Unknown eligibility stayed null; original context.now plus DAY survived.
- At page3 with more/unknown total, nextCursor remained null and exhausted false. SDK normalization accepted the resulting valid record; selected-only builder returned the configured-tag direct link without any merchant request.

These probes inspect actual broker metering/privacy behavior with a fake persistence interface, not D1 or compiled federation. Parent integration must still prove its own ledger/HTTP/configuration boundaries.

Reviewed SHA-256:

- runtime/src/providers/creators-amazon.ts: `5c3cabce8ba11f148e2b5e422841b89d88520b063200137d6930429947126927`.
- runtime/test/providers/creators-amazon.test.ts: `f06c88d6af08e6b2e5c8ffb5e35732335f8f6f724623d7805e7d43fe84ff6303`.
- runtime/vitest.core.config.ts: `58b67360dfa4bab95415725bb4188b9ab747d7e72fd3f905b53056379e73047a`.

No blocking finding remains for the submitted Creators slice. Frozen client parity passed; no client changes or freeze recreation were performed.

## Retailer repair — ACCEPT 0d49dea

**ACCEPT** repaired retailer candidate `0d49deaaf1d4d275b9c0effc4d2d9218c7aa4349`. The earlier retailer REJECT above remains the historical verdict for 5e0b0f0; both concrete findings are closed by this repair.

Reviewed only the narrow retailer diff: absent next_page now preserves items with null cursor and exhausted determined by total proof; SKU filter now rejects general URI-scheme and scheme-relative identifiers before building destinations. The fictional API surface was not expanded.

Focused repair checks:

- `sh scripts/runtime-npm.sh run test:worker -- worker-tests/retailer-adapter.test.ts -t 'page cursors|URL-scheme'` — exit 0, 2 passed / 6 skipped. These are the changed pagination case and new URL-SKU regression; unchanged seven-case evidence above is reused rather than rerunning the whole suite.
- `sh scripts/runtime-npm.sh run typecheck:worker` — exit 0.
- `/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node runtime/scripts/freeze-v4-client.ts --check` — exit 0, 55 frozen files plus archive/discovery/instructions verified.

Independent original-counterexample probes now pass: one valid record with total50 and absent next_page returns that item, nextCursor null and exhausted false; total10 or explicit null yields exhausted true. Original ftp/custom URL-shaped SKUs plus scheme-relative/data examples are omitted before destination construction while SAFE-SKU remains. Four direct fake-context calls produced exactly four request callbacks; no network was used.

Repaired retailer SHA-256:

- runtime/src/providers/retailer-fixture.ts: `b9a4fabcc971fe35d7cd129e9717a9cd89ab7e0e9c228baa780a5ca15f429837`.
- runtime/worker-tests/retailer-adapter.test.ts: `d7cad7d9153bcea1d44c5fd34b9fb9eca8e7f835cdf4504b072131bfe6501ccc`.

`git diff --quiet 920b70b --` the accepted Creators source/test/core config exited 0 after the retailer repair, so Creators acceptance remains unchanged. Both slices are accepted independently. Coordinator registration, parent T10 compiled federation/replacement/budget/persistence proof, and later tasks still require their own acceptance. This report claims no live provider behavior, deployment or client change.
