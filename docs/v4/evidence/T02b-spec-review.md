# T02b schema specification review

Verdict: **REJECT specification as written**. This is a read-only review of queued `docs/v4/tasks/T02b.md` against accepted `docs/v4/DESIGN.md` and `docs/v4/ACCEPTANCE.md`; it is not a review or acceptance of in-flight T02a code.

## Blocking finding: complete source failure cannot retain query outcomes

`DESIGN.md` says each requested query has one ordered success/partial/error outcome and defines a batch error when none has usable success (line 42). The UX failure case requires a bounded result when all sources fail (`ACCEPTANCE.md` line 14). T02b defines an error `queryOutcome`, but its `searchOutput` permits only success/partial with `results` or the shared `errorResult`, which contains no query outcomes (T02b lines 12–14). Thus a complete batch failure cannot both have batch status `error` and preserve the ordered per-query/source evidence required by the design. The T02c exchange validator cannot restore information rejected by the T02b schema.

T02b also requires `queryOutcome.sources` to contain at least one source (line 12). A valid bounded failure with no active/admitted/eligible source has no truthful source ID to put in that array. Inserting a fabricated source would contradict the neutral provenance model; dropping the query outcome would contradict the ordered-outcome rule.

Resolve explicitly before dispatch: allow a structured batch-error output carrying ordered query outcomes, while retaining shared `errorResult` for request-level admission/validation failures; permit an empty source array only for a query error where no source was targeted/admitted, with an explicit bounded reason. Preserve the existing success/partial truth predicates and add tests for all-source failure, zero-provider/unsupported-market failure and multi-query mixed outcomes. Alternatively revise the accepted design with an equally explicit, evidence-preserving rule before Luna implements it.

The remaining T02b boundaries checked here align with T01: five neutral operation names, bounded generic constraints, no provider selector/native API syntax, explicit publication, aggregate call ceiling, and v3 schema isolation. No application file, provider, or deployment was touched.
