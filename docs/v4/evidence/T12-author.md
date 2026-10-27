# T12 compiled adverse matrix author record

## Scope and current state

Created the standalone `runtime/scripts/v4-adverse-oracle.ts` and preliminary
`gates.json` output. No application, SDK, contract, client, fixture, package, or
legacy harness files were changed. No commit, push, deployment, merchant visit,
or real provider request was performed.

The recorded preliminary run exercised the actual compiled Worker with isolated
persistent D1/KV and intercepted synthetic traffic in five configurations:

| Configuration | Intercepted attempts | D1 ledger rows | Recorded outcome |
| --- | ---: | ---: | --- |
| SerpApi baseline | 2 | 2 | Two source searches returned products |
| Creators replacement | 4 | 4 | Two auth/catalog search pairs returned products |
| Creators plus fixture retailer alias | 6 | 6 | Two three-attempt federated searches returned products |
| SerpApi plus Tidal Folio | 6 | 6 | Two three-attempt searches returned products |
| Tidal removed, SerpApi selected | 2 | 2 | Surviving-source searches returned products |

Across these runs, frozen discovery/instructions hashes matched. Unauthenticated
discovery returned 401, attacker workspace read returned an error, a max-zero
miss dispatched zero provider calls, and the unsupported detail tool was
rejected. The source log contains synthetic intercepted requests only.

These are bounded harness smoke observations, not completed T12 cases. Every
gate in `gates.json` is `UNPROVEN`. The failed/removed mode did not preserve a
pre-removal publication or verify exact expiry. The smoke slice did not cover
publication/CSP/deadline assertions, rollback trigger, CAS race, finite-cap
concurrency, the sequential adversarial response wave, restart/expiry for each
configuration, or the six required altered-observation controls. Follow-up
assertions added to the harness after the recorded run have not been executed.

## Stop condition

Matrix execution stopped after the coordinator reported an independently
reproduced shared-engine identity defect: secret-bearing distinct native IDs
both redact to `[redacted]` and falsely merge. That dependency defect invalidates
the T11 acceptance prerequisite under the project plan. The coordinator owns
the repair and re-establishment of the prerequisite. No T12 gate is claimed as
passed, and this author record does not accept or diagnose the application
defect.

## Revalidation execution attempt

After the coordinator accepted and revalidated the identity repair, a full-run
attempt against pinned WIP `bbe7709` exited 1 during identity preflight, before
Worker compilation or any outbound request. The exact failure was `git show
8fcf2ca:runtime/scripts/fixtures/t11/baseline-sha256.json`: that path did not
exist at `8fcf2ca`. Read-only `git ls-tree` confirmed the original baseline
fixture was introduced at accepted protocol revision `8af8cf4`. Corrected only
the harness reference to `8af8cf4`; esbuild transform passed afterward. The
first rerun then completed three intercepted successful SerpApi catalog requests
(`TEST FIRST`, `TEST SECOND`, and `TEST CACHE IDENTICAL`) with three matching D1
provider rows. The author harness stopped before publication because its
`get_list_state` input supplied `page_size: 50`; `validateExchange` rejected
that invalid input with `invalid_exchange`. This was a harness input-bound
error, not a Worker or provider failure. Removed the unnecessary field; no
configuration matrix is complete, and the corrected harness remains
uncommitted pending the next run.

The corrected run progressed through three intercepted successful baseline
SerpApi catalog calls (`TEST FIRST`, `TEST SECOND`, and `TEST CACHE IDENTICAL`)
with three D1 provider rows. It then stopped during the A02 unrelated-grant
read: the `invoke()` HTTP assertion observed status 429 where it requires 200.
This occurred before the foreign-read structured authorization assertion and
before any additional provider dispatch. The failing call was
`get_list_state` under the attacker OAuth grant with the same host-session
metadata as the victim. The observed status does not establish whether the
cause is application quota, request throttling, or harness setup. No mode is
complete; all gates remain `UNPROVEN`, and the exact failure is retained in
`gates.json` for coordinator triage.

Coordinator triage identified this 429 as request-admission throttling: the
baseline caps were 50 and only three provider rows existed. Updated the harness
to clear only `runtime_admission` before sequential tool cases, retaining the
provider ledger, cache, and workspace state. The concurrent CAS and five-session
waves keep admission state intact throughout each wave. After the admission
isolation fix, the harness source SHA-256 became
`05c03b7949666b87f679eb81846b5de1b963816e43dc2b62711cdc0a2ef9637f`; this is
an uncommitted harness-only delta from pinned WIP `bbe7709`. The transform
passed. The next run stopped in baseline A08 after 13 intercepted requests and
13 matching D1 rows. It requested bridge time `1793194607025` (one millisecond
before the stored/publication deadline `1793194607026`), and the bridge reported
that exact time, but the GET returned 410. This one-millisecond margin is
shorter than request processing time with the bridge's moving clock. No mode is
complete and all gates remain `UNPROVEN`; the current report preserves the
observation. The coordinator later reported independent acceptance of the local
bridge's optional frozen-clock mode; the harness was pinned and rerun against
that revision.

