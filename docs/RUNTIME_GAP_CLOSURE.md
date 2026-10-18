> Current proof update 2026-10-17: corrected live MCP search now sends Prime refinement, rating sort and user ZIP 90042; SerpApi echoed them. Thirty deduplicated products with explicit Prime delivery-offer evidence were returned on a zero-call cache replay, numerically sorted by rating. Usage is 5 of the operator-authorized 10 total test calls, including two historical probes. Scheduled cleanup completion is observed. Public populated publication, backup retention and actual ChatGPT-host testing remain outstanding. Earlier empty-Prime/two-call-limit entries below are historical.

# Runtime gap closure

Scope: implement and deploy the Cloudflare runtime for the operator's thirteen-step workflow. The separate instance owns the plugin package and bundled skill. The operator tests that development plugin on their account before any approval submission. This document identifies implementation work; it does not claim completion or authorize another instance to submit the plugin.

Interface slice update: [Plugin interface contract 2.0.0](runtime-contracts/README.md) now supplies executable TypeScript/Zod validators, exact exported discovery/request/response/error/metadata schemas, synthetic exchanges and compatibility checks for `search_amazon_products`. Normal ChatGPT usage requires no additional user authentication; session metadata associates temporary workspace state, with capabilities only an optional fallback for other clients. This contract supersedes the older proposal's interface wording where they conflict. Runtime handlers, D1 and deployment remain later slices.

> Latest live proof: two MCP catalog searches reached SerpApi successfully; strict Prime-only output was empty because neither response provided Prime flags. US localization was corrected, explicit user delivery ZIP is now supported and required by plugin instructions, and the initial two-call allowance is exhausted. See RELEASE_READINESS.md for evidence and remaining ZIP/Prime/publication/ChatGPT gates. Earlier zero-attempt statements are historical.

## Current deployment reconciliation — 2026-10-17T04:57:36+00:00

Fresh authenticated Cloudflare checks and public HTTP/MCP discovery supersede the earlier core-only reconciliation below. Steps 1–5 are implemented and integrated into the deployed Worker; step 6 provisioning/deployment is complete, with genuine catalog and ChatGPT proof still pending. Production has D1, the provider/session secrets, `aislemarker-20`, enabled retrieval and shared 2/day plus 2/month request caps. Public health returns 200 with catalog/live/affiliate flags true; discovery exposes six tools. Cleanup runs on a registered fifteen-minute schedule, but no remote completion marker was present at this check.

Production D1 read-only verification found **0 provider attempts and 0 publication revisions**. Therefore configuration and protocol operation are verified, while genuine provider success, populated saved-page rendering and production publication persistence remain unproven. This review made no provider calls and changed no remote resources.

**Next:** controlled catalog-only public proof using at most two genuine broad-search requests, followed by editing/publication/reload/cache reuse without extra upstream calls; then the operator tests the development plugin in ChatGPT before submission. Paid detail lookup has been removed from public discovery and dispatch by the newer operator simplification; do not follow the historical search-plus-detail probe plan below. Observe scheduled cleanup and resolve managed-backup retention separately. See current RELEASE_READINESS.md for deployment evidence and remaining scope.

## Required implementation slices

| Order | Runtime deliverable | Proposed implementation surface | Completion evidence |
| --- | --- | --- | --- |
| 1 | Versioned plugin/runtime interface | `runtime/src/contracts/`, exported JSON schemas and illustrative fixtures under `docs/runtime-contracts/` | Plugin instance can build against exact request/response/error schemas; runtime contract tests validate them |
| 2 | Durable workspaces and metering | D1 SQL migrations; store, admission, quota, cache-lease and idempotency modules | Concurrent requests cannot exceed global/workspace/request ceilings; ambiguous attempts remain counted; workspace boundaries hold |
| 3 | Broad-search batches and selective details | Shared catalog service; SerpApi adapter; deterministic normalization/filtering; source snapshots | Sequential query execution, duplicate collapse, local filtering, honest unknowns and partial outcomes; no automatic detail fanout |
| 4 | Selection, compilation and lifecycle | Draft/list/revision service; expiry enforcement and scheduled cleanup | Latest-search default, exact cross-search selection, labels/counts, atomic stable-slug republish, separate-list support and expired-page behavior |
| 5 | Public site and MCP integration | Worker fetch dispatcher; MCP registrations; same-origin search handler; approved results renderer/assets | Both ingress routes use the same catalog service and ledger; public saved pages read persisted state and never retrieve catalog data |
| 6 | Provisioning, deployment and proof | Authenticated Cloudflare API; bundle/deployment scripts; public protocol probe; readiness evidence | Working public MCP and website transaction, two bounded live catalog probes, persistence across deployment, then operator ChatGPT-plugin test |

