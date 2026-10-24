# v4 acceptance cases and evidence map

Status: accepted T01 case specification; all release-gate verdicts remain UNPROVEN until observed.
Oracle conditions are unchanged. [DESIGN](DESIGN.md) fixes implementation choices; [STATUS](STATUS.md) tracks actual accepted checkpoints.

Every case records input, expected/actual MCP exchange, independently counted transport delta, persisted state and/or anonymous HTTP observation, tested source/build/config/fixture identity and PASS/FAIL/UNPROVEN. A fixture case proves only the actual implementation under fixtures. A real-host case requires genuine retained conversation/browser evidence.

| Case | Input/action and required observation | Oracle |
| --- | --- | --- |
| UX01 | Fresh authenticated ChatGPT connection discovers exactly five commands and neutral instructions; two different searches return safe structured evidence without provider-operating instructions. | UX visit; A01/A04/A11/A12 |
| UX02 | Select two refs from different batches in user order, read/reorder/replace without dispatch; search/edit create no public URL. D1 draft and returned membership agree. | UX; A05/A06 |
| UX03 | Explicit publish returns one anonymous /list URL with exactly selected items/offers; another browser without credentials gets 200. No merchant fetch is made by the agent or page script. | UX; A06/A07/A12 |
| UX04 | Replay identical publication returns original URL; new request creates distinct immutable snapshot; altered-body replay errors; old HTTP bytes unchanged. | UX; A06 |
| UX05 | Induce one failed source during search; surviving results report partial and source error; previous draft/snapshots remain coherent. All failed sources produce bounded error. | UX; A09/B03 |
| SDK01 | Disable SerpApi and enable replacement; repeat UX01–04 with identical frozen client/discovery hashes; ledger shows replacement only and zero SerpApi traffic. | SDK A; B01 |
| SDK02 | Add unrelated SKU retailer; exact matching model/variant or checksum-valid GTIN merges physical identity but preserves merchant offers. Similar title/different model, GTIN or unknown variant does not falsely merge. Ordered mixed-source publication displays correct merchant destinations/currencies/evidence. | SDK B; A04/B01/B03 |
| SDK03 | After freeze, an unfamiliar integrator receives a withheld independent API; adapter/config registration only. Shared broker and client bytes unchanged; new source actually searches and publishes. Unsupported capabilities stay explicit. Record any coaching/rehearsal as such. | SDK C; B02 |
| CUT01 | Preexisting valid v3 workspace imports once under identical authenticated grant/session, preserving selected refs/order and original field/workspace deadlines with zero retrieval; v3 original remains unchanged. Expired/foreign states never import, concurrent bootstraps produce one v4 state, rollback still reads original /amzn/ pages. | A02/A05/A08/A09; cutover compatibility |
| SEC01 | Extra/unknown tool, malformed/oversized body, raw URL/provider parameter/credential injection or details/checkout operation gets no privilege or dispatch. | A01/A07/A11 |
| SEC02 | Two OAuth grants with same host-session strings; forged/stolen refs/workspace/capability/cursor/replay cannot read/edit/publish/infer private state. Compare D1 before/after denied calls. | A02 |
| BUD01 | Concurrent fan-out at exact global/owner/request quota boundary across providers: independent dispatch <= atomic reservations <= all caps. Failed/ambiguous attempts remain consumed; no reset on migration or source addition. | A03/A10 |
| BUD02 | max_upstream_calls=0 cache miss/errors dispatch zero; same-budget cache hit can serve only source-valid cached data. Read/edit/publish/public GET/HEAD and metrics dispatch zero. | A03/A05/A07 |
| DATA01 | Explicit sponsored=true excluded by default, opt-in labeled; unknown sponsorship separately governed. Missing price/eligibility/constraint evidence never silently passes strict filters. No unsupported region/currency substitution or conversion. | A04 |
| DATA02 | Hostile text, images/destinations, redirect wrappers and native IDs cannot produce script, event handlers, unsafe URLs, secret leakage or arbitrary proxy requests. Actual HTML/headers inspected independently. | A04/A07/A11 |
| PUB01 | State version/idempotency races and injected partial commit/finish failure create no false success, duplicate retry snapshot or mutation of old URL. | A05/A06/A09 |
| TTL01 | Different source/field/offer deadlines; page expires at earliest included deadline, no content at exact boundary. Replay, later publication, workspace refresh and cleanup disabled cannot extend old data. State/projection cannot leak expired fields. | A08/B03 |
| TTL02 | Remove/disable a provider after publication; valid immutable snapshots remain until original deadline, with zero upstream traffic; process restart preserves ownership, ledger and snapshot. | A08/A09/B03 |
| FAIL01 | 429/500/timeout/interrupted/malformed/oversized provider payload; bounded result and one charged dispatch per real attempt; no hidden retry/enrichment. Surviving providers still work. | A03/A09 |
| LOAD01 | Mixed private sessions, public reads, provider fan-out, quota and D1 contention saturate admitted bounds; grant isolation and stored snapshots survive. | A02/A03/A10 |
| DEP01 | Tested compiled bundle/source/config/migrations match deployment; HTTPS/OAuth/PKCE/tool metadata/least privilege hold; no reset/clock/admin fixture endpoints exist publicly. | A11 |
| E2E01 | Real ChatGPT, two genuinely distinct small-budget searches, multi-turn selection/publication, stranger browser and human deliberate merchant click, independently reconciled spend/source age/revision. Controlled-clock same-build expiry proof accompanies real trace. | Expanded A12; UX/SHIP |
| REVIEW01 | Publisher/domain verification, production tool/skill scans, truthful data handling/annotations, working site/support/privacy/terms, five positive/three negative cases and reproducible demo all tied to candidate. | SHIP submission materials |

## Interchange matrix

Run UX02–05, SEC01–02, BUD01–02, DATA01–02, PUB01, TTL01–02, FAIL01 and LOAD01 against baseline, replacement-only, two-source federation, source-failed/removed and withheld-source configurations. Freeze client once before comparisons, with canonical hash of actual authenticated tools/list, full schemas/instructions and package bytes. Hash comparison is necessary but not sufficient: repeat the real workflow and inspect actual dispatch/public results.

Negative controls must cause FAIL: leaked agent purchase link, altered selected order, quota overrun, changed executable schema, expired content still served, source failure hidden. Do not disable assertions or change oracle data to obtain PASS.

## External gates and stopping conditions

Missing live credentials/eligibility, finite budget authorization, independently supplied challenge, actual host access, human merchant visit, installed-artifact provenance or reviewer attestation remains UNPROVEN. Complete all independent offline work while such gates are pending; do not substitute fabricated conversations/reference simulators or claim approval. An SDK-only automated exercise is rehearsal unless the independent integrator condition is actually observed.

Release sign-off requires every A01–A12 and B01–B03 PASS, completed reviewer materials, no blocker and exact deployed identity. The checkpoint tally measures implementation milestones, never platform approval or production readiness by itself.
