# v4 broker decisions

Status: T01 accepted after baseline acceptance and independent Sol spec/quality review. Coordinator adopts these decisions; implementation evidence remains separate.
Authority: [Three Oracles](../specs/AisleMarker_v4_Three_Oracles.html). Running state: [STATUS](STATUS.md).

## ADR-001 — stable shopper commands, extensible server catalog role

Keep the deployed Cloudflare Worker, D1, OAuth/PKCE and stateless MCP transport. Introduce one neutral v4 interface with five operations. Providers implement the same bounded catalog-search role. Do not create a per-provider public tool, require the shopper to select an API, or change client instructions when a provider joins. Provider names may appear as factual provenance but never as required operating instructions.

Alternatives considered: rename ASIN to SKU while keeping the current SerpApi-shaped service (fails independent offers/capabilities); use provider-specific MCP tools (forces client change); or separate neutral catalog/offer records, server adapters and shared dispatch/publishing (chosen). Keep existing safety machinery rather than replace the whole application.

Maintain v3 schemas/legacy Python tool and website compatibility; add v4 under `runtime/src/contracts/v4/` first so existing tests continue to characterize old behavior. The MCP route switches to the accepted v4 definitions once the neutral service works. Do not change historical v3 exported artifacts to pretend they were v4. Existing `/amzn/` immutable pages remain readable through their original deadline. New publications use `/list/{opaque_slug}`. This adds a versioned internal module seam to the plan's existing contract paths without prematurely rewriting legacy consumers.

## Identity and source evidence

A product is a physical model/variant; an offer is a merchant's listing of that product; an observation is a provider's dated evidence about an offer/product. Native provider IDs are never the universal product identity. Public product/offer refs are opaque workspace-scoped IDs.

Canonical matching, in priority order:

1. A syntactically valid, checksum-valid GTIN identifies the exact trade item. Normalize valid GTIN-8/12/13/14 to a zero-padded GTIN-14. Conflicting supplied GTINs are never merged merely because titles/models look alike.
2. Explicit manufacturer-controlled model AND variant identity, with an identified evidence authority, may support an exact composite match. Do not derive this evidence from titles, fuzzy similarity or an invented variant. Unknown variant does not establish interchangeability.
3. Otherwise use provider + merchant + native item identity as a scoped fallback and report no proven cross-provider equivalence.

Source IDs and merchant IDs are bounded extensible strings, not closed client enums. Public identity includes canonical ID, nullable manufacturer/model/variant/GTIN and match basis. Store individual source observations privately; never expose raw provider JSON/credentials. Public facts include safe descriptions, bounded attributes, ratings/reviews where permitted, explicit eligibility signals, provenance and deadlines. Missing evidence stays null/unknown. Conflicting offer facts remain separate observations; no silent price/currency conversion or blended ratings.

A product can carry multiple merchant offers. Distinct offers stay distinct by merchant/native listing and source. Two APIs observing the same merchant listing must not create a false second merchant; preserve source observations, choose the newest compatible observation deterministically, and retain the shortest deadline for any combined displayed facts. Source failure/removal cannot delete already-saved valid source observations or change immutable publication snapshots.

## Neutral query and capability handling

Queries retain bounded text, budget, numeric rating/review predicates, sorting, page/result limits, sponsorship policy and optional user-supplied delivery context. Region and currency are bounded ISO-shaped strings with US/USD defaults for compatibility; another region/currency is never silently substituted or converted. Merchant preference is an optional bounded merchant-ID filter, not a provider selector.

Extensible semantic constraints use a bounded array of `{key, operator, value}` records, with a closed generic operator vocabulary and scalar values. Keys identify shopper properties such as eligibility/Prime/SNAP, store, brand or compatibility; no raw URL, provider query/refinement syntax or API endpoint is accepted. Providers advertise supported keys/operations/regions/currencies through the server SDK. The client sees uniform per-source coverage with enforced/unknown/unsupported outcomes. It does not acquire new tool arguments for each marketplace.

Strict requested filters exclude unknown evidence; unsupported required constraints yield truthful source errors/partial coverage, never an unfiltered success. Optional preferences may be returned as unverified, without claiming enforcement. Known sponsorship is excluded by default; unknown status follows explicit include_flagged/exclude policy. Grocery quantities/substitutions/unresolved lines remain in the agent's existing list-building workflow; do not invent an implemented cart, checkout, delivery slot or local inventory guarantee. No inferred ZIP.

