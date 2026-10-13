# Deployment

## Current access

The operator chose Cloudflare and is registering aislemarker.xyz. The local Cloudflare plugin points at `https://mcp.cloudflare.com/mcp`, but its tools are not exposed in this session. Existing environment `CLOUDFLARE_API_TOKEN` was checked through Cloudflare's official API on 2026-10-13: token verification returned 401 Invalid API Token; account/zone reads returned 403 Invalid access token. No credential values were printed and no remote resources were modified.

Public deployment is blocked until authenticated access, catalog credentials, the actual Associates tag, support/publisher details and content permissions exist.

## Runtime and durable storage

Use one Python container/service. Cloudflare DNS/proxy can front a conventional persistent Python host, which can use SQLite on `/data`. Cloudflare Containers can host this Dockerfile but its filesystem is ephemeral, so use an external persistent PostgreSQL database with `DATABASE_URL=postgresql+psycopg://...?...` and TLS `sslmode=require`. A Worker/Container routing shim is infrastructure, not an additional catalog application. No local tunnel is part of deployment.

Do not deploy SQLite on an ephemeral Cloudflare container disk. Do not replace the SQLAlchemy application with a D1-specific business implementation just to claim deployment. The final Cloudflare wrapper/account settings depend on renewed account access and the selected durable database; no unverified wrapper deployment is claimed.

Official references: [Cloudflare Containers FAQ](https://developers.cloudflare.com/containers/faq/), [container class](https://developers.cloudflare.com/containers/api/container-class/), [container setup](https://developers.cloudflare.com/containers/get-started/).

## Conventional container deployment

```sh
docker build -t aislemarker:0.1.0 .
docker volume create aislemarker-data
docker run --name aislemarker --restart unless-stopped \
  --env-file /private/path/aislemarker.env \
  -v aislemarker-data:/data -p 127.0.0.1:8080:8080 aislemarker:0.1.0
```

The mounted directory must be writable by UID 10001. For a remote deployment, route HTTPS from Cloudflare to a TLS origin with Full (strict) encryption and a valid origin certificate. `APP_ENV=production`, `APP_BASE_URL=https://aislemarker.xyz`, real provider configuration/tag and `SUPPORT_EMAIL` are required. Production refuses fixture mode. Run migrations once before concurrent rollout; SQLite deployment is a single instance/worker. PostgreSQL uses the same application models and serialized quota-lock row. The disposable PostgreSQL 17 integration test passed with real database connections; production database connectivity remains unverified.

Trust forwarded client-IP headers only from the real reverse proxy. Add Cloudflare edge request/body limits and WAF rate limiting; app quotas remain atomic independently of edge controls. App throttles the short-lived origin IP in memory without persisted identity. Multi-instance throttling would require edge enforcement; the MVP runtime is single-instance.

## Release checks

- Domain homepage, policies and support served through HTTPS with correct publisher/contact content.
- `/healthz` confirms database and provider configuration. It never asserts live upstream access; a separate genuine search is required.
- Run a genuine MCP query and inspect the returned webpage using a fresh SDK client and MCP Inspector.
- Confirm direct matched affiliate anchor without following it automatically; check the real tag/account registration.
- Reload the same page repeatedly and verify the quota ledger remains unchanged.
- Restart service with durable storage and load the original URL.
- Verify global hard quota and edge/app throttling before allowing traffic.
- Connect a fresh ChatGPT installation and run the five review cases. SDK/Inspector success alone is not ChatGPT evidence.
- Domain challenge response must exactly match the portal value configured in `OPENAI_APPS_CHALLENGE`.

## Backups, deletion and retention

`aislemarker backup PATH` performs a SQLite online backup, strips ephemeral provider content and derivative explanations and vacuums removed bytes. Encrypt backups and expire within 30 days. PostgreSQL backups must similarly exclude `content_cache`, `cache_leases` and provider-derived explanation text; a raw long-lived pg_dump is not a compliant content archive. Verify restore against a separate database before using it operationally.

`aislemarker delete-search ID` removes the durable record, associated page/click events and orphaned cache. Source request events are aggregate without prompt/visitor data. Normalized search metadata persists for permalink functionality until deletion. Operational events are pruned after 30 days; the provider ledger retains enough month history to enforce ceilings. Content is never displayed past TTL and is pruned at startup and every minute. During downtime content is not served; prune runs before serving on restart.
