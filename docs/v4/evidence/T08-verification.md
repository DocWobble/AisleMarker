# T08 independent compiled Worker verification

**ACCEPT** final harness candidate `3ea76f588791d859be693aaaa51065816a8e4edc`, extending initial candidate `4d7acaebdc6af68f71c617d1a63811392957861a`. The compiled production bundle remains SHA-256 `e0440a009a6893d50d2662032a689db6292032adc72f71fc8e7baea5e09ef68d`.

Read T08 task and author/options evidence; reviewed the production build flags, local bridge, persistence lifecycle, independent outbound accounting, all scenario assertions and sensitivity controls, POSIX argument resolver, legacy harness wiring and focused tests. Reused accepted [T07-verification.md](T07-verification.md) and slice evidence: `git diff 4b627db -- runtime/src src scripts/build_worker_assets.py tests/test_worker_privacy_asset.py` is empty. No production source, Python privacy or provider implementation changed. No source edits made by this reviewer.

## Observed commands

From `/home/director/worktrees/aislemarker-v4`:

`/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node runtime/scripts/v4-release-bundle-oracle.ts --report docs/v4/evidence/T08-compiled-worker.json`

Final run exited 0 and regenerated the report at `2026-10-27T01:55:14.512Z` with exact source revision `3ea76f588791d859be693aaaa51065816a8e4edc`. Observed nine scenario groups, six rejected negative controls, 11 intercepted fake provider dispatches, eight budget-phase ledger rows, three independently reset failure-phase rows and zero real provider requests. The report SHA-256 is `ae0c6c201adb7eb3d333cd80318105e0c031361b96989488b484709f70f5cee3`.

The same command first passed at candidate 4d7acae. Review identified missing explicit compiled-response header, expired-image, empty expired-HEAD and unchanged expired-click-total assertions; acceptance was held. Coordinator added permanent harness assertions and authenticated discovery/instruction observation hashes in 3ea76f5. The final repeat was justified by those new assertions; no temporary parallel oracle or repeated full core/Worker suites were run. Production bytes did not change between the two runs.

Also independently ran:

- `sh scripts/runtime-npm.sh run test:core -- test/bundle-options.test.ts` — exit 0, one file / 11 tests passed.
- `sh scripts/runtime-npm.sh run typecheck:core` — exit 0.
- `git diff 4b627db..3ea76f5 --check -- ':!dist/runtime/v4/worker.mjs'` — exit 0.

These focused parser/type results remain reusable because 3ea76f5 changes only the oracle assertions/report fields.

## Compiled boundary observations

The build uses the locked existing flags (ESM/browser/es2023, external cloudflare/node modules). The bridge reads verbatim compiled bytes into a separate production module and supplies only local Date.now offset control. The transport shim restores production HTTPS URL/Host. All production outbound requests terminate in the local intercept callback, which validates SerpApi host/path and records each dispatch independently. The fixture clock route is absent from the production bundle. D1/KV persistence is isolated in a temporary directory; workers are disposed before restarting on the same persistence path, and final disposal/removal is in nested finally blocks.

The final executed assertions observed:

- Actual OAuth registration, PKCE authorization/consent/token, missing/forged bearer denial, exact authenticated tool discovery and initialization instructions. Unsupported tool and malformed session metadata dispatch zero requests. Cross-grant reads, edits, publications and publication replay are denied.
- Zero-budget cache miss dispatches zero; two distinct searches persist both batches; selected cross-search order survives edit/state pagination and stored snapshot/HTML. Agent outputs pass secret/purchase-link predicates and contract exchange validation.
- Anonymous HTML has escaped hostile source title, zero price, persisted hrefs, no-store, self-only script source, permitted saved image origin and nosniff. HEAD is empty. Replay preserves the exact original result, changed-body replay errors, and later publication leaves the old HTML unchanged with unchanged original deadline.
- Successful plus 500 query produces partial status and charges both attempts. Concurrent owner/global waves stop at six/eight ledger rows and exactly matching independently counted dispatches; failed/malformed attempts consume quota.
- Injected operation-finish SQL failure returns error after one committed snapshot; retry creates no duplicate snapshot. Actual workerd restart preserves bearer validity, workspace, page and consumed quota across D1/KV reopening.
- Independent 429/interruption/timeout wave charges exactly one dispatch each, errors rather than claiming success, and finishes within asserted bound without hidden retries. Only this explicitly separate synthetic wave clears ledger rows after the cap/restart proof.
- Restart without provider/affiliate configuration preserves the saved page. Advancing the bridge clock to the original publication/source deadline with cleanup disabled gives GET/HEAD 410; expired HTML has no product title, merchant href or image; HEAD is empty; click returns 410; daily view and click totals remain unchanged. Dispatch log and ledger remain unchanged during these anonymous operations.

