# Integrated Cloudflare Worker deployment

Production uses one TypeScript Worker and D1. `deploy/runtime/config.json` is the nonsecret deployment authority. The Python service and frontend-alpha wrapper below are historical/development paths, not a second production backend.

Build and validate from the repository root:

```sh
uv run python scripts/build_worker_assets.py
sh scripts/runtime-npm.sh run typecheck:worker
sh scripts/runtime-npm.sh run test:worker
sh scripts/runtime-npm.sh run test:core
sh scripts/runtime-npm.sh run test:contracts
uv run pytest
uv run ruff check
sh scripts/runtime-npm.sh run build
```

The build compiles the approved Jinja chrome, existing static assets and the TypeScript runtime into `dist/runtime/worker.mjs`. It contains no provider credentials or test fixtures. Keep `runtime/.dev.vars` mode 0600 and ignored; it contains the operator SerpApi key and session signing secret. It is not a shopper credential file.

Deployment uses the existing system-wide authenticated Codex Cloudflare plugin through a **tool-only** app-server bridge. It starts no model turn and extracts no OAuth token. No new Wrangler configuration or second hosting service is needed:

```sh
uv run python scripts/cloudflare_runtime.py migrate
uv run python scripts/cloudflare_runtime.py deploy
uv run python scripts/cloudflare_runtime.py schedule
uv run python scripts/cloudflare_runtime.py inspect
uv run python scripts/verify_worker.py
```

`deploy` first rebuilds the approved assets and Worker bundle, saves a deterministic checkpoint under `dist/runtime/releases/`, then uploads code and the intended D1/plaintext/secret bindings together. It deploys immediately. Review config before using it; changing caps or `LIVE_REQUESTS` changes the production allowance. The receipt in `docs/worker-deployment-evidence.json` records the exact bundle hash, checkpoint ZIP/hash, and individual input hashes. An extracted checkpoint rebuild with existing installed dependencies matched the deployed bundle; see `release-restore-evidence.json`. Checkpoint archives exclude private dotenv files. Keep the signing secret stable across deployments or existing session association will be lost. `schedule` reconciles cron to the configured fifteen-minute interval. Reapply migrations safely only to the configured database; never silently point production at a fresh database.

For ChatGPT domain verification, place the portal's exact plain-text challenge token in the private `runtime/.dev.vars` file as `OPENAI_APPS_CHALLENGE=...`. The Worker serves that value only at `/.well-known/openai-apps-challenge`; it is never included in MCP responses, logs or public assets. A deployment without that secret leaves the route unavailable with HTTP 503.

`verify_worker.py` performs public asset-hash, health, MCP discovery/association and invalid-request checks with **zero catalog requests**. Genuine catalog search and zero-call saved publication are proven in RELEASE_READINESS.md. Further retrieval must respect the shared ten-attempt test ceiling (five consumed as of 2026-10-17T05:29Z). D1 request reservations survive cleanup and ambiguous outcomes; no automatic retry or refund exists.

Source data expires from its retrieval deadline. A saved publication inherits the oldest selected deadline; reprinting the URL never renews facts. Rendering rechecks expiry on every read and cron scrubs payloads. Managed-backup deletion has not been verified. See [RELEASE_READINESS.md](RELEASE_READINESS.md) for actual evidence and external gates.

---

# Historical Python/frontend deployment notes

# Deployment

## Live frontend alpha

https://aislemarker.xyz is attached to the Cloudflare Worker `aislemarker-alpha` in account `09b4c01af10eee5fbece1093672824c3`, zone `4982a5f3b16618847fbf7f24eb01ec51`. Cloudflare provisions the managed, proxied DNS record and HTTPS certificate through the custom-domain attachment. Keep the existing email MX/SPF/DKIM records.

The Worker serves HTML exported from the same Python/Jinja templates and same-origin assets. Homepage, About, Privacy, Terms, Support and assets are public. `hello@aislemarker.xyz` has an enabled Cloudflare forwarding rule. The alpha contains no fixture listings, invented analytics or credentials.

The Python backend is not remotely deployed or connected. Until then `/api/search`, `/api/events` and `/mcp` return explicit 503 unavailable responses; `/healthz` reports `frontend=ready` and `backend_connected=false`. Unknown `/amzn/{id}` paths return 404. This matches the operator's frontend-first launch scope; it does not establish a working public catalog transaction.

## Build and update

```sh
uv run python scripts/build_frontend_alpha.py
node deploy/frontend-alpha/verify.mjs
uv run pytest -q
uv run ruff check src tests alembic scripts
```

The generated module is `dist/frontend-alpha/worker.mjs`. Upload it with the authenticated Cloudflare API using a multipart module upload: `main_module=worker.mjs`, `compatibility_date=2026-10-14`. Before updating, read the existing Worker settings and preserve its bindings. In particular, never replace a configured `BACKEND_ORIGIN` with an empty bindings list during a frontend update. The build explicitly selects unmonetized, live-source production presentation; local `.env` and inherited affiliate/provider settings must not populate its assets.

After upload, verify HTTPS page responses and exact local/deployed asset hashes. Recheck search's current declared state. Record the deployment ID and sanitized evidence in `frontend-alpha-live-evidence.json` and `FRONTEND_ALPHA.md`.

## Connect the existing Python backend later

Deploy the existing Dockerfile on a durable remote Python/container host. No tunnel or running development workstation is part of the deployment. Use persistent SQLite only on an actual durable mounted volume, or PostgreSQL over TLS through the existing SQLAlchemy models. Container-local ephemeral storage is insufficient. Remote hosting/database access and any billing commitment remain unresolved; none were provisioned by the frontend deployment.

Configure production with `APP_BASE_URL=https://aislemarker.xyz`, `SUPPORT_EMAIL=hello@aislemarker.xyz`, a durable `DATABASE_URL`, and the intended catalog provider. A real Associates tag is optional before enrollment. Production rejects fixture mode and non-HTTPS public origins. Product fields are no longer suppressed by legacy `*_CONTENT_VERIFIED` flags. Live provider requests remain separately controlled and must not be enabled merely for layout testing.

Run migrations once before serving concurrent traffic. Set `BACKEND_ORIGIN` on the Worker to the remote HTTPS origin. The Worker then proxies the entire site, preserving method/body/streaming, so homepage analytics and saved result pages share the same Python/database authority. Do not add a second edge catalog implementation or database.

The backend must be configured to trust only the actual proxy for forwarded client IPs. Apply appropriate edge/app limits. Keep API keys and database credentials server-side; never serialize settings into page data. Preserve the MCP SDK transport at `/mcp`, the tool `search_amazon_products`, and persisted `/amzn/{id}` URLs. Product links belong on website pages, never in plugin output.

## Backend acceptance once connected

Validate a genuine permitted catalog request, then reload its saved page without another provider call. Restart the runtime and verify the same URL from durable storage. Inspect the rendered product anchors without automatically following Amazon links. Verify provider reservation accounting and current quota, and check SDK discovery separately from a real ChatGPT connection. These checks are pending and are not prerequisites claimed completed by the frontend alpha.

Existing backup, deletion and content-expiry commands remain in README.md and the persistence implementation. Backups must exclude ephemeral provider content; do not use an unfiltered long-lived database dump as a product-content archive.
