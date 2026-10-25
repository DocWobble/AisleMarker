# T04 read-only inventory

Inventory performed at HEAD `b008bf61f63133e3a0d8190bc94f8b4018207e9f`. This records current symbols and paths only.

## 1. Runtime `serpapi` provider/accounting references

- `runtime/src/core/store.ts:49` `CoreStore.reserve`; SQL inserts `'serpapi'` and scopes daily, monthly, workspace and lifetime counts at lines 53–58.
- `runtime/src/worker/projection.ts:43` `accounting`; daily/monthly/global counts filter `runtime_provider_requests.provider='serpapi'` at line 45; workspace usage filters it at line 47.
- `runtime/src/core/service.ts:89` `CatalogCore.retrieve`; cache fingerprint includes `provider: 'serpapi'`.
- `runtime/src/worker/projection.ts:28` `product`; projected product source is `'serpapi'` at line 32.
- `runtime/src/core/serpapi.ts:24` `fetchProvider`; endpoint is `https://serpapi.com/search.json` at line 25, with `api_key` added at line 27.
- Other `runtime/src` matches from the same search: `runtime/src/contracts/common.ts:44` source enum; `runtime/src/contracts/tools.ts:13`, `:21`, `:38` contract descriptions; `runtime/src/worker/tools.ts:3` `filterProducts` import; `runtime/src/worker/render.ts:21` rendered provenance label; `runtime/src/core/serpapi.ts:12`, `:65` comments.

## 2. CoreStore and model storage types

- `runtime/src/core/model.ts:41` `Product`: provider-shaped facts include `asin`, fixed `marketplace: 'US'`, fixed `currency: 'USD'`, source `sourceData`, `details`, `fetchedAt`, and `expiresAt`.
- `runtime/src/core/model.ts:67` `Workspace`: `products: Record<string, Product>`, `batches: Batch[]`, `draft: string[]`, `label`, `activeList`; `WorkspaceRow` is `{id, version, state}` at line 74.
- `runtime/src/core/model.ts:76` `Retrieval`: `products: Product[]`, optional `error`, `sourceRequestId`, and `snapshotId`.
- `runtime/src/core/store.ts:9` `CoreStore` holds `db: D1Database`. Workspace signatures: `createWorkspace(now): Promise<WorkspaceRow>` at line 12, `workspace(key): Promise<WorkspaceRow>` at line 19, and `saveWorkspace(row, now): Promise<void>` at line 24.
- Retrieval cache signatures: `cache(key, now): Promise<Retrieval | null>` at line 30 and `saveCache(key, result: Retrieval, expiresAt): Promise<void>` at line 34; `runtime_cache.payload_json` is parsed/stringified as `Retrieval` at lines 31–36.
- `CoreStore.sweep(now)` at line 114 removes `state.products` whose `Product.expiresAt <= now` at line 128; removes matching refs from `state.draft` at line 131 and from every batch’s `refs` at line 132. It stores the filtered `state.products` at line 130. Provider request rows intentionally survive sweep at line 138.

## 3. `Access.core` members used

`Access` stores `readonly core: CatalogCore` at `runtime/src/worker/access.ts:9`. Within `Access`, actual members referenced are:

- `core.clock()` in `throttle` and `resolve` at lines 17 and 27.
- `core.store.db.prepare(...)` for admission throttling, access reads/writes and capability rotation at lines 19–20, 27, 32–37, 57–59, and 68; these call D1 `bind`, `run`, or `first` on the prepared statement.
- `core.createWorkspace()` when creating a workspace at line 54.

The `Access` class does not reference other `CatalogCore` members in this file.

## 4. CatalogCore construction and Worker callsites

- Construction: `runtime/src/worker/index.ts:22` `adapter`; it creates `CatalogCore(new CoreStore(env.DB), config, ...)` at lines 23–24 and passes it to `ToolAdapter`.
- Workspace creation: `runtime/src/worker/access.ts:54` `Access.resolve` calls `core.createWorkspace()`.
- Search: `runtime/src/worker/tools.ts:77` v4 `ToolAdapter.call` invokes `core.search`; `runtime/src/worker/tools.ts:165` `ToolAdapter.legacy` invokes it.
- Publish: `runtime/src/worker/tools.ts:146` v4 `ToolAdapter.call`; `runtime/src/worker/tools.ts:170` `ToolAdapter.legacy`.
- Public reads: `runtime/src/worker/index.ts:105` event validation calls `publicList`; `runtime/src/worker/index.ts:112` `/amzn/{slug}` calls it for HTML rendering.
- Method declarations: `runtime/src/core/service.ts:57` `createWorkspace`; `:131` `search`; `:226` `publish`; `:250` `publicList`.

