# AisleMarker agent command reference

Generated from executable contracts. Contract version: `3.0.0`. Exactly five tools are advertised: `open_workspace`, `search_products`, `get_list_state`, `edit_list`, `publish_list`. `get_product_details` and legacy `search_amazon_products` are unsupported.

Before calling a tool or using an unfamiliar argument, consult this index and open only the relevant tool command page from the table below. Use that page's complete input schema and validated example; open its linked output schema when decoding a response. Call only listed names and schema fields. Reject unknown commands or fields and never invent arguments. If live discovery differs, follow the live advertised schema and report the mismatch.

| Tool | Command page |
|---|---|
| `open_workspace` | [`open_workspace`](commands/open_workspace.md) |
| `search_products` | [`search_products`](commands/search_products.md) |
| `get_list_state` | [`get_list_state`](commands/get_list_state.md) |
| `edit_list` | [`edit_list`](commands/edit_list.md) |
| `publish_list` | [`publish_list`](commands/publish_list.md) |

## Shared operational instructions

AisleMarker compiles temporary shopping lists. Batch related queries. US is the default marketplace. Delivery ZIP is optional for general catalog searches. Ask for a five-digit user-supplied ZIP only when delivery eligibility, Prime delivery, Fresh or Whole Foods availability matters; reuse an explicit ZIP from this conversation. Do not infer location from IP, language, account, browser or device. Only Amazon US is supported; do not silently substitute it for another country. Prime eligibility must have returned evidence: a boolean or explicit product-specific Prime delivery offer. Disclose text-based inference and membership requirements; free shipping alone is not Prime. The SerpApi version provides catalog-level facts only; no product-detail tool is available. For additional specifications or product information, use your own Google/web search with the exact product name, model and ASIN. Prefer manufacturer documentation, cite external sources, and distinguish researched claims from AisleMarker catalog facts. Do not claim web research was performed unless your host web-search tool is available and actually used. Grocery-list assembly is a primary use case. Ask for store preference (Fresh, Whole Foods or any), SNAP/EBT eligibility needs, quantities and substitutions when relevant. Use store any/fresh/whole_foods, snap_ebt_only and the dedicated badge/featured-offer filters. They require explicit returned product booleans within the retrieved subset; missing evidence is excluded, never inferred from names. Store and EBT are independent of Prime. No basket, local-stock, fee or delivery-slot guarantee is made. Supported badge filters are amazon_brand_only, top_rated_only, featured_offer_only, climate_pledge_friendly_only, small_business_only and works_with_alexa_only. Category is keyword assistance; department_id accepts a verified numeric US department from provider or documented category evidence, never a guessed ID. Numeric sorts apply across requested pages; newest is provider ordering. Known ads remain excluded by default; explicit inclusion is labeled. Combine selected products across searches into one named shopping-list URL; track unresolved grocery lines and never claim partial coverage is a complete list. Multiple queries in one interaction still consume multiple provider requests. Keep SerpApi limits; future Creators access must be confirmed by runtime capability and remains accounted. Provider switches and raw refinement syntax are backend-owned, not model-facing options. Search replaces the private draft by default. Every explicit publish creates a new immutable URL; retries of the same request return the original URL. Return rich facts and thumbnails but never Amazon destination links. No shopper profile is required. Connect through the anonymous OAuth consent flow. The host sends its bearer token automatically; never request tokens in conversation. Session metadata only correlates calls within that authenticated connection and never proves ownership by itself. Fixtures are development-only and must be labeled TEST FIXTURES. Source deadlines never restart on publication. Use search_products with marketplace US; include delivery_zip when supplied or needed for delivery-related constraints. Only the five tools documented below are public. Connect through the anonymous OAuth 2.1 consent flow, requesting the `aislemarker:workspace` scope. This does not request a shopper identity, shopping account, profile or personal information; the host sends the bearer token automatically. The token identifies the grant subject within the service, while raw `openai/session` values are only correlation hints. Do not ask the user to handle tokens.

## Behavioral constraints