Prepared the A08 cases to request the candidate bridge's optional frozen mode
at both `minimum-1` and the exact minimum, asserting that the bridge reports
each requested instant before checking GET/HEAD results. Esbuild transform
passes; this harness source SHA-256 is
`ba0703f07512e2bd56dc478b9ec73b4004cd6c17bd8093a4408ec2523ec798a2`. In the
pinned rerun, frozen bridge responses exactly matched both requested instants:
GET was 200 at `minimum-1` and 410 at the exact minimum. The next
private-projection request failed at HTTP 401 because the original OAuth access
token had expired after the clock advanced to the saved deadline. This stopped
baseline A08 with 13 intercepted requests and 13 matching D1 rows; no further
provider call occurred. All matrix gates remain `UNPROVEN`.

Coordinator resolution accounted for OAuth SDK refresh-token TTL clamping to
the original grant lifetime. The harness retains refresh credentials and token
expiry only in memory, refreshes the original owner's grant at frozen
`minimum-120000`, and verifies the same workspace remains accessible with no
new provider rows or owner-scope ledger entries. At exact expiry, it accepts
HTTP 401 only when the measured refreshed-token expiry and workspace deadline
are both at or before the boundary, and then checks the denial body has no
saved product refs, titles, or native IDs. With a still-valid token, it requires
`workspace_expired` for an expired workspace or checks only live product,
offer, freshness, and image facts plus omission of expired product refs. It
retains historical batch references. Esbuild transform passes; current script
SHA-256 is
`60a8f46ac2492774b266c7b23b146bce8eedf9b4da216ef07a6ee4f12ffd3449`. Execution
is pending the coordinator's coherent pin.

After pin `0b75e3c`, the full run completed baseline SerpApi (13 intercepted
attempts, 13 D1 rows, 14 case observations) and replacement Creators (23
attempts, 23 rows, 15 case observations). Federation then stopped in
`A03-A04-search-source-mapping` after 6 intercepted attempts and 6 D1 rows:
the harness expected merchant ID `fixture_retailer` but observed
`fixture_retailer_shop`. The accepted T10 retailer author report specifies
`fixture_retailer_shop`; corrected only this harness expectation. No complete
T12 gate is claimed. Esbuild transform and next pinned execution are pending.

Added a strict preflight `--configuration MODE` CLI option for isolated
debugging of the five fixed configurations. Selected runs write
`docs/v4/evidence/T12-focused.json`, set `actual_complete:false`, and leave all
unexecuted configuration gates `UNPROVEN`; the no-option full matrix remains
the acceptance run. Diagnostics reset at each selected configuration so stopped
observations cannot inherit a previous mode's clock data; stopped reports
retain their explicit configuration and case. CLI source transform passes;
current script SHA-256 is
`8a5c76e6f6d7b47c16835667edc630ead21c3f663525774dac615ebfaedc0893`.

Focused federation run on pinned `f765e43` exited 0 and recorded 34 intercepted
synthetic attempts with 34 D1 rows across 15 case observations. Two normal
three-source searches made 6 calls; the selected identity merged Creators
`amazon_us` with retailer `fixture_retailer_shop`, while the known nonmatching
GTIN remained separate. The max-zero miss used 0 calls, cold auth-only used 1
auth call/1 row/0 catalog calls, cache replay used 0 calls, and the unrelated
grant's read/edit/forged-ref/publish/replay were errors with unchanged victim
state and 0 provider delta. Publication replay/CSP, no-store, escaped content,
ordered refs, finish-trigger rollback, CAS race, valid metric, restart/removal,
exact expiry, and all six negative controls passed. Failure probes for
429/500/malformed/oversized/interruption each used 3 attempts and returned
partial in 244-267 ms; delayed response used 3 attempts and returned partial
in 15,218 ms. Owner cap was 32, owner wave admitted 2, attacker wave admitted 2,
and global cap 34 was reached exactly (4 aggregate calls; 0 remaining). After
restart/removal, the page remained byte-identical and the surviving sources
made 2 calls. Frozen pre-expiry GET was 200; exact-expiry GET/HEAD and metric
were 410, expired click/view deltas were zero, refreshed access preserved the
owner workspace with 0 provider calls, and private projection contained only
live current facts. The full detailed report is in `T12-focused.json` until the
next selected run overwrites it; it is an isolated observation and leaves
unselected configurations and global gates `UNPROVEN`.

