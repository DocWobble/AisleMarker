> **Current release — 2026-10-18:** Production Worker + D1, scoped anonymous OAuth, five public tools and immutable selected-list URLs are deployed and tested in actual ChatGPT. Catalog retrieval returned 94 unique cached candidates across two queries; the two-item published list contains only the selected items. Provider allowance: 10 consumed of 20. The complete source, build outputs, checkpoints and release evidence are mirrored to the private [DocWobble/AisleMarker](https://github.com/DocWobble/AisleMarker) repository. [Current verdict and submission gaps](docs/release-oracle/VERDICT.md); [mirror procedure](docs/GITHUB_MIRROR.md).

# AisleMarker

The shortest route to the right shelf.

The production service is TypeScript on Workers with D1. The Python implementation remains available for local regression tests and the approved template build. No LLM or automatic Amazon visits. Production commands are in [DEPLOYMENT.md](docs/DEPLOYMENT.md); the Python run instructions below are for local development.

## Run

```sh
uv sync --extra dev
cp .env.example .env
chmod 600 .env
uv run alembic upgrade head
APP_BASE_URL=http://127.0.0.1:8879 uv run uvicorn aislemarker.main:app --host 127.0.0.1 --port 8879 --no-access-log
```

Configure the SerpApi key and your real Amazon US Associates tag in `.env`. Document permissions before enabling the source/channel content gates. A missing key produces an honest unavailable result; there is no fallback to fixtures. Until configured, `/healthz` returns 503 with dependency status.

For an explicitly labeled local fixture demonstration only:

```sh
APP_ENV=development CATALOG_PROVIDER=fixture APP_BASE_URL=http://127.0.0.1:8879 uv run uvicorn aislemarker.main:app --host 127.0.0.1 --port 8879 --no-access-log
```

Fixture identifiers are illustrative and must never be published or purchased. Production rejects `CATALOG_PROVIDER=fixture`.

## Frontend builder handoff

Start with [FRONTEND_HANDOFF.md](docs/FRONTEND_HANDOFF.md), which documents current routes,
search schemas, server-side results context, error states and the pre-affiliate launch gap.
Generated JSON schemas and validated illustrative examples are in
[frontend-contracts](docs/frontend-contracts/).

## Interfaces

- `/mcp`: SDK-managed Streamable HTTP; discover `search_amazon_products`. Arguments are `{"request":{"query":"USB-C docking stations","required_features":["HDMI"],"budget_max":100}}`.
- `/`: working provisional search UI; `/api/search` accepts that inner request JSON.
- `/amzn/{search_id}`: persistent, unguessable, shareable page. Opening it uses stored content and never starts a provider search.
- `/api/events`: same-origin nonblocking deliberate-click telemetry only. Never redirects to Amazon.
- `/privacy`, `/terms`, `/support`, `/healthz`, `/.well-known/openai-apps-challenge`.

The plugin is a separate output rail: it returns product findings and an AisleMarker query permalink, never direct Amazon URLs. Website API output and page fields have separate source/channel permission gates. Product URLs appear only as direct website anchors; official provider URLs retain their attribution parameters. Unknown hard features and prices are flagged. The ranking system matches explicit specification phrases and rejects recognized negative evidence; it does not infer technical equivalence or certify compatibility.

## Operator commands

```sh
uv run aislemarker metrics
uv run aislemarker prune
uv run aislemarker refresh SEARCH_ID
uv run aislemarker delete-search SEARCH_ID
uv run aislemarker backup /private/path/aislemarker-backup.db
uv run aislemarker import-associates /private/path/normalized-report.csv
```

Refresh is a quota-accounted operator operation, not a public route. Historical ordering is retained. Backups exclude licensed content and derivative explanations; restored pages retain their identifiers and require refresh. Aggregate report imports store a source hash and reported commission separately from clicks and settled cash; repeats use the same hash path.

## Verification

```sh
uv run pytest -q
uv run ruff check src tests alembic scripts
```

Tests use mocked provider HTTP only. They connect actual HTTP MCP clients, exercise live SDK discovery and schema, restart the service and switch to the Creators adapter using the same database. None prove real catalog access, public ChatGPT connection, portal approval, Associates acceptance or commissions.

Templates/CSS are replaceable functional scaffolding. Operator mockups are the final visual contract. Deployment, source restrictions, provider migration, and submission materials are in `docs/`; public package draft sources are separate under `submission/aislemarker/`.


## Live catalog request control

`ENABLE_LIVE_PROVIDER_REQUESTS=false` is the default and prevents live catalog
searches and refreshes even when credentials are present. It does not prevent
serving already cached results. Enable it deliberately after offline validation
and checking the provider account's actual remaining allowance and renewal date.
`ENABLE_PAID_PROVIDER_REQUESTS` only permits raising the bootstrap ceilings; it
does not enable catalog calls, purchase a plan, or change provider billing settings.
Local monthly reservations use UTC calendar months, not the provider billing cycle:
the configured cap is a local upper bound, not a claim about account credit balance.
Keep caps within the actual allowance. Timeouts and ambiguous errors stay counted;
no automatic retries, pagination, or per-product detail requests occur.


## One retrieval, multiple views

Every live catalog response is stored as a private, credential-redacted JSON
snapshot before normalization. The full returned collection, optional sections
and unknown fields are retained within the source content lifetime. A linked
normalized cache supplies local ranking; persistent search records store the
constraints and ordered identifiers used by the website and MCP.

Retrieval cache identity uses the actual normalized provider keywords and US
marketplace. Changing budget, features, exclusions, result count, or channel
permissions reuses that collection and recalculates the public result locally.
Changing provider keywords or marketplace needs a different collection. If future
provider options change retrieval (sorting, filters, page, location), they must
be added to this identity. Every issued permalink retains its own result order.

Apply Alembic migration 0004 before starting this version. The local operator
command `aislemarker export-provider-response SNAPSHOT_ID DESTINATION` exports an
unexpired snapshot to an exclusive mode-0600 file; no public raw-data route exists.
Snapshots expire and are excluded from metadata-only backups.
