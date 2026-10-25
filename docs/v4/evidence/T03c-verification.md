# T03c and parent SDK-boundary acceptance

Current verdict: **ACCEPT T03c** at repair candidate `84accf346515b120ce3b0733d46dc6a553d63562`, incorporating mapping candidate `1316299`. **Parent T03 SDK extension-boundary milestone: ACCEPT** on the accepted prerequisites and evidence below. T04a may proceed after coordinator records this verdict. Original rejection and exact diagnostics are retained below.

## Stage 1 — bounded repair review

Exact source/config diff changes only `globalThis.crypto.subtle` to Worker-conventional bare `crypto.subtle` and enables allowImportingTsExtensions under the existing noEmit core compiler configuration. Strict/noUncheckedIndexedAccess settings remain; no Node/DOM ambient types or error suppression added. Bare crypto uses the same global Web Crypto API; identity inputs/hash encoding/basis/output are unchanged. SDK fixture source/tests/docs are unchanged from the functionally reviewed candidate.

Fresh identity and mapping tests pass, covering deterministic GTIN/scoped/model identity and both SDK source mappings. Both previously failed consumer typechecks now pass, as does contracts typecheck. No remaining blocker identified in this repair. Earlier independent49 mapping assertions and full267 contract tests remain applicable to unchanged code. The narrowly changed identity dependency received its own fresh focused tests; no unaffected full-contract rerun was needed.

## Stage 2 — quality/security and parent decision

Accepted identity11b808d (type repair revalidated here), URL1573bcc, normalizationfb4c096, types89fa9fc, registrya9bca1c, fullT02 at2a9f961 and known-shape fixture1316299 together satisfy the planned server extension-interface milestone: generic unchanged-client queries, reviewed counted asynchronous request boundary, private credential/destination data, explicit supported/unsupported semantics, safe identity/normalization/deadlines/policies and runnable two-shape mapping conformance. Integrated core/Worker compiler surfaces now include this seam successfully.

This acceptance **does not** establish real outbound transport isolation or budgets, persisted shared-engine deduplication, authenticated Worker/D1/MCP behavior, immutable HTTP publication, real provider eligibility or the post-freeze independent unfamiliar-provider oracle. Those remain later implementation/acceptance gates. Type signatures/documentation plus mocked requests cannot substitute for their measured runtime evidence.

## Fresh commands/results

At HEAD `84accf346515b120ce3b0733d46dc6a553d63562`, root:

- `sh scripts/runtime-npm.sh run test:contracts -- provider-identity provider-sdk-example`: exit0; **2 files / 13 tests passed**.
- `sh scripts/runtime-npm.sh run typecheck:core`: exit0; no diagnostics.
- `sh scripts/runtime-npm.sh run typecheck:worker`: exit0; no diagnostics.
- `sh scripts/runtime-npm.sh run contracts:typecheck`: exit0; no diagnostics.
- `git diff --check 84accf3^ 84accf3`: exit0.

Retained independent prior evidence at1316299: **267 tests / 12 files**, contracts typecheck and49 direct assertions passed. No lost/overwritten rejection history.

Changed hashes:

- providers/identity.ts: `fe990be18283eb8e44f9512e29f300c1c2ea98fc7134f30b0e15389e9f7fb782`
- tsconfig.core.json: `ba68c3f7bb4c2204332af4d910eed3e2740ea87707c62ac25736bbcedad8a266`

Only this report edited. No source/config/test/ledger/audit changes, provider/network calls, installs or deployment.

---

# T03c independent verification

Current verdict: **REJECT** candidate `131629987015e389f7f02e3984ce105aa8279f9a` for integrated typecheck failures. Author Luna; independent resumed Sol verification lead. Parent **T03 not accepted / T04a remains blocked** pending repair and independent recheck. Accepted SDK prerequisites remain accepted: identity11b808d, URL1573bcc, normalizationfb4c096, types89fa9fc, registrya9bca1c, full T02 at2a9f961. This report does not invalidate their bounded functional evidence.

## Stage 1 — specification review