Focused newcomer SerpApi+Tidal run on `f765e43` exited 0 with 33 intercepted
attempts and 33 D1 rows across 15 case observations. Two normal three-source
searches made 6 calls and preserved the expected SerpApi zero-price USD fact,
Tidal unknown availability/sponsorship for `tidal-quay`, and positive facts for
`tidal-cove`. The cold `tidal-quay` auth-only probe used 1 auth call and 1 row,
with 0 catalog calls. Unrelated-grant, publication/CSP, rollback/CAS, metrics,
restart, exact-deadline, and all six negative-control observations passed.
Each 429/500/malformed/oversized/interruption probe used 3 calls and returned
partial in 259-306 ms; delayed response used 3 calls and returned partial in
15,258 ms. Concurrent waves admitted 2 owner and 2 attacker attempts at daily
cap 33, reaching the global boundary exactly with 0 remaining. Removing Tidal
and restarting preserved the published page and ledger; the surviving source
made 1 call. At exact expiry the public GET/HEAD and metric were 410; expired
view/click deltas were zero, refreshed-owner private projection retained only
live facts, and no provider calls were added by the expiry phase. The detailed
focused report has been overwritten by the next selected run; no global gates
or unexecuted configurations were passed.

## T12 predicate repair batch — focused newcomer execution

Implemented the seven reviewer gaps in `runtime/scripts/v4-adverse-oracle.ts` only:

1. Attacker victim edit, forged-reference edit, and publish replay now carry the victim `workspace_id`. The attacker also opens its own workspace under `TEST_SESSION`; editing it with valid victim refs returns structured `unknown_reference`. A real owner `get_list_state` cursor is replayed against the attacker workspace and returns `unknown_reference`. The report retains victim/attacker workspace versions, publication/revision counts, and provider-row delta.
2. Public product order is parsed from the rendered `<strong>Product reference:</strong>` paragraphs and compared with exact selected refs. The selection-drift negative control calls this same parser/predicate.
3. Every rendered `<img src>` is parsed, required to use HTTPS, and resolved to an origin. Each origin must be an exact token in parsed `img-src` (or `'self'` for the site origin); parsed `script-src` must equal exactly `'self'`. The report retains image origins and directive tokens.
4. Every injected failure checks that the exact targeted source ID reports `error`, every unaffected source ID reports `success`, and the result source IDs match the configuration. Each fault retains source outcomes and intercepted operations.
5. Immediately before the expiry jump, the author run captures currently admitted products and derives whole-product survivors whose product, offers, source, fields, and images all remain valid at the exact minimum deadline. The live projection must include every guaranteed ref and preserve source/native/fact bytes. Currently expired workspace refs must be absent; refs in the older publication are not used as a blacklist.
6. After restart/source removal, the exact survivor source ID is required and the post-removal dispatch slice is inspected for zero removed-source operations and only the expected surviving-source traffic.
7. Refresh issuance is derived from the independently checked frozen bridge instant and `expires_in`; the original refresh credentials remain private in memory. The isolated `OAUTH_KV` original grant record is read by its pinned `grant:userId:grantId` key, and only its numeric expiry is recorded. Refreshed access expiry is asserted not to exceed the original grant cap.

The first focused invocation used a report path that failed the harness's evidence-directory guard before any case ran. The corrected final invocation completed only `newcomer_serpapi_tidal` using Node 24 at `/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node`. Esbuild transform and `git diff --check` passed. The focused run recorded 33 intercepted synthetic attempts, 33 D1 rows, and 15 case observations; its 15.3-second delayed failure remained within the 20-second bound. Source-attributed failure checks passed for all six injected faults. Removal observed survivor ID `serpapi` and zero Tidal operations in the post-removal slice. The expiry case preserved five guaranteed live SerpApi product refs and their source/native/fact bytes; the original grant expiry was recorded numerically and the refreshed access expiry did not exceed it. The A02 attacker own-reference and stolen-cursor outcomes were both `unknown_reference`, with zero provider delta and unchanged victim state/publication.

The final detailed output is `T12-predicate-focused.json`: `actual_complete` is `false`, only `newcomer_serpapi_tidal` ran, all four unexecuted configurations remain `UNPROVEN`, and no global T12 acceptance is claimed. No app or SDK implementation, provider fixture, test configuration, deployment, live provider call, merchant visit, commit, or push was performed.

