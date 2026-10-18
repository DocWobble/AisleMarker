# Runtime setup research and preparation — 2026-10-16

Completed preliminary research, authenticated account inspection, official skill installation and local dependency/toolchain preparation. No application runtime was deployed, no Cloudflare resources were changed, and no catalog requests were consumed. Sanitized observations are in [runtime-setup-evidence.json](runtime-setup-evidence.json); local test output is in [runtime-toolchain-probe-results.json](runtime-toolchain-probe-results.json).

## Working account access

The global Codex configuration contains the `cloudflare-api` remote MCP server at `https://mcp.cloudflare.com/mcp`. Its authenticated tools are available now: `whoami`, `docs`, `search` and `execute`. `whoami` succeeded, and read-only API requests returned HTTP 200 for the current Worker settings, secret-name listing, deployment listing and D1 database listing.

The target account is `09b4c01af10eee5fbece1093672824c3`. Worker `aislemarker-alpha` currently serves version `cc51ee61-7300-4ec3-920c-50fe05ae7a88` at 100%. Its settings have no bindings and its secret listing is empty. The account has zero D1 databases. The separate inherited shell token returned HTTP 401; do not use it as a deployment credential or replace the working OAuth connector with it. No secret values were printed or copied into the repository. Read access does not prove D1 creation/binding/secret-write access; verify those exact operations when provisioning is authorized.

## Relevant skills and plugins

