# T02b schema specification review

Initial verdict: **REJECT** for the all-source failure gap below. Re-review of `c3fbb66`: **REJECT pending one remaining field decision**. This is a read-only review of queued `docs/v4/tasks/T02b.md` against accepted `docs/v4/DESIGN.md` and `docs/v4/ACCEPTANCE.md`; it is not a review or acceptance of in-flight T02a code.

## Re-review of `c3fbb66`

The original finding is resolved: `DESIGN.md` now distinguishes post-admission ordered query outcomes from request-level errors, and T02b permits a structured all-query batch error with `search_batch_id:null`. Query errors can carry an empty `sources` array only when no real provider was configured/admitted/eligible, with a bounded reason. Tests now require all-source, zero-source and mixed-query cases. `git diff --check c3fbb66^ c3fbb66` exited 0.

One schema decision remains: T02b line 14 still requires `expires_at:timestamp` on the structured batch-error output, including the zero-source case where no source observation, product or search batch exists. The accepted design now explicitly forbids creating a batch ID or fictional source in that case; it does not define an expiry timestamp for an uncreated search result. A made-up source deadline would misstate freshness. Make `expires_at` null on structured all-query errors (or explicitly define a separate, truthful meaning such as workspace expiry and name it accordingly), with an exact test. Keep the original timestamp requirement for success/partial batches with saved source data.

## Original finding (resolved in `c3fbb66`): complete source failure could not retain query outcomes

`DESIGN.md` says each requested query has one ordered success/partial/error outcome and defines a batch error when none has usable success (line 42). The UX failure case requires a bounded result when all sources fail (`ACCEPTANCE.md` line 14). T02b defines an error `queryOutcome`, but its `searchOutput` permits only success/partial with `results` or the shared `errorResult`, which contains no query outcomes (T02b lines 12–14). Thus a complete batch failure cannot both have batch status `error` and preserve the ordered per-query/source evidence required by the design. The T02c exchange validator cannot restore information rejected by the T02b schema.

T02b also requires `queryOutcome.sources` to contain at least one source (line 12). A valid bounded failure with no active/admitted/eligible source has no truthful source ID to put in that array. Inserting a fabricated source would contradict the neutral provenance model; dropping the query outcome would contradict the ordered-outcome rule.

The original repair request was to allow a structured batch-error output carrying ordered query outcomes, retain shared `errorResult` for request-level admission/validation failures, and allow an empty source array only for a query error where no source was targeted/admitted. `c3fbb66` supplies those rules and the requested tests.

The remaining T02b boundaries checked here align with T01: five neutral operation names, bounded generic constraints, no provider selector/native API syntax, explicit publication, aggregate call ceiling, and v3 schema isolation. No application file, provider, or deployment was touched.
