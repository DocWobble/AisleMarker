# AisleMarker v4 implementation and delegation checklist

Status: execution started. Running tally and restart authority: [v4 checkpoint ledger](../v4/STATUS.md). Application migration is pending its prerequisite gates.
Coordinator: this thread. Default delegated model: `gpt-6-luna`. Independent verification lead: `gpt-6-sol`.
Baseline inspected: `6764dc608b4c1aa1acf1a028434a25424052a93e` on `main`.

## Acceptance authority and invariant

The owner's [Three Oracles](../specs/AisleMarker_v4_Three_Oracles.html) is preserved byte-for-byte from the attachment.
SHA-256: `5a52f21ba4ce47cbe81f03ff269f6a4b55b5ca9a3edd52e7f569e68230f5d416`.
The existing [release oracle](../RELEASE_ORACLE.md) and its [original gates](../release-oracle/oracle.yaml) remain the safety baseline.
The remote `oracle/provider-interchange-v1` commit `08b8b54` supplies a supplemental synthetic judge, not a substitute for the three visits or executable v4 schemas. Do not merge its candidate outline as the public contract.

Owner clarification: marketplace APIs perform the same searchable-catalog role. The reviewed plugin/MCP client, instructions, schemas and dialogue tree must remain unchanged when server-side adapters/configuration change. The broker translates the same commands to each available API. This is technical client independence; no platform-review exemption is asserted.

Perform one deliberate v3→v4 migration. Then freeze five operations: `open_workspace`, `search_products`, `get_list_state`, `edit_list`, `publish_list`. Preserve rich selection evidence, explicit publication, website-only purchase destinations, no agent checkout, anonymous public reading, original source deadlines and factual partial failures. Preserve established grocery/ZIP/SNAP/Prime behavior through capability-aware constraints; unavailable evidence must not become invented support. No inferred ZIP or shopper-profile requirement.

## Current seams verified for planning

| Concern | Existing files | Consequence for sequencing |
| --- | --- | --- |
| Executable contracts | `runtime/src/contracts/{common,operations,tools,exchange,examples}.ts` | Required ASIN, US/USD, source enum and Amazon image/public URL restrictions must migrate together. |
| Core product and retrieval | `runtime/src/core/{model,service,serpapi}.ts` | `CatalogCore` imports SerpApi directly and deduplicates by ASIN; isolate adapters only after identity and contract decisions. |
| Persistence and accounting | `runtime/src/core/store.ts`, `runtime/migrations/0001_runtime_core.sql`, `0003_workspace_budget.sql` | Reservation/accounting currently name SerpApi. Preserve atomic budget authority across providers and existing consumed attempts. |
| Wire projection and dispatch | `runtime/src/worker/{tools,projection,index,access,oauth}.ts` | Projection and accounting are Amazon-specific. Existing authenticated ownership is retained. Public discovery has five neutral operations plus legacy search; details remain undispatchable. |
| Public lists | `runtime/src/core/affiliate.ts`, `runtime/src/worker/render.ts` | Merchant links, currency, image validation, provenance and metrics currently assume Amazon; preserve legacy `/amzn/` snapshots. |
| Isolated acceptance | `runtime/scripts/release-bundle-oracle.ts`, `runtime/worker-tests/*oracle.test.ts` | Reuse real MCP, D1/KV, controlled outbound transport and persisted restart checks. `runtime/test/local-worker.ts` is only a placeholder, not the harness. |
| Reviewed client | `submission/aislemarker/`, `deploy/personal-plugin/`, `scripts/package_plugin.py`, `runtime/scripts/export-{contracts,command-reference}.ts` | Freeze generated schemas AND instructions/package bytes after behavior acceptance, not before discovery of neutral-contract requirements. |

## Execution protocol: every dependency is an acceptance gate

Luna is the default for delegated implementation, inventories, deterministic generation and fixed-case execution. Escalate to Sol or the coordinator only when a task requires reasoning beyond a bounded card; record the concrete reason. The independent Sol verification lead handles cross-component diff review, integration checks and evidence assessment. The author never accepts their own work.

