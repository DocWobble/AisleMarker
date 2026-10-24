# AisleMarker agent build history

Prepared 2026-10-23. All timestamps are UTC; Los Angeles was UTC−07:00 during these sessions. Historical outcomes below describe the recorded build, not a fresh production-health audit.

## Scope and evidence

The available histories identify **10 completed historical instances based in `/home/director/aislemarker`: seven main conversations and three child agents**. Three additional product-building conversations started elsewhere and are included because they created the backend, domain infrastructure and frontend. One shared-policy conversation is separately attributed. The current reporting instance `01a16c68-3c41-73e3-9c16-569ddeec3335` is excluded from build-time totals.

The rolling [audit log](/home/director/AUDIT_LOG.md) served as the intended index into full JSONL histories. Its three-entry retention is not treated as missing project evidence or a design defect. Session metadata and the local Codex thread registry supplied identities and parent relationships; timestamped task events supplied durations. Full source paths and turn IDs appear below and in the CSV. Git history and [release verdict](release-oracle/VERDICT.md) corroborate the final recorded artifact and release boundary. No new deployment, provider request or merchant visit was performed for this report.

This is a reconstruction of available Codex records, not proof that no deleted, external or unrecorded agent existed. A session’s starting directory is not proof that every command ran there. Backend/frontend work started in `/home/director`, so a strict directory-only filter would omit material contributions.

## Instance roster in order of first recorded task

| Instance | Session ID | First task → last task end (UTC) | Turns | Recorded agent time |
| --- | --- | --- | ---: | ---: |
| Aisle Compass | `01a13781-cd88-75f0-89b4-4cc04e38d79c` | 2026-10-13 23:03:36 → 2026-10-15 02:24:29 | 14 | 01:06:44 |
| Domain / email setup | `01a13790-9d9a-7700-86c1-df04af39dba1` | 2026-10-13 23:20:34 → 2026-10-15 00:02:09 | 8 | 00:08:56 |
| Copper Baton | `01a13d02-d252-7441-82aa-b2be300c56f9` | 2026-10-15 00:42:38 → 2026-10-17 06:06:27 | 12 | 00:13:23 |
| Shelf Compass | `01a13d2a-418c-7291-962c-7472eef4f084` | 2026-10-15 01:25:42 → 2026-10-16 23:30:56 | 6 | 00:20:20 |
| Catalog Connection | `01a1470f-3b65-7a30-a4ee-fcf4cd15787d` | 2026-10-16 23:32:23 → 2026-10-17 05:13:03 | 16 | 00:39:35 |
| List Lantern | `01a14722-967e-76d2-8198-1434bfde1188` | 2026-10-16 23:53:31 → 2026-10-17 00:11:40 | 3 | 00:10:09 |
| Link Lantern | `01a1480e-c2fe-7901-93d1-c4b581dcc40c` | 2026-10-17 04:11:29 → 2026-10-17 04:20:22 | 4 | 00:06:16 |
| Worker Compass | `01a14823-5974-7e52-b774-5631d9ef814b` | 2026-10-17 04:33:59 → 2026-10-18 10:29:26 | 4 | 00:41:59 |
| Release Compass | `01a14855-4e7f-7b42-8930-7cec08ccb331` | 2026-10-17 05:28:33 → 2026-10-17 20:28:06 | 9 | 00:39:22 |
| Oracle Compass | `01a14e8e-bdf1-7062-88a4-376017b117fb` | 2026-10-18 10:29:01 → 2026-10-18 17:03:54 | 8 | 01:32:38 |
| Pascal — oracle inventory | `01a14e9e-3f27-71b2-abb1-e8cce093dbd5` | 2026-10-18 10:45:56 → 2026-10-18 16:13:04 | 21 | 00:22:03 |
| Bernoulli — offline baseline | `01a14e9e-5939-7331-a490-f6dc3b4c2010` | 2026-10-18 10:46:02 → 2026-10-18 16:16:46 | 14 | 00:32:15 |
| Archimedes — submission inventory | `01a14e9e-6fb3-7d01-88ef-474748310e80` | 2026-10-18 10:46:08 → 2026-10-18 16:14:41 | 18 | 00:24:34 |
| Click Compass | `01a14ff8-dc01-7193-a7aa-68925def07eb` | 2026-10-18 17:04:32 → 2026-10-18 17:07:50 | 1 | 00:03:17 |

The roster’s spans contain idle gaps. They are not durations to add. Per-instance durations sum task intervals, including unsuccessful or interrupted work; child-agent intervals overlap the coordinator.

## What each instance did, in order

### Aisle Compass — Original backend and provider foundation

Session `01a13781-cd88-75f0-89b4-4cc04e38d79c`; starting directory `/home/director`.

Built the Python/FastAPI application, MCP search, provider adapters, ranking, persistence, quotas, telemetry and provisional website (Oct 13 23:30). On Oct 15 repaired Cloudflare access, corrected SerpApi parsing and spending controls, characterized search/detail endpoints with two paid requests, added complete private provider snapshots and local reranking, and produced frontend contracts. At 02:03 corrected the plugin boundary to permit rich product findings while keeping Amazon links on the website.

Contribution: Established the initial working transaction and data boundaries. The later production Worker replaced the Python hosting path; the Python implementation and tests remain in the repository. Its Container/PostgreSQL hosting recommendation was a proposal, not the deployed architecture.

Source: [rollout-2026-10-13T16-03-36-01a13781-cd88-75f0-89b4-4cc04e38d79c.jsonl](/home/director/.codex/sessions/2026/10/13/rollout-2026-10-13T16-03-36-01a13781-cd88-75f0-89b4-4cc04e38d79c.jsonl).

### Domain / email setup — Domain and mail infrastructure

Session `01a13790-9d9a-7700-86c1-df04af39dba1`; starting directory `/home/director/Codex/2026-10-13/i-j`.

Configured Cloudflare delegation and the requested hello@ forwarding rule/mail DNS. Later checked public nameserver and mail records.

Contribution: Provided domain infrastructure used by subsequent deployments. DNS and rule creation do not establish successful end-to-end mail delivery.

Source: [rollout-2026-10-13T16-19-46-01a13790-9d9a-7700-86c1-df04af39dba1.jsonl](/home/director/.codex/sessions/2026/10/13/rollout-2026-10-13T16-19-46-01a13790-9d9a-7700-86c1-df04af39dba1.jsonl).

### Copper Baton — Shared operating policy and factual audit history

Session `01a13d02-d252-7441-82aa-b2be300c56f9`; starting directory `/home/director`.

Introduced the worktree/session audit surface and completion hook (Oct 15 01:23). On Oct 17 added cross-session chronology and read-only ownership rules, separate plan references, canonical policy mirrors, and explicit factual-record requirements. Also reviewed the earlier agent workflow.

Contribution: Supported continuity across independent conversations; did not implement catalog runtime features. Listed separately from product-building time. The owner clarified during this audit that the three-entry limit is intentional: the shared surface indexes full histories. The owner also attributed the Plan-mode/hook configuration conflict to their own setup, rather than an agent failure.

Source: [rollout-2026-10-14T17-42-37-01a13d02-d252-7441-82aa-b2be300c56f9.jsonl](/home/director/.codex/sessions/2026/10/14/rollout-2026-10-14T17-42-37-01a13d02-d252-7441-82aa-b2be300c56f9.jsonl).

### Shelf Compass — Approved frontend and first public deployment

Session `01a13d2a-418c-7291-962c-7472eef4f084`; starting directory `/home/director`.

Inspected the backend handoff and DNS. An Oct 15 frontend turn ended with an error after approximately 14 minutes; this is not a successful deployment. On Oct 16 23:28 completed and verified the live frontend alpha, mobile/desktop templates, rating bars, asset hashes and policy routes. At 23:30 documented the frontend/backend deployment boundary.

Contribution: Delivered the approved website templates and public origin reused by later runtime integration. The alpha alone still returned unavailable responses for live catalog operations.

Source: [rollout-2026-10-14T18-25-41-01a13d2a-418c-7291-962c-7472eef4f084.jsonl](/home/director/.codex/sessions/2026/10/14/rollout-2026-10-14T18-25-41-01a13d2a-418c-7291-962c-7472eef4f084.jsonl).

### Catalog Connection — Runtime core, provider integration and shopper workflow

Session `01a1470f-3b65-7a30-a4ee-fcf4cd15787d`; starting directory `/home/director/aislemarker`.

