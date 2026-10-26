# T06a adverse actual-D1 tests — author evidence

Added six bounded adverse cases to the existing `V4ToolAdapter` actual-D1 test file and extended its fixture to support two installed SDK example providers and controlled synthetic provider failures. No Worker adapter, access, local projection, provider or other application source was changed.

The new cases cover: two sequential capability rotations with replay of the stale and current rotation IDs; a one-time wire-operation finish failure after engine search commit with `outcome_unknown`, actual consumed-call accounting and same-ID no-redispatch; cached search replay at the original source expiry with `source_expired` and zero extra calls; ordered all-source failure preserving the existing draft and version; client `max_upstream_calls: 0` with no fetch or provider reservation; and direct `adapter.local.read` of seeded `legacyImport.dropped` diagnostics requiring the fixed safe omission warning without leaking dropped refs or reasons.

Observed RED command:

```text
sh scripts/runtime-npm.sh run test:worker -- v4-tools.test.ts
```

Final corrected test run: **1 file, 8 tests total; 7 passed, 1 failed**. The sole remaining failure is the intended root-owned projection finding: direct `adapter.local.read` returned `workspace.replacement_warning === null` instead of `Some saved products could not be imported with verified source facts. Run a new search to replace omitted items.` The other five adverse cases and both existing basic cases passed. No source fix was attempted here.

The first test run also showed two assertion-path mistakes in the new tests: structured error accounting is at the response top level, not nested under `error`. Those assertions were corrected to follow the existing v4 response schema; the final result above is from the corrected run.

No provider network calls, paid calls, or commits were made. This evidence records a red test gate for the root-owned projection repair; it does not claim T06 acceptance.

## Additional bounded T06 verification

Added the actual OAuth HTTP legacy-import and nondispatch tests to `runtime/worker-tests/v4-mcp.test.ts`, and added the actual Worker scheduler retention test plus configured-secret nonce regression to `runtime/worker-tests/v4-tools.test.ts`. The HTTP import test creates one real OAuth grant, opens and searches through the existing v3 route, injects one unsupported legacy-marketplace line into the source D1 JSON, then opens v4 with the same token/session. It verifies the surviving original ref, original admission window, fixed omission warning, unchanged legacy source bytes, one existing provider attempt, and no additional dispatch. The malformed metadata and unlisted v3/detail names produce no workspace/access admission or provider ledger changes. The scheduler test invokes the current exported `worker.scheduled` against actual D1 and checks expired private observation pruning while retaining public product JSON and source dates, draft/batch refs, provider ledger rows, an ambiguous lease, and provider call count.

Focused command:

```text
sh scripts/runtime-npm.sh run test:worker -- v4-mcp.test.ts v4-tools.test.ts
```

Observed result: `v4-mcp.test.ts` **5/5 passed**; `v4-tools.test.ts` **9/10 passed**. The scheduler retention, v3-to-v4 same-grant import, malformed metadata, unlisted tool, prior adverse cases, and warning projection all passed. The single intended RED was the new configured-provider-secret nonce regression: the current adapter returned `request_id: "TEST_FIXTURE_WIRE_API_KEY"` in the public error response, despite correctly returning `invalid_input` and making zero provider calls. No application source was changed; root owns the nonce-normalization repair. No external provider calls, paid calls, full suite, or commits were made.