The coordinator or designated Sol verification lead may change a task to accepted after the protocol below. Sol acceptance of a routine, predefined gate unlocks its dependent tasks without a second coordinator rerun. Architecture/contract decisions, security-policy changes, migration/rollback decisions, client freeze, disputed findings and final release sign-off remain coordinator decisions. Sol verifies coordinator-authored implementation independently; work authored by Sol requires another verifier. Every implementation item starts unchecked. A returned implementation task is **submitted**, never automatically accepted.

Before dispatch, supply a task card containing:

- Task ID; exact accepted prerequisite commit(s); oracle cases addressed.
- Exact writable files, read-only dependencies and expected symbols/behavior.
- Concrete inputs and expected outputs, test commands, maximum scope and stop conditions.
- No production credentials, real catalog dispatch, deployment, client freeze changes or oracle edits.
- Deliverable: diff, fresh test output/count/exit status, changed-file list and unresolved findings. Stop and return evidence if assumptions fail; do not improvise a broader fix.

Before starting ANY consumer of that task, the independent verifier (normally the Sol lead) must:

1. Read the actual diff, check file ownership, and inspect the implementation against the oracle; reject unrelated edits or weakened tests.
2. Re-run its specified checks on the integrated tree, independently of the author. Confirm a meaningful failing-before/passing-after regression for behavior changes; merely repeating the implementation is insufficient.
3. Verify the relevant boundary independently: real `tools/list`, counted fake transport, D1 readback, actual HTTP page or source-deadline comparison. Never use tool-reported accounting as its own proof.
4. Run checks covering shared dependencies and the preserved v3 compatibility surface; examine failures rather than copying an agent's verdict.
5. Record acceptance against the exact commit and evidence paths, scan staged deliverables, commit/push per `docs/GITHUB_MIRROR.md`. Only then unlock dependent task cards.

Verification handoff: the implementer supplies the exact candidate commit, permitted scope and evidence; Sol returns ACCEPT / REJECT / ESCALATE, independently run commands and exit statuses, diff findings, source/build hashes and prerequisite identities. Luna may collect mechanical verification evidence on disjoint test resources, but Sol assesses it and independently checks the boundary that authorizes a dependency. Sol cannot waive an oracle condition or fix code while accepting that same candidate. On rejection, return a bounded repair card to the author; on escalation, give the coordinator the specific unresolved decision. Record acceptance in the task ledger so scheduling does not depend on a verbal summary. One writer at a time for the shared checklist/ledger.

If integration changes an accepted dependency, invalidate its acceptance and all affected downstream evidence until rerun. A report from an older source/build hash cannot close a newer gate.

Maximum three active children plus coordinator. Default allocation: coordinator and one Luna implementer; activate one independent Sol verifier when a candidate is ready. Add a second Luna only for disjoint files consuming already accepted interfaces. Do not fill idle slots with speculative work. One writer per file; shared integration and contract files remain coordinator-owned until explicitly transferred. No simultaneous work on generated artifacts and their generators. Assign complete bounded slices, including implementation, focused regressions, relevant typechecks and concise evidence; line count alone does not determine task boundaries.

Use isolated implementation worktrees when code execution starts; publish each completed branch before integration. Do not initialize a project roster, change AGENTS policy, upgrade dependencies or redesign unrelated surfaces to perform this plan. If an A Team project roster is introduced separately, verify eligibility before routing named specialists.

## Quota-efficient execution protocol — adopted 2026-10-26

This protocol supersedes earlier scheduling and reporting defaults in this document. Product requirements, dependency gates and the 16-checkpoint denominator remain unchanged. Accepted checkpoints are not reopened merely to adopt this workflow.

### Assignment and escalation

Use fresh compact contexts for new assignments: objective, exact writable files, accepted prerequisite revisions, read-only interfaces, required behavior, oracle cases, exact checks, completion threshold, prohibited scope and stop conditions. Reuse the author for bounded repairs. Keep architecture, ambiguous requirements, shared integration and final acceptance with the coordinator. An author encountering an accepted-interface change or another writer's file reports the concrete blocker and stops dependent work.

### Candidate-to-acceptance cycle