Established the live provider was disconnected (Oct 16 23:33), researched Workers/D1 and prepared the toolchain, then built the independent runtime core (Oct 17 00:20): workspaces, budgets, caching, selection, compilation, publication, expiry and affiliate output. Rechecked affiliate integration and deployment progress. At 05:07 fixed and proved US/ZIP/Prime provider wiring and boolean normalization through the live MCP path. At 05:08–05:13 inventoried provider flags and expanded grocery/list instructions.

Contribution: Built the production core and closed the first genuine provider-to-MCP integration gap. Preserved quantities, substitutions and unresolved grocery lines in the shopping guidance. Runtime preparation and local tests were explicitly distinguished from deployment.

Source: [rollout-2026-10-16T16-32-23-01a1470f-3b65-7a30-a4ee-fcf4cd15787d.jsonl](/home/director/.codex/sessions/2026/10/16/rollout-2026-10-16T16-32-23-01a1470f-3b65-7a30-a4ee-fcf4cd15787d.jsonl).

### List Lantern — Executable plugin/runtime contracts

Session `01a14722-967e-76d2-8198-1434bfde1188`; starting directory `/home/director/aislemarker`.

Recommended the single Worker/D1 stack (Oct 16 23:56). Built executable validators, versioned discovery, request/response/error schemas, examples, safe projections and consistency checks by Oct 17 00:11. Preserved the legacy search tool and specified automatic host-session association with capability fallbacks.

Contribution: Gave separately implemented components a concrete interface. Its initial seven-tool contract was subsequently narrowed to six catalog-only public tools and later five public v3 tools; the initial discovery count is historical, not the final release count.

Source: [rollout-2026-10-16T16-53-31-01a14722-967e-76d2-8198-1434bfde1188.jsonl](/home/director/.codex/sessions/2026/10/16/rollout-2026-10-16T16-53-31-01a14722-967e-76d2-8198-1434bfde1188.jsonl).

### Link Lantern — Publication-only affiliate construction

Session `01a1480e-c2fe-7901-93d1-c4b581dcc40c`; starting directory `/home/director/aislemarker`.

Researched ASIN/tag construction (Oct 17 04:13), configured the supplied tag locally (04:14), recorded the SerpApi-first migration sequence (04:17), then extracted/hardened the Worker builder and Python destination validation (04:20). Tested selection order, tag override, persistence, expiry, idempotency, plugin exclusion and no extra catalog requests.

Contribution: Supplied the affiliate construction boundary reused by publication. Local tag configuration did not itself configure production; Worker Compass handled production wiring.

Source: [rollout-2026-10-16T21-11-29-01a1480e-c2fe-7901-93d1-c4b581dcc40c.jsonl](/home/director/.codex/sessions/2026/10/16/rollout-2026-10-16T21-11-29-01a1480e-c2fe-7901-93d1-c4b581dcc40c.jsonl).

### Worker Compass — Production wiring, deployment and option semantics

Session `01a14823-5974-7e52-b774-5631d9ef814b`; starting directory `/home/director/aislemarker`.

By Oct 17 04:56 connected MCP, homepage, shared ledger, D1, public-list renderer, affiliate disclosure, private capabilities and scheduled cleanup; deployed and configured credentials. Removed paid detail lookup from the public surface. At 05:26 fixed fifteen missing/miswired option regressions, including store/SNAP/badge filters, numeric sorting, departments, ad labeling and missing-evidence behavior, and deployed. On Oct 18 10:29 reported installed-connector UX probes, 20 zero-call backend scenarios and 22 locally rendered error messages.

Contribution: Turned the independent pieces into the hosted product and broadened truthful filtering. Its later UX review exposed consumer-level defects that successful component checks had not caught; that review fed subsequent hardening.

Source: [rollout-2026-10-16T21-33-58-01a14823-5974-7e52-b774-5631d9ef814b.jsonl](/home/director/.codex/sessions/2026/10/16/rollout-2026-10-16T21-33-58-01a14823-5974-7e52-b774-5631d9ef814b.jsonl).

### Release Compass — End-to-end integration and first personal ChatGPT proof

Session `01a14855-4e7f-7b42-8930-7cec08ccb331`; starting directory `/home/director/aislemarker`.

Verified cached public-list publication (Oct 17 05:30). Added the domain-challenge route, assessed readiness, rebuilt/deployed the Worker and repaired package validation. By 17:56 fixed capability access, stale replay, expired-page status and pagination; created the private development App and demonstrated actual ChatGPT search, ordered publication and next-turn recovery with independent D1/page checks. At 20:16 deployed exact 24-hour source deadlines. At 20:28 fixed sponsored redirect parsing and changed-body replay errors and completed 27 deployed integration checks.

Contribution: Closed the distinction between a live backend and a usable ChatGPT-to-public-list product. Supplied live acceptance and retention evidence. Several early turns were assessments; the later implementation and consumer proofs are separately attributable.

Source: [rollout-2026-10-16T22-28-32-01a14855-4e7f-7b42-8930-7cec08ccb331.jsonl](/home/director/.codex/sessions/2026/10/16/rollout-2026-10-16T22-28-32-01a14855-4e7f-7b42-8930-7cec08ccb331.jsonl).

### Oracle Compass — Release/security coordinator and durable private mirror

Session `01a14e8e-bdf1-7062-88a4-376017b117fb`; starting directory `/home/director/aislemarker`.

Reviewed the supplied acceptance oracle and wrote the delegation plan. Dispatched three bounded subagents on Oct 18 around 10:46. Coordinated v3 security/contract changes, anonymous OAuth, immutable publication semantics, release checkpoints, compiled-Worker isolation/budget/failure/restart/expiry probes, deployment and host acceptance evidence. By 16:53 established the private GitHub mirror and recorded the final bounded verdict. At 17:03 added and verified all-instance synchronization requirements.

Contribution: Integrated and accepted release evidence against identifiable built bytes. Kept public submission blocked on the missing complete hosted demo, publisher/domain verification and portal scans/attestations. The three child agents below were part of this instance’s execution tree; their elapsed work is counted separately in agent-time totals.

Source: [rollout-2026-10-18T03-29-00-01a14e8e-bdf1-7062-88a4-376017b117fb.jsonl](/home/director/.codex/sessions/2026/10/18/rollout-2026-10-18T03-29-00-01a14e8e-bdf1-7062-88a4-376017b117fb.jsonl).

### Pascal — oracle inventory — Oracle coverage, race probes and operational evidence

Session `01a14e9e-3f27-71b2-abb1-e8cce093dbd5`; starting directory `/home/director/aislemarker`.

First mapped existing assertions to gates. Subsequently ran local compiled fixtures/public guards, wrote mixed read/edit/publish race coverage, expanded to eight workspaces/48 operations, and tested admission floods admitting exactly 300/400 globally and 60/100 for one identity (Oct 18 15:38–15:43). Ran zero-provider public verification and investigated backup/restore mechanics, including an isolated synthetic restore drill at 16:13.

Contribution: Added independent coverage and operational evidence. Reported host-browser unavailability and uncertain backup retention/cleanup instead of claiming those gates complete. Parent: Oracle Compass.

Source: [rollout-2026-10-18T03-45-56-01a14e9e-3f27-71b2-abb1-e8cce093dbd5.jsonl](/home/director/.codex/sessions/2026/10/18/rollout-2026-10-18T03-45-56-01a14e9e-3f27-71b2-abb1-e8cce093dbd5.jsonl).

### Bernoulli — offline baseline — Independent validation and targeted regressions

Session `01a14e9e-5939-7331-a490-f6dc3b4c2010`; starting directory `/home/director/aislemarker`.

At Oct 18 10:47 reported a failing expiry case, stale generated contracts and source changes during validation. Exposed order-dependent duplicate sponsorship, then implemented conservative precedence and verified its regression (10:51). Adapted integration/OAuth/consent checks, identified stale bundled assets, ran frozen-source validation, added lifetime-budget rollover coverage, updated the public verifier and metadata assertions.

Contribution: Made integration drift and sponsorship defects reproducible and supplied independently run suite results. Initial failures remained failures until subsequent reruns; did not deploy. Parent: Oracle Compass.

Source: [rollout-2026-10-18T03-46-02-01a14e9e-5939-7331-a490-f6dc3b4c2010.jsonl](/home/director/.codex/sessions/2026/10/18/rollout-2026-10-18T03-46-02-01a14e9e-5939-7331-a490-f6dc3b4c2010.jsonl).

