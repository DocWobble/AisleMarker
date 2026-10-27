# v4 execution checkpoint ledger

Implementation branch: `feat/provider-neutral-v4` on `origin`.
Implementation worktree: `/home/director/worktrees/aislemarker-v4`.
Plan: [implementation checklist](../plans/2026-10-24-v4-provider-neutral-implementation.md).
Authority: [Three Oracles](../specs/AisleMarker_v4_Three_Oracles.html).

Tally: **14 / 16 implementation checkpoints accepted**. Planning P00 is complete and excluded from the denominator.
Production v4 uploaded: version32f0c0da-ebab-45be-9bd4-dc036dfcff86 at100%, tested moduleef54bfc... downloaded/hash-verified; T13 deployment/HTTPS accepted; T14 awaits genuine installed-v4 host access. Four-request live allowance authorized,0used.

## Restart procedure — read before changing code

1. Read `/home/director/AUDIT_LOG.md` and the canonical `/home/director/AGENTS.md`.
2. Inspect `git status`, `git worktree list`, remotes and running agents/processes. Fetch `origin`; read this file from the latest `origin/feat/provider-neutral-v4` before trusting a copy on `main`.
3. Reuse the implementation worktree/branch. Do not create a replacement checkout, reset, clean or overwrite unfinished files. Inspect dirty diffs and task cards; an interrupted write is not an accepted checkpoint.
4. Read the task table, acceptance evidence and exact accepted commit. Do not repeat accepted work merely because the conversation restarted. Rerun only if a relevant dependency changed, evidence is missing/contradictory, or a recorded check was interrupted.
5. For an in-progress task, inspect its card, output files and any running process first. Resume from the first unverified substep. Completed command results remain evidence; absence of a completion record means inspect artifacts rather than assume success.
6. Re-establish one Luna implementer by default; activate an independent Sol verifier when a candidate is ready. Add a second Luna only for disjoint files consuming accepted interfaces. Agent IDs are ephemeral; durable task cards and commits are authority. Never accept an author's own implementation.
7. Each bounded substep gets a local commit and remote push before a dependent task starts. Commit coherent partial work explicitly as WIP if interrupted; it does not increment acceptance. Never mark a task accepted before independent verification. Remote lag/dirty work is reported, not described as backed up.
8. Update this ledger and the plan checkbox only after acceptance; preserve prior evidence and record any invalidation. An abrupt quota kill may leave an uncommitted last substep: recover its files instead of replaying the whole task.

## Execution efficiency tracking

