# Agent UX review

Test run: 2026-10-17 UTC. Review completed after the subsequent continuation.

**Verdict: the skill communicates the shopping boundaries well, but the tested private development connector blocks ordinary searches. The backend journey works with stable transport metadata; its feedback needs several corrections and clearer recovery instructions. This is not a clean end-to-end pass for the installed connector.**

## Scope and evidence

This review read the installed `aislemarker-shopping` skill and its options reference, discovered the actual tools, and exercised their returned text and structured data. The repository skill and both installed skill copies have identical SHA-256 `d6a6c3f6a8ff64aea1ecff912f62b1f55c20d9606f31324f52a27ed0b9356119`.

Three surfaces are distinguished:

1. The private development connector: workspace creation/read, two ordinary search inputs, and empty publication. [Connector observations](agent-ux-connector-evidence.json).
2. The separately installed direct MCP connector: cached search worked; subsequent state recovery failed. These were Codex calls, not a fresh ChatGPT UI session.
3. A controlled HTTPS MCP harness supplying stable `openai/session` transport metadata: 20 completed observations across cached search, replay, errors, filtering, pagination, editing and publication. [Backend observations](agent-ux-backend-evidence.json), [reproduction script](../scripts/verify_agent_ux.py). This harness isolates backend feedback; it does not establish that either connector transports session metadata correctly.

All search calls explicitly used `max_upstream_calls: 0`, test ZIP `90042`, and the existing `rolled oats` cache. No ZIP was inferred about the user. Provider ledger reads showed eight completed attempts before and after the harness; two calls remain available. [Ledger evidence](agent-ux-ledger-evidence.json).

The harness created a separate two-product public test list, received HTTP 200, and verified the affiliate disclosure. Republish retained the URL and source deadline `2026-10-18T20:25:14.734Z`. Clearing the test draft left the publication intact. No runtime, connector, skill, credentials or production configuration was changed.

All 22 v2 error codes were additionally rendered locally through `makeError` and `modelResult`; those untriggered cases are not claimed as live production tests. [Complete rendered inventory](agent-ux-message-inventory.json). Legacy behavior was inspected in source; it was not invoked live because it cannot take a zero-call ceiling.

## Findings, in priority order

### 1. Blocking: the private connector rejects normal query text

Both `rolled oats` and `oats` returned:

> Parameters failed connector schema validation: queries[0].query [pattern]: String does not match pattern '\S'

The same cached `rolled oats` request succeeded through direct MCP and through the HTTPS harness. Both strings satisfy JavaScript `/\S/u`. This isolates a connector/schema compatibility failure before backend search; it does not establish the connector validator's internal cause. The discovered tool signature also represents these text fields as `unknown & unknown`, which gives the agent little useful type information.

Agent consequence: following the skill's recommended search path fails immediately, and rephrasing to a single word does not help. An agent may waste time guessing query syntax or incorrectly tell the user their query is invalid.

Recommended correction: make exported text constraints compatible with the connector validator while retaining server validation; test actual private-connector search after reinstall/discovery. Do not describe direct MCP success as proof this issue is fixed.

### 2. Accuracy: required-feature coverage contradicts product warnings

Searching the cached products with `required_features: ["TEST_UNAVAILABLE_FEATURE"]` returned three products, each carrying an unverified requirement. Yet the corresponding coverage row reported `unknown_count: 0` and `excluded_count: 0`.

The coverage note correctly says missing requirements remain flagged, but the numeric count falsely implies no unknowns. Source inspection confirms this coverage row uses the default known/accept predicates. This is an accuracy defect, not merely terse prose.

Recommended correction: count products with unverified requested requirements and explicitly summarize them. Explain in the skill that these terms may yield unverified candidates and that a successful query does not establish feature compliance.

### 3. Accuracy: legacy error messages can contradict their status

In `runtime/src/worker/tools.ts`, the legacy catch path can return `status: quota_exhausted`, `provider_unavailable` or `throttled` while leaving the default message **“The request does not match the tool contract.”** The no-products/error path can likewise preserve a quota-related status while using **“The catalog provider is unavailable.”** The transport uses `data.message` as its text response.