## Stable error and retry contract

Retain the existing closed error codes and retry enums in v4. `invalid_input`, `capability_required`, `capability_invalid`, `capability_expired`, `admission_denied`, `workspace_not_found`, `workspace_expired`, `unknown_reference`, `source_expired`, `idempotency_mismatch`, `unsupported_filter`, `affiliate_not_configured`, `empty_selection` and `response_too_large` have retry=`never` for the unchanged request. The shopper may explicitly change input or authorize a fresh search as appropriate. `unsupported_filter` includes an unsupported required region/currency/merchant/constraint; never retry it against an arbitrary substituted market.

`request_in_progress` and `throttled` use retry=`same_request_id` with bounded retry_after_seconds where available; they authorize no hidden server retry. `quota_exhausted`, `call_limit_reached`, `conflict`, `outcome_unknown`, `provider_unavailable` and `internal_error` use retry=`new_request_after_review`; read current state before a changed mutation, and review quota/ambiguous spend before authorizing more retrieval. Errors use closed safe messages, not raw exceptions or request bodies.

Each requested query has one ordered outcome: success only if every targeted admitted source completes its requested supported search; partial when at least one source succeeds and another fails, is unsupported or was not dispatched because of the request ceiling; error when none succeed. Each source outcome carries source ID, status, bounded error and coverage; a source can succeed with zero matches. Batch status is success iff every query succeeds, partial if any query is partial/error and some query has usable success, otherwise error. Failed strict constraints cannot produce admitted products from that source. Partial/error is independent of number of matches and must not be hidden by a surviving source's empty result. All outcomes use the same vocabulary after new providers join.

## Adapter and dispatch boundary

Each server adapter supplies a validated descriptor (provider ID/version, merchants/regions/currencies, supported constraints and exact API/image/destination allowlists), prepares one native request for one page/cursor and parses one response into neutral observations and an optional next cursor. Registration is the only central configuration edit needed for a new adapter; shared business logic and reviewed client remain unchanged.

Only broker-owned transport dispatches. Validate HTTPS host/path, no credentials in public fields, no redirects, timeout <=15 seconds, <=2 MB response and <=100 normalized products per page. One dispatched network attempt consumes one reservation regardless of success, malformed payload or ambiguity. No hidden enrichment, automatic pagination, retry or unmetered callback in parser/normalizer. An adapter is trusted installed server code, not an untrusted plugin sandbox: reviewed adapter code must not bypass the transport via global fetch. Do not claim type signatures sandbox arbitrary code. SDK admission requires a code/build review that rejects adapter-owned fetch/HTTP clients, dynamic code loading and imports outside the documented provider SDK/normalization helpers; a counted outbound interceptor blocks every non-allowlisted destination in conformance tests. Release review checks the compiled adapter path uses the shared transport, including failures/pagination. This is a reviewed-code boundary, not a sandbox guarantee.

The shared service owns routing/fan-out, admission, cache/lease, per-request budget, aggregate owner/global budget, version checks, idempotency, merge/order, draft and publication. Bound active providers (maximum eight) and all fan-out/pagination within max_upstream_calls 0..10; never multiply the user's ceiling by provider count. Report source coverage if the ceiling prevents complete fan-out. A zero-call request may use only still-valid cached data; otherwise fails without dispatch. Cache key includes adapter version, provider, merchant scope, region/currency/delivery/constraints, native request and relevant source policy. A newly added provider cannot reuse another source's cached response.

Preserve existing daily/monthly/lifetime/owner accounting and all consumed reservations. Generalize existing SQL predicates to aggregate providers; provider ID remains a ledger dimension, not a separate fresh allowance. Store attempts before dispatch atomically; ambiguous failures stay charged. Snapshotting, failure reporting and cache writes never refund an attempted network call. Concurrent leases and admission are still bounded; stale ambiguous leases do not silently re-dispatch.

## Workspaces and public snapshots

Use existing D1 tables and add a tagged v4 workspace state; preserve v3 state/readers. Generic typed store interfaces may be introduced without changing the v3 default. New v4 operations include format/version in idempotency/cache namespaces. Authorization remains bound to validated OAuth grant plus host-session correlation; caller-provided IDs never establish ownership. Private capabilities stay in transport metadata.