## Coordinator integration after seven-gap focused run

Reviewed the seven-gap diff and focused newcomer JSON (33intercepted/33D1/15cases, actual_completefalse). Tightened only the refresh helper: capture isolated KV original grant expiry BEFORE refresh, assert it is unchanged afterward, and require that independently observed grant cap itself is expired before accepting the special HTTP401 boundary. Returned access expires_in must be a positive safe integer; worker issuance uses the exact frozen clock. Preserve rotated refresh token privately if supplied. Source syntax transform and diff checks pass; this final helper tightening has not yet had a full run. No application/schema/SDK/client change.

## Full matrix attempt at pinned candidate b021671

Ran exactly one full matrix with Node 24 and no configuration filter at source revision `b021671a024d825a69972db199acf82aa0820e3d`. The generated `gates.json` records `actual_complete:false`; no global T12 gate is accepted. The oracle SHA-256 at invocation was `31f9d5cd1f0589895cb74567656d83aa058176ed259407161fc5b4d44bffdaf1`; the stopped report SHA-256 is `a622f0ee76b9f79ccf6ec3e7b80044c4619fd0912f72956215ddeca654cf2dce`.

Baseline SerpApi reached 13 intercepted attempts, 13 D1 rows, and 14 case observations: A01/A11 offline protocol, two normal searches, max-zero miss, unsupported-required input, cache replay, A02 grant isolation, metric, publication/CSP/deadline, finish rollback, CAS race, bounded source failures, removal/restart, finite caps, and exact expiry. All six single-source failure probes returned `error`; elapsed times were 177–189 ms except timeout at 15,187 ms. The owner and attacker waves each admitted two calls; total attempts were 4 with global remaining 0.

Creators replacement reached 23 intercepted attempts, 23 D1 rows, and 15 case observations (the same cases plus cold auth-only). All six single-source failure probes returned `error`; elapsed times were 192–215 ms except timeout at 15,249 ms. The owner and attacker waves each admitted two calls; total attempts were 4 with global remaining 0.

Federation reached 30 intercepted attempts and 30 D1 rows, completed its six targeted retailer failure probes, and made the expected two-call surviving Creators search after removing the retailer. The surviving result source ID was `creators_amazon`; the removal traffic contained Creators auth and catalog operations, and the zero-retailer-operation assertion passed. The run then stopped because the exact set of post-removal traffic source labels was asserted as `['creators','retailer']`, while observed labels were only `['creators']`. This was a harness expected-set mismatch after retailer removal, not an application counterexample. At that point no federation case row was finalized and newcomer/failed_removed did not run. The catch report's `activeCase` still said `A09-retailer-timeout`; the stack identified the actual post-removal traffic-source-set assertion at oracle line 130. The full report keeps all gates `UNPROVEN`.

## Focused federation after the bounded predicate correction

After the coordinator's two additional A02 review findings and the removal source-set mismatch were corrected in the harness, ran only `federation` with the selected-configuration option. Esbuild transform and `git diff --check` passed. The focused run exited 0 with 34 intercepted attempts, 34 D1 rows, and 15 case observations. Its report is `T12-predicate-focused.json`, records source revision `b021671a024d825a69972db199acf82aa0820e3d`, `actual_complete:false`, and leaves the four unexecuted configurations `UNPROVEN`. Oracle SHA-256 after these local harness-only corrections is `784d56da1fe2ff0a6ead868048de9ba3277729f0bafe5dce7da92e48d5105a06`; focused report SHA-256 is `9b3f56b927e81aad6473accbbcc8bdb37d228b4400841004b59f5f51cf8ffee5`.

In the expanded A02 probe, victim read, edit, forged-reference edit, fresh publish, and exact-body publish replay each returned `capability_invalid`; attacker own-workspace victim refs and the stolen owner cursor each returned `unknown_reference`. Victim and attacker workspace states, revision/publication counts, and provider rows were unchanged. After retailer removal, survivor ID `creators_amazon` produced exactly two calls (`creators` auth and catalog), with zero retailer operations. The expiry case preserved four guaranteed live Creator products and their source/native/fact bytes; refreshed access expiry remained below the independently read original grant expiry. The final case observations are focused evidence only; no full matrix was rerun after these changes and no T12 acceptance is claimed.

## Final full T12 offline matrix at 4175ff5