The [quota-efficient protocol](../plans/2026-10-24-v4-provider-neutral-implementation.md#quota-efficient-execution-protocol--adopted-2026-10-26) governs new work. Default: one Luna author, then independent Sol review; a second author requires disjoint files and accepted interfaces. Reuse unchanged evidence and record reasons for repeated checks. Counts below cover observed work after protocol adoption unless stated otherwise; unknown prior counts are not zero. Token usage is unavailable unless explicitly observed.

| Checkpoint | Assignments | Repair rounds | Repeated verification / reason | Interruptions | Outcome |
| --- | --- | --- | --- | --- | --- |
| T07 | Prior count unknown; new 4 (Sol slice review, Luna privacy, privacy resume, Sol parent review) | Prior count unknown; new 0 | Independent slice checks; MIME regression, route wiring, currency assertion correction and privacy overlay checks | None observed since adoption | ACCEPT4b627db; core120/Worker134/privacy1 + independent HTTP/D1 probes |
| T08 | 2 (Luna options; Sol parent review) | 1 coverage repair | Root initial run; Sol candidate run; Sol final repeat required for permanent header/expired-image/HEAD/click assertions. No unchanged full-suite repeat | None observed | ACCEPT3ea76f5;9groups/6controls/11fake/0real |
| T09 | 4 (Luna references; Sol review; Luna parser repair; Sol repair review) | 1 (parser + generated-example replay) | Root generator dependency check; package RED/GREEN/drift controls; separate compiled examples replay required by review | None observed | ACCEPT43ad9c1 after two blockers repaired;31focusedtests,5actualcompiledexamples/5invalid,2fake/0real |
| T10 | 7 (Creators+literal resume; retailer+category clarification+repair; Sol slice review; Sol parent review) | 1 submitted retailer repair | One combined core140/Worker144 regression; reviewer ran parent oracle plus two temporary assertion supplements for CSP/exact minimum expiry | Reviewer quota termination observed after completed ACCEPT report | ACCEPT9029875; replacement5/federation10 intercepted calls per run, matching D1,0real |
| T11 | 5 (fresh Sol protocol + path correction + harness preparation + candidate evaluation; fresh Luna integration) | 0 application repairs | Two evaluator harness corrections (cap bounds, stale version); final11groups/20fake=20D1; focused3tests/types/freeze only, no whole suites | None observed | ACCEPTebbfb30 bounded offline, external visits UNPROVEN |
| T12 | 12 (initial9 + predicate author two full-run turns + fresh final Sol) | Source identity1; local clock1; test layout1; seven-gap batch plus two concrete follow-up predicates | All attempts/reasons retained; focused debugging reuses completed modes; final author and independent fullmatrix once each afterfinalsource; combined suites once | Luna t12_matrix quota; source/reports recovered; fresh bounded author/verifier contexts | ACCEPTb080c56;311contracts/142core/144Worker,5configs136intercepted=136D1/0real; no dollar/quota savings baseline |

| T13 | Earlier assignments not recounted; resumed2 (Luna shape repair, Sol independent review/HTTPS) | Verifier response-shape1; no runtime repair | One max0 HTTPS rerun after concrete assertion defect; recovered completed output after quota instead of repeating it | Sol quota after successful actual run; coordinator completed read-only postchecks | ACCEPT8c06d10/deployed ef54bfc;12assets/OAuth/session/isolation/max0; providerledger10→10 |

Active recovery positions (slice acceptance does not accept parent T07):

| Slice | Owner | Candidate | Verification | Next unverified action |
| --- | --- | --- | --- | --- |
| T07 renderer/assets | Luna `v4_protocol` | `e9ddb20` | Sol ACCEPT: 5 renderer + 15 local tests, typechecks and independent probes; T07-slices-verification.md | Root may integrate HTTP |
| T07 publication secret guard | Luna `v4_contract_repair` | `e9ddb20` | Sol ACCEPT; T07-slices-verification.md | Parent HTTP review reuses unchanged evidence |
| T07 HTTP/metrics | Coordinator | `4b627db` with privacy `4acb815` | Sol ACCEPT parent, 120 core /134 Worker /1 privacy + independent HTTP/D1 | Accepted; T08 unlocked |

## Task tally

| Task | State | Accepted candidate | Evidence / next action |
| --- | --- | --- | --- |
| T00 baseline | Accepted | `25201ae` | [baseline](evidence/baseline.md), [independent Sol verification](evidence/T00-verification.md); 67 contract / 39 core / 97 Worker / 17 package tests; raw bundle mismatch proven comment-path-only |
| T01 design and acceptance | Accepted | `57f8d1a` | [design](DESIGN.md), [cases](ACCEPTANCE.md); Sol spec/quality review accepted; coordinator adopted decisions after T00 acceptance |
| T02 executable v4 contract | Accepted after generic offer/query evidence repair | `bc37dbf` | [Sol6.1 integrated export verification](evidence/T02f-verification.md); five typed operations, safe builders/exchange, validated examples and23 deterministic provisional artifacts. Not deployed/frozen until later gates |
| T03 provider SDK boundary | Accepted | `84accf3` | [Independent SDK acceptance](evidence/T03c-verification.md); two native shapes, 267 contract tests, repaired consumer typechecks; runtime broker proof remains later |
| T04 shared engine migration | Accepted | `e69b480` recovery; `0166223` final application bridge | [Parent independent verification](evidence/fullT04-parent-verification.md); shared engine/import/retention and restored DB restart/rollback accepted |
| T05 SerpApi adapter | Accepted after bounded repair | `ff850c0` | [Independent review](evidence/T05-verification.md); existing options preserved, unknown department evidence explicit |
| T06 MCP integration | Accepted | `d3e93a1` | [Independent verification](evidence/T06-verification.md); actual source HTTP/OAuth/D1 flow; production bundle proof T08 |
| T07 multi-merchant publication | Accepted | `4b627db` | [Independent HTTP/security review](evidence/T07-verification.md); core120/Worker134/privacy1, legacy/expiry/zero-call probes |
| T08 compiled Worker acceptance | Accepted | `3ea76f5` | [Independent compiled proof](evidence/T08-verification.md);9groups/6controls/11fake/0real |
| T09 client freeze | Accepted / initial freeze adopted | `43ad9c1` | [Independent repaired acceptance](evidence/T09-verification.md), [manifest](freeze/manifest.json);55files frozen,31focusedtests and5compiledexamples |
| T10 provider swap/addition | Accepted offline | `9029875` | [Independent parent acceptance](evidence/T10-verification.md); core140/Worker144, replacement5/federation10fake, exact expiry/CSP supplement,0real |
| T11 withheld provider | Bounded offline exercise revalidated after identity repair | `39be917` (adapterebbfb30) | [Independent evaluation](evidence/unknown-provider.md), [repair/revalidation](evidence/T12-identity-verification.md);11groups/20fake/20D1/0real, explicit reviewed engine transition; external-human/installed-host UNPROVEN |
| T12 adverse matrix | Accepted offline | `b080c56` (harness `4175ff5`) | [Independent final acceptance](evidence/T12-verification.md); five configurations /136 intercepted=136D1,0real |
| T13 deployment | Accepted | `8c06d10` verifier / deployed module `ef54bfc...` | [Final deployment/HTTPS acceptance](evidence/T13-live-verification.md);12assets/OAuth/frozen hashes/session/isolation/max0 PASS, ledger10→10 |
| T14 genuine host handoff | In progress / host access pending | — | Owner authorized4real requests total,0used; install frozen v4 client and connect signed-in ChatGPT browser |
| T15 release sign-off | Pending T14 | — | All visits/gates evidenced |

## Execution journal

- Bootstrap: created isolated worktree from `86111bb`; recorded restart protocol and T00 bounded task. No implementation checkpoint accepted yet.

- T00 partial: 67 contract tests and typecheck passed; default Node 20 failed TS-script drift check. Existing `scripts/runtime-npm.sh` documents Node 24. Resume via helper; do not repeat successful commands unless verifier requires it. Local dependency symlink excluded through Git info/exclude.

## Acceptance record format

Every task links a verifier report containing author and independent verifier/model, exact candidate/prerequisite commits, commands/counts/exits, source/build/config/fixture hashes, expected versus actual state/HTTP/dispatch observations, scope diff, verdict and blockers. Accepted source and acceptance-record commit may differ; the latter must name the former. Coordinator commits/pushes Luna partial reports promptly; Luna does not write the shared ledger or commit other writers files. WIP substeps never increment the tally.

- T00 progress: Node24 drift check, core/Worker typechecks and 39 core / 97 Worker tests passed. npm exec misresolved the direct command-reference script and selected a cached/downloaded Node26 package; no product source or lockfile changes reported. Remaining direct script/build checks use the explicit existing Node24 binary, never npm exec package resolution. T01 decision/case documents drafted provisionally; not consumed yet.

- T00 accepted by independent Sol at candidate `25201ae`: contracts drift/core/Worker rerun passed; primary build equals tracked bundle and worktree differs only in 104 dependency source-comment paths. No executable drift. See verifier report.
- T01 accepted: Sol reviewed spec compliance then design quality at `57f8d1a`; coordinator adopts exact error/retry, evidence identity, earliest expiry and reversible cutover decisions after accepted T00. Tally 2/16. Next T02a: add failing neutral product contract tests, then implementation.

- Scheduling refinement: T03a pure identity helper depends only on accepted T01 identity rules and has disjoint files/tests, so it may run beside T02a. Full T03 SDK integration still waits for accepted T02 and verified T03a. No consumer may use unverified helper output.

## Bounded subcheckpoint recovery

| Substep | State | Candidate / evidence | First unfinished action |
| --- | --- | --- | --- |
| T02a neutral product schema | Accepted / text revalidated | `37d441f`; [original review](evidence/T02a-verification.md), [Sol6.1 revalidation](evidence/T03n-verification.md) | T02c consumers unlocked |
| T02b operation schemas | Accepted / dependency revalidated | `c8056b8` with common `37d441f`; [Sol6.1 verification](evidence/T03n-verification.md) | T02c consumers unlocked |
| T02c1 safe wire builders | Accepted | `dcdcf76`; [Sol6.1 verification](evidence/T02c1-verification.md) | Export/discovery can consume wire helpers |
| T03a identity helper | Accepted | `11b808d`; [Sol verification](evidence/T03a-verification.md) | Full SDK integration waits T02 |
| T03u URL policy helper | Accepted | `1573bcc`; [independent verification](evidence/T03u-verification.md) | Full SDK integration waits T02 |
| T03n observation normalization | Accepted | `fb4c096`; [Sol6.1 verification](evidence/T03n-verification.md) | SDK may consume private observations |
| T03r provider registry | Accepted | `a9bca1c`; [review](evidence/T03r-verification.md) | No repeat unless SDK registration changes |
| T03c SDK known-shape conformance | Accepted | `84accf3`; [review](evidence/T03c-verification.md) | Unchanged query/SDK input remains valid |
| T04a generic store/aggregate ledger | Accepted | `1408ece`; [review](evidence/T04a-verification.md) | Shared store is usable |
| T04b metered transport | Accepted after repair | `6ead513`; [review](evidence/T04b-verification.md) | Engine must seed all configured secrets/shared budget |
| T04c public consolidation | Accepted / revised offer facts revalidated | `7e7517f`; [review](evidence/T04c-verification.md) | Source-specific facts, 23 independent assertions |
| T04d local evidence filters | Accepted | `2d69524`; [review](evidence/T04d-verification.md) | Query input unchanged; safe dotted-key warning repaired |
| T02g revised output shapes and exchange | Integrated accepted | `bc37dbf`; [review](evidence/T02g-integrated-verification.md) | Existing five-tool contract remains provisional until T09 freeze |
| T04e neutral search engine | Accepted | `404dc60`; [review](evidence/T04e-verification.md) | Frozen destination metadata capture in local-operation candidate requires review |
| T04f local read/edit/publication | Accepted after repair | `905af10`; [review](evidence/T04f-verification.md) | Worker composition pending |
| T04g scoped admission primitive | Accepted after repair | `905af10`; [review](evidence/T04g-verification.md) | Import bridge and actual OAuth transport pending |
| T04h legacy conversion and isolated admission | Accepted | `1bf5483` pure / `0166223` bridge | [Pure review](evidence/T04h-verification.md), [bridge review](evidence/T04h-admission-verification.md) |
| T03p private response protocol | Accepted | `7708110`; [review](evidence/T03p-verification.md) | Raw transport remains private, snapshots/native facts cleaned |


These substeps do not increment the 16-checkpoint tally until their parent T02/T03 criteria are fully accepted. Full typecheck can temporarily observe another writer's intentional RED test; do not repair the other writer's files or mistake their WIP for a regression in an accepted dependency.

- T03a accepted by Sol at `11b808d` after a recorded rejection/repair: valid GTIN/exact evidence/scoped fallback and generic URL rejection verified, 10 focused tests/typecheck pass. T02a submitted `e3f2e06`, 16 author tests/typecheck pass; independent review in progress. Parent tally remains 2/16.

- T02a rejection recorded: runtime schema passed16 tests, but JSON Schema export omitted URL/identity/relational refinements. Repair exports expressible constraints and declares named executable server semantic rules for cross-date/correlation checks. No contract consumer started.

- T02a accepted by Sol at `5c686a6`: exported URL/identity rules and declared executable relational rules verified;21 focused tests and full contract typecheck pass. T02b now unlocked. T03u submitted for review; source and47 author tests/typecheck pass but no consumer may use it until accepted. Parent tally2/16.

- Quota recovery: Sol and T02b Luna turns errored with usage_limit_exceeded. Accepted T00/T01/T02a/T03a remain accepted; no repeat. Restored the interrupted deletion of v4-operations.test.ts exactly from committed RED0dfddde (no expanded uncommitted test existed). Sol left a durable T03u REJECT report for encoded path traversal; retain it and repair before SDK consumption. Coordinator will cover judgment-dependent verification while Sol quota is unavailable.


- T03u accepted `1573bcc`: coordinator independently reviewed Luna repair after Sol quota error;58tests, direct original/extrapath probes and scoped typecheck passed. Encoded path-policy escapes rejected while safe encoded query values remain valid. No v3 production change or real catalog call.

- T03n normalization may run independently using only accepted T02a/T03a/T03u helpers. Full SDK integration retains T02 prerequisite; [card](tasks/T03n.md) fixes precise private observation shape and source-deadline behavior before implementation.

- T02b accepted by independent Sol6.1 at `c8056b8`:14focusedtests/fulltypecheck and15 independent runtime/JSONschema decisions pass. T02c1 safe wire builders queued on accepted contracts; [card](tasks/T02c1.md). T03n private normalizer submitted `f78dfb2`,40author tests/scopedtypecheck pass; independent review pending. Parent tally2/16.

- T03n rejected `f78dfb2` for measured text-CPU stall. Independent profiling also found50–93ms allowed-max v4 text validation. [Bounded repair card](tasks/T03n-repair.md) transfers only common text regex and normalizer text function/tests to Luna. T02c1 remains at RED checkpoint until common/ops dependency revalidation; no v4 routing consumer starts. Existing acceptance history remains preserved, not redone from scratch.

- Sol6.1 verification lead (`v4_verifier_resume`) continues independent reviews after prior Sol quota error. T02b accepted with15 runtime/JSONschema parity probes. Repair-card preflight preserves punycode URL rejection alongside original text safety. See canonical subcheckpoint table for current state; journal entries above are historical.

- Sol6.1 independently accepted common/ops text dependency revalidation at `37d441f`:87tests, scopedtypecheck,13 JSONschema probes;2MBtextprocessing1.423ms. T02c1 unblocked. T03n observation remains rejected only for Unicode prefix-index corruption; exactASCII-fold repair assigned, no URLleak claimed.

- T03n accepted `fb4c096` after independentUnicode/performance re-review; T02c1 accepted `dcdcf76`; T02c2 accepted `46aad13` (8tests/16independentcases). Provider SDK types/document written as provisional contract using already-accepted query/helpers; registry implementation waits independent contract review. FullT03 acceptance still waits completeT02.

- T02 accepted `2a9f961`: all subchecks accepted; independent export verification covers7focusedtests/typecheck/v4+legacy drift,23-artifact cwd determinism/readonly checks,12schema+exchange pairs and semantic-rule inventory. Tally3/16. No deployment/clientfreeze claimed. SDK contract acceptedforimplementation; repairedregistry `a9bca1c` underindependentreview, then known-shapeSDKconformance before T03 acceptance.

- Repaired registry `a9bca1c` accepted by Sol6.1: original secret/query-key probes,8tests andtypechecks pass. SDK known-shape example/conformance [T03c card](tasks/T03c.md) now unlocked on accepted fullT02 and helpers; this remains a limited interface test, not Worker/unknown-provider release proof.

- Restart recovery: inspected current audit, ledger, remote and agent statuses. Prior T03c Luna author stopped at quota; replacement Luna reproduced missing-module RED with zero tests executed. Committed/pushed existing test and read-only T04 inventory as `2b74dc8`; GREEN resumed from those files. T04a storage task card is queued only, no dependency execution before full T03 acceptance.

- T03c candidate `1316299` rejected at integrated typecheck gate: independent Sol observed267 contract tests pass but core TS5097 (.ts imports now reached through fixture) and core/Worker TS2339 globalThis.crypto typing. Replacement Luna independently reproduced both exits1 at `2ef6954` before edits. Bounded repair: enable .ts imports under existing noEmit core config and use existing Worker bare crypto binding in identity helper; no algorithm/schema changes. Full T03 remains pending, T04 remains blocked.

- T03 accepted at repaired candidate `84accf3` by independent Sol6.1: fresh13 focused tests and contracts/core/Worker typechecks pass, prior267contracts/49directassertions retained. Tally4/16. Coordinator records acceptance and unlocks T04a RED. SDK acceptance does not claim real transport, D1 merge/budgets, Worker/MCP or unknown-provider proof.

- T04c pure product/offer consolidation runs independently of T04a storage on accepted T03, disjoint files. Coordinator committed missing-module RED `a5faf79`, then candidate `50672e5`; focused3tests and contracts typecheck pass. Independent Sol review pending. No consumer may use helper until accepted. T04a Luna is separately writing aggregate-ledger D1 RED tests; main tally remains4/16.

- T04a RED `85d2713` pushed: Luna observed46core tests with5 intended mixed-provider quota failures and41passes; missing generic types also fail corecompile. GREEN in progress. T04c independently ACCEPT `50672e5`:3tests/17directassertions/contracts+Worker typechecks pass. Core compile remains blocked only by T04a intentional RED; recheck integrated core typecheck after store repair. Full T04 pending.

- T04a GREEN candidate `1408ece` pushed: author47coretests and contracts/core/Worker typechecks pass; source genericizes the existing store and binds validatedproviderarg while quota predicates aggregate all rows. Independent Sol reviewing fresh Worker/core regressions and D1 adversarial evidence before broker consumer. T05 read-only fixture inventory assigned to Luna only; adapter implementation remains blocked until full T04.

- T04a independently ACCEPT `1408ece`:47core/97Worker tests, all3typechecks and20 actual localD1 assertions pass, including12-way mixed-provider race, legacy/ambiguous rows, owner/month/lifetime limits, no refund, provider validation and neutral CRUD/cache/publication/CAS/sweep. T04c integrated coretyping revalidated. [Report](evidence/T04a-verification.md). T04b metered transport now unlocked; fullT04 and tally4/16 unchanged.

- T04b missing-module RED `34c8255` pushed from Luna's8D1 transport scenarios, then root-authored metered transport candidate `5509506` pushed. Focused8tests and alltypechecks pass; full55core/97Worker suites passed before last2validationlines, freshfocused/typechecks passed after. Independent Sol review pending; no engine consumer yet. Transport supports configuredSecrets fiftharg and request-budget pending slots; engine must preserve those boundaries. FullT04 remains incomplete, tally4/16.

- T04b candidate `5509506` rejected by Sol for encoded snapshot credential leakage: ordinary catalog text redacted, but URL-token percent encoding and JSON-body escaping persisted reversible secrets in parameters_json. Coordinator added actualD1 regression; focused9tests show1failure/8pass (exit1) before repair. No engine consumer started. Snapshot repair will store parsed/sanitized query+headers and omit rawbody rather than opaque serialized credential envelopes; full reviewer adverse report pending.

- T04b independently ACCEPT repaired `6ead513`:56core/97Worker tests, all3typechecks and61 independent actualD1 assertions pass; encoded snapshot credential bypass closed, original rejection preserved in report. T04d pure filtering RED `dd0e6a2` pushed and Luna GREEN in progress. Root engine integration decisions preserved in T04e-notes; no engine source or route consumer yet. FullT04/tally4/16 unchanged.

- T04e neutral search engine RED added by coordinator on accepted T04a/T04b/T04c: actualD1 SDKfactory scenarios for physicalmerge/merchantoffers, querycorrelationcache/sourceexpiry, allfaildraftpreservation, partialfail/callceilings, unsupportedrequired/region, idempotency. Focusedcatalog-engine exits1 for missingmodule/0tests. No engine source yet; T04d filtering remains in progress and must be independently accepted before consumption. All proposed engine details in taskcard/notes, not accepted functionality.

- T02 reopened after T04e preflight identified cross-query physicalproduct/offer ambiguity and merchant-specific rating evidence gap. Coordinator adopts generic per-query matchedofferrefs + offer-local safe facts + durable statequerymatches before T09freeze. No engine source uses the ambiguous contract. T02g repair will revalidate affected schemas/exchange/examples/exports/helperprojection; unchanged queryinput/SDK/privatehelpers remain accepted. Tally temporarily3/16 (T00/T01/T03); this is a reported acceptance withdrawal, not loss of completed source. T04d GREEN explicitly resumed after send_message to completedagent failed to triggerturn; committedREDnotrepeated.

- Submitted/pushed independent bounded candidates: T04d localfilter `0808ad8` (27focusedtests/contracts+Worker typechecks authorpass; coreblockedonlybyintentionalmissingengine); T02g1 outputcontractrepair `a9b20b0` (5newfocusedtests/contractstypecheck authorpass). Independent Sol reviewing both. Newrequired offerfacts/matches/statequery_matches make historical v4 fixtures/examples/exports intentionally stale until G2 repair; no consumer may use this new outputcontract before G1 acceptance. Client notfrozen/deployed. Tally3/16 remains.

- Independent Sol rejected T04d `0808ad8`: optional dotted semantic key appeared in prose rejected by safe-text schema. Also rejected T02g1 `a9b20b0`: standaloneoffer thumbnail/source date rule missing, and standardJSONschema omitted zero/error matches implications that runtimeZod enforced. Both exact regressions committed `96b4648` before source repair (filter28tests1fail; offer/match2focusedfailures). Boundedauthorrepairs inprogress; existingrejectionreports preserved. No engine consumer started.

- Independent Sol ACCEPT T04d repair `2d69524` and bounded G1 `14e0c4b`:33focusedtests/typechecks/7runtime+JSONschema probes pass, originalrejections preserved. G2 unlocked. IntegratedT02 remainsreopened until fixtures/exchange/consolidation/exportrevalidation; no clientfreeze. Currentacceptedsubsteps summarized in recoverytable toavoid rerunning unchanged work.

- G2 consolidation dependency RED observed after accepted G1: all3existing focusedconsolidation tests fail on required offer.facts missing, not identity/date algorithm drift. Added direct assertions that merchant ratings4/2 remain separate and newest same-listing source rating5 is the displayed offer fact. Coordinator will add only explicit offerfact projection, then independent revalidation.

- G2a fixture adaptation RED observed by Luna before edits: scoped5files/71tests =>12failed59passed (common3/examples2/operations4/tools3; exporter tests pass), due requirednewofferfacts/matches/statequery_matches. Sourceexamples exchange failures also reflect root-owned pendingvalidator adaptation. AcceptedG1 candidate unchanged; fixtureauthor can now update only assigned syntheticdata/assertions without weakening oldcases.

- G2 consolidation independently ACCEPT `7e7517f`:3tests/types/23independentassertions verify source-specific facts, originaldeadlines/determinism/clones. Root exchangefixture adaptation +newmatched-offer tests RED:9tests1fail8pass, currentvalidator acceptsunknownofferref. This is actualmembershipgap, not missingnewfields. Commitbeforevalidatorrepair; G2a fixtureauthorworkingdisjointfiles.

- Quota-efficiency adjustment per owner: one coherent bounded author task may observe RED then implement GREEN without an extra coordinator turn; record exact evidence, commit/push complete candidates, and use one integrated independent review per dependency gate. Batch ledger/document updates with candidates, reuse prior checks unless changed dependencies warrant reruns. No accepted gate or author/verifier separation removed.
- Integrated G2 independently ACCEPT `bc37dbf`:306contracts/tests+requiredtypes/v3-v4drift+25independentassertions and12exportedexamples pass. T02 restored, tally4/16. Root neutral search candidate now implements pagecache/leases/sharedbrokerfanout/physicalmerge/queryofferadmission/CAS/idempotency; coretypecheck and6actualD1 engine tests pass. Initial5/6 exposed adapter wrapping of broker call-limit errors; service now preserves broker errors outside adapter catch, final6pass. Search-only candidate remains unaccepted/unrouted; adverse tests next before one independent engine gate.

- Batched engineadverse work: Luna observed16tests14pass2fail for known-secret input disclosure and silent16-offer cap. Root repaired both, preservedcoveragebound30 andbrokerfaults acrossadaptercatch; finalfocused16pass. Intermediatefullcore73/74passed with onlynumericomission-note assertion; finalnote fixed/focusedpass. Encoded catalog-value redaction candidate by Luna adds11passingbroker tests+types; both service/security changes bundled for one independentgate, notaccepted yet. No liveprovider/Worker routing/deployment.

- Independent combined search review rejected `c8bcc3c` for missing effectiveTTL in cacheidentity and invisible normalization drops;74core/typechecks/20independentD1 assertions passed otherwise. Reviewer also identified per-request usage needed on paid global failures. Luna batched all fixes with RED20tests16pass4fail, then GREEN20pass/coretypes. Candidate includes effectiveTTL key, cached normalization counts, boundedcoverage retaining strictconditions, usage snapshots and post-CAS outcome_unknown. Localworkspace read/edit/publish policy card prepared for next vertical slice; notimplemented/accepted. One combined rereview follows, no unchanged contract/Worker suite repeats.

- Search engine independently ACCEPT at `404dc60`: 78 core tests, consumer types and 10 fresh adverse D1 assertions reported in the signed review. Local read/edit/publication candidate and v4 owner/role/session namespace candidate submitted for one combined independent review; original admission-window insertion correction included. Pending candidates are not accepted. Engine frozen destination metadata capture and generic expiry-warning output schemas included in that review. No actual v4 Worker routing, legacy import, paid calls or deployment. Tally4/16.

- Quota recovery: checkpoint coherent source candidates before review; author reports and submitted files are durable. Reuse accepted evidence for unchanged source; reviewer runs affected D1/contracts/types once and combines code/security findings. Read-only legacy import inventory runs alongside review, with no dependent implementation before acceptance.

- Combined independent review of `479527d` REJECT: three local-operation defects (mixed-case pagination order, loss of original historical match mappings, mutable callback validation policy) and isolated admission expiry crossing async lookup. Reports [T04f](evidence/T04f-verification.md)/[T04g](evidence/T04g-verification.md). Fresh31 local+engine/10access/40affectedcontract tests and types/drift otherwise pass. Luna repairs all four with regression RED/GREEN in one batch; no dependent Worker/import bridge uses rejected primitives. Read-only import inventory and protocol gap probe checkpointed; pure conversion uses already accepted helpers only. Tally4/16 unchanged.

- 2026-10-26 restart: both Luna authors hit quota before the four-fix repair changed source and during pure-converter WIP. Existing files recovered without recreation; authors resumed from first unfinished step. Independent Sol approved bounded private protocol policy with auth-header secret collection; separate Luna assigned disjoint broker/SDK/engine files. No accepted gate repeated. HEAD48aae66 matched private remote before new author edits; active WIP is not yet mirrored.

- Independent Sol ACCEPT T04f/T04g repair `905af10`:14local/12access and8fresh D1 assertions close allfour original blockers. Independent Sol ACCEPT T03p `7708110`:35broker/engine+3SDKtests, all3types,19D1protocol/security assertions. Root independently reviewed and ran6pure-converter tests; T04h conversion accepted after bounded provenance/region/secret-ID fixes. Admission bridge and private evidence cleanup remain pending; fullT04 and tally4/16 unchanged.

- T04i cleanup independently ACCEPT `5d9e381`:5focusedD1tests/core+Workertypes/15independentassertions preserve publicfacts/dates and quota while pruning expired unusedprivateobservations via opt-in sweep callback. Root T04h admission bridge candidate now authored with6actualD1tests and Workertypes pass; initial missingmoduleRED preserved in authorreport. Exact owner/session proof, sharedbudgetowner and originaladmissionwindow checked; independent bridgeacceptance pending, actualMCP/publicwarning/cron wiring remains later. FullT04/tally4/16 unchanged.

- Bridge repair `0166223` independently ACCEPT: new source-write-during-clone regression observed7tests1fail6pass before finalcheck; final7pass, independent originalprobe nowconflict withonlyoriginalworkspace retained. Fresh final shared-source regression completed once:107core/116Worker tests, allpass. ParentT04 stillpending exact localrestored-DB/restart/rollbackrehearsal; Luna executing bounded T04j using currentacceptedcore, noactualMCP/productionbundleclaim. T05policycard prepared butimplementation remainsblockeduntilT04acceptance.

- T04 full parent independently ACCEPT at recoverycandidate `e69b480`, finalappbridge `0166223`: independent rerun9groups/62assertions; actualclosedD1backup/restoredcopy/workerdrestart/rollback allverified,17source+migrationhashes match and temporarytreesabsent. Fullsharedsource107core/116Worker regression retained; no productiontransportclaim. Parent[report](evidence/fullT04-parent-verification.md). Tally5/16, T05boundedimplementation nowunlocked. No liveprovider or deployment.

- T06 integration card records versioned /mcp/v4 with existing /mcp compatibility, validated-subject ownership, full-wire idempotency, original response deadlines, legacy omission warning and opt-in cron cleanup. This is pending implementation policy, not a claimed runtime route. T05 author working disjoint adapter/tests; no dependent T06 source change before acceptance.

- T05 independently ACCEPT repaired `ff850c0`: originaloptionaloperator/contradictoryforeignclaimrejections retained andclosed, fresh7adaptertests pass; prior38options/all3types/15D1boundaryassertions retained. Tally6/16. Root neutralT06a wirecomposition observedmissingmoduleRED then2actualD1happy/isolationtests+Workertypespass usingonlyacceptedT04/SDKexamples; Luna addingboundedwireadverse tests. ActualSerpApi registry/HTTPintegration nowunlocked by T05acceptance, notimplemented yet.

- T06 independently ACCEPT `d3e93a1`: fresh15focused+Workertypes,16independentD1assertions; rootfinal131Worker/13filespass retained. ActualOAuthHTTP two-search/edit/state/publication/replay, samegrantmigration/privatewarning, secret-identifierguard, chargedwirefailure/capabilityisolation/cron verified. Tally7/16. PublicconsumerstillT07; no functioningdeployedv4URL, productionbundleorrealhostclaim.

## Efficiency reassessment after T08

Observed since adoption: T07 used four dispatches (including privacy environment recovery and the two review phases); T08 used two dispatches and one bounded coverage repair. No new quota interruption was observed. T08 reused T07 production/core/Worker regression evidence, running only focused options checks and compiled boundary scenarios. Its final compiled repeat was required by missing permanent assertions, not an unchanged-suite rerun. Existing primary-checkout Python environment avoided a new dependency installation. The initial wrong npm-exec launcher fetched Node26 into npm cache before failing; subsequent executions used cached Node24 and project dependency files were unchanged. These observations do not establish percentage quota savings or causal speedup; token cost is unavailable. Retain this workflow for T09 onward and continue recording justified repeats.

## Initial freeze decision

Coordinator adopts the initial v4 client snapshot in freeze/manifest.json after independent acceptance43ad9c1. Exact tools SHA2566d62b1e990b1c00530c7a06a867353da4b18750379ef7977a59bf35f8f5e7342; instructions SHA256e96e7fe5221cf0b106c700056b5ece1113a6f3f954ef8aa01d2f06246ae5166a. Later provider work must pass v4:freeze:check without replacing this snapshot. Repository source adoption is not installed-host migration or platform approval.

## T10 completed recovery positions

Creators920b70b and repaired retailer0d49dea were independently accepted before root integrated registration15ca412. Parent9029875 independently ACCEPT in [T10-verification.md](evidence/T10-verification.md). Report and regenerated JSON were recovered after reviewer quota termination; no completed checks were repeated. Production replacement excludes fictional retailer and clock controls. Frozen55 client files unchanged. Tally11/16.

Next unverified step: T11 evaluator supplies a new protocol after SDK/client/engine revision freeze; fresh Luna integrates only through documented extension surface. Coordinator must not design or coach that protocol. Offline agent exercise does not establish the external human or installed ChatGPT visit.

## T11 active recovery positions

- Base accepted8fcf2ca. Fresh Sol evaluator `t11_evaluator` independently chooses protocol before reading concrete providers/fixtures. Owns docs/v4/tasks/T11-protocol.md and runtime/scripts/fixtures/t11/; protocol work is currently unaccepted WIP. Protocol subsequently sealed/committed8af8cf4 after evaluator readiness; fresh Luna t11_integrator dispatched.
- Fresh Luna t11_integrator owns only declared runtime/src/providers/challenge/ adapter, focused contracts test/report, configured.ts private registration and one index.ts Env declaration per exact sealed card; shared SDK/engine/client remain frozen. Sol evaluator independently consumes candidate in compiled Worker; no coordinator mapping/coaching. Sol owns separate v4-challenge-oracle.ts/evaluation evidence and waits for candidate commit before executing it. External human and installed-host conditions remain UNPROVEN regardless of offline success.

- T12 fixed adverse matrix queued in tasks/T12-matrix.md (efcd8e5), not yet executed. Retain T10 CSP/exact-minimum assertions permanently there.

- T11 candidate ebbfb30 committed/pushed: fresh Luna SDK-only adapter + private registration/Env, focused3tests/types/freeze authorpass, independent evaluator harness staged after static readiness. Sol t11_evaluator is independently executing candidate now; no acceptance claimed.
- Owner clarification2026-10-27: permanent hosted demo URL set at final packaging step (T15); reviewer inventory records this, product-list original source expiry unchanged.

- T11 independently ACCEPT bounded offline exercise at ebbfb30 (observed docs-only HEADc7c1639). New wire protocol integrated without shared SDK/business/client edits; actual compiled Worker11groups/20intercepted=20D1/0real,103unchanged baseline hashes and permitted Env-only check. Two disclosed evaluator-only harness corrections, no application defect/repair. Tally12/16 measures offline implementation; external engineer/installed ChatGPT visitor conditions remain UNPROVEN for release. T12 offline matrix now unlocked.

## T12 active recovery positions

Luna t12_matrix owns only runtime/scripts/v4-adverse-oracle.ts, evidence/T12-author.md and evidence/gates.json per tasks/T12-compiled-matrix.md atcbdc547. Prerequisite T11 independently accepted3ef91dd. Root resolves concrete policy/implementation findings; Sol evaluates submitted candidate independently. No application changes authorized to matrix author. T12 remains unaccepted until actual per-config observations and final independent combined regression. The external visitor/reviewer/deployed conditions remain separately unproven.

Read-only submission preparation report is committed58242bb, not T15 acceptance. Permanent reviewer recording URL is final packaging input per owner clarificationc7c1639.

- T12 root probe reproduced actualD1 false merge: two secret-bearing native IDs become identical redaction markers before canonical identity computation (focused1failed22skipped). Expanded regression also probes redacted manufacturer identity evidence. No secret leakage claim: defect is invented equivalence. Root owns runtime/test/catalog-engine.test.ts and bounded engine repair; matrix author stopped, durable smoke-only evidence/all gatesUNPROVEN retained. T11 current acceptance withdrawn pending affected-source revalidation, tally11/16; previously observed reports remain historical facts. No SDK extension-interface change proposed.

- Independent Sol ACCEPT identity repair39be917 and revalidated original sealed T11 protocol:24engine+9independentD1 probes, types and actualcompiled11groups/20fake=20D1/0real; frozen55 unchanged, original105baseline immutable with one exact reviewed engine hash transition. Native/MMV/encoded component secret rows rejected with cached normalization counts; benign native/MMV/optionalundefined and textscrubbing preserved. Tally12/16 restored. This is shared-ingestion enforcement, no extension-interface redesign, so coordinator retains original withheld protocol as regression rather than claiming new withholding. Reports preserve original challenge and rejection history.
- Persistence limitation is mandatory T13 preflight: guard does not migrate identities already lost in pre-fix v4 cached/workspace data. Fail closed if real deployment DB contains prior v4 facts/operations/page-cache; inspect counts before initial deployment, preserve v3 state and all provider ledger rows. No production-state inspection claimed yet.

- Read-only authenticated Cloudflare preparation2026-10-27T13:09:58Z: production D1 counts0v4operations/0v4factworkspaces/0v4pagecache/0v4revisions, allproviderledger10. Current deploymentef6912aa/version09a01d2a dated2026-10-18 observed. Exact SELECT and response in evidence/production-preflight-read.json. No writes/providercalls/deployment; repeat immediately before T13 initial release. This bounds the identity-repair stale-state risk at observed time, not a migrated-data claim.

- T12 full prepared harness now statically ready, author-reported esbuild transform passes; actual full matrix has NOT run. Root static review caught duplicate import and incorrect post-surviving-search ledger expectation before execution; author corrected both and added isolated actual auth-only max1 probes, retaining independently counted catalogs/D1 and labeling auth remainder inferred. Coordinator pins coherent WIP before long failure waves; all T12 gates remain UNPROVEN until execution and independent review.

- T12 execution exposed harness-only issues before any matrix acceptance: original baseline-fixture Git revision lookup, oversized state page_size, sequential HTTP admission interference, and a moving-clock deadline-1ms probe. Exact attempts remain in T12-author.md/gates.json. No application change followed these failures. Root local bridge optionalfreeze:true fixadc2096 independently ACCEPT in evidence/T12-clock-verification.md (actualMiniflare1test); production source unchanged39be917. Matrix now uses exact frozen before/at-deadline values and isolated sequential admission resets, leaving CAS/concurrency waves unreset.
- Integrated contracts:typecheck exposed original T11 NodeNext/Bundler test-placement and mock typing errors. Fresh Luna t12_test_layout owns only test relocation into node-tests, existing Vitest include/coretypecheck include and evidence report; application/client/SDK/configuration behavior unchanged. T12 acceptance still pending all actual matrix and combined independent checks.

- T12 test-layout candidate: Tidal fixture test moved from contracts-tests to node-tests, retaining same Node Vitest command; contract-only NodeNext type project unchanged and existing strict Bundler core typecheck now includes Node tests. Coordinator tested omission of Node ambient types: actualTS2591 node:fs and ImportMeta.url errors; permits adding existing installed Node types to this test-containing project, with no compiler-mode/strictness change. Root retained decoded file-URL semantics via fileURLToPath. Author reports allrequestedchecks pass; root freshly observed core/contracttypechecks and moved3tests pass. Independent source/config review still required before parent T12 acceptance.

- T12 run0b75e3c completed baseline13/13D1 (14cases) and replacement23/23 (15cases), then stopped at federation's stale expected merchant ID (actual accepted fixture_retailer_shop). These are author observations, not parent acceptance. Author corrected only that expectation, added strict selected-configuration debug mode (partialreports actual_complete:false/unexecutedUNPROVEN) to avoid repeated completed timeout waves, and reset failure diagnostics per configuration to prevent prior-mode clock values being associated with a later A04failure. Final full matrix and independent full review remain required.

## T12 quota recovery — 2026-10-27

Luna t12_matrix hit quota after sourcef765e43: all five configurations have individual author runs under earlier predicates (baseline13/13, replacement23/23, federation34/34, newcomer33/33, failed_removed33/33). Current focused JSON retains failed_removed; author report preserves earlier focused counts. These are not T12 acceptance. Independent Sol preliminary report identifies seven concrete assertion/evidence gaps; NONE of those fixes reached source before quota. Source is clean at f765e43; only completed author/report artifacts require checkpointing. Next: fresh bounded Luna repairs seven assertions in evidence/T12-verification.md plus exact coordinator clarifications, no app changes/no old-mode reruns until predicate batch complete. Preserve original engine39be917 and clockadc2096 acceptance; frozen55 unchanged. Then pin repaired harness, full author run and one independent combined regression/full matrix. Tally12/16.

- Quota recovery checkpointf2aafe5 preserves completed focused reports and preliminary seven-gap review. Fresh Luna t12_predicates owns only adverse harness, appended author evidence and predicate-focused JSON; exact seven-gap card/clock-domain/grant-cap clarifications supplied in fresh context. Original quota-hit agent is not retried. T14 finite-request ceiling requested asynchronously per approved plan; no new real-provider calls authorized or dispatched while answer pending. Offline work continues.

- Fresh Luna t12_predicates completed seven-gap repair batch and focused newcomer33/33D1/15cases; actual_completefalse/unexecutedconfigsUNPROVEN. Root reviewed diff and tightened original KV grant-cap capture before refresh plus unchanged-after/expired-at-boundary assertions; syntaxtransformpass, final full run pending. No application source change since39be917; final candidate must be pinned before authorfullrun and independent combined regression/fullmatrix. Earlier completed configurations are not rerun during repair exploration.

- Predicate candidate focused federation passed34/34D1/15cases after independent-review follow-up: valid current victim versions, exact original replay body, explicitcapability_invalid denials, own-reference/cursorunknown_reference; exact surviving Creators auth+catalog2 and zero retailer traffic;4guaranteedliveCreatorrefs at sourceexpiry. Author full b021671 run had stopped on a contradictory federation expected-set literal; baseline13/13 and replacement23/23 remained recorded. Original seven-gap batch plus these concrete follow-ups closed in source, final full runs pending. Final verifier will use a fresh compact Sol context with durable prior reports to limit accumulated context; no prior acceptance/rerun of finished source development lost.

## T12 accepted / T13 active

Final fresh Sol independently ACCEPT offlineT12 in evidence/T12-verification.md against harness4175ff5 executedatb080c56:311contracts/142core/144Worker,3types/drifts/freeze55, full5mode counts13/23/34/33/33 matchD1 (136total),6controlspermode, exactbefore/at expiry, ownership/currentrefs/traffic/caps/failures. Rawindependent reportsha e9b8bb571a47fa8de8834640f97470235b08c9fed484495867c0d9330b145997 remainsimmutable observations; generatedPENDINGfield supersededbyfinalMarkdownverdict. Tally13/16. External/deployedgates remainUNPROVEN.

Root reproduced dist/runtime/v4/worker-t12.mjs SHAef54bfc866618b2b2eff06fd440e7abe0b8904a9257c55e472cd1249f658a621 (1936563bytes); independentSolhashmatchedexacttestedproductionbytes. Historicalartifacts/assets/frozenarchiveunchanged. Generated SSE whitespace preserved as tested; don't normalizebundle. T13coordinator must deploythismatchingartifact with2026-10-18 testedcompatibilitydate/flags, repeatzerov4dataSQLandlivebindings/ledgerreadback, preserveprivateSESSION_SECRET/credentials+existingcaps, andverifyHTTPSzero-call flows/rollback. ExistingdeployCLIunconditionallyrebuildsallassets: fixverified-artifactdeploymentpathbeforeupload; no deploymentyet. T14newlivebudgetanswerpending.

- T13 checkpoint helper9f95162 plus import-format fix independently ACCEPT in evidence/T13-checkpoint-verification.md (7focusedtests/Ruff). Root initial parent-alias fakeprivatepath repro was rejected after bounded repair; no realcredentials archived. Root prepared deploy_initial_v4.py/tests/operator doc:17combinedfocusedtests/Ruffpass, exactartifact/reportverify passes, configONLYcompatibilitydate16->18. Oldtransport gains import-context support only. Newtool has not authenticated/preflighted/migrated/uploaded yet; independent Python/security/deployment review next before any write. LiveCFread additionally verified currentretainedmodule1,689,339bytes/SHA5b4a2b9d... matches historicalartifact, bindings/caps unchanged; multipartdownloadhashing was exercised againstrealAPI without printingmodulebody.

- T13 deployment-tool fd25b27 independently ACCEPT (toolonly) in evidence/T13-deploy-tool-verification.md:17focusedtests/Ruff/offlineverify, artifact/report/legacyhashes confirmed, exactinput/source/initialstate/bindings/quota checks and sourcehash/activeversionpostconditions reviewed. Root may now runauthenticatedreadonlypreflight, inspectreceipt, thenconditionalauthorizedinitialupload. This is not T13actualdeployment acceptance; no paidqueryallowanceassumed.

- Actualinitialv4deployment succeeded2026-10-27T19:00:21Z: version32f0c0da-ebab-45be-9bd4-dc036dfcff86, deployment54397768-4e13-407f-b291-8cae597f793a,100% traffic. Freshpreflight0v4facts/cache/operations/revisions, existingproviderrows10. ExacttestedadditivemetricDDL applied; rawuploadedmodule downloadedbytehash verifiedef54bfc..., compatibility18/flags/currentbindings/limits verified. Allproviderrows10before/10after; no marketplacecatalog/authquery. ReceiptsT13-preflight.json/T13-deployment.json and deterministicselectedv4releaseZIP mirroractualobservations. Tallyremains13/16 pending HTTPS/OAuth/zero-call verification; T14budgetanswerpending, no genuinehost/humanvisit claimed.

- Root prepared scripts/verify_v4_https.py for actual own-origin publicassets/privacyoverlayhashes, securityheaders, OAuthmetadata/DCR/PKCE/consent, frozenv4discovery+instructions, unchangedlegacydefinitions, cross-requestsession/isolation and strictmax0uncachedguard. Unitnetwork-safety REDmissingmodule then2pass+Ruff provespaidceiling/foreignendpointblockedbeforeHTTP. No HTTPSprobe runyet bythisscript; pre-execution Sol safetyreview next. APIsecret/token/sessionstrings stayephemeral, reportkeepsonlyhashes/statuses/accounting. T13upload alreadymirrored1506d8d; taskacceptancestillpendingHTTPS+independentD1before/after.

- Restart inspection confirmed current4c7a3a6 plus three uncommitted independent HTTPS observations. First actual attempt passed12assets/OAuthmetadata/frozenandlegacydiscovery, then KeyError; ledger10→10. Executable search contract uses per-query source errors; bounded verifier-only regression/repair assigned to Luna, then independent Sol review required before another strictmax0 run. Runtime/source/freeze unchanged; T13 remains incomplete.

- T14 access check: connected AisleMarker Release tool metadata still declares contract_version3.0.0 and legacy Amazon/required-ZIP instructions; no connector tool was invoked. Frozen submission/aislemarker/mcp.json targets https://aislemarker.xyz/mcp/v4. This is confirmed cached legacy discovery, not v4 installed-client proof. Browser inventory again returned apps[]/browsers[]; genuine ChatGPT visit needs frozen v4 installation and available host surface. New finite provider allowance remains unanswered. No provider calls authorized by this check.

- T13 accepted after quota recovery: Sol independently ACCEPT8c06d10 repair/9tests/Ruff and started one max0 rerun, then hitquota. Root recovered successful T13-https.json (12assets/OAuthPKCE/frozenhashes/session/isolation/max0), independently read providerrows10/v4ops6 and downloaded exact testedbundle/current100%version; evidence consistency PASS. First-attempt failures retained under explicit filenames; no redundant HTTP rerun, runtime upload or paid request. Tally14/16.
- T14 owner answers received: four real provider auth/catalog requests maximum across the entire host acceptance, including recovery;0used. Owner selected a connected signed-in ChatGPT browser for agent operation. Current surface inventory is empty and connected release tools still expose3.0.0; user asked to enable browser connection. Resume by checking available surfaces, verifying frozen4.0.0 installation/provenance, and inspecting SerpApi operators before any paid query. Do not consume allowance on a legacy connector substitute. Permanent reviewer-demo URL remains the final T15 packaging step.

- Later browser inventory exposed ChatGPT in-app browser2; coordinator opened https://chatgpt.com/ in visible tab1. AX/title remained Just a moment; screenshot showed Cloudflare Verify you are human checkbox. No challenge solved, no sign-in or message submitted. Tab marked for handoff; user asked to complete challenge/sign-in. Earlier empty-surface observation is historical. T14 remains unproven and four-request allowance remains0used.

- T14 signed-in ChatGPT confirmed. Plugin Creator discovery verified owned USER/PRIVATE portable aislemarker plugin plugins_6ad3b3903b148191a7a8009fce6cf365. Updated with exact18file frozen archive to0.4.0/release pluginrel_6ae13783d4008191aee966e75fccf7a9; all15readback text hashes match freeze; obsolete options removed, generated V1 manifests correctly point /mcp/v4. Existing App-backed Release stays v3. Browser portable plugin shows Open in desktop app, so prepared a new private ChatGPT v4 OAuth DCR/workspace-only connection; not submitted, browser policy action-time confirmation pending. Provider allowance0/4used; no host conversation/search/publication yet. Receipt evidence/T14-client-migration.json.

- Owner completed creation/OAuth of AisleMarker v4 in ChatGPT (App asdk_app_6ae13822ae60819193ffbf0944acbd7f; version asdk_app_v_6ae13822ae688191b52cdb17989ab5b5; endpoint /mcp/v4). Attached exact12frozen skill/reference files with App identity/presentation unchanged except version1.0.0->1.0.1; readback hashes and original .app binding PASS. Saved personal release pluginrel_6ae1387597648191a34efdf1ac691267 USER/PRIVATE. New App binding is deployment-specific, not claimed byte-identical to old frozen deploy/personal-plugin .app.json. Zero-provider setup prompt submitted in genuine ChatGPT, result pending. Baseline actualD1 providerrows10/lastrowid10; four-request allowance0used.