Search records a batch and may replace/append/keep the private draft. Results and query membership agree exactly. Edits replace the complete ordered unique selection from already-saved products; read/edit/publish dispatch zero catalog calls. All failed search sources leave previous draft/publications intact unless a complete valid mutation commits. Partial successes explicitly identify failed source coverage.

Publication stores a new independent immutable snapshot on every new request ID. Same request/body replays the same original URL; changed body is rejected. Use a cryptographically random opaque slug with at least 128 bits for new v4 URLs. Each snapshot stores selected product order, selected valid offers/facts, approved destinations and original source deadlines; later workspace refresh or adapter removal cannot mutate it. Do not reconstruct old publication data from current live adapters/configuration.

Conservative expiry decision: expire the whole snapshot at the earliest deadline of every field/offer actually included, bounded by workspace expiry and publication+24h. Exclude already-expired observations before selection/publication; do not omit requested items silently. Product-level deadline is the earliest included field/offer deadline, so read/state cannot expose an expired price while identity remains fresh. Replaying/republishing never moves an original deadline. HTTP GET/HEAD checks expiry directly, independent of cleanup; expired HTML has no product content and returns 410. Source re-fetch is a new explicit search, never an action caused by page reading.

The public page shows all valid selected merchant offers with their actual currencies, safe images and appropriate affiliate disclosure. Generate/validate destinations on the server against trusted per-merchant policy. Amazon destinations retain selected-only configured Associates tagging; an additional merchant may legitimately be unmonetized under explicit publication policy. Never require an Amazon affiliate tag to publish unrelated retailers. No open redirect, arbitrary URL proxy, checkout action or automated merchant click. Public metrics remain anonymous aggregate totals and cannot initiate retrieval.

## Existing private workspace cutover

Namespace v4 session/workspace admission separately from v3 while retaining the same grant-derived budget owner. On first v4 access, locate a still-valid v3 workspace only through the identical validated grant/session derivation; never import by a caller-supplied foreign ID. Copy its valid products/batches/draft into a new tagged v4 workspace once, converting ASIN identity to a provider-scoped Amazon item, explicit merchant offer and dated source evidence. Preserve opaque product refs, exact draft order, label, fetchedAt and the shortest original field/product deadline; set imported workspace expiry no later than original access expiry. Existing published links remain owned by their original immutable records and readable at /amzn/. New publication uses v4 snapshots. Conversion/read dispatch zero catalog calls.

The v3 workspace and original snapshot bytes stay untouched, so rollback can restore v3 access without attempting to parse neutral v4 state. Import is idempotent under concurrent first accesses, namespaced by validated grant/session and source workspace identity. If no valid legacy workspace exists, create an empty v4 workspace with an explicit initial state. Expired legacy products are omitted from import and reported as unavailable rather than refreshed. Existing v3 IDs are not accepted as authority to select v4 workspaces. T04 must rehearse valid/expired/foreign/concurrent import and prove no renewed expiry or budget. If access derivation cannot prove identity, fail safely instead of guessing a match.

## Rollout and rollback

T02/T03 add isolated modules first; v3 runtime stays active until T06/T07 integration. Add only backward-compatible D1 schema changes if needed. Before any production migration, rehearse against an isolated restored database, preserve all request ledger rows and original snapshot bytes/deadlines, and retain the previous deployment/bindings plus backup identity. Never drop or backfill production tables as an incidental adapter task.

A rollback before v4 publication can restore v3 transport while preserving D1. After v4 URLs exist, retain v4 snapshot readers until their original deadlines even if catalog dispatch is disabled or routing rolls back; a rollback that orphans unexpired public URLs is unacceptable. Source/version flags can disable new retrieval without invalidating stored snapshots. Test process restart and disabled-provider reads with persisted D1/KV.

## Freeze and release evidence

T09 freezes actual reviewed package bytes, MCP config/instructions, tool names/descriptions/annotations/security metadata and executable input/output schemas after baseline v4 behavior succeeds. Later adapters alter server files/configuration only. Sol verifies before/after hashes at every interchange scene. Unknown-provider challenge comes from an independent evaluator after the SDK is frozen; rehearsal fixtures do not satisfy the independent visit.

Offline tests intercept all external traffic and use fake secrets. Tests compile the actual Worker, invoke authenticated MCP and independently inspect D1/dispatch ledger and browser HTML. Real ChatGPT acceptance, real provider eligibility/licensing, installed-artifact provenance, human merchant visit and review portal status remain separate gates. No new paid catalog call is authorized by historical allowance.