### Archimedes — submission inventory — Packaging, generated references and reproducible release inputs

Session `01a14e9e-6fb3-7d01-88ef-474748310e80`; starting directory `/home/director/aislemarker`.

Inventoried submission gaps, generated compact/per-tool command references and output schemas, updated shopping instructions and public metadata, created deterministic listing icons, and reproduced deployment inputs/bundle hashes. Prepared package/demo materials, verified private skill-release contents, and investigated declared-schema versus OpenAI OAuth-extension compatibility (Oct 18 10:46–16:14).

Contribution: Made the package and reference material consistent with the evolving five-tool release, and verified reproducibility. Distinguished a public-list-only video from the missing full hosted ChatGPT demo and schema checks from portal acceptance. Parent: Oracle Compass.

Source: [rollout-2026-10-18T03-46-08-01a14e9e-6fb3-7d01-88ef-474748310e80.jsonl](/home/director/.codex/sessions/2026/10/18/rollout-2026-10-18T03-46-08-01a14e9e-6fb3-7d01-88ef-474748310e80.jsonl).

### Click Compass — Anonymous click telemetry and conditional ZIP collection

Session `01a14ff8-dc01-7193-a7aa-68925def07eb`; starting directory `/home/director/aislemarker`.

On Oct 18 17:04–17:07 implemented daily D1 list-view/click totals with validation against published products, revised privacy/skills so ZIP is requested only for delivery/local-availability use cases, deployed and mirrored the checkpoint.

Contribution: Closed the unrecorded click-through measurement path and unnecessary ZIP prompt. This is the latest product change in the inspected pre-audit histories, at repository commit 7a6001a.

Source: [rollout-2026-10-18T10-04-32-01a14ff8-dc01-7193-a7aa-68925def07eb.jsonl](/home/director/.codex/sessions/2026/10/18/rollout-2026-10-18T10-04-32-01a14ff8-dc01-7193-a7aa-68925def07eb.jsonl).

## Product-level sequence

| UTC milestone | Attributable result |
| --- | --- |
| Oct 13 23:30 | Aisle Compass: local backend/application and initial checks. |
| Oct 15 01:34–02:03 | Aisle Compass: real provider characterization, full snapshots, frontend handoff and corrected output boundary. |
| Oct 16 23:28 | Shelf Compass: public frontend alpha; live catalog still disconnected. |
| Oct 17 00:11–00:20 | List Lantern: executable contracts; Catalog Connection: independent Worker runtime core. |
| Oct 17 04:20–04:56 | Link Lantern: hardened affiliate builder; Worker Compass: production wiring/deployment. |
| Oct 17 05:07–05:26 | Catalog Connection and Worker Compass: live provider corrections and option-semantics repairs. |
| Oct 17 17:56 | Release Compass: actual personal ChatGPT workflow and independent persisted-page/session proof. |
| Oct 17 20:16–20:28 | Release Compass: 24-hour retention and deployed integration corrections. |
| Oct 18 10:29 | Worker Compass: installed-connector UX review exposes remaining integration issues. |
| Oct 18 10:46–16:16 | Oracle Compass plus Pascal, Bernoulli and Archimedes: release/security implementation, independent checks and packaging evidence. |
| Oct 18 16:53–17:03 | Oracle Compass: private mirror, compiled-release evidence and synchronization enforcement. |
| Oct 18 17:07 | Click Compass: deployed anonymous telemetry and conditional ZIP behavior. |

## Effectiveness of the agent architecture

**Observed strengths.** Work was separated into frontend, executable contracts, catalog core, affiliate construction, deployment and consumer verification. Contracts and generated schemas supplied concrete handoffs. Live provider/ChatGPT/D1 checks caught defects beyond fixtures. The final oracle coordinator delegated bounded evidence work to three identifiable children and retained cross-cutting acceptance. The shared audit index successfully exposed relevant histories; the mirror and reproducible bundle evidence made later attribution and verification possible.

**Observed costs and limits.** Initial Python implementation was followed by a Worker/D1 production runtime; this is observable replacement effort, although the records do not establish that all earlier work was wasted. Passing component tests did not prevent Prime/ZIP/localization wiring defects, stale assets, duplicate sponsorship errors or installed-connector failures. Bernoulli explicitly recorded source changing during validation, requiring frozen-source reruns. Several instances revisited ownership, stack, current deployment status and release readiness before implementation proceeded. These are concrete coordination and integration costs; no defensible percentage of wasted time can be calculated from the histories alone.

**Owner clarification.** The rolling audit log is deliberately a short shared orientation surface, with full logs supplying detail. The Plan-mode/completion-hook loop is recorded as a configuration conflict acknowledged by the owner. It is not attributed here to an autonomous agent refusing authorized work. Plan mode allowed inspection but prohibited the audit write required by the hook. Its recorded task interval remains included because it consumed session time.

**Final-product boundary.** The evidence supports a deployed shopping runtime, actual private/development-host search/curation/publication, bounded security and failure checks, reproducible release bytes, private source/build mirroring and anonymous telemetry. It does not establish public plugin approval, complete public submission, commission settlement or revenue received. The release verdict explicitly retained external submission gates.

## Scope and assessment of the final concurrent QA sprint

The Oct 18 sprint was a release-hardening program spanning the entire transaction, with production changes and new verification machinery. The owner reports that it exhausted the five-hour usage quota three times during the generation, and identifies the coordinating instance as Sol with smaller Luna agents. This is owner-supplied usage/model context; quota resets and consumption were not measured by the timestamp analysis. Recorded task time, calendar time, token processing and subscription quota are distinct quantities.

The [actual oracle](release-oracle/oracle.yaml), [execution record](RELEASE_ORACLE.md), [delegation plan](RELEASE_ORACLE_DELEGATION.md) and [final verdict](release-oracle/VERDICT.md) establish the breadth:

| Workstream | Required and recorded scope |
| --- | --- |
| Capability and ownership boundaries (A01–A02) | Invalid/undisclosed commands and injection cases; forged/replayed identifiers; cross-workspace read/edit/publish attacks. Implemented anonymous OAuth, PKCE, browser-bound consent and grant-namespaced workspace ownership. Actual browser acceptance also exposed and drove fixes to consent referrer and form-action policies. |
| Spending and concurrency (A03, A10) | Counted fake provider, atomic global/per-owner limits, retry accounting, lifetime-budget rollover, competing writers and mixed private/public reads. Recorded six-session provider waves, eight-workspace/48-operation races and 400-request admission probes. |
| Catalog and rendering safety (A04, A07) | Duplicates, conflicting sponsorship, missing/contradictory fields, hostile markup, images and links; safe affiliate destinations and disclosures. Fixed order-dependent sponsorship precedence and observed malicious content through a real browser. |
| Selection and publication (A05–A06) | Cross-search selection/removal/reorder, explicit publication, idempotent retry, compare-and-swap conflicts and immutable snapshots. Changed publication behavior so a distinct publication gets a new URL and earlier public content remains fixed. |
| Time and failure safety (A08–A09) | Controlled clocks and original source deadlines; 429/500, malformed JSON, disconnects, timeout, partial-write/ledger failure and persistent process restart. Verified no false success, uncontrolled retries or collateral mutation of valid published pages in the tested cases. |
| Release identity and privacy (A11) | Reproduce deployed bytes from committed inputs; scan outputs/headers/metadata/dependencies; verify public guards, scopes, assets and private mirror. Separate source-level tests from HTTP tests of the exact compiled Worker with real local D1/KV. |
| Actual consumer acceptance (A12) | Genuine different searches in ChatGPT, multi-turn curation/publication/recovery, independent public-page and D1 readback, original TTLs and measured real-provider ledger. |
| Submission and operational evidence | Generated exact per-tool references/schemas, corrected metadata, icons, reviewer cases, development archive/private skill update, recording materials, schema-extension investigation, backup inventory and isolated restore drill. Outstanding portal/demo/identity requirements stayed explicit. |

The [validation record](release-oracle/validation-current.md) records a full wave of 39 core, 96 Worker, 67 contract and 97 passing Python tests (one Python skip), plus three TypeScript checks, generated-reference/schema drift checks and Ruff. A subsequent metadata correction received focused reruns. Those suite counts complement the browser, compiled-bundle and live-host proofs; they are not a count of newly authored tests.

