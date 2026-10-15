# Release evidence — 2026-10-13

**Public MVP is not complete.** The local backend transaction, operational controls, provisional website and fixture-based provider migration are implemented. Real catalog retrieval, hosted HTTPS, fresh ChatGPT connection and submission remain unverified.

## Milestone evidence

| Milestone | Implemented behavior / files | Executed checks and actual observation | External needs / remaining failures |
|---|---|---|---|
| 1: local vertical slice | `mcp_server.py`, `schemas.py`, `providers/`, `ranking.py`, `search_service.py`, `persistence.py`, `web/` | Actual SDK HTTP discovery/call returns typed results and a stored matching page; mock HTTP adapters validate source normalization. Inspector discovers exactly `search_amazon_products`, its schema and output schema. No affiliate URLs in MCP; unverified distribution permission withholds the entire product list, including identifiers. | Real SerpApi key/tag and distribution permissions missing; fixture results are not proof of live retrieval. |
| 2: integrity | Config, cache leases, atomic reservation ledger, short-lived failure cache, request guards, telemetry, migrations, local CLI | Concurrent identical successes/outages use one catalog request. Parallel unique searches stop at caps; ambiguous failures remain counted. Validation, hostile origins, body size, timeout, cache and persistence tests pass. | Real account usage reconciliation not run. Single-instance rate limiting requires Cloudflare edge limits when deployed. |
| 3: website | Replaceable Jinja templates and CSS, homepage/API search, ordered results, policy/support routes, click events and closed-vocabulary trends | Local routes return expected statuses, escaped content, affiliate disclosure, correct anchors and truthful empty/error/expired states. Trends require minimum counts; personal/sensitive text never becomes a trend. | Actual publisher/support contact and public policy publication missing. Styling provisional pending supplied mockups. |
| 4: migration | Current OAuth Creators adapter, provider factory, persisted IDs, explicit batch refresh, migration docs | HTTP test shuts bootstrap server down, changes provider/configuration only, restarts with same DB, loads old URL gracefully and executes new unchanged MCP tool. Mocked OAuth/SearchItems/GetItems validate current request shapes. | Real Creators credentials/eligibility, quota, attribution and licensed rendering unverified. |
| 5: deployment/submission | Dockerfile/lock/start script, deployment docs, public verify script, separate submission draft/generator, five positive + three negative cases | Docker image builds; real container process restart preserves the stored fixture page and provider count. Inspector unconfigured call returns provider_unavailable with no products. | Existing Cloudflare token rejected. Domain registration in progress per operator. Durable hosting/DB decision, all live credentials, public access, ChatGPT/demo, publisher identity, icons and countries still needed. No ready ZIP/upload/approval/publication claimed. |
| 6: visual contract | Functional semantic HTML, isolated templates/styles | Backend behavior independent of final styling. | Operator mockups not supplied; final styling intentionally pending. |

## Saved observations

- `test-results.txt`: **39 passed**, including an actual disposable PostgreSQL 17 integration covering migrations, concurrent quota reservations and record persistence; one upstream Starlette TestClient deprecation warning. SQLite and PostgreSQL checks used the same application models.
- `lint-results.txt`: Ruff reports all checks passed. JavaScript syntax check and wheel build passed; the wheel includes templates and static assets.
- `mcp-inspector-tools.json`: actual Inspector tools/list response from loopback HTTP.
- `mcp-inspector-unconfigured-call.json`: actual tool call with unavailable SerpApi configuration; `isError=true`, `status=provider_unavailable`, empty product list and persisted error-page URL. The production base URL here is configured metadata; it is not public reachability evidence.
- `docker-restart-evidence.json`: real Docker restart with fixture data, persisted search ID, HTTP 200 after restart, provider count unchanged.

All Amazon anchors are inspected as HTML strings. No tests or scripts visit an affiliate URL, launch Amazon automatically, simulate clicks or purchases. Outbound telemetry tests POST directly to the first-party collection endpoint. No commissions, sales or order-level attribution have been fabricated.

## Acceptance status

A local discovery: passed; public discovery pending. B genuine catalog retrieval: blocked by key. C deterministic ranking: passed for covered explicit evidence/unknown/negative cases. D permalink/reload: passed locally. E attribution structure: passed fixtures; real account attribution pending. F hard ceilings: passed local concurrency/outage checks. G persistence/migration: passed fixture/restart checks. H telemetry: passed, with sales expressly separate. I trend privacy/escaping/secrets: passed for tested cases. J public installation/fresh ChatGPT search: pending.

Do not call this production-ready or commission-bearing until the live path and real Associates tag are verified. No automated test proves directory approval, Associates review, official eligibility or settled money.

## Domain verification — 2026-10-14

Live DNS confirms aislemarker.xyz delegates to gwen.ns.cloudflare.com and razvan.ns.cloudflare.com. Cloudflare SOA is present. Apex A, AAAA and CNAME lookups returned no answers, and HTTP/HTTPS homepage, healthz and MCP probes failed address resolution. Domain delegation is established; public service routing and HTTPS remain pending. The existing Cloudflare API token still returned 401 Invalid API Token. Sanitized evidence is in `domain-verification-2026-10-14.json`.

## Cloudflare access repaired — 2026-10-14

The official cloudflare-api MCP server is now explicitly registered and OAuth-authenticated. Actual MCP tools/list discovery returned docs, search, whoami and execute. Using search then a read-only execute GET /zones filtered to aislemarker.xyz returned HTTP 200, success=true and zone status active. Account/zone/DNS read authorization is verified; the invalid environment API token is no longer a blocker for this MCP path. Production deployment, service DNS routing, catalog/affiliate credentials and deployment-specific write permissions remain separate gates. No Cloudflare resources were changed during verification.
