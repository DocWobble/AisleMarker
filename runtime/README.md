# AisleMarker Cloudflare runtime

The single Worker application is deployed at https://aislemarker.xyz, using D1 and the existing approved presentation. `src/worker/` connects the v2/legacy MCP contracts, automatic anonymous session association, website search, saved publication renderer and scheduled cleanup to `src/core/`. Production has private SerpApi/session secrets and `aislemarker-20`, with a shared ten-attempt test ceiling (five consumed as of 2026-10-17T05:29Z). Genuine catalog search and public saved publication are proven; actual ChatGPT account acceptance remains pending.

Start with [deployment](../docs/DEPLOYMENT.md) and [current release evidence](../docs/RELEASE_READINESS.md). Run `uv run python scripts/build_worker_assets.py` before Worker typechecking/build/tests: the renderer imports its compiled presentation from ignored `dist/runtime/assets.json`.

Contract validation (from repository root):

```sh
uv run python scripts/export_legacy_plugin_contract.py --check
sh scripts/runtime-npm.sh run contracts:check
sh scripts/runtime-npm.sh run contracts:typecheck
sh scripts/runtime-npm.sh run test:contracts
```

After an intentional schema change, regenerate with `uv run python scripts/export_legacy_plugin_contract.py` and `sh scripts/runtime-npm.sh run contracts:export`. Review changes to the frozen legacy tool before accepting them. These commands never retrieve catalog data.

The operator shell defaults to Node 20. Use the existing Codex-bundled Node 24 through the repository helper:

```sh
sh scripts/runtime-npm.sh ci
sh scripts/runtime-npm.sh ls --depth=0
sh scripts/runtime-npm.sh exec -- wrangler --version
sh scripts/runtime-npm.sh run probe:toolchain
```

Run these from the repository root. The helper locates this package independently of the caller's working directory. On another machine set `AISLEMARKER_NODE_BIN` to a Node 24 executable; Node 24 already on PATH is used if the bundled executable is absent. No system Node installation is changed.

Use the authenticated `cloudflare-api` MCP connector for account operations. The inherited shell Cloudflare token returned HTTP 401 during preparation. No provider secrets belong in package files. `node_modules`, `.wrangler` and `.dev.vars*` are ignored.

The ChatGPT domain challenge route is `https://aislemarker.xyz/.well-known/openai-apps-challenge`. Set the portal-provided exact token as `OPENAI_APPS_CHALLENGE` in private `runtime/.dev.vars` before deploying; the route returns only that token as `text/plain`.

The installed `agents` package is used for its MCP transport helper; its presence does not authorize or require backend LLM calls. Use the stateless `agents/mcp/server` helper with the matched SDK v2 server package, not an old `McpAgent` template. Existing ChatGPT clients require explicit legacy Streamable HTTP compatibility testing.

Wrangler is currently a transitive toolchain dependency of Cloudflare's Vitest plugin. No new project CLI configuration, Worker resource or D1 database has been created. Select CLI/configuration management deliberately when implementation begins; preserve the existing authenticated-API deployment path and production settings.

`toolchain-probe/` is a development-only Worker used to validate MCP initialization, discovery and a tool backed by local D1 SQL. It has no catalog adapter or provider credentials, blocks outbound network access through its local Miniflare configuration, and must never be deployed as the application. Its success does not prove ChatGPT compatibility or production functionality.
