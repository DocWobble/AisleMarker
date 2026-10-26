# T05 SerpApi adapter independent verification

Verdict: **REJECT** submitted candidate da6213f for two bounded contract mismatches. No routing or live-provider acceptance implied.

## Stage1/2 findings

1. Optional unsupported department operator silently becomes an exact provider refinement. Schema-valid constraint `{key:'department_id',operator:'contains',value:'123',required:false}` sends `rh=n:123`. Descriptor advertises eq only, but requestUrl checks numeric value without operator. This narrows retrieval to exact department despite unsupported optional semantics; leave unsupported optional operators unmapped. Required malformed values already fail before request as intended.
2. Explicit contradictory foreign claims are masked by nullish precedence. Payload with search_parameters.currency USD and top-level currency EUR is accepted; search_parameters.amazon_domain amazon.com plus top-level amazon_domain amazon.co.uk is accepted. Card requires rejection of explicitly foreign response claims. Inspect every supplied supported domain/currency claim, rather than selecting first nonnull field; retain row-level check.

Direct independently bundled adapter probes (Node24 CommonJS stdin, installed esbuild write:false, fake context only) exit0 and output optionalContainsDepartment n:123, conflictingForeignClaim ACCEPTED for both fixtures above. No transport URL visited. Coordinator notified before consumer.

## Fresh measured checks and positive scope

- `sh scripts/runtime-npm.sh run test:core -- serpapi-amazon`: exit0, **1 file / 7 tests passed**.
- `sh scripts/runtime-npm.sh run test:worker -- options.test.ts`: exit0, **1 file / 38 tests passed**.
- `sh scripts/runtime-npm.sh run contracts:typecheck`, `run typecheck:core`, `run typecheck:worker`: each exit0.
- Independent standalone Node24/esbuild-in-memory/Miniflare actual-D1 harness: final exit0, **15 assertions**. Compared five sorts/category/ZIP/page/Prime/department request parameters with actual legacy searchParameters, treating rh facets as unordered set. Actual engine single synthetic dispatch, configured-key echoed title/spec cleaning, no retailer destination or raw private field in result, visible inferred-Prime qualifier, unknown required capability not_dispatched with no additional dispatch/ledger row, snapshot key absence.
- Harness bring-up assertions corrected before final result: rh facet ordering differs when input constraint order differs, so compare equivalent facet sets; public normalized attributes are name/value arrays rather than adapter-native dictionaries. These were verifier harness expectation errors, not additional application findings. No source changes made.
- Exact submitted source/test diff from da6213f empty when measured. No unchanged whole-project rerun.

Code review confirms reuse of old pure normalizeSearch for envelope/ASIN/wrapper/100-row/deduplication rules; no fetchProvider, normalizeDetails, hidden detail requests, retries or following pagination URLs. Shared engine retains raw/credential/public URL boundary. Existing explicit booleans remain unknown when absent/nonboolean; exact delivery phrase adds visible Prime membership qualification, generic free delivery/title alone do not. Department request assistance does not fabricate returned per-product membership. Selected-only pure builder validates canonical ASIN/destination, uses existing affiliate helper; no affiliate URL at search time or network in builder. These positives do not close the two findings.

Only this evidence report edited. No implementation/test/config/ledger/audit edits, commits, installs, real provider requests, affiliate clicks or deployment. Actual SerpApi response behavior and US Prime facet remain later finite-budget live gates.