The coordination architecture matched this scope: Sol retained oracle interpretation, threat modelling, shared harness design, security-sensitive changes, release identity and acceptance; three Luna children handled bounded inventories, execution, regressions, references and packaging. Assignments specified owned files, fixed expectations, forbidden operations, validator commands and escalation conditions. The record shows substantive accepted outputs from all three children, rather than merely concurrent activity.

Assessment: this sprint is positive evidence for coordinator-led decomposition of a large QA/release task. Its consumption should be assessed against the verified security, behavioral, deployment and packaging deliverables. The available records do not supply a serial Sol-only baseline, so the owner's expectation that it would have taken substantially longer without delegation is plausible but cannot be quantified here. Repeated validation caused by changing inputs is an identifiable process cost; it does not by itself establish that the overall concurrent strategy was inefficient.

## Actual code volume and code per recorded time

Measured from the pre-audit product revision **7a6001a1acaae0254676fdee9d3b633e130d4313** (Oct 18 telemetry/deployment checkpoint). The report and its later revisions are excluded. The inventory contains **113 source files, 9,011 code-bearing lines, 9,976 physical lines and 597,387 UTF-8 source bytes (583.4 KiB)**.

A code-bearing line contains a non-whitespace lexical token outside comments or Python docstrings. Inline code plus a comment counts once as code. Counts use filename-selected Pygments 2.17.2 lexers; these are physical source lines, not logical statements. Raw file bytes include comments and whitespace. HTML/Jinja, CSS and browser JavaScript contain densely packed long lines, so byte volume is included to avoid treating formatting as productivity.

### Source inventory by responsibility

| Source category | Files | Code-bearing lines | Physical lines | Source KiB |
| --- | ---: | ---: | ---: | ---: |
| Executable configuration | 5 | 45 | 46 | 2.8 |
| Python database migrations | 5 | 121 | 155 | 4.8 |
| Historical frontend deployment code | 2 | 58 | 59 | 4.5 |
| Build, export, packaging and operator tooling | 13 | 770 | 918 | 48.9 |
| Tests, fixtures and test harnesses | 31 | 3,192 | 3,539 | 205.8 |
| Production D1 migrations | 4 | 85 | 85 | 3.1 |
| Verification and release QA tooling | 8 | 995 | 1,103 | 61.5 |
| Production Worker and executable contracts | 18 | 1,766 | 1,851 | 136.8 |
| Retained Python backend | 19 | 1,848 | 2,087 | 83.9 |
| Shared website templates and browser assets | 8 | 131 | 133 | 31.4 |

**Application source across retained architectures: 4,009 code-bearing lines.** The deployed Worker/contracts + shared frontend + D1 migration path accounts for **1,982** of those lines. The remainder is retained Python backend/migrations and historical frontend-deployment source, not additional deployed services. The 1,982-line subset is a source-volume boundary, not the deployed bundle size or a complete dependency closure.

**Tests/harnesses: 3,192 lines. Tests plus verification/QA tooling: 4,187 lines, or 46.5% of all counted source.** Tests/harnesses are 0.80 lines per application line; including verification tooling gives 1.04 lines per application line. These ratios describe engineering investment, not test coverage or correctness. Standalone fixture JSON is excluded; embedded fixture strings within executable source remain part of that source. These line counts do not establish the number of test cases.

### Source inventory by language

| Language | Files | Code-bearing lines | Source KiB |
| --- | ---: | ---: | ---: |
| Python | 54 | 4,376 | 217.8 |
| TypeScript | 41 | 4,315 | 323.5 |
| JavaScript | 3 | 130 | 9.0 |
| SQL | 5 | 98 | 4.7 |
| CSS | 1 | 32 | 16.7 |
| HTML/Jinja | 6 | 27 | 10.2 |
| Dockerfile | 1 | 17 | 0.7 |
| Shell | 2 | 16 | 0.8 |

### Ratios against recorded build time

Use the complete product-building denominator (including backend/frontend/domain work): **6.802184 summed agent-hours**, or **5.264324 active wall-hours** after merging overlaps. Shared-policy work, report preparation and inter-turn gaps are excluded. These ratios divide retained source by the whole engineering task budget, including research, QA and deployment.

| Metric | Per summed agent-hour | Per active wall-hour |
| --- | ---: | ---: |
| Retained source, including tests/tooling/configuration | 1,325 code lines (22.1/minute) | 1,712 code lines (28.5/minute) |
| Application source across retained architectures | 589 code lines | 762 code lines |
| Tests, harnesses and verification tooling | 616 code lines | 795 code lines |
| Retained source bytes, including comments/whitespace | 85.8 KiB | 110.8 KiB |

These are **retained-output/time ratios**, not observed typing speed, cumulative generated code, accepted changes per hour or model inference throughput. The numerator includes retained implementations of both the original and current architecture. Generated bundles, repeated archive copies and dependency code are excluded. No LOC-per-quota or monetary efficiency claim is possible from the available usage data. No per-agent line ranking is assigned: shared-file work, bulk commits and later integration do not support reliable individual ownership from final lines.

### Measured late-build source growth

An independently hash-verified deployment checkpoint recorded **2026-10-17 20:16:21.748 UTC**, archive `25b4e40bc233c047156d58e55a070ed9dc745bc211c39f680a6798d6da3183f1.zip`, permits a bounded before/after comparison. Applying its original source allowlist to the final product yields:

| Comparable source subset | Oct 17 checkpoint | Final Oct 18 product | Change |
| --- | ---: | ---: | ---: |
| Source files | 60 | 67 | +7 |
| Code-bearing lines | 4,328 | 5,151 | +823 (+19.0%) |
| Source bytes | 285,445 | 339,275 | +53,830 (+18.9%) |

The endpoint text diff has **1,100 physical lines added and 163 removed**; seven new files and 21 changed existing files are enumerated in the measurement JSON. This is endpoint change, not all intermediate rewrites. The original checkpoint omitted runtime test suites and runtime/scripts; they are excluded from both sides rather than miscounted as new QA code. This interval also includes Oct 17 20:28 integration repairs and the final telemetry step, so it is not exclusively the concurrent QA sprint. A comprehensive sprint-only code/time rate cannot be established from that incomplete earlier checkpoint.

### Exclusions and reproducible evidence

Excluded: compiled/generated bundles and sourcemaps; archive contents and repeated builds; generated JSON schemas/command references; documentation/evidence/logs; dependencies/lockfiles; binary assets and SVG artwork; JSON/TOML/INI/YAML configuration and fixture data. Executable TypeScript configs and Dockerfile are counted separately in executable configuration. Each source file is counted once by path; retained legacy code is labeled rather than silently removed.

The [per-file inventory](AGENT_CODE_VOLUME.csv) records category, language, physical/blank/code/comment-only lines and bytes for every counted file. The [measurement JSON](AGENT_CODE_VOLUME.json) records the immutable revision, lexer rules/version, totals, denominator values, ratios and checkpoint comparison. Source token counts, complete snapshots and byte counts are independent of the report text.

## Additional efficiency metrics for agentic coding

These metrics describe this recorded build and its final QA sprint. They do not rank agents on unlike assignments or estimate a hypothetical human/serial implementation. The product scope excludes shared-policy work and all reporting turns; the final sprint is Oracle Compass plus Pascal, Bernoulli and Archimedes, including its planning, release and mirror work.

### Concurrency and delegation

| Metric and calculation | Complete product build | Final QA/release sprint |
| --- | ---: | ---: |
| Summed agent task intervals | 6h 48m 08s | 2h 51m 30s |
| Union of active intervals, overlaps counted once | 5h 15m 52s | 1h 32m 50s |
| Observed overlap factor: summed time / union time | 1.29× | 1.85× |
| Overlapped agent time: summed time − union time | 1h 32m 16s | 1h 18m 40s |
| Overlapped share: 1 − union / summed time | 22.6% | 45.9% |
| Active wall time with at least two task intervals | 20.5% | 55.1% |
| Maximum simultaneous active intervals | 4 | 4 |

For the final sprint, **46.0% of summed agent time was in the three Luna children**, and they handled **53 of 61 task intervals (86.9%)**. They produced **364,891 of 509,349 output tokens (71.6%)** and consumed **68.6% of the sprint’s uncached-input-plus-output proxy**. The coordinator produced the remaining 28.4% of output while retaining acceptance and cross-cutting implementation. Output volume measures model activity, not accepted deliverables or quality.

Child intervals overlap a coordinator interval for **99.6% of their combined active wall time**. The coordinator is therefore not an additional serial phase to add after child completion. Conversely, its intervals include waiting on children: **1.85× is interval compression, not a proven 1.85× speedup or CPU utilization**. The records do not supply a serial baseline. Nor is 45.9% a measured cost saving.

