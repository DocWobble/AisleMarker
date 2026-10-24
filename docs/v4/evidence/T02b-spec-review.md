# T02b schema specification review

Current specification verdict at `7439216`: **ACCEPT** for dispatch after T02a acceptance. Initial verdict was REJECT for the all-source failure gap; the `c3fbb66` re-review found one expiry-field ambiguity, also resolved at `7439216`. This is a read-only review of queued `docs/v4/tasks/T02b.md` against accepted `docs/v4/DESIGN.md` and `docs/v4/ACCEPTANCE.md`; it is not a review or acceptance of in-flight T02a code or eventual T02b code.

## Re-review of `7439216`

T02b now defines `expires_at:timestamp|null`, null exactly when the returned `products` array is empty (including zero-match success and structured all-query error), otherwise the earliest returned product deadline. This provides a truthful value for the zero-source case without inventing a source deadline. It preserves the original deadline meaning when products exist. The card retains structured ordered query/source failures, generic request-level errors, null batch ID/no mutation on all-query failure and the five neutral operations. The previous specification blockers are closed. Implementation tests should assert both directions of the expiry rule and reject a timestamp on zero products or null with nonempty products. `git diff --check 7439216^ 7439216` exited 0.

## Re-review of `c3fbb66`

The original finding is resolved: `DESIGN.md` now distinguishes post-admission ordered query outcomes from request-level errors, and T02b permits a structured all-query batch error with `search_batch_id:null`. Query errors can carry an empty `sources` array only when no real provider was configured/admitted/eligible, with a bounded reason. Tests now require all-source, zero-source and mixed-query cases. `git diff --check c3fbb66^ c3fbb66` exited 0.

At `c3fbb66`, T02b line 14 still required `expires_at:timestamp` on a structured batch error without a product or source. This could not express a truthful source deadline. The `7439216` rule above resolves that ambiguity.

## Original finding (resolved in `c3fbb66`): complete source failure could not retain query outcomes

`DESIGN.md` says each requested query has one ordered success/partial/error outcome and defines a batch error when none has usable success (line 42). The UX failure case requires a bounded result when all sources fail (`ACCEPTANCE.md` line 14). T02b defines an error `queryOutcome`, but its `searchOutput` permits only success/partial with `results` or the shared `errorResult`, which contains no query outcomes (T02b lines 12–14). Thus a complete batch failure cannot both have batch status `error` and preserve the ordered per-query/source evidence required by the design. The T02c exchange validator cannot restore information rejected by the T02b schema.

T02b also requires `queryOutcome.sources` to contain at least one source (line 12). A valid bounded failure with no active/admitted/eligible source has no truthful source ID to put in that array. Inserting a fabricated source would contradict the neutral provenance model; dropping the query outcome would contradict the ordered-outcome rule.

The original repair request was to allow a structured batch-error output carrying ordered query outcomes, retain shared `errorResult` for request-level admission/validation failures, and allow an empty source array only for a query error where no source was targeted/admitted. `c3fbb66` supplies those rules and the requested tests.

The remaining T02b boundaries checked here align with T01: five neutral operation names, bounded generic constraints, no provider selector/native API syntax, explicit publication, aggregate call ceiling, and v3 schema isolation. No application file, provider, or deployment was touched.
