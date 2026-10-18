# AisleMarker | MCP Tool Terms & Descriptions v2.0

**Paste these descriptions into the actual registered MCP tool metadata** and include the same enforceable rules in the Worker handlers. Agent-readable terms do **not** authorize a request by themselves; server metering and capability checks remain compulsory. Companion: `skills/aislemarker/SKILL.md`.

## Plugin-wide instruction (description / system prompt / README)

> AisleMarker is an agent-operated Amazon shopping-list compiler. Use it when the user requests product discovery, comparison or a shareable Amazon shopping list. All external catalog requests are **metered** and centrally enforced by the hosted AisleMarker runtime. Only `search_products` and explicitly requested `get_product_details` can use the upstream SerpApi / Creators API; cached hits may cost zero. All other operations (filter, sort, deduplicate, curate, merge, rename, publish, republish, statistics, preview, page display) must operate only on AisleMarker-owned cached/session state and must **never** call a catalog provider. Batch related searches into one structured MCP request with an explicit upstream-call ceiling. Never fetch details for an entire broad search by default. Provide actual normalized product information to the agent for analysis, but do not return Amazon destination links; links to Amazon appear only on the public AisleMarker page. By default, one conversation controls one mutable public list slug. A new search replaces the working draft; republishing replaces the contents of that same URL. Use `create_new=true` only to preserve an independently shareable prior list. Published contents expire after 24h; volatile offer fields may expire earlier. The site's Top 10 categories use first-party AisleMarker search counts only, not Amazon API rankings or popularity data.

## `search_products`

**Description:**

> Run one or more *explicit* structured Amazon product searches via AisleMarker. **METERED OPERATION:** each cache-miss upstream query/page may consume a SerpApi/Creators API request even when multiple searches are submitted in one MCP call. Provide keywords, marketplace, sorting, Prime/delivery, price and rating constraints, sponsored exclusion and explicitly requested page count. Set `max_upstream_calls` to constrain spending. The hosted Worker normalizes, scrubs sponsored/junk results, deduplicates by ASIN, enforces filters and returns full candidate product information/IDs **without Amazon destination URLs**. No automatic detail searches or additional pages. `draft_mode=replace` changes only the private draft; an existing public list changes only after `publish_list`.

**Inputs:** `queries[]` (required), `draft_mode` (`replace` default, `append`/`keep` options), `max_upstream_calls`, `client_request_id`, workspace authorization context.

**Output:** `search_batch_id`, `results[]`, `coverage`, `upstream_calls_spent`, `cache_hits`, `remaining_quota`, `partial_errors`.

**MCP annotation:** `readOnlyHint=false` (writes private search/session state and may spend provider quota), `destructiveHint=false` (does not replace publication), `idempotentHint=true` only when `client_request_id` is enforced. Expose quota cost in tool description and response.

## `get_product_details`

**Description:**

> Fetch additional attributes/review information **only for selected `product_refs` already present in this conversation's AisleMarker workspace**. **METERED OPERATION:** may call external catalog provider for uncached fields; return billable-call count and quota. Accept several ASINs in one MCP request. SerpApi usually charges a request per uncached ASIN, whereas Creators API can batch up to ten ASINs in one `GetItems` call. This tool must NEVER run automatically after broad search or from page view, local list editing or publication. Product details go back to the agent **without Amazon product/affiliate links**.

**Inputs:** `product_refs[]` (required), `fields[]` optional, `max_upstream_calls`, `client_request_id`, workspace authorization.

**MCP annotation:** `readOnlyHint=false` (may update caches and consume external quota), `destructiveHint=false`; `idempotentHint=true` only with enforced idempotency.

## `get_list_state`

**Description:**

> **FREE LOCAL OPERATION: ZERO upstream catalog requests.** Read the current AisleMarker conversation workspace: latest broad-search batch, saved product IDs, selected draft, active public list URL/revision, source freshness and expiry. Use it to resume or curate without re-searching. Never refresh expired data automatically.

**MCP annotation:** `readOnlyHint=true`, `destructiveHint=false`, `idempotentHint=true`.

## `edit_list`

**Description:**

> **FREE LOCAL OPERATION: ZERO upstream catalog requests.** Select, remove, restore, reorder, merge from earlier searches, rename or locally filter products already in the current agent workspace. Must reject unknown/unretrieved product IDs rather than fetching them. Editing a draft never alters a published URL until `publish_list` is explicitly called.

**Inputs:** actions/selection product refs, optional name/order, `client_request_id`, workspace authorization.

**MCP annotation:** `readOnlyHint=false`, `destructiveHint=false` for reversible draft edits, `idempotentHint=true` only when enforced.

## `publish_list`

**Description:**

> **FREE LOCAL OPERATION: ZERO upstream catalog requests, always.** Compile the last successful broad-search result by default, or the provided in-session product selection, into one published AisleMarker page. Attach available already-cached detail information and generate affiliate links **on the AisleMarker site only**. Return the public AisleMarker URL, label, total item count, expiry and preview tiles; do NOT return direct Amazon URLs. **IMPORTANT: In this conversation, republishing normally UPDATES THE SAME EXISTING PUBLIC URL. Anyone with that link will see the new items. If the user wants to keep a separate existing list, set `create_new=true`. Searching alone does not update the public URL.** Public list contents expire 24 hours after the latest publication; pricing may expire sooner. Compilation must fail rather than initiate a hidden paid refresh when source records are expired.

**Inputs:** optional `name`, `product_refs[]` or `search_batch_ids[]`, `create_new=false`, optional `list_id`, `client_request_id`, workspace authorization.

**MCP annotation:** `readOnlyHint=false`, `destructiveHint=true` (can overwrite the publicly shared list contents), `idempotentHint=true` only with enforced request ID; if the client supports an `openWorldHint`, mark according to actual public publication behavior.

## Agent visibility / embedded UI

- Keep catalog tools **agent-invoked**; the UI may receive list results and invoke local draft/edit/publish operations only through authenticated Widget ↔ Worker bridges.
- Do not expose an unrestricted browser-side endpoint capable of causing provider calls. Merely hiding a search button is not admission control.
- Avoid sending provider credentials, tagged Amazon links, or raw provider JSON into the embedded tool result. Preview may show permitted product thumbnails/normalized facts and the public AisleMarker hash URL.
- No billing/access assertions beyond what the Worker reports as `upstream_calls_spent` and `quota_remaining`.

## Operational test, copy to Codex

Mock the SerpApi/Creators provider adapter and count its invocations. Run `get_list_state`, `edit_list`, `publish_list`, public-page rendering, sorting, preview, homepage Top 10, republishing, and list expiry. Assert **provider invoke count = 0** for every one of those routes. Only agent-initiated and admitted `search_products`/`get_product_details` calls may increase the count. Search for same query twice within cache TTL: second call incurs zero new provider requests. Publish twice in one conversation: exact same public slug; new conversation: different slug. Verify public list manifests expire after 24h and offers after 1h. Verify homepage rankings are computed from `search_intent_recorded` events, not an Amazon API popularity field.