The final sprint accounts for **42.0% of all recorded product agent time**. That is consistent with a large assurance/release program, not a minor finishing step.

### Token and context efficiency

Full JSONL usage telemetry permits an additional resource accounting layer. There were **2,344 model responses with increasing usage counters** across the product sessions. **92 unchanged cumulative snapshots were excluded**. Every increase reconciled exactly with its per-response usage; there were no decreasing counters or unexplained increments. Each session is counted once; child totals are not added to the parent counter as a second copy.

| Usage metric | Complete product build | Final QA/release sprint |
| --- | ---: | ---: |
| Input tokens, including repeatedly processed cached context | 372,770,456 | 182,788,969 |
| Cached input tokens | 364,009,088 | 180,001,792 |
| Weighted input-cache share: cached / input | 97.65% | 98.48% |
| Uncached input tokens: input − cached | 8,761,368 | 2,787,177 |
| Output tokens, including reasoning | 1,123,649 | 509,349 |
| Reasoning tokens, already included in output | 419,658 | 234,570 |
| Uncached input + output, unweighted resource proxy | 9,885,017 | 3,296,526 |
| Context reuse factor: input / uncached input | 42.55× | 65.58× |

The large input total is repeated processing of conversation/context prefixes, not hundreds of millions of unique words or newly authored content. A high cache share establishes reuse in the recorded requests; it does not establish an equivalent percentage reduction in bill, latency or subscription usage.

Within the final sprint, the Luna children averaged **108,499 input tokens per response**, versus **204,555 for Sol: 47.0% smaller request contexts**. This is a concrete context-size benefit associated with the bounded assignments, although different roles and model context limits prevent a controlled causal comparison. The coordinator’s input-cache share was **99.05%**, versus **97.88%** for the children. Model identity is verified in turn contexts: the sprint coordinator used `gpt-6.1-sol`; its three children used `gpt-6-luna`. An earlier Release Compass session also used `gpt-5.6-luna` for some turns, so the whole build is not accurately described as Sol-only outside the final sprint.

Linking resource use to retained code gives **8.02 retained code-bearing lines per 1,000 output tokens**, or **912 lines per million uncached-input-plus-output tokens**. The numerator is the 9,011-line retained source inventory, including tests/tooling; outputs also include reasoning, explanations, tool arguments, rewritten code and other work. These are audit-normalized output/resource ratios, not code-token conversion rates, generated-code acceptance rates or cross-model quality benchmarks.

### Completion boundaries and resource interruptions

Of **126 historical product task intervals**, **116 ended normally (92.1%)**, **7 ended with `usage_limit_exceeded` (5.6%)**, and **3 were superseded without a completion event (2.4%)**. All seven recorded task-error codes are quota interruptions. These are termination statistics, not a 92.1% feature-success rate or a 5.6% coding-defect rate. Useful implementation can precede a quota interruption.

The final sprint has three quota-ended intervals across the coordinator and children; two share the same exhaustion period. Such records count affected intervals, not unique account-level quota exhaustions. The owner’s account of consuming the five-hour allowance three times remains separately attributed. Account-wide percentage snapshots and different model buckets cannot be added as if they were task-local costs or hours of compute.

There is insufficient evidence for first-pass feature acceptance, bugs per agent-hour, owner intervention time, token prices, dollar ROI, subscription-quota efficiency, or savings against a serial/human baseline. Counts of tool calls, messages or test executions would not by themselves establish those quantities.

### Verification economy and bounded change amplification

The retained source already shows **46.5% invested in tests/harnesses/verification**, or **1.04 verification lines per application line**. External-request records add a different efficiency measure: the compiled-release test exercised **eight check groups with seven fake provider dispatches and zero real provider requests**. The earlier backend UX harness exercised **20 scenarios without changing the provider ledger**. The final cached host workflow surfaced **94 candidates and published an ordered list with zero additional provider calls**. These are observed examples of verification and reuse without paid retrieval, not an estimated number of credits saved or a production-wide cache hit rate.

At final release readback the provider ledger had **10 completed attempts against the authorized cumulative ceiling of 20 (50% used)**. A ceiling is a safety allowance, not a target or evidence that the other 50% was saved against an equivalent workload.

For the earlier hash-verified source subset, the endpoint diff contains **1,100 added and 163 removed physical lines**. Thus **endpoint edit amplification = (1,100 + 163) / (1,100 − 163) = 1.35×** gross changed lines per net added line; removed lines are **12.9% of changed lines**. This excludes omitted test trees and intermediate edits and spans more than the final sprint. It characterizes retained endpoint change, not wasted effort, total rewrites or defect repair. A true rework/acceptance rate cannot be recovered from these endpoints.

Evidence: [machine-readable metrics and derivations](AGENT_EFFICIENCY_METRICS.json), [per-instance resource ledger](AGENT_EFFICIENCY_METRICS.csv), [task interval ledger](AGENT_BUILD_HISTORY.csv), [per-file code inventory](AGENT_CODE_VOLUME.csv), [compiled release probes](release-oracle/release-bundle-blackbox.json), and [release verdict](release-oracle/VERDICT.md). The metrics JSON includes source-log hashes and model-level token accounting for independent checking.

## Timestamped turn ledger

Every recorded task interval is listed here; use the exact turn ID in its instance’s source JSONL for commands, tool results and full responses. “Error” means a task ended with a recorded error, not that all preceding changes were absent. An interrupted interval ends at the last recorded activity before the next task. The companion CSV preserves millisecond timestamps and unrounded seconds.

### Aisle Compass

| Start UTC | End UTC | Duration | End condition | Turn ID |
| --- | --- | ---: | --- | --- |
| 2026-10-13 23:03:36 | 2026-10-13 23:03:39 | 00:00:03 | completed | `01a13781-cf3a-7233-a738-785b2c5ff415` |
| 2026-10-13 23:03:43 | 2026-10-13 23:30:20 | 00:26:37 | completed | `01a13781-eabf-76d2-9b0d-f27ea5114f5f` |
| 2026-10-15 00:03:17 | 2026-10-15 00:04:41 | 00:01:24 | completed | `01a13cde-cdb6-7bd3-867c-362c41ebca47` |
| 2026-10-15 00:05:51 | 2026-10-15 00:09:55 | 00:04:04 | completed | `01a13ce1-279b-78c0-9cb8-0df3f862b598` |
| 2026-10-15 00:10:48 | 2026-10-15 00:14:20 | 00:03:32 | completed | `01a13ce5-b17b-7720-b978-3998a5156863` |
| 2026-10-15 00:31:25 | 2026-10-15 00:34:52 | 00:03:28 | completed | `01a13cf8-8fe2-7f31-8ce2-dcb5f716b1cd` |
| 2026-10-15 00:34:52 | 2026-10-15 00:38:18 | 00:03:26 | completed | `01a13cfb-bac5-7460-b52f-394c3f9e3735` |
| 2026-10-15 01:30:44 | 2026-10-15 01:34:26 | 00:03:42 | completed | `01a13d2e-e096-77c1-a58c-235195061137` |
| 2026-10-15 01:34:26 | 2026-10-15 01:34:42 | 00:00:16 | completed | `01a13d32-4424-75d0-96a8-a9343c75b00b` |
| 2026-10-15 01:37:46 | 2026-10-15 01:43:51 | 00:06:05 | completed | `01a13d35-4f89-7a80-a688-7e80bd697235` |
| 2026-10-15 01:50:36 | 2026-10-15 01:54:33 | 00:03:57 | completed | `01a13d41-0e1d-7c73-a94b-3bf9bee9db2a` |
| 2026-10-15 01:55:44 | 2026-10-15 02:03:10 | 00:07:26 | completed | `01a13d45-c340-7ed1-a6d3-8e7ea5fb5825` |
| 2026-10-15 02:19:44 | 2026-10-15 02:20:26 | 00:00:41 | completed | `01a13d5b-bd46-7842-963a-e2bdfa2ce438` |
| 2026-10-15 02:22:27 | 2026-10-15 02:24:29 | 00:02:02 | error completion | `01a13d5e-390d-7082-88eb-15be6ca18390` |

### Domain / email setup