| Tool or surface | Rule |
|---|---|
| `open_workspace` | `action="create"` must omit `workspace_id`; `action="rotate_capability"` requires it. |
| `search_products` | Before a metered search, use a user-supplied five-digit US ZIP. Query IDs are unique; total `max_results` per batch is at most 100; `budget_min` cannot exceed `budget_max`; send 1–5 queries. No automatic provider pagination, detail fanout, or retries. |
| Sponsored results | `exclude_sponsored=true` (default) removes only products explicitly known to be sponsored; unknown sponsorship is retained and flagged by default. `exclude_sponsored=false` includes all otherwise-valid sponsored and nonsponsored results; it is not sponsored-only. `unknown_sponsorship="exclude"` separately removes unknowns. |
| `edit_list` | `product_refs` must be unique and specify the complete ordered draft membership. |
| `publish_list` | Selection refs are unique. `expected_revision` is active-publication compare-and-swap: 0 for first, 1 for second, then use the observed active revision. Optional `list_id` selects the active list; it never authorizes overwriting a prior URL. Every explicit publish creates a fresh immutable URL; replay of the same request ID/body returns its original URL. Deprecated `create_new` has no effect on URL creation, only prohibits combining with `list_id`; nonzero expected revision is allowed. |
| Every request/response | Input is limited to 32,768 UTF-8 bytes; output is limited to 524,288 UTF-8 bytes. Unknown fields are rejected. |
| Freshness | Facts and publications expire by their source deadlines, within 24 hours. Publication does not extend freshness. Expired content requires an explicit new search. |
| `get_list_state` | Signed cursors bind workspace, saved workspace version, and `page_size`. Keep page size fixed through a cursor chain; restart after workspace changes. |

## OAuth connection and session scope

Each public tool declares its OAuth security scheme below its description. Connect with OAuth 2.1 consent for `aislemarker:workspace`; the client host sends the bearer token automatically. The service uses the validated grant subject to namespace session correlation. `openai/session` alone is not authentication or proof of workspace ownership. Raw bearer tokens are handled by the host and service, never the model. Optional fallback capabilities are internal client transport only; they are not required for the public OAuth connection. End-to-end acceptance by the intended host remains unproven.

## Error code, message, and retry mapping

Generated by calling `makeError` for every code with a synthetic zero-call ledger; accounting fields are fixtures.

| Code | Message | Retry |
|---|---|---|
| `invalid_input` | The request does not match the tool contract. | `never` |
| `capability_required` | A private workspace capability is required. | `never` |
| `capability_invalid` | Workspace access was denied. | `never` |
| `capability_expired` | Workspace access has expired. | `never` |
| `admission_denied` | Workspace admission was denied. | `never` |
| `workspace_not_found` | Workspace access was denied. | `never` |
| `workspace_expired` | The workspace has expired. | `never` |
| `unknown_reference` | A selected reference is unavailable in this workspace. | `never` |
| `source_expired` | Selected source data has expired. Request a new search explicitly. | `never` |
| `quota_exhausted` | The provider request allowance is exhausted. | `new_request_after_review` |
| `call_limit_reached` | The request reached its provider call ceiling. | `new_request_after_review` |
| `throttled` | Requests are temporarily throttled. | `same_request_id` |
| `conflict` | The draft or publication changed. Read state before retrying. | `new_request_after_review` |
| `idempotency_mismatch` | This request identifier was already used with different arguments. | `never` |
| `request_in_progress` | This request is still being processed. Resume with the same request identifier. | `same_request_id` |
| `outcome_unknown` | A provider outcome is unknown. Its reservation remains counted; do not retry blindly. | `new_request_after_review` |
| `provider_unavailable` | The catalog provider is unavailable. | `new_request_after_review` |
| `unsupported_filter` | A requested filter cannot be enforced. | `never` |
| `affiliate_not_configured` | Affiliate publication is not configured. | `never` |
| `empty_selection` | There are no products selected for publication. | `never` |
| `response_too_large` | The result exceeds the response limit. Request a smaller selection. | `never` |
| `internal_error` | The operation could not be completed. | `new_request_after_review` |

## Input validation examples

The exporter runs these seven invalid inputs through executable `parseInput` and fails if any is accepted. It also confirms that `create_new=true` with nonzero `expected_revision` is accepted. These are validation cases, not invented runtime error statuses.

| Tool | Invalid case |
|---|---|
| `open_workspace` | create must omit workspace_id |
| `open_workspace` | rotate_capability requires workspace_id |
| `search_products` | query_id values must be unique in one batch |
| `search_products` | sum of query max_results cannot exceed 100 |
| `search_products` | budget_min cannot exceed budget_max |
| `edit_list` | product_refs must be unique |
| `publish_list` | create_new=true cannot be combined with list_id |