All six controls execute `assert.throws` on deliberately corrupted observations: agent purchase link, dispatch/reservation cap overrun, reversed selected order, truncated discovery schema, retained expired source content and hidden partial failure. Each label is recorded only after its predicate rejects the corruption. These are oracle-sensitivity controls, not claims that production was mutated. The restored successful observations remain separate from the corrupted copies.

Expected diagnostics included the deliberate invalid-token message and SDK JSON-response notification notices; neither failed the run. No merchant destination was followed, no live credential used, and no deployment/client freeze/real-host visit was performed or established by this checkpoint.

## Identity and preservation

Independently compared current artifact bytes with `git show 4d7acae:<path>`; rebuilt v4 output exactly matches committed output. Historical files also match accepted T07 commit 4b627db byte-for-byte before and after the runs:

| Artifact | SHA-256 |
| --- | --- |
| dist/runtime/v4/worker.mjs | e0440a009a6893d50d2662032a689db6292032adc72f71fc8e7baea5e09ef68d |
| dist/runtime/worker.mjs | 5b4a2b9d1258818d360360f983c9d3861b51234168ce67732c73f736ab6c0356 |
| docs/release-oracle/release-bundle-blackbox.json | 3d04505b4483686d182706bf0bdef9010b3208779293e3f265e8470944552c5f |
| dist/runtime/assets.json | 734e5b3dde6cb28cba966258bae01df5384b1b0a502cc264fea06b1ac0917de2 |
| runtime/scripts/v4-release-bundle-oracle.ts (embedded fixtures and assertions) | ebc1bab1e49bf78cd66a423fc72e374cd361ea70512a8bca24623826c6d14dbb |
| runtime/scripts/v4-worker-bridge.ts | 521c09b3cf00cb631f1a03be6d26a0622bd110420892735e4cb0dac18b3f3e7c |
| runtime/scripts/bundle-options.ts | 23da7ebd3f21d9aeb291751cbc66e92d191c23c515919d89e13ae8fa8047cafd |
| runtime/test/bundle-options.test.ts | 95b71efb6f342575bb00129c8fb4c50cd625f5aa94d985cf4be0607945108d76 |
| runtime/scripts/release-bundle-oracle.ts | 0ef9bd17980c63030945c9ae6632e5f4bf9ffeb8c4ae2ea232f75ebede39ae98 |

Runtime source SHA-256 manifest digest: `fac47ff99c5397196ca5080ac573e71fc4822143b2809c493ed334d71c88f7fc` over 45 files. Definition: sorted `runtime/src` file paths, each line `<sha256(file bytes)>  <POSIX path>\n`, then SHA-256 of the UTF-8 manifest. All five migration hashes are captured in the regenerated JSON report; these migrations apply only to isolated test D1.

Authenticated observations captured by the final run:

- Discovery JSON SHA-256: `6d62b1e990b1c00530c7a06a867353da4b18750379ef7977a59bf35f8f5e7342`.
- Initialization instructions SHA-256: `e96e7fe5221cf0b106c700056b5ece1113a6f3f954ef8aa01d2f06246ae5166a`.

The two generated SSE lines containing `data: ` trailing spaces are inside emitted template-string payloads, not authored source whitespace. Preserving the exact compiler output maintains bundle identity; no stripping was performed.

No blocking finding remains for this bounded compiled-production checkpoint. This acceptance proves the local intercepted-provider run and sensitivity controls at the named candidate; it does not prove real provider/live deployment or actual client/host behavior.