| Start UTC | End UTC | Duration | End condition | Turn ID |
| --- | --- | ---: | --- | --- |
| 2026-10-13 23:20:34 | 2026-10-13 23:22:02 | 00:01:28 | completed | `01a13791-55d8-7811-8a67-be3654c8bd21` |
| 2026-10-13 23:22:52 | 2026-10-13 23:24:15 | 00:01:23 | completed | `01a13793-7224-76b2-8c00-c1f3142f3b4b` |
| 2026-10-13 23:25:56 | 2026-10-13 23:27:07 | 00:01:11 | completed | `01a13796-404b-7141-8def-367f9b2ad3bf` |
| 2026-10-13 23:27:30 | 2026-10-13 23:29:29 | 00:01:59 | completed | `01a13797-b002-72a0-8075-c1dff867c809` |
| 2026-10-14 23:58:31 | 2026-10-14 23:59:13 | 00:00:42 | completed | `01a13cda-7176-7193-965a-437a59efc269` |
| 2026-10-14 23:59:31 | 2026-10-14 23:59:42 | 00:00:11 | completed | `01a13cdb-5adf-7713-bf5a-57ffe234e4e7` |
| 2026-10-14 23:59:54 | 2026-10-15 00:00:06 | 00:00:11 | completed | `01a13cdb-b7d5-7870-ac43-bd20f26cdf3b` |
| 2026-10-15 00:00:20 | 2026-10-15 00:02:09 | 00:01:49 | completed | `01a13cdc-1b34-70b0-89c7-098c525575a3` |

### Copper Baton

| Start UTC | End UTC | Duration | End condition | Turn ID |
| --- | --- | ---: | --- | --- |
| 2026-10-15 00:42:38 | 2026-10-15 00:42:47 | 00:00:09 | completed | `01a13d02-d617-7ac1-916c-b1771f8b2714` |
| 2026-10-15 00:43:25 | 2026-10-15 00:43:34 | 00:00:09 | completed | `01a13d03-8f7f-7992-9caf-25ebadd5ee8b` |
| 2026-10-15 01:18:53 | 2026-10-15 01:23:16 | 00:04:23 | completed | `01a13d24-073a-7811-b305-433545854cbe` |
| 2026-10-17 05:32:03 | 2026-10-17 05:32:28 | 00:00:25 | completed | `01a14858-84db-7861-a255-5cf996a54358` |
| 2026-10-17 05:35:23 | 2026-10-17 05:35:52 | 00:00:29 | completed | `01a1485b-92e4-7511-90d3-214b984facc0` |
| 2026-10-17 05:36:29 | 2026-10-17 05:36:59 | 00:00:31 | completed | `01a1485c-938a-70a3-b934-8b7b4c1a4cbc` |
| 2026-10-17 05:49:09 | 2026-10-17 05:50:22 | 00:01:13 | completed | `01a14868-2c0b-7fd3-bb1a-6cad8046dd5a` |
| 2026-10-17 05:51:41 | 2026-10-17 05:53:50 | 00:02:09 | completed | `01a1486a-7f32-7e02-83bd-07f5f456ad59` |
| 2026-10-17 05:58:10 | 2026-10-17 06:00:48 | 00:02:38 | completed | `01a14870-6d48-7473-93a4-6ae2b969d7e9` |
| 2026-10-17 06:02:40 | 2026-10-17 06:03:05 | 00:00:25 | completed | `01a14874-8f2c-7492-9fc5-6229c715fa41` |
| 2026-10-17 06:05:02 | 2026-10-17 06:05:38 | 00:00:35 | completed | `01a14876-b9c3-71e3-8acc-9ccad8a1c3c1` |
| 2026-10-17 06:06:11 | 2026-10-17 06:06:27 | 00:00:16 | error completion | `01a14877-c70b-70b3-975a-779b24d58008` |

### Shelf Compass

| Start UTC | End UTC | Duration | End condition | Turn ID |
| --- | --- | ---: | --- | --- |
| 2026-10-15 01:25:42 | 2026-10-15 01:26:17 | 00:00:35 | completed | `01a13d2a-44f7-7000-8cb6-06d7fd99fb73` |
| 2026-10-15 02:03:55 | 2026-10-15 02:04:27 | 00:00:32 | completed | `01a13d4d-4141-7f83-a326-8938c42b3866` |
| 2026-10-15 02:05:12 | 2026-10-15 02:06:08 | 00:00:56 | completed | `01a13d4e-6c12-7cb2-91c4-8df59f56e2da` |
| 2026-10-15 02:10:24 | 2026-10-15 02:24:21 | 00:13:57 | error completion | `01a13d53-307c-7492-9cbd-3d20a3e59277` |
| 2026-10-16 23:25:36 | 2026-10-16 23:28:31 | 00:02:55 | completed | `01a14709-0743-77b1-869c-d21beb1e3b46` |
| 2026-10-16 23:29:30 | 2026-10-16 23:30:56 | 00:01:26 | completed | `01a1470c-98bb-7553-a388-a25da186e050` |

### Catalog Connection

| Start UTC | End UTC | Duration | End condition | Turn ID |
| --- | --- | ---: | --- | --- |
| 2026-10-16 23:32:23 | 2026-10-16 23:33:03 | 00:00:40 | completed | `01a1470f-3d2e-7350-8306-422213436632` |
| 2026-10-16 23:33:36 | 2026-10-16 23:34:28 | 00:00:52 | interrupted: last recorded activity before next task | `01a14710-597a-77b2-b9cf-c19160ec2094` |
| 2026-10-16 23:35:31 | 2026-10-16 23:37:36 | 00:02:05 | completed | `01a14712-1d94-7cd1-be5c-eb8b3f72acea` |
| 2026-10-16 23:39:19 | 2026-10-16 23:39:51 | 00:00:32 | completed | `01a14715-9755-7c00-8580-9d056bc6d793` |
| 2026-10-16 23:42:02 | 2026-10-16 23:42:44 | 00:00:42 | completed | `01a14718-146e-7302-9d42-61fbdf624332` |
| 2026-10-16 23:45:08 | 2026-10-16 23:45:24 | 00:00:16 | completed | `01a1471a-e9ae-73f3-b296-7dc7c0227380` |
| 2026-10-16 23:47:20 | 2026-10-16 23:52:57 | 00:05:37 | completed | `01a1471c-edeb-7e20-9d58-635dfda3583e` |
| 2026-10-16 23:58:12 | 2026-10-16 23:58:44 | 00:00:32 | completed | `01a14726-e17f-7c71-a85b-5397a107d20e` |
| 2026-10-17 00:00:25 | 2026-10-17 00:01:35 | 00:01:10 | completed | `01a14728-e7fe-77f3-8489-12995e2213af` |
| 2026-10-17 00:07:06 | 2026-10-17 00:20:02 | 00:12:57 | completed | `01a1472f-048d-7171-a85a-63836f617c7d` |
| 2026-10-17 04:23:13 | 2026-10-17 04:25:05 | 00:01:52 | completed | `01a14819-80ea-7883-aa76-dee52b336afb` |
| 2026-10-17 04:26:07 | 2026-10-17 04:26:36 | 00:00:29 | completed | `01a1481c-2816-7cb2-9283-9ceec420b8ac` |
| 2026-10-17 04:56:54 | 2026-10-17 04:57:45 | 00:00:51 | completed | `01a14838-589b-73b3-949d-3c1c2337e368` |
| 2026-10-17 04:59:05 | 2026-10-17 05:07:05 | 00:08:00 | completed | `01a1483a-57d7-7d82-a239-d7f665067ebf` |
| 2026-10-17 05:07:22 | 2026-10-17 05:08:46 | 00:01:24 | completed | `01a14841-ee1c-7dc1-bb30-4d79d14422ba` |
| 2026-10-17 05:11:27 | 2026-10-17 05:13:03 | 00:01:36 | completed | `01a14845-a9b2-7441-adcc-eb976ce4bf7f` |

### List Lantern

| Start UTC | End UTC | Duration | End condition | Turn ID |
| --- | --- | ---: | --- | --- |
| 2026-10-16 23:53:31 | 2026-10-16 23:54:07 | 00:00:35 | interrupted: last recorded activity before next task | `01a14722-983b-7942-a126-a288ae401d38` |
| 2026-10-16 23:55:35 | 2026-10-16 23:56:13 | 00:00:38 | completed | `01a14724-7b19-7150-ac11-bc719d20ddbf` |
| 2026-10-17 00:02:44 | 2026-10-17 00:11:40 | 00:08:56 | completed | `01a1472b-0640-72b1-9c5e-73c4a1db1632` |

### Link Lantern

