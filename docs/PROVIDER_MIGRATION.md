# Provider migration

`CATALOG_PROVIDER` selects one factory at startup. No route, tool name, input/output schema, URL identifier, telemetry name, ranking interface or template changes are needed.

1. Back up durable search metadata with `aislemarker backup` (SQLite) or the documented durable-only PostgreSQL export.
2. Configure `CATALOG_PROVIDER=amazon_creators`, `CREATORS_CLIENT_ID`, `CREATORS_CLIENT_SECRET`, `CREATORS_CREDENTIAL_VERSION`, Associates tag and request ceilings in private configuration.
3. Keep distribution gates false until verified. Start with the existing `DATABASE_URL` and run `alembic upgrade head`.
4. Old URLs still resolve. Ordinary GETs never initiate paid calls. Existing permitted content can remain visible until expiry; stale provider-specific links are suppressed when the active provider changes.
5. Optionally run `aislemarker refresh SEARCH_ID`. The batch GetItems operation consumes one atomic catalog reservation. It refreshes stored ASINs, preserves historical order and preserves the official URLs. Missing items remain identifiers with a truthful limitation.
6. Execute a new MCP search using the unchanged `{"request":...}` contract.

`test_provider_migration_restart_same_permalink` exercises the two actual HTTP servers sequentially with one database, a bootstrap fixture provider and the real Creators adapter against mocked HTTP. It proves restart and adapter interchange, not live API eligibility. `test_creators_current_oauth_search_and_batch` validates OAuth JSON, token reuse, US headers, SearchItems and batch GetItems shapes.

Authentication uses current Creators OAuth client credentials and version-selected token endpoints, not PA-API SigV4. API endpoint: `https://creatorsapi.amazon/catalog/v1/searchItems` / `getItems`. No provider retry occurs automatically; ambiguous failures remain counted. Operator refresh calls have an explicit reason and operation label in the reservation ledger.

Separate required live gate: genuine credentials, successful official request, real returned ASINs/URLs, permitted website rendering, account quota reconciliation and unchanged public ChatGPT discovery. Not run yet.