## 5. Legacy DTO and website `/api/search` paths

- `runtime/src/worker/tools.ts:12` `legacyInput` is a strict object containing strict `request`: `query`, `marketplace` default `US`, nullable `category` and `budget_max`, `required_features`, `preferred_features`, `excluded_terms`, and `max_results` default 10 (max 10), lines 13–17.
- `ToolAdapter.legacy(input, meta, requestId, workspaceId)` starts at `runtime/src/worker/tools.ts:159`. Its fallback response at line 160 has `search_id`, `title`, `results_url`, `status`, `result_count`, `searched_at`, `products`, `message`, `data_mode`. The success response at lines 171–172 has those fields plus per-product `rank`, `asin`, `name`, `match_reason`, `unverified_requirements`, `description`, `price`, `currency`, `rating`, `review_count`, `attributes`, and `source_data`.
- The Worker `POST /api/search` handler is `runtime/src/worker/index.ts:77`; it requires JSON and `publish: true`, removes that consent field, then passes `{request: input}` to `service.legacy` at lines 81–92. It maps statuses to HTTP status and handles the workspace cookie at lines 92–96.
- The Python website route is `src/aislemarker/web/routes.py:54–56` and accepts `ProductSearchRequest`; its fields are in `src/aislemarker/schemas.py:17–26`. The browser form is `src/aislemarker/web/templates/search.html:1–3`; `src/aislemarker/web/static/app.js:7–22` builds and posts `{query, publish: true}` plus populated category/budget/feature fields to `/api/search`, then consumes `results_url` at lines 23–35.

## 6. D1 runtime fixtures and test configurations

- `runtime/test/core.test.ts:10–17` gets the test `DB`, creates `CoreStore`, applies `TEST_MIGRATIONS` in `beforeAll`, and clears runtime tables in `beforeEach`. Its `harness` at line 26 uses an injected fixture fetcher and fixed test API key at lines 31–45.
- D1 reserve fixture: test “reserves global quota atomically across concurrent independent requests” at `runtime/test/core.test.ts:192` checks two provider request rows for eight concurrent searches at lines 194–198. Ambiguous reservations are tested by “keeps ambiguous attempts counted…” at line 210 and state assertion at line 218; HTTP rejection reservation state is asserted by the test at line 490 and line 496.
- Expiry fixture: “does not extend source freshness on publish, hides expired data and purges active payloads” at `runtime/test/core.test.ts:352` advances the fixed clock through expiration, calls `store.sweep` at line 361, and checks workspace products, snapshots, cache, operations, and retained provider request rows at lines 362–366.
- Publication fixtures: `runtime/test/core.test.ts:289` covers immutable URLs/replay; `:352` covers expiry; `:384` replays without a second revision; `:395` checks expected revision conflicts. Tests use the D1 store initialized above.
- `runtime/vitest.core.config.ts:5–15` configures Cloudflare test main `test/local-worker.ts`, D1 `DB`, migrations read from `runtime/migrations` as `TEST_MIGRATIONS`, outbound network disabled, and includes `test/core.test.ts`. `runtime/package.json:31` maps `test:core` to this config.
- `runtime/vitest.worker.config.ts:3–8` also provisions D1 `DB` with `TEST_MIGRATIONS`, outbound disabled, and includes `worker-tests/**/*.test.ts`; `runtime/package.json:35` maps `test:worker` to it.
- Schema files: `runtime/migrations/0001_runtime_core.sql:2–7` `runtime_workspaces`; `:8–13` cache; `:14–18` leases; `:19–29` provider requests and day/month indexes; `:30–39` snapshots; `:40–49` operations; `:50–56` lists; `:57–65` revisions and expiry index. `runtime/migrations/0003_workspace_budget.sql:1–3` adds provider request `workspace_id` and its index. Migration directory also contains `0002_worker_adapter.sql` and `0004_site_metrics.sql`.
