> Integration update 2026-10-17: the Worker adapter is now implemented and deployed. Six active MCP tools, session association, homepage searches, publication HTML and cleanup cron use this core. See [current evidence](../docs/RELEASE_READINESS.md). The integration-remaining section below records the earlier core-only handoff and is superseded by that current status.

# Runtime core: implemented locally

This is the independent backend service layer. The separate plugin/contract instance owns `src/contracts/` and the exported interface. These core methods are internal functions, not a second MCP contract.

There are no customer accounts, login screens, OAuth flows, passwords or user credential requirements. `createWorkspace()` issues an anonymous correlation handle. The eventual MCP adapter associates it with the host conversation; the website can create the same kind of workspace. Provider credentials belong to the operator and remain server-side. `publicList(slug)` needs only the public identifier; it takes no workspace, capability or login argument.

## Implemented

| Surface | Code | Behavior |
| --- | --- | --- |
| Anonymous storage | `src/core/store.ts`, `migrations/0001_runtime_core.sql` | Workspaces, caches, private raw snapshots, operations, provider reservations, lists/revisions |
| Metered retrieval | `CatalogCore.search`, `CatalogCore.details` | Explicit sequential SerpApi requests, request/global caps, persistent coalescing, cache reuse, no automatic detail lookup or retry |
| Accounting | `CoreStore.reserve`, `settle` | One conditional SQL write reserves against daily and monthly limits; uncertain outcomes remain counted |
| Provider adapter | `src/core/serpapi.ts` | Fixed SerpApi endpoint only; documented search sort/page parameters and explicit ASIN lookups; manual redirect handling, bounded response reading and credential redaction |
| Product processing | Provider normalization/filtering | Known ads/invalid identities/wrong-market URLs/duplicates removed; unknown sponsorship retained and flagged; rich facts retained; local criteria and explicit specification evidence |
| Plugin projection | `projectProduct` | Recursively removes destination/source URLs and re-adds only validated image-CDN thumbnail URLs |
| Session curation | `state`, `edit` | Reuse earlier batches, replace/append drafts, exact selection/order, optional naming, optimistic version checks; no provider calls |
| Publication | `publish`, `CoreStore.publish` | Complete immutable item snapshots and atomic current-revision pointer; same default slug on republish, explicit separate lists, exact full count, bounded six-image preview |
| Public reads | `publicList` | Public lookup by opaque URL identifier, no login; reads persisted snapshots without provider credentials or retrieval |
| Expiry | Read-time checks and `CoreStore.sweep` | Publication cannot extend source deadlines; expired content hidden, active payloads scrubbed; provider usage is never deleted/refunded by cleanup |

The current core deliberately uses SerpApi only. The official-provider adapter is not implemented; preserving the public/tool interface through that later change remains required. Bootstrap limits are configurable within the existing 50/day and 250/month ceilings, with a separate explicit request-call ceiling. Retrieval defaults off, even if a key is supplied. Limits are request counts, never token counts.

Workspace and revision writes use compare-and-swap/transactional conditions, so a delayed call cannot silently overwrite newer state. Search/detail/publish accept idempotency IDs; conflicting reuse is rejected, cached successful outcomes can be replayed without spending, and expired outcomes never automatically re-fetch. An abandoned retrieval lease fails closed until reconciled; cleanup does not steal it and dispatch an ambiguous request again.

No tag is fabricated before Associates configuration. Pre-affiliate public item snapshots have `amazonUrl=null`. A real configured tag yields server-generated ASIN-specific links in website snapshots only. MCP-facing search/detail results and publication metadata contain no Amazon destination links. Provider input/output is data; no LLM or browser automation exists in this layer.

## Local commands

From the repository root:

```sh
sh scripts/runtime-npm.sh run typecheck:core
sh scripts/runtime-npm.sh run test:core
uv run pytest
uv run ruff check
```

The core tests run inside workerd with real local D1 bindings/migrations. The provider is a labeled fixture fetch function, and the test runtime's outbound service returns 599. No real provider calls, Amazon visits or image fetches occur. `test/local-worker.ts` is a development-only test entrypoint, not the site/runtime deployment.

Current evidence: 31 core tests passed; core TypeScript check passed; 65 Python tests passed, one PostgreSQL integration skipped because no disposable database was configured; Ruff passed. The Python run also reported an existing Starlette/httpx deprecation warning. Machine-readable results are under `docs/runtime-core-test-results.json` and `docs/runtime-core-evidence.json`.

## Integration remaining

- Map the separate versioned tool schemas/metadata into these internal services, with normal ChatGPT conversation association and no additional login. Core projections use internal camelCase fields and millisecond timestamps; they are not yet the versioned plugin output.
- Add session association, required wire-level pagination/field selection and accounting/status mapping, and the legacy `search_amazon_products` wrapper against the same service. Full transport/body/abuse controls belong at the entrypoints, not in the plugin skill.
- Build the HTTP search dispatcher and approved website renderer over these same methods. Existing CSS/assets/mockups remain authoritative.
- Bind a scheduled handler to `sweep`; the cleanup method alone does not establish scheduled execution. Before storing real payloads remotely, reconcile source-content retention with storage/backup behavior. Local active-row expiry tests do not prove deletion from managed backups.
- Provision remote D1/secrets and deploy the real Worker after integration. No remote resource or live site was changed by this core implementation.
- Reconcile the actual account allowance and enforce the shared two-attempt live probe ceiling before enabling retrieval. The initial application ledger does not magically include earlier standalone account probes.
- Run real public search/detail/list/persistence checks, then the operator's development-plugin test in ChatGPT. A fresh local service-instance read is persistence evidence within the local D1 test, not proof of production deployment durability or real host-client behavior.

The core does not depend on the affiliate application completing. Real affiliate links and attribution checks do depend on the operator's actual tag/account configuration. The earlier two live catalog attempts remain unspent by this implementation.