| Start UTC | End UTC | Duration | End condition | Turn ID |
| --- | --- | ---: | --- | --- |
| 2026-10-17 04:11:29 | 2026-10-17 04:13:09 | 00:01:40 | completed | `01a1480e-c52b-7431-9553-86730d29b1e7` |
| 2026-10-17 04:13:44 | 2026-10-17 04:14:21 | 00:00:38 | completed | `01a14810-d15e-7c83-a6f9-702f4a4017aa` |
| 2026-10-17 04:16:14 | 2026-10-17 04:17:28 | 00:01:14 | completed | `01a14813-1cb7-7241-8e7a-8da43182d341` |
| 2026-10-17 04:17:37 | 2026-10-17 04:20:22 | 00:02:44 | completed | `01a14814-624b-79e3-ba3a-081c45c5b07c` |

### Worker Compass

| Start UTC | End UTC | Duration | End condition | Turn ID |
| --- | --- | ---: | --- | --- |
| 2026-10-17 04:33:59 | 2026-10-17 04:56:38 | 00:22:39 | completed | `01a14823-5b39-7bb0-b267-91ea82e90247` |
| 2026-10-17 05:14:14 | 2026-10-17 05:26:39 | 00:12:25 | completed | `01a14848-375a-7003-9d04-01a47ef93d02` |
| 2026-10-17 20:29:22 | 2026-10-17 20:34:21 | 00:04:59 | error completion | `01a14b8e-0904-7ab2-8504-99573dc2165a` |
| 2026-10-18 10:27:31 | 2026-10-18 10:29:26 | 00:01:56 | completed | `01a14e8d-635f-7fd2-8751-922cdb9a76f8` |

### Release Compass

| Start UTC | End UTC | Duration | End condition | Turn ID |
| --- | --- | ---: | --- | --- |
| 2026-10-17 05:28:33 | 2026-10-17 05:30:38 | 00:02:06 | completed | `01a14855-502f-7342-b57a-5ce6bbaf0ee1` |
| 2026-10-17 06:09:41 | 2026-10-17 06:09:41 | 00:00:00 | error completion | `01a1487a-fa76-76f3-bd0c-7708d00c028e` |
| 2026-10-17 17:08:24 | 2026-10-17 17:09:36 | 00:01:12 | completed | `01a14ad6-0c97-7303-be92-a3b0c16394a4` |
| 2026-10-17 17:16:22 | 2026-10-17 17:17:44 | 00:01:22 | completed | `01a14add-580a-7e52-9d1a-6a64ce606ec8` |
| 2026-10-17 17:21:58 | 2026-10-17 17:22:54 | 00:00:57 | completed | `01a14ae2-776f-7932-b94e-235441903ff3` |
| 2026-10-17 17:31:34 | 2026-10-17 17:33:26 | 00:01:52 | completed | `01a14aeb-43e1-7b63-b843-07ed7ce4216b` |
| 2026-10-17 17:36:31 | 2026-10-17 17:56:33 | 00:20:02 | completed | `01a14aef-cade-7673-8e26-284383914205` |
| 2026-10-17 20:10:36 | 2026-10-17 20:16:33 | 00:05:57 | completed | `01a14b7c-dc29-7183-919a-ba27248a232b` |
| 2026-10-17 20:22:12 | 2026-10-17 20:28:06 | 00:05:53 | completed | `01a14b87-7b78-72d0-8e23-19e5e8faaf67` |

### Oracle Compass

| Start UTC | End UTC | Duration | End condition | Turn ID |
| --- | --- | ---: | --- | --- |
| 2026-10-18 10:29:01 | 2026-10-18 10:29:50 | 00:00:49 | completed | `01a14e8e-c2a9-7711-9b30-90a844a8d107` |
| 2026-10-18 10:33:53 | 2026-10-18 10:34:09 | 00:00:16 | completed | `01a14e93-382c-7d90-9779-d6ef70c11bd4` |
| 2026-10-18 10:37:01 | 2026-10-18 10:38:17 | 00:01:16 | completed | `01a14e96-1798-79c1-93c7-0621709b5f00` |
| 2026-10-18 10:39:41 | 2026-10-18 10:45:28 | 00:05:47 | interrupted: last recorded activity before next task | `01a14e98-8861-7a80-b66c-1501ebbe2791` |
| 2026-10-18 10:45:45 | 2026-10-18 11:15:44 | 00:29:59 | error completion | `01a14e9e-158c-72d0-9e47-99e8b5f5e4f3` |
| 2026-10-18 15:36:33 | 2026-10-18 16:16:34 | 00:40:01 | error completion | `01a14fa8-5167-79a1-9ba5-10eecab346bd` |
| 2026-10-18 16:41:09 | 2026-10-18 16:53:55 | 00:12:46 | completed | `01a14fe3-758c-7ca0-b043-f57619ce794f` |
| 2026-10-18 17:02:11 | 2026-10-18 17:03:54 | 00:01:42 | completed | `01a14ff6-b984-71b1-b9f9-be2b96afa30b` |

### Pascal — oracle inventory

| Start UTC | End UTC | Duration | End condition | Turn ID |
| --- | --- | ---: | --- | --- |
| 2026-10-18 10:45:56 | 2026-10-18 10:46:16 | 00:00:20 | completed | `01a14e9e-3f58-77c3-b6c9-6e532bc67a01` |
| 2026-10-18 10:46:30 | 2026-10-18 10:48:34 | 00:02:04 | completed | `01a14e9e-c529-7a40-bdd7-6ab64167ec2e` |
| 2026-10-18 10:48:52 | 2026-10-18 10:49:51 | 00:00:59 | completed | `01a14ea0-eefa-7bc2-8a47-490898ed7d24` |
| 2026-10-18 10:50:34 | 2026-10-18 10:51:11 | 00:00:37 | completed | `01a14ea2-7f6f-7260-9406-f1612551b797` |
| 2026-10-18 10:51:58 | 2026-10-18 10:53:10 | 00:01:11 | completed | `01a14ea3-c845-79c2-8454-4858807a85d0` |
| 2026-10-18 10:56:09 | 2026-10-18 10:57:43 | 00:01:34 | completed | `01a14ea7-9b8b-7b72-bc23-240f9c1591ac` |
| 2026-10-18 10:59:55 | 2026-10-18 11:02:16 | 00:02:21 | completed | `01a14eab-0fa3-78a0-aaf7-85e658a8f60a` |
| 2026-10-18 11:03:37 | 2026-10-18 11:04:00 | 00:00:22 | completed | `01a14eae-72d3-71a2-a586-68b830870ced` |
| 2026-10-18 11:04:39 | 2026-10-18 11:07:09 | 00:02:31 | completed | `01a14eaf-62e9-7b03-afac-0cdc08a21b75` |
| 2026-10-18 11:09:59 | 2026-10-18 11:10:10 | 00:00:10 | completed | `01a14eb4-4696-7f60-bba4-c0bee2d9e34c` |
| 2026-10-18 15:36:58 | 2026-10-18 15:37:55 | 00:00:56 | completed | `01a14fa8-b51e-7451-8a66-158eda0aefaa` |
| 2026-10-18 15:38:06 | 2026-10-18 15:38:56 | 00:00:50 | completed | `01a14fa9-bdba-7d03-883e-2b8b937a837c` |
| 2026-10-18 15:39:51 | 2026-10-18 15:40:13 | 00:00:22 | completed | `01a14fab-5820-70a2-8898-976368751289` |
| 2026-10-18 15:41:15 | 2026-10-18 15:41:55 | 00:00:40 | completed | `01a14fac-9f15-7db3-9bda-6cc286c98793` |
| 2026-10-18 15:42:12 | 2026-10-18 15:43:11 | 00:00:59 | completed | `01a14fad-7d8d-78c0-bf26-3bbcd244e5ab` |
| 2026-10-18 15:45:41 | 2026-10-18 15:46:26 | 00:00:45 | completed | `01a14fb0-ad09-7791-a29b-0862c779360c` |
| 2026-10-18 15:47:55 | 2026-10-18 15:48:20 | 00:00:25 | completed | `01a14fb2-b92c-7d01-8e11-97ceaccde4e9` |
| 2026-10-18 15:57:53 | 2026-10-18 15:58:14 | 00:00:21 | completed | `01a14fbb-d9a8-7b31-8ee8-b5115ea7a8d9` |
| 2026-10-18 16:01:38 | 2026-10-18 16:01:58 | 00:00:20 | completed | `01a14fbf-4864-70f0-98e7-d4366a8df882` |
| 2026-10-18 16:07:38 | 2026-10-18 16:10:17 | 00:02:39 | completed | `01a14fc4-c674-7381-9adf-b73928c3c15d` |
| 2026-10-18 16:11:29 | 2026-10-18 16:13:04 | 00:01:36 | completed | `01a14fc8-4c1f-7c30-bfbe-5344c5aa662a` |