1. Luna reproduces the required failure, implements the complete slice and runs focused checks without intermediate coordinator handoffs.
2. Author submits changed files, observed commands/results, unresolved findings and candidate revision. Coordinator inspects and commits/pushes the coherent candidate before review; author evidence is not acceptance.
3. Sol independently reviews the exact diff and relevant code/security/SQL boundaries in one pass, reruns focused checks and probes concrete failure cases. Luna may collect deterministic results but cannot accept its own work.
4. Return demonstrated failures as bounded repair instructions with a failing example and explicit threshold. Give speculative concerns a bounded reproduction attempt; record unresolved release risks rather than silently waiving them or expanding implementation without evidence.
5. Commit/push the repair and acceptance record before any dependent consumer begins. Run one appropriate combined regression at parent-checkpoint acceptance. Repeat earlier checks only for relevant source changes, interrupted/missing results or contradictory evidence; record the reason.

Keep one candidate commit and one acceptance record per coherent slice; repairs and interruption recovery may require additional commits. Maintain one evidence report per slice, preserving rejection and repair history within it. Historical reports remain unchanged.

### Recovery and measurement

`docs/v4/STATUS.md` remains the restart authority: owner, candidate revision, verification result and next unverified action for active slices. Before a planned stop, commit/push coherent unfinished work explicitly as unaccepted WIP. After an abrupt interruption, inspect existing files, author reports and processes before rerunning work. Never commit an active writer's unfinished changes without coordination.

For T07 onward, record assignment count, repair rounds, repeated verification runs with reasons, observed interruptions and acceptance outcome in the ledger's efficiency table. Count an assignment when work is actually dispatched, and a repair round when a rejected candidate receives bounded corrective work. Unknown historical counts stay unknown. Record token usage only when exposed; do not estimate quota costs. Reassess after T08 using observed results, without claiming percentage savings or causal speedup absent a baseline.

### Immediate sequence

Recover the submitted T07 renderer and publication guard; independently verify each before integration. Finish Worker routing and privacy text, then obtain independent HTTP/security acceptance. Continue T08–T15 in the existing order, retaining compiled-Worker proof, frozen-client checks, provider-extension challenges, deployment verification and genuine host acceptance. No production authorization is added by this protocol.

## Ordered implementation checklist

Each row identifies owner, dependency, files, action and threshold. New paths are proposed deliverables, not existing implementation. Risk applies to implementation, not writing this plan.

### Wave 0 — establish authority and baseline

- [x] **P00 — Coordinator; low risk.** Preserve the attachment at `docs/specs/AisleMarker_v4_Three_Oracles.html`; create this checklist; obtain bounded read-only Luna inventories and personally inspect the cited seams. This checks planning preparation only, not any v4 acceptance gate.
- [x] **T00 — Luna execution, independent verifier acceptance; depends P00; low risk.** Inventory/fresh offline baseline into `docs/v4/evidence/baseline.md`: run the existing runtime contract/core/Worker suites, typechecks and drift checks, inspect plugin package validation, and record source/bundle/config/dependency identities without secrets. No paid calls or deployment. **Accept:** every command has actual output and exit status; baseline failures are distinguished from v4 gaps; all files/identities are independently verified. A failing baseline is resolved or explicitly scoped before migration work depends on it.
- [x] **T01 — Coordinator directly; depends T00; high risk.** Write `docs/v4/DESIGN.md` and `docs/v4/ACCEPTANCE.md`, mapping every UX/SDK scene and A01–A12/B01–B03 to exact cases and evidence. Settle product versus offer/source identity, defensible matching rules, provider capabilities, supported constraints, currency/market semantics, stable error/retry vocabulary, snapshot/offer expiry, source removal, publication destinations and legacy route/contract transition. Decide whether a whole snapshot expires at its earliest selected deadline (preferred compatibility behavior) or uses another explicitly tested policy before schema work. Define rollback and data conversion without rewriting original source timestamps. **Accept:** no unresolved decision affects downstream contracts; each oracle clause has an observable expected result; no claimed v4 PASS yet.