These are source-confirmed branches, not failures induced against the live provider. They would send the agent toward input repair or provider diagnosis when the actual problem is allowance or throttling. The v2 skill correctly steers location-aware shopping away from legacy, but the discovered legacy tool still needs truthful feedback.

Recommended correction: use the same status-to-message mapping as v2 and expose the applicable recovery/accounting information.

### 4. Recovery: workspace errors sound like a shopper credential requirement

Reading state before a workspace exists returns **“A private workspace capability is required.”**, with `retry: never`. On the private connector, `open_workspace(action: create)` followed by state read succeeded and reported `access_delivery: session_metadata`; the shopper had no credential to supply.

The separate direct MCP connector successfully searched, then returned that capability error on state read, including when given the returned workspace selector. Session continuity failed on that tested rail. The explicit-metadata harness retained state correctly. Existing actual ChatGPT acceptance evidence predates this review; this result does not invalidate that different host/session test or prove every ChatGPT session fails.

Recommended correction: distinguish an uninitialized workspace from unavailable transport association without exposing capabilities. Tell the agent which zero-cost operation to perform, or that the host must restore private transport association. Never ask the shopper to paste a capability or Amazon login. Add this recovery to the skill.

### 5. Workflow: version and request-ID rules are discoverable but insufficiently taught

The skill tells the agent to search, recover state, edit and publish, but gives no compact recipe for required `expected_draft_version`, `expected_revision` and `client_request_id` fields.

Observed: cached search returned version 2; a later search with `draft_mode: keep` advanced it to 4 despite preserving draft membership. Reusing version 2 caused conflicts. The first harness attempt stopped after these conflicts; its evidence is preserved separately in [first-attempt observations](agent-ux-first-attempt-evidence.json). The completed harness always carried forward the latest returned version. Publish also advanced the version.

`conflict` usefully says to read state. `idempotency_mismatch` correctly describes changed arguments but gives `retry: never` without explaining how to make a corrected new request. Several recoverable input/selection errors share that ambiguous retry label.

Recommended skill addition: initialize a new workspace/version, carry the latest returned version after every mutation even when keeping the draft, use the active publication's revision, generate a new request ID for a new intent, and preserve both ID and arguments for permitted replay. Define `never` as applying to the unchanged failed request where appropriate, with a separate recovery action.

### 6. Feedback: terse success text omits what the agent must communicate

| Observed case | Returned text | Missing useful summary |
|---|---|---|
| Cached search, three products | `AisleMarker search_products: success.` | Result count, cache use, zero calls, unverified constraints and deadline. |
| Strict sponsorship policy, zero products | Same success text | Zero results in the retrieved subset; 52 excluded rows, including 48 unknown sponsorship rows. This is not proof that no products exist. |
| One cached query plus one blocked uncached query | `AisleMarker search_products: partial.` with `isError: false` | Which query failed, why, which products remain usable and which shopping-list line remains unresolved. |
| Cache miss with zero call ceiling | `The request reached its provider call ceiling.` | This request allowed zero calls; global allowance still has two. Do not imply global quota exhaustion or raise the ceiling automatically. |
| Publication and republish | Identical label/count/URL text | Whether an existing URL was replaced, revision and original source deadline. Structured data correctly distinguishes these. |
| State pagination | Generic success | Products returned and whether another state page is available. The structured cursor works. |

The structured fields generally contain the missing information. This is primarily an efficiency/reliability problem: a careful agent can reconstruct the right answer, but the text does little to help it notice the most important caveats. Partial `isError: false` is reasonable because useful results exist; the summary should still foreground the failed portion.

Recommended correction: concise generated summaries tied to structured facts, plus skill guidance to inspect every query outcome and unverified requirement before answering. Include no arbitrary provider prose in those summaries.

### 7. Lower priority: redundant provenance can imply unavailable detail was fetched

