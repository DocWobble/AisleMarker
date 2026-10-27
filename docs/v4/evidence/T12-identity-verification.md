# Independent identity-ingestion repair verification

**ACCEPT repair `39be917` and revalidate the bounded offline T11 exercise, with the deployment limitation below.** No application edits were made by this evaluator. [Compiled observations](T11-revalidated.json), [independent actual-D1 probe source](T12-identity-evaluator-probes.ts.txt), [historical T11 observations](T11-unknown-provider.json).

## Cause and reviewed repair

The accepted engine cleaned entire provider records before identity normalization. Broker secret redaction replaced distinct native identifiers or manufacturer-controlled identity components with the same valid `[redacted]` string. Canonical hashing therefore treated different records as equal. This was a shared-ingestion enforcement bug affecting all providers; the Tidal wire mapping and extension interfaces did not require redesign. The coordinator explicitly adjudicated that distinction and retained the independently sealed protocol. No new withheld-provider provenance is claimed for the rerun.

The repair adds a pre-normalization comparison between original and cleaned nativeId and identity. Any difference increments the existing rejectedCount and omits the record; ordinary display-field scrubbing remains active. JSON comparison maps undefined to null so benign optional undefined values survive the broker's representation change. Review confirmed the only application delta is this five-line guard in catalog-engine.ts; SDK, normalizer, canonical identity helper, public schemas, adapter and client remain unchanged.

The original 105-file baseline JSON is unchanged. Revalidation explicitly permits only the reviewed engine transition:

- Original SHA256: `e864bc83cfa8fdeba7c4a044ba8dd2e65e38cc77e4d26999cd3a735ff9262881`.
- Repaired SHA256: `f9770eecc55ed1d2319588767dfb8282755f8be328b25fb9ad6ceb4ae3051477`.

The other102 baseline files match exactly; configured.ts and the optional Worker Env field retain their previously reviewed extension scope. Freeze checks passed55 files/archive/actual discovery/instructions before and after execution. The harness rejects any other engine hash rather than refreshing the baseline.

## Independently observed checks

The focused actual-D1 engine file passed24 tests, including both secret-bearing nativeId/manufacturer regressions. Nine evaluator-authored actual-D1 probes also passed:

- Percent-encoded secret values in nativeId, manufacturer, model, variant, authority and GTIN each omit both rows, report normalization excluded_count2, return no products, preserve omission counts on cache replay and perform only one upstream attempt. D1 snapshots/workspace state contain neither the original secret nor its encoded spelling.
- Distinct benign native identifiers and manufacturer/model/variant identities remain distinct. A benign optional undefined authority injected directly into adapter output survives the guard and retains provider-scoped identity. Titles containing a configured secret are scrubbed to `[redacted]` while both benign identities remain admitted.

Worker typecheck passed. The first core typecheck found readonly .push in the evaluator's temporary test fixture, not application source; after correcting the evaluator fixture, core typecheck passed. The optional-undefined probe was strengthened because JSON transport otherwise omits undefined; the final focused nine-probe run passed. A working-directory mistake caused one redundant nine-probe run before that edit; it also passed. Temporary runnable test/config files were removed; their reproducible source is retained above. No broad project suites were run.

The original compiled T11 oracle passed all11 scenario groups on its first execution after the explicit engine-hash transition: actual OAuth/MCP; permuted unknown-provider wire response; two merchants; UTF8 URN mapping; truthful capabilities/null facts; explicit pagination; auth-only budget; mixed-source D1/HTTP publication; zero-call local/public operations; source failure isolation; secret persistence checks; registry-removal restart; exact minimum-source expiry. It recorded20 intercepted attempts and20 D1ledger rows, with zero real provider requests. Exact bundle hash, ledger, traffic and source revision are in the new JSON report; the prior JSON report is preserved.

## Persistence and deployment boundary

This guard protects newly ingested records. It does not reconstruct identities already lost to redaction in pre-fix cached pages or workspace state. Revalidation used isolated offline databases, which the harness destroyed afterward. The coordinator reports that v4 has not been deployed; this evaluator performed no production inspection and therefore makes no independent claim about production v4 storage contents. Prior v3 state and request ledgers were not changed by this task.

**T13 deployment preflight must fail closed if any prior v4 facts, v4 operations or v4 page-cache records are present.** Inspect the real deployment database and record the results before allowing an initial v4 release. Preserve v3 state and provider accounting. If prior v4 evidence exists, stop and design explicit data handling; this acceptance does not cover arbitrary restored or tainted pre-fix v4 databases. No cache version, normalization rule or cleanup policy was changed to hide this limitation.