### Wave 1 — specify both stable boundaries before writing adapters

- [x] **T02 — Coordinator directly; depends T01; high risk.** Define complete executable v4 schemas in `runtime/src/contracts/{common,operations,tools,exchange,examples}.ts`; update focused `runtime/contracts-tests/contracts.test.ts`. Define generic product identity, merchant offers, source observations and freshness, capability/constraint results and existing-operation semantics, without finite provider/merchant enumerations that require future client edits. Keep provider configuration/credentials/private destinations off the agent surface. All fields require bounds, defaults, null/omission semantics and errors. **Accept:** independently validate positive and negative examples for all five operations; export real JSON schemas and verify strict input/output behavior. Mark these schemas provisional until T09.
- [x] **T03 — Coordinator directly; depends T02; high risk.** Define the server extension contract in new `runtime/src/providers/types.ts`, `runtime/src/providers/registry.ts` and `docs/v4/PROVIDER_SDK.md`: search mapping, capabilities, normalization, identity evidence, source deadlines, approved destinations/images, bounded pagination/errors and server-owned dispatch metering. Specify configuration-only registration (or one documented adapter registration file) so new providers never need shared business-logic edits. **Accept:** review the extension contract against two known native shapes and a hypothetical capability mismatch without encoding the withheld third API. SDK admission/security rules are explicit; adapters cannot bypass budgets or introduce arbitrary outbound fetch.

### Wave 2 — migrate shared engine once; preserve existing invariants

- [x] **T04 — Coordinator directly; depends T03; high risk.** Migrate `runtime/src/core/{model,store,service}.ts`, `runtime/src/worker/projection.ts` and new `runtime/migrations/0005_provider_neutral.sql` only if needed. Separate product identity, merchant offer and source observation; use provider/version/market/query-scoped cache keys; aggregate all providers under atomic existing global/owner budgets. Keep reservations consumed on ambiguous outcomes; no automatic extra calls on retry/read/edit/publish. Preserve compare-and-swap, idempotency, grant ownership and snapshot immutability. **Accept:** fresh core and Worker regression checks plus direct isolated D1 assertions for quota races, matching/nonmatching products, cache isolation, mixed expiry, restart and old data conversion; consumed historical allowance never resets. Migration/rollback rehearsed on a local restored database before use elsewhere.
- [x] **T05 — Luna bounded adapter tasks; depends accepted T04; medium risk.** Move existing SerpApi request translation/normalization into new `runtime/src/providers/serpapi-amazon.ts` under T03's exact interface; focused fixtures/tests in `runtime/test/providers/serpapi-amazon.test.ts`. Coordinator supplies function signatures, expected mappings and fixture outputs. Preserve established options and sponsorship/ZIP/grocery evidence behavior. No shared core edits by Luna. **Accept:** independent verifier compares old/new fixture results, runs adapter and existing option tests, confirms provider-native fields stay within the adapter and unsupported constraints are explicit.
- [x] **T06 — Coordinator directly; depends T04+T05; high risk.** Wire the registry into `runtime/src/core/service.ts` and neutral projection into `runtime/src/worker/{tools,projection,index}.ts`; remove provider-shaped decisions from shared operations. Handle source fan-out, partial outages, deterministic merge/order and combined call ceilings. Resolve legacy `search_amazon_products` deliberately: keep its v3 behavior on a separately versioned compatibility surface if needed; expose exactly the five frozen v4 operations to the new reviewed client. Do not silently drop the legacy contract or reopen detail lookup. **Accept:** actual isolated authenticated MCP conversation performs two searches, cross-search ordered edit/state read/publish with correct D1 state, zero non-search dispatch and truthful partial failure.
- [x] **T07 — Coordinator decisions and integration; Luna bounded renderer/helper tasks; depends T06; high risk.** Update `runtime/src/worker/render.ts`, `runtime/src/core/affiliate.ts`, `runtime/src/worker/index.ts` and relevant assets/metrics for approved multi-merchant offers, currencies, permitted images, disclosure and source evidence. Add `/list/` publication routes if selected in T01; retain unexpired `/amzn/` snapshots and their stored original deadlines. Coordinator defines destination validation; Luna implements specified pure formatting/escaping helpers and fixed rendering cases in separate files. **Accept:** independently fetch actual rendered ordered mixed-source snapshots, verify each merchant URL safely without following it, verify injection containment and no credentials/raw unsafe provider payload; GET/HEAD/metrics spend zero calls. Exercise original legacy URLs and hard expiry with cleanup disabled. Existing anonymous analytics stay anonymous.