The development fixture implements both prescribed native shapes through the same accepted query/registry/context request/normalizer seam. Factories keep credentials private, use only counted catalog GET calls, translate query encoding, return distinct merchant/native records with explicit same GTIN, cap one page at20, leave unknown truth null, and produce approved private destinations. Closed native/status/page/cursor errors do not retry or dispatch unsupported later pages. Docs append fixture command/limitations without changing prior reviewed contract text. Correcting the test's call count from2 to1 after unsupported page/cursor attempts aligns with the exact no-extra-dispatch card.

Independent direct verification passed **49 assertions**, covering both factories:

- Distinct fictional descriptors exclude configured credential value; API URL approved against descriptor, exact encoded query recoverable, Authorization header correct.
- Exactly one successful mock request per factory (**2 total**), accepted GTIN identity and original fixed source deadline, available/sponsored unknown.
- Four malformed native payloads per factory (null/missing/nonnative object/invalid row or money) close as PROVIDER_UNAVAILABLE with one attempt each.
- Page2 and nonnull cursor close with **zero** attempts.
- 429/500 close with exactly one request/no retry and no raw response secret in error.
- Global fetch replaced with throwing spy; **0 calls**.

These are limited interface fixtures, not actual shared-engine deduplication, authenticated Worker/D1, real budget enforcement, real eligibility or post-freeze unknown-provider proof.

## Stage 2 — quality/security and blocker

Functional/source review found no additional blocker within the fixture mapper, but integration changes reach previously uncompiled SDK helpers in the core/Worker build configurations:

1. `typecheck:core` fails TS5097 on explicit `.ts` imports in v4 common/operations/observation; tsconfig.core includes test/**/*.ts, now including provider-sdk-example.ts, but lacks allowImportingTsExtensions.
2. Both core and Worker typechecks fail TS2339 at providers/identity.ts:56: `globalThis.crypto` is absent from these configured ambient type surfaces.

These are observed compilation failures, not runtime crypto failure claims. Contracts Node-oriented typecheck passes, so it does not cover this integration issue. Coordinator must authorize a bounded configuration/type-surface repair; verifier made no source/config changes. Preserve actual Worker crypto behavior and strict checking rather than suppressing errors or dropping the fixture from required checks without a deliberate decision.

## Parent T03 acceptance decision

**Withhold T03 acceptance** until core/Worker typechecks pass. Once repaired, accepted helper/contract/registry evidence plus this mapping fixture can establish the planned SDK extension-boundary milestone; it cannot establish later transport, aggregate D1 ledger, actual MCP, immutable browser snapshot or independent stranger-source oracle gates. Current failure prevents downstream T04a unlock.

## Commands/results

At candidate HEAD `131629987015e389f7f02e3984ce105aa8279f9a`, worktree root:

- `sh scripts/runtime-npm.sh run test:contracts`: exit0; **12 files / 267 tests passed**, including 3 SDK fixture tests.
- `sh scripts/runtime-npm.sh run contracts:typecheck`: exit0; no diagnostics.
- `sh scripts/runtime-npm.sh run typecheck:core`: exit1; TS5097 in v4 common/operations/observation and TS2339 globalThis.crypto in identity.ts.
- `sh scripts/runtime-npm.sh run typecheck:worker`: exit1; TS2339 globalThis.crypto in identity.ts.
- Existing Node24 `--input-type=module` asserted fixture probe with throwing global fetch: exit0; **49 assertions,2 successful mocked requests,0 fetch**. All other failure probes use local mock functions only.
- `git diff --check 1316299^ 1316299`: exit0.

SHA-256:

- provider-sdk-example.ts: `08afff7fd127ff2a332c4779852456e50cb076951c6fff2f8bf0435bba252854`
- provider-sdk-example.test.ts: `cf842a2666ea919a54b8eb13f4b427e0e81ca30bed52aa3f031924b07e9b2cf0`
- PROVIDER_SDK.md: `4d43e2f538db7290a7d823ab737ad907db3ca693e648f439e2977e96f19385d5`

Only this report edited. No source/test/config/ledger/audit writes, provider/network calls, installs or deployment.