## Checklist reconciliation — 2026-10-17 UTC

Checked current source files, core status and the latest release/affiliate verification. Completion here distinguishes tested local services from connected public operation.

| Slice | Current status | Remaining work |
| --- | --- | --- |
| 1. Plugin/runtime interface | Built and locally validated: v2 validators, seven-tool discovery, schemas and compatibility checks | Connect definitions to actual MCP handlers; plugin package and account test remain separate |
| 2. Durable workspaces and metering | Built and tested with local D1: reservations, request ceilings, cache leases and idempotency | Provision/bind remote D1 and prove deployed admission/persistence |
| 3. Batched search and selective details | Built and tested with labeled fixtures: sequential SerpApi calls, cleanup, rich data and safe projections | Map contract pagination/field selection/accounting, then prove real public retrieval |
| 4. Selection/publication/lifecycle | Core built and tested: cross-search drafts, stable public IDs, immutable snapshots, affiliate generation and source-bounded expiry | Wire scheduled cleanup; resolve remote payload/backup retention; serve the saved revision |
| 5. Shared website and MCP integration | Not implemented for the Worker application; frontend alpha exists separately | Build Worker HTTP/MCP entrypoints and contract-to-core adapter, session association, legacy wrapper and approved dynamic renderer |
| 6. Deployment and proof | Toolchain/access prepared; production runtime not connected at the latest authenticated check | Remote configuration/deployment, two-attempt live proof, deployment persistence and operator ChatGPT test |

Affiliate subtask: local `aislemarker-20` configuration and the publication helper are verified. The most recent verification passed 35 core tests, 17 targeted affiliate tests, core TypeScript checks and Ruff; the contract slice separately recorded 66 passing tests. The last authenticated Cloudflare check found no Worker bindings or secrets, so local configuration is not a deployed provider connection.

**Next implementation:** slice 5, joining the existing contracts and core in a real Worker entrypoint. Map ChatGPT session metadata to anonymous workspaces; register v2 tools and the preserved legacy tool; route homepage searches through the same ledger/service; render public `/amzn/{slug}` revisions using stored `amazonUrl` links and affiliate disclosure. Add scheduled expiry and entrypoint admission/body controls. Then provision/configure and deploy (slice 6), run one live broad search plus one selected detail request under a shared two-attempt ceiling, and prove publish/reload/cache reuse without extra calls before the operator tests the plugin. No shopper login is needed.

The existing runtime/toolchain-probe and runtime/test/local-worker.ts are development-only; neither is the production application.

## Interface handoff for the plugin instance

The runtime needs to expose the v2 operations `search_products`, `get_product_details`, `get_list_state`, `edit_list` and `publish_list`, while preserving the existing `search_amazon_products` schema/behavior through a compatibility wrapper. Both wrappers must call the same backend services and share the same global provider budget.

Freeze these details together before divergent implementations:

- Endpoint: `https://aislemarker.xyz/mcp`; SDK-native Streamable HTTP, with actual ChatGPT-client compatibility tested.
- Workspace creation/resumption and capability transport; use host conversation metadata for correlation, not authorization. Define a bounded anonymous bootstrap for the no-shopper-login model and keep global admission effective across newly created workspaces.
- Search input: bounded `queries[]`, marketplace, supported user criteria, explicit pages/sort/Prime constraints, sponsored policy, `max_upstream_calls`, draft mode and idempotency ID.
- Detail input: previously retrieved workspace product references, requested fields and upstream-call ceiling. A new search term is an explicit broad-search operation, not permission for default detail fanout.
- Search/detail output: stable workspace/batch/product references, normalized facts, thumbnails, retrieval deadlines, coverage, actual/possibly-consumed request accounting, remaining allowance and per-query/per-product failures. Never return Amazon destination links or credentials.
- Publish input: optional explicit product/batch selection, label and separate-list flag. No selection means the latest broad-search working set; any explicit draft edits must be honored rather than silently restored. Resolve that precedence in the schema and examples.
- Publish output: AisleMarker URL, list ID/revision, label, full item count, expiry, replacement flag and bounded thumbnail preview. Preview truncation cannot truncate the published list.
- Typed errors: invalid input, missing/invalid capability, unknown product reference, expired source, quota exhausted, conflict/idempotency mismatch, provider unavailable and partial results.