The sample product has `description: null`, `attributes: []`, `reviews: []`, and `detail_fields: []`, yet freshness entries include description, attributes and reviews. `match_reasons` says only **“Returned by the catalog provider.”** These are not useful reasons to choose a product.

The empty fields do not fabricate detail values, and the skill correctly says catalog only. Still, agents should not have to infer that a timestamp does not mean a field was obtained. Emit provenance for fields actually available, or explicitly distinguish unavailable fields. Use evidence-based match reasons or omit the tautology.

## Complete error-message review

The inventory covers every v2 error code. “Live” means triggered in this review; all other rows were rendered locally and reviewed against source. Recovery suggestions below are recommendations, not implemented behavior.

| Code(s) | Test | Assessment and useful recovery |
|---|---|---|
| `invalid_input` | Live | Accurate but no safe field/path reason; identify the invalid argument without echoing raw private input. |
| `capability_required` | Live | Misleading for an uninitialized session; distinguish bootstrap from lost host association. |
| `capability_invalid`, `workspace_not_found` | Local | Generic denial appropriately avoids leaking workspace existence; tell the agent to stop and restore authorized host association. |
| `capability_expired`, `workspace_expired` | Local | Clear expiry, but needs explicit new-workspace guidance; do not imply expired results can be restored. |
| `admission_denied` | Local | Too vague to guide the agent; identify a permitted wait/operator route without suggesting bypass. |
| `unknown_reference` | Local | Read current state and select available references; no paid search by default. |
| `source_expired` | Local | Good explicit instruction to request a new search; skill should say this requires a new authorized request, rather than replaying expired work. |
| `quota_exhausted` | Local | Correct concept; surface scope/reset from accounting and offer cached work. |
| `call_limit_reached` | Live | Distinct from global quota; expose actual ceiling and retain usable partial results. |
| `throttled` | Local | Needs a reliable wait time when known; same-ID replay guidance should state delay and unchanged arguments. |
| `conflict` | Live | Good next action; optionally include authorized current version/revision to reduce a round trip. |
| `idempotency_mismatch` | Live | Explain unchanged same-ID replay versus corrected/new intent with a new ID. |
| `request_in_progress` | Local | Good same-ID instruction; clarify bounded waiting rather than immediate polling. |
| `outcome_unknown` | Local | Good counted-reservation warning; specify inspect state/stop before any newly authorized paid attempt. |
| `provider_unavailable` | Local | Accurate general message; no automatic paid retry, use cached results where possible. |
| `unsupported_filter` | Local | Name the unsupported constraint safely; never silently drop it. |
| `affiliate_not_configured` | Local | Operator configuration issue; shopper cannot fix it. Do not silently select unmonetized mode. |
| `empty_selection` | Live | Accurate; direct the agent to select cached products or explain unresolved items. |
| `response_too_large` | Local | Helpful smaller-selection action; for state use supported pagination. |
| `internal_error` | Local | Safely generic; provide an operator reference and do not encourage blind repeated mutations. |

Legacy success/empty-result text and the additional transport `Unknown tool.` response were source-reviewed. Legacy's error mismatches are covered above. Throttle/admission and provider failures were not deliberately induced live.

## What worked

The skill clearly requires explicit ZIP, separates Prime/store/EBT, bounds provider spending, prohibits automatic detail fanout, keeps Amazon destinations on the website, and separates external research from catalog facts. It directs multi-batch groceries into one named publication and preserves unresolved items. The option reference avoids requiring a long setup questionnaire.

Backend responses correctly expose product references, per-query outcomes, accounting, source deadlines, store evidence, unverified requirements, publication replacement and pagination. With stable session metadata and careful version handling, the zero-call search/edit/publish journey completed. Replay preserved the result/version; source expiry did not move on republish; the public page contained disclosure.

## Recommended acceptance sequence

First fix and re-test the actual private connector's ordinary text search. Then correct required-feature counts and legacy error mapping. Add a short executable workflow/recovery section to the skill and fact-derived summaries to the tool responses. Repeat the same journey through a fresh actual ChatGPT connection, covering partial/empty results and follow-up state recovery. The present harness pass cannot substitute for that host-level test.
