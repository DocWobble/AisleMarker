# Budget and failure oracle evidence

These local tests use the migrated D1 fixture and a counted fake provider; they do not contact SerpApi, Amazon, or production. They provide synthetic source evidence only and do not establish a release-gate PASS.

`runtime/worker-tests/budget-failure-oracle.test.ts` records these expected and observed outcomes:

| Probe | Expected | Observed by assertions |
|---|---|---|
| 12 simultaneous reservations for one workspace (workspace cap 2, global cap 20) | 2 admitted; 10 quota failures; 2 ledger rows | 2 fulfilled, 10 `QUOTA_EXCEEDED`, 2 total and workspace rows |
| 3 attempts per workspace across two workspaces (workspace cap 2, global cap 3) | 3 admitted globally; neither workspace exceeds 2; failures create no rows | 3 fulfilled, 3 ledger rows total, each grouped count <=2 |
| Three sequential distinct core searches, workspace cap 2 | Two fake dispatches/ledger rows; third safely rejected | 2 dispatches, 2 rows, third `QUOTA_EXCEEDED` |
| Cached retrieval after cap reached | Cached result, 0 added dispatches or rows | 1 product, `attempted:0`, `cacheHits:1`; dispatch/ledger remain 1 |
| 429, 500, malformed JSON, thrown fetch, timed-out fetch after a valid publication | One failed attempt each; no retry; prior publication unchanged | Per case 2 total dispatches/ledger rows including seed search, exactly 1 `possibly_consumed` row; old public page equals saved pre-failure page |
| `store.finish` fails once after a new publication commit | Error, no false success, old URL unchanged; retry does not duplicate | Initial call returns `PROVIDER_UNAVAILABLE`; old page unchanged; revision/list counts remain 2 after same-request retry |

Command: `npx vitest run --config vitest.worker.config.ts worker-tests/budget-failure-oracle.test.ts` — 10/10 passed. `npm run typecheck:core` — passed. An initial concurrent-search variant hit the existing workspace optimistic-version conflict before reaching the third result; the quota admission case was changed to sequential distinct searches. The separate atomic reservation stress case remains concurrent and passes.