### Wave 3 — prove one complete v4 slice, then freeze the reviewed client

- [x] **T08 — Coordinator harness wiring; Luna fixed conformance cases; depends T07; high risk.** Extend `runtime/scripts/release-bundle-oracle.ts` and create `runtime/scripts/v4-worker-bridge.ts` plus `runtime/worker-tests/v4-*.test.ts`. Use compiled Worker bytes, real MCP/OAuth, isolated persistent D1/KV, blocked external egress, injected provider transport/clock and independent dispatch ledger. Observe state via database queries and pages via independent HTTP. Add an explicit report destination under `docs/v4/evidence/` before executing the extended script; its current default overwrites historical `docs/release-oracle/release-bundle-blackbox.json`, which must be preserved. Any clock/reset instrumentation is local-only and unavailable in production. **Accept:** actual Worker completes baseline, cross-search selection, replay/new publication, expiry, isolation, hostile content, zero-call limit and failure/restart cases. Deliberate link leak, ledger overrun, altered selection and schema drift each produce a failing verdict. Supplemental Python oracle may be bridged but cannot narrow the Three Oracles or fabricate results.
- [x] **T09 — Coordinator acceptance, Luna deterministic generation; depends T08; high risk.** Update `runtime/scripts/export-{contracts,command-reference}.ts`, `submission/aislemarker/`, `deploy/personal-plugin/`, `scripts/package_plugin.py` and fixed packaging tests. Generate the exact five-operation neutral dialogue/instructions, complete schemas, positive/negative examples and reviewer commands from accepted behavior. Remove provider-specific operational instructions while retaining generic capability handling. Hash actual authenticated `tools/list` including descriptions/annotations/security metadata, package files, MCP config and instructions into `docs/v4/freeze/manifest.json`. Preserve original installed-artifact provenance separately from a local ZIP. **Accept:** live isolated discovery equals exported schemas; examples execute against Worker; drift/package checks pass; coordinator accepts the initial v3→v4 experience. This is the sole initial freeze. No later task may change client bytes to accommodate a provider.

### Wave 4 — prove extension without client or engine changes

- [x] **T10 — Luna bounded adapter tasks; depends T09; medium risk.** Implement new `runtime/src/providers/creators-amazon.ts` and `runtime/src/providers/retailer-fixture.ts`, with fixed provider-native fixtures and conformance tests under `runtime/test/providers/`. Coordinator supplies SDK contract and exact native mappings; do not invent real API operations/eligibility. Offline fixtures are explicitly labeled; real adapters require current authoritative documentation/credentials before live use. These adapters may be written in parallel only with disjoint files. **Accept separately for each adapter:** independent verifier runs common conformance and actual Worker workflow; before/after frozen-client hashes match; intended provider dispatch is independently recorded. Replacement emits zero SerpApi traffic. Addition deduplicates defensibly identical physical models, retains distinct offers and avoids false merges. No edits to shared broker to pass adapter tests.
- [x] **T11 — Fresh evaluator/integrator exercise; Sol independently verifies; coordinator resolves SDK/design disputes; depends T10; high risk.** Freeze broker/SDK revision, then obtain a genuinely withheld provider fixture from an independent evaluator. A fresh Luna can perform a bounded SDK-only exercise after the evaluator supplies exact API documentation; if new interpretation is needed it reports the issue instead of modifying the engine. New files restricted to `runtime/src/providers/challenge/` and declared registration/configuration; results in `docs/v4/evidence/unknown-provider.md`. **Accept:** SDK Scene C succeeds with untouched client and shared engine hashes; actual dispatch and published list demonstrate the new source. Coordinator-designed fixtures or a coached agent are rehearsal evidence only; they cannot establish the independent stranger visit. SDK defects return to coordinator, invalidate the challenge and require a new withheld exercise after repair.
- [x] **T12 — Luna fixed matrix execution; coordinator analysis/fixes; depends T11; high risk.** Execute every A01–A11 case across replacement, federation, newcomer and failed/removed-source configurations, writing `docs/v4/evidence/gates.json`. Extend existing `runtime/worker-tests/{security,budget-failure,mixed-saturation,oauth,publication,admission-saturation,sponsorship}-oracle.test.ts` with coordinator-specified regressions. Include cross-owner read/edit/publish/replay, concurrent aggregate budget exhaustion, 429/500/timeouts/malformed responses, partial commits/restart, source-bound per-field deadlines and preserved public snapshots after adapter removal. **Accept:** Sol lead independently reruns integrated matrix, inspects D1/transport/browser evidence and verifies package/schema hashes after EVERY provider configuration; no blockers or missing observations hidden behind a total pass count.