Verified the worktree at `4175ff55288e73c74f5255b9a1aa7b885eea7c67` and oracle SHA-256 `784d56da1fe2ff0a6ead868048de9ba3277729f0bafe5dce7da92e48d5105a06`, then ran once with explicit Node 24 and no configuration filter:

`/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node runtime/scripts/v4-adverse-oracle.ts --report docs/v4/evidence/gates.json`

The command exited 0. `gates.json` records source revision `4175ff55288e73c74f5255b9a1aa7b885eea7c67`, `actual_complete:true`, `selected_configuration:null`, and independent Sol acceptance `PENDING`. Each of the five configurations records A01–A10 and A11_offline as `PASS`; A11_deployed, A12, B01, B02, and B03 remain `UNPROVEN`. Report SHA-256 is `8103ad74dbade72fb412a56889a7039584fa39c2d7f3f370c46154ae925d34a7`.

| Configuration | Intercepted attempts | D1 rows | Case observations | Compiled bundle SHA-256 |
| --- | ---: | ---: | ---: | --- |
| `baseline_serpapi` | 13 | 13 | 14 | `ef54bfc866618b2b2eff06fd440e7abe0b8904a9257c55e472cd1249f658a621` |
| `replacement_creators` | 23 | 23 | 15 | `ef54bfc866618b2b2eff06fd440e7abe0b8904a9257c55e472cd1249f658a621` |
| `federation` | 34 | 34 | 15 | `013ddb6547bc556775364e8e0cc2687e0497be23f1792f590a7d5872c441504d` |
| `newcomer_serpapi_tidal` | 33 | 33 | 15 | `ef54bfc866618b2b2eff06fd440e7abe0b8904a9257c55e472cd1249f658a621` |
| `failed_removed` | 33 | 33 | 15 | `ef54bfc866618b2b2eff06fd440e7abe0b8904a9257c55e472cd1249f658a621` |

The shared observed cases were A01/A11 offline protocol, two distinct normal searches, max-zero uncached miss, unsupported-required input, new-correlation cache replay, same-host unrelated OAuth grants, valid public metric, ordered publication/CSP/minimum deadline, finish-trigger rollback, edit/publish CAS race, bounded source failure wave, source removal/restart, finite owner/global concurrency caps, and exact original minimum deadline. Four non-baseline configurations additionally observed the cold auth-only shared upstream ceiling. All six negative controls ran in each configuration: link leak, selection drift, quota overrun, schema drift, expired content, and hidden source failure.

Failure-wave outcomes matched exact configured sources. Baseline SerpApi returned `error` for 429/500/malformed/oversized/interruption/timeout at 206/179/175/196/187/15,199 ms. Creators replacement returned `error` for the same faults at 207/243/202/207/213/15,226 ms. Federation returned `partial`, with `creators_amazon:success` and `fixture_retailer:error`, at 247/290/246/257/247/15,214 ms. Newcomer returned `partial`, with `serpapi:success` and `tidal-folio:error`, at 257/256/255/275/249/15,258 ms. Failed-removed returned `partial` with the same SerpApi/Tidal source attribution at 263/260/259/319/253/15,263 ms. Every elapsed value is below the 20-second bound. In each finite-cap wave, owner admitted 2, attacker admitted 2, the total was 4, and global remaining was 0.

In every mode, victim read/edit/forged edit/fresh publish/exact publish replay returned `capability_invalid`; the attacker's own-workspace victim refs and stolen owner cursor returned `unknown_reference`. Attacker and victim workspace states were unchanged; revision/publication/provider deltas were all zero. After removal, federation's surviving `creators_amazon` used exactly Creators auth+catalog and zero retailer operations; newcomer and failed-removed survivors were SerpApi with one catalog call and zero Tidal operations. Published page and ledger were preserved across restart/removal.

The exact-expiry outcomes were: baseline accepted the private HTTP401 boundary only with refreshed access and original grant cap both expired by the minimum and disclosed no private data; Creators returned `workspace_expired`; federation retained four guaranteed live current products; newcomer and failed-removed each retained five. For the latter three live projections, current expired refs were omitted and guaranteed source/native/fact bytes matched. Numeric grant/access expiries were recorded without raw grant values: baseline grant/access `1793211630000`/`1793211630000`; Creators `1793211658000`/`1793211658000`; federation `1793211690000`/`1793129672000`; newcomer `1793211720000`/`1793126521000`; failed-removed `1793211749000`/`1793126550000`.

No application or SDK changes, real provider calls, merchant visits, deployment, commit, or push were performed in this run. The offline matrix result is recorded separately from the still-pending independent Sol review and unproven deployed/external gates.