### Bernoulli — offline baseline

| Start UTC | End UTC | Duration | End condition | Turn ID |
| --- | --- | ---: | --- | --- |
| 2026-10-18 10:46:02 | 2026-10-18 10:47:28 | 00:01:26 | completed | `01a14e9e-596b-7ed2-a3bc-62909dd6a0bf` |
| 2026-10-18 10:47:38 | 2026-10-18 10:49:52 | 00:02:14 | completed | `01a14e9f-cf2b-7993-9485-e7e96945b869` |
| 2026-10-18 10:50:06 | 2026-10-18 10:51:07 | 00:01:01 | completed | `01a14ea2-10c2-7012-8b37-f8de7b029884` |
| 2026-10-18 10:52:04 | 2026-10-18 10:53:48 | 00:01:44 | completed | `01a14ea3-dee3-76f3-9641-6e1751d4a9a2` |
| 2026-10-18 10:56:16 | 2026-10-18 10:57:25 | 00:01:09 | completed | `01a14ea7-b5d0-72b1-801a-2aeaa48cb7de` |
| 2026-10-18 11:00:35 | 2026-10-18 11:04:48 | 00:04:13 | completed | `01a14eab-aa94-7be0-95ef-7ca66ba21e8f` |
| 2026-10-18 11:05:22 | 2026-10-18 11:06:39 | 00:01:17 | completed | `01a14eb0-0baa-73e0-a9ea-baeaf66226ad` |
| 2026-10-18 11:07:47 | 2026-10-18 11:08:44 | 00:00:57 | completed | `01a14eb2-416e-7f43-b00b-2c5df3b817ca` |
| 2026-10-18 11:10:44 | 2026-10-18 11:11:12 | 00:00:27 | completed | `01a14eb4-f5a6-7c42-85de-fd4073daf1f1` |
| 2026-10-18 15:36:54 | 2026-10-18 15:37:31 | 00:00:38 | completed | `01a14fa8-a2e0-7bc2-b75d-ee094d90faa9` |
| 2026-10-18 15:38:25 | 2026-10-18 15:38:40 | 00:00:14 | completed | `01a14faa-08c0-7331-8960-52de2f087899` |
| 2026-10-18 15:40:37 | 2026-10-18 15:56:13 | 00:15:36 | completed | `01a14fac-0a64-7e11-a5c9-2fd02b361c46` |
| 2026-10-18 16:00:02 | 2026-10-18 16:00:28 | 00:00:26 | completed | `01a14fbd-d2d5-7ea0-87cf-6262ea1db7b3` |
| 2026-10-18 16:15:55 | 2026-10-18 16:16:46 | 00:00:52 | error completion | `01a14fcc-5a9e-7ae3-9c18-a4c5d8c652cb` |

### Archimedes — submission inventory

| Start UTC | End UTC | Duration | End condition | Turn ID |
| --- | --- | ---: | --- | --- |
| 2026-10-18 10:46:08 | 2026-10-18 10:46:43 | 00:00:35 | completed | `01a14e9e-6fe4-75a2-9a90-38c35d045f85` |
| 2026-10-18 10:47:10 | 2026-10-18 10:48:04 | 00:00:55 | completed | `01a14e9f-5fb3-77e0-b9ec-40f4bc3ae67f` |
| 2026-10-18 10:51:17 | 2026-10-18 10:52:48 | 00:01:31 | completed | `01a14ea3-24ef-73e0-9389-38730b5795bb` |
| 2026-10-18 10:54:52 | 2026-10-18 10:57:15 | 00:02:22 | completed | `01a14ea6-6f46-7741-bd85-bb34ac68bbba` |
| 2026-10-18 10:57:45 | 2026-10-18 10:58:45 | 00:01:00 | completed | `01a14ea9-124a-7433-bfc9-cdf5e3e9f026` |
| 2026-10-18 11:00:46 | 2026-10-18 11:01:42 | 00:00:56 | completed | `01a14eab-d51d-7ad0-bc86-1f121915a49d` |
| 2026-10-18 11:12:31 | 2026-10-18 11:13:24 | 00:00:53 | completed | `01a14eb6-9581-7b41-84ad-b97637ebe071` |
| 2026-10-18 15:38:40 | 2026-10-18 15:40:04 | 00:01:24 | completed | `01a14faa-4128-7811-b22c-6cc3cde91b68` |
| 2026-10-18 15:45:37 | 2026-10-18 15:46:55 | 00:01:19 | completed | `01a14fb0-9d9c-7642-92a3-ecdc4b1b809d` |
| 2026-10-18 15:48:50 | 2026-10-18 15:49:52 | 00:01:02 | completed | `01a14fb3-91b9-74a0-b166-f3b6dbd95980` |
| 2026-10-18 15:50:23 | 2026-10-18 15:54:05 | 00:03:42 | completed | `01a14fb4-fd34-7103-9aab-a99f9cc5a32e` |
| 2026-10-18 15:57:47 | 2026-10-18 15:59:47 | 00:02:00 | completed | `01a14fbb-c0bf-78a3-a83c-1be99003f985` |
| 2026-10-18 16:01:33 | 2026-10-18 16:02:06 | 00:00:33 | completed | `01a14fbf-35cf-7bf3-b29d-4f83433b8ae5` |
| 2026-10-18 16:04:36 | 2026-10-18 16:05:38 | 00:01:01 | completed | `01a14fc2-0189-7741-acbb-4e6b78be1885` |
| 2026-10-18 16:06:25 | 2026-10-18 16:08:23 | 00:01:58 | completed | `01a14fc3-a994-7482-a2db-2894b429f719` |
| 2026-10-18 16:08:44 | 2026-10-18 16:10:36 | 00:01:52 | completed | `01a14fc5-c9b8-7341-b6a9-937fdec1e2f4` |
| 2026-10-18 16:11:42 | 2026-10-18 16:12:20 | 00:00:39 | completed | `01a14fc8-7f49-7840-84f2-b499f1cfc1ce` |
| 2026-10-18 16:13:49 | 2026-10-18 16:14:41 | 00:00:52 | completed | `01a14fca-7079-7e01-9aea-1550d86098de` |

### Click Compass

| Start UTC | End UTC | Duration | End condition | Turn ID |
| --- | --- | ---: | --- | --- |
| 2026-10-18 17:04:32 | 2026-10-18 17:07:50 | 00:03:17 | completed | `01a14ff8-e0cc-7c81-a70a-200a60061b80` |

## Total coding time: calculation and limits

Exact time spent typing or modifying code cannot be recovered. The reproducible proxy is **recorded agent task time**, which includes planning, research, tool execution, tests, deployment, responses, waits within active turns, and unsuccessful work. Inter-turn gaps are excluded. A `task_started` opens an interval and `task_complete` closes it; when the next start supersedes an unclosed task, the prior interval closes at its last recorded activity. No arbitrary idle cutoff is applied.

| Scope | Summed agent task time | Active wall time, overlapping intervals counted once |
| --- | ---: | ---: |
| Strict AisleMarker starting directory | **05:12:09** (18728.539 seconds) | **03:48:29** (13708.679 seconds) |
| Complete product build, including backend/frontend/domain | **06:48:08** (24487.864 seconds) | **05:15:52** (18951.565 seconds) |
| Product build plus shared-policy work | **07:01:31** (25291.202 seconds) | **05:29:15** (19754.903 seconds) |

Calendar span for the complete product build: **2026-10-13 23:03:36.512 → 2026-10-18 17:07:50.175 UTC**, or **4 days, 18:04:13.663**. This includes nights and gaps and is not coding time. Human owner effort, monetary compute cost and unrecorded work are not measured. Recorded token processing and cache reuse are measured in the efficiency section above; no token pricing or subscription-cost conversion is inferred.

**Total for producing the product: 6 hours, 48 minutes, 8 seconds of summed recorded agent task time; 5 hours, 15 minutes, 52 seconds with concurrent work counted once.** The strict directory-only total is 5 hours, 12 minutes, 9 seconds. These are task-time measurements, not an exact code-editing stopwatch.