### Wave 5 — real deployment and visits

- [x] **T13 — Coordinator directly; depends T12; high risk.** Prepare `docs/v4/DEPLOYMENT.md`: exact bundle, source/dependency/config/migration IDs, retained legacy reads, backup/restore rehearsal, safe rollback, provider-disable behavior, secret bindings and cleanup. Deploy through existing `docs/DEPLOYMENT.md` procedure only after offline acceptance. **Accept:** read back successful deployment identity, verify actual HTTPS MCP discovery/hash parity, public policies/support/assets and isolated production-safe negative probes; no fixture or administrative test route exposed. Compare deployed bundle to tested bytes. A deployment command alone does not pass.
- [x] **T14 — Coordinator runs and witnesses UX/A12; depends T13; high risk.** Obtain a new explicit finite live-provider request budget before dispatch; previous release allowances are historical, not renewed authorization. Use actual ChatGPT and the frozen installed plugin for two genuinely different small-budget searches, multi-turn exact ordered selection, explicit publication and next-turn recovery. Separate unauthenticated browser verifies list; human manually follows an authorized merchant destination. Record `docs/v4/evidence/host-acceptance.md`, sanitized exchanges, D1 snapshot and independent provider-call deltas. **Accept:** observed conversation, browser, spend, source age and exact deployed revision agree; real-source replacement/addition repeats the client-invisibility visit where access permits. Unavailable real API credentials, human recipient/click or installed-client provenance remain UNPROVEN, not fixture substitutes. Controlled-clock release-byte reproduction establishes expiry without renewing source data.
- [ ] **T15 — Luna bounded submission inventory; coordinator sign-off; depends T14; medium risk.** Update `docs/SUBMISSION.md`, plus `docs/v4/VERDICT.md` and relevant existing reviewer assets. Verify publisher/domain status, HTTPS tool/skill scans, side effects/data handling, website/support/privacy/terms, five positive and three negative reviewer cases and reproducible demo against this exact release. Owner clarification2026-10-27: host the reviewer demo at a permanent HTTPS URL and set that URL as the final packaging step; do not use an expiring product-list URL as the demo recording URL. **Accept:** all UX/SDK visits, A01–A12 and B01–B03 have PASS with revision-matched observations; production/reviewer materials complete; zero unresolved release blockers. Submission, approval and public availability are distinct externally observed outcomes. Human attestations cannot be authored as completed by an agent.

## Parallel schedule and conflict prevention

Critical path: `T00 → T01 → T02 → T03 → T04 → T05 → T06 → T07 → T08 → T09 → T10 → T11 → T12 → T13 → T14 → T15`.

This is deliberately conservative for shared production files. Safe parallel work after accepted prerequisites:

- T00 test execution can run alongside a separate read-only packaging inventory; Sol handles routine baseline evidence and failure classification; scope/architecture decisions escalate to the coordinator.
- After T03, Luna can prepare provider-native fixture files while coordinator implements T04; adapter implementation still waits for accepted T04. Fixtures contain no withheld challenge data.
- During T07/T08, fixed test matrices/fixtures in separate files can proceed beside coordinator integration. Tests must consume accepted interfaces, not guess future signatures.
- T10's replacement and additional-retailer adapters may run concurrently; coordinator alone edits registration/integration; Sol verifies each adapter before combined execution.
- Reviewer-material inventory can run read-only during fixture testing; generated client files remain owned by T09 until frozen.