Installed official skills from [cloudflare/skills](https://github.com/cloudflare/skills):

| Skill | Local path | Use |
| --- | --- | --- |
| cloudflare | `/home/director/.codex/skills/cloudflare/SKILL.md` | Product/storage selection and links to current D1, bindings and asset documentation |
| wrangler | `/home/director/.codex/skills/wrangler/SKILL.md` | Existing Wrangler workflows, bindings, secrets, generated types and deployment checks |
| workers-best-practices | `/home/director/.codex/skills/workers-best-practices/SKILL.md` | Request isolation, secrets, promise lifetime, platform API correctness and observability |

These are installed agent skills, not the customer-facing AisleMarker plugin. Codex can automatically discover them on the next turn. The upstream main commit observed after installation was `86505e44f87d801aa1864a3c4109e9a8ae5c409f`.

Existing agent-harness skills selected for implementation: `repo-contracts-and-boundaries` to enforce the only-provider-call entrypoints and output separation, and `validation-harness-design` to keep local, protocol, deployed-runtime and real-ChatGPT evidence distinct. The available `build-mcp-apps` skill centers on Skybridge/Alpic; this Cloudflare-native service does not need that framework or hosting platform. No extra Cloudflare account plugin is needed: the main authenticated connector already exists.

The newly installed Cloudflare skill prefers `cf` for new CLI-managed projects without existing Wrangler configuration. This repository currently uploads through the authenticated API and has no new CLI config. Preserve that management boundary until implementation; do not silently introduce another CLI/deployment authority. Wrangler was installed transitively by the current official Vitest plugin, not selected as a new production deployment workflow.

## Concrete library selection

Registry versions were read before installation and pinned in [runtime/package.json](../runtime/package.json) and its lockfile:

| Package | Installed version | Role |
| --- | --- | --- |
| agents | 0.28.1 | `agents/mcp/server` transport helper only; no application LLM |
| @modelcontextprotocol/server | 2.3.1 | Official SDK v2 server matching the Agents peer dependency |
| @modelcontextprotocol/client | 2.3.1 | Protocol integration client for later application checks |
| zod | 4.6.7 | Runtime input/output validation |
| @cloudflare/vitest-plugin | 1.4.4 | Workerd/local D1 integration tests |
| vitest | 5.0.5 | Test runner supported by the installed plugin's peer range |
| typescript | 7.0.2 | Type checking during implementation |
| esbuild | 0.28.2 | Bundle Worker modules for the existing authenticated API deployment path |

The official test plugin brings Wrangler 4.151.1 transitively. Dependency installation audited 230 packages with zero reported vulnerabilities; `npm ls --depth=0` completed without dependency errors. That is a package-manager observation, not a claim that dependencies are risk-free.

The default shell Node is 20.19.4, below Wrangler's >=22 requirement. Codex already bundles Node 24.19.0 at `/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node`. [scripts/runtime-npm.sh](../scripts/runtime-npm.sh) selects it without changing system Node. It accepts `AISLEMARKER_NODE_BIN` for other machines and enforces Node major 24. `wrangler --version` returned 4.151.1 and `tsc --version` returned 7.0.2 through that helper. Shell syntax validation passed.

## MCP and persistence approach

[Current Cloudflare handler documentation](https://developers.cloudflare.com/agents/model-context-protocol/apis/handler-api/) recommends `createMcpHandler` from `agents/mcp/server` for a new stateless MCP endpoint, using a fresh server factory and the matched SDK v2 package. `McpAgent` is deprecated; old quick-start templates are not the implementation baseline.

Keep application workspaces, quota reservations and list revisions in D1, independently of MCP transport lifetime. The stateless handler supports ordinary legacy tool calls, but does not provide a persistent protocol session, pushed requests or replay streams. Real ChatGPT-client compatibility remains a release gate. Host/Origin validation must explicitly cover the public custom domain. Production and local test compatibility flags must match deliberately.

Use D1 bindings in request handlers, prepared SQL statements, conditional writes and transactional batches. Do not use Cloudflare's eventually consistent rate limiter as the spend ledger. Only catalog entrypoints may reserve and invoke provider requests; website search enters the same service. Publish/edit/page-view routes remain provider-free. Credentials must be Worker secrets, not public vars or package contents. For expiry use read-time enforcement plus scheduled cleanup; D1 Time Travel retention remains a separate unresolved catalog-storage constraint from the evaluation.

## Demonstrated local evidence

Run from the repository root:

```sh
sh scripts/runtime-npm.sh ci
sh scripts/runtime-npm.sh run probe:toolchain
```

The development-only probe in `runtime/toolchain-probe/` passed three tests in the actual local Workers runtime:

1. A legacy Streamable HTTP MCP initialize request receives the probe server identity.
2. `tools/list` discovers the registered tool.
3. `tools/call` creates a table, inserts a row and reads it back through a local D1 binding.

The local Miniflare outbound service is replaced with a handler returning 599. There are no provider adapters or credentials in this probe. No global Node version was changed, and no live site/plugin functionality is claimed.

Preparation exposed changes in current testing APIs: the new Vitest plugin does not export the old `fetchMock` helper, and the probe now uses `exports.default.fetch()` from `cloudflare:workers`. MCP requests need a Host header; legacy responses can use SSE envelopes even when the modern handler is configured for JSON. The passing probe parses both JSON and SSE. These were probe corrections, not changes to the existing application.

## Implementation sequence and remaining gates

1. Freeze the runtime/plugin schemas and legacy `search_amazon_products` behavior; incorporate the latest operator corrections: homepage search executes the same query path; SerpApi metering is per query, never tokens; official-provider transition targets ten confirmed commissions plus working official access.
2. Implement one Worker service with shared search handlers, D1 migrations, capability-protected workspaces, atomic admission and draft/publication revisions. Port current normalization, ranking, redaction and approved visuals. No deployment or remote provisioning was performed during this preparation.
3. Prove concurrency, unknown outcomes, cache reuse, source deadlines, publication semantics and no hidden provider calls. Preserve `uv run pytest` and `uv run ruff check` before release; add meaningful Worker tests and type checks. They were not run as release gates for this preparation-only change.
4. Use the authenticated connector for isolated remote resource provisioning and a staged deployment; preserve current custom-domain/mail settings and existing bindings. D1/secret-write permission is not yet established by this read-only inspection.
5. Install the provider credential privately, reconcile account allowance, and apply a global two-attempt ceiling for the authorized live probes. Test a public search and selected detail lookup, then cache/edit/publish/reload without more provider requests. No part of that two-request allowance was consumed here.
6. Test the separate development plugin on the operator's ChatGPT account against the deployed endpoint. Record actual call metadata, authorization behavior, tool selection and results before preparing an approval submission.

## Additional primary references

- [Workers testing: current Vitest integration](https://developers.cloudflare.com/workers/testing/vitest-integration/write-your-first-test/)
- [Workers testing configuration and D1 migrations](https://developers.cloudflare.com/workers/testing/vitest-integration/configuration/)
- [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
- [D1 transactional batches](https://developers.cloudflare.com/d1/worker-api/d1-database/)
- [Rate-limit accuracy](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/#accuracy)
- [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)
- Package registry metadata: `https://registry.npmjs.org/agents`, `https://registry.npmjs.org/@modelcontextprotocol%2Fserver`, `https://registry.npmjs.org/@cloudflare%2Fvitest-plugin`.