Do not require the plugin to know SerpApi credential, endpoint, query syntax, pagination mechanics or raw payload structure. The runtime owns provider translation and execution.

## Data and accounting requirements

D1 needs workspace/capability hashes, search batches/query membership, draft membership/order, lists/current revision, immutable publication membership/order, cache metadata, provider reservations, idempotency outcomes and first-party activity. Preserve source provenance and existing full-response capture with private access and bounded expiry.

Keep catalog payloads and non-content operational metadata separable. Check TTL on every content read and remove expired payloads through scheduled cleanup. Publication cannot reset a product's original retrieval deadline. A public URL can retain only its abstract identity after its content expires. Decide the catalog-payload storage/backup retention policy explicitly before treating D1 as a compliant expiry mechanism; active-row deletion and backup-history deletion are different operations.

Reserve every potentially consumed provider request before dispatch. Multiple distinct queries/pages/detail lookups can consume multiple requests within one MCP interaction. Never account by tokens, release ambiguous attempts or use an in-memory/local rate limiter as the global ledger. Cold misses and retries must obey the same request ceiling; reuse cache and coalesce duplicates before spending. Define timeout/crash recovery without dispatching an ambiguously completed request again.

The website search is allowed to initiate catalog retrieval. It enters the same shared service with browser abuse controls and the same global quota. Provider requests are possible only through the admitted search/detail service entrypoints, whether invoked by MCP or the website.

## Reuse versus new work

Reuse current Python behavior as a porting oracle: schema/security cases, provider snapshots, reservation semantics, normalization/ranking, rich product fields, website-only link construction, existing assets and the approved four visual mockups. Reuse the installed Node 24 helper, matched MCP/Agents packages and local workerd/D1 test infrastructure.

New work includes the actual TypeScript application, D1 repository/migrations, batch/detail handlers, workspace isolation, list compilation/revisions, expiry lifecycle, MCP registrations, dynamic template rendering and deployment automation. Do not run the Python catalog service and a separate Worker catalog as independent live authorities.

## Acceptance before plugin submission

1. Local mocked tests prove batch accounting, concurrent admission, unknown failures, deduplication, optional details, cache reuse, cross-workspace denial, compilation, source expiry and zero provider calls from publish/edit/page reads.
2. The Python regression suite and Ruff pass; Worker type checks and meaningful workerd/D1 integration tests pass. Local generated data remains visibly development-only.
3. Provision remote D1 and secrets through the authenticated connector; confirm exact write permissions when doing so. Preserve the existing frontend/custom domain, bindings and mail configuration. Use a staged/isolated runtime until ready to switch traffic.
4. Reconcile account allowance and enforce a shared global two-attempt ceiling. Use one genuine public search and one explicitly selected product-detail request. Ambiguous outcomes consume the allowance; do not retry blindly. Verify cache hits, list editing, publication, republishing and reload without further provider calls, and verify persistence across a new deployment.
5. Install the actual Associates tag when available and inspect generated site anchors/disclosure without following Amazon links. Affiliate enrollment does not block local/provider implementation; real attribution requires real account configuration.
6. The operator tests the development plugin on their ChatGPT account against the deployed runtime: invocation, session resumption, comparison, optional detail, custom compilation, preview and public result page. Save actual evidence; SDK HTTP success alone does not satisfy this gate.

Initial provider is SerpApi. The operator's transition trigger is ten confirmed commissions; switch the provider adapter once official Creators API access and credentials are working. Keep MCP contracts and existing public URLs stable through that transition. Commission confirmation is an account/reporting fact, not inferred from outbound clicks.

Current operator dependencies: affiliate application/account tag for real attribution, and the operator's account for the final ChatGPT test. Runtime implementation can proceed independently while those are handled. Backend resource write permissions, source-retention handling and actual deployed behavior are still unverified; no extra container host is required for this Worker-native plan.