Do not fill idle agent slots with speculative refactoring. Reuse Luna for bounded follow-ups; give fresh context for independent challenge/review. Only assign the next card after accepted prerequisites; an early fixture draft cannot unblock a consumer.

## Verification commands and retained evidence

Run from `runtime/`, using the existing locked toolchain:

```sh
npm run contracts:typecheck
npm run test:contracts
npm run contracts:check
npm run typecheck:core
npm run test:core
npm run typecheck:worker
npm run test:worker
npm run build
node scripts/export-command-reference.ts --check
# After T08 adds a v4 report-path option, run the compiled-bundle harness
# with that option and a docs/v4/evidence/ destination. Do not overwrite v3 evidence.
```

Check script flags before use when changing generators. Extend scripts with explicit offline `v4` commands rather than relying on remembered ad hoc invocations. The independent verifier runs affected subsets at every gate and full integrated checks at T08/T09/T12 and after later code changes; do not rerun unchanged full suites merely to occupy agents. Use relevant existing Python plugin/package checks when package builders change. Real catalog calls and automated merchant visits are excluded from offline checks.

Each accepted task records: task ID; submitted/accepted source commit; author; independent verifier/model; acceptance authority; exact commands/output/count/exit status; expected versus actual observables; tested bundle SHA; configuration and fixture IDs; independent ledger deltas; persisted/HTTP evidence where applicable; blockers; accepted dependency commit IDs. Store sanitized durable results under `docs/v4/evidence/`. Delete temporary diagnostics only from this task, never historical tracked evidence. Never commit live credentials/session exports or databases.

Before declaring a completed step synchronized: review diff, scan newly staged files/archives for credentials, push without force, compare local/remote tip and run `python3 scripts/verify_github_sync.py`. No task completion status substitutes for a release verdict.

## Acceptance record

| Item | State | Independent verification / authority | Accepted commit / evidence |
| --- | --- | --- | --- |
| P00 | Prepared | Attached oracle copied unchanged; runtime and contract seams inspected; Luna inventories checked against source | This planning commit; no v4 implementation PASS |
| T00–T03 | Accepted | Baseline/design/SDK and revised generic offer/query output contract independently verified | [Running checkpoint ledger](../v4/STATUS.md) |
| T04 | Accepted shared engine | `e69b480` recovery; `0166223` application bridge | [Independent parent acceptance](../v4/evidence/fullT04-parent-verification.md) |
| T05 | Accepted adapter | `ff850c0` | [Independent adapter acceptance](../v4/evidence/T05-verification.md) |
| T06 | Accepted authenticated source integration | `d3e93a1` | [Independent acceptance](../v4/evidence/T06-verification.md) |
| T07–T12 | Accepted bounded offline / client frozen | Independent reports in ledger; latestb080c56/harness4175ff5; genuine visitor conditions unproven | [Running checkpoint ledger](../v4/STATUS.md) |

| T13–T15 | Pending / in progress as ledger records | No later gates accepted | [Running checkpoint ledger](../v4/STATUS.md) |

T13 accepted after actual deployment/HTTPS and quota recovery; see [final observation and verdict](../v4/evidence/T13-live-verification.md). Running tally14/16. Owner explicitly authorized four real provider auth/catalog requests total for T14, including recovery (0used at acceptance), and selected a connected signed-in ChatGPT browser. Host surface/frozen-v4 installation remains pending; no paid query is authorized beyond that total.

T14 baseline livehost/human accepted after visual-contract repair; [actual host evidence](../v4/evidence/host-acceptance.md), exact deployed bundleb90a4fd.../version1b1a52b0..., two real calls of four authorized, unchanged saved data/expiry. Tally15/16; unavailable real replacement-provider credentials/visits remain UNPROVEN for final sign-off, not fixture substitutes. T15 remains open.
