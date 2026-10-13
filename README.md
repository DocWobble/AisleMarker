# AisleMarker

The shortest route to the right shelf.

One Python service with FastAPI website routes, maintained MCP SDK Streamable HTTP transport, deterministic catalog ranking, SQLAlchemy persistence and Alembic migrations. No LLM or automatic Amazon visits. **Local transaction path implemented; public MVP not yet complete.** See [release evidence](docs/RELEASE_READINESS.md).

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

## Interfaces

- `/mcp`: SDK-managed Streamable HTTP; discover `search_amazon_products`. Arguments are `{"request":{"query":"USB-C docking stations","required_features":["HDMI"],"budget_max":100}}`.
- `/`: working provisional search UI; `/api/search` accepts that inner request JSON.
- `/amzn/{search_id}`: persistent, unguessable, shareable page. Opening it uses stored content and never starts a provider search.
- `/api/events`: same-origin nonblocking deliberate-click telemetry only. Never redirects to Amazon.
- `/privacy`, `/terms`, `/support`, `/healthz`, `/.well-known/openai-apps-challenge`.

MCP outputs use source/channel permission gates and omit all product URLs. Product URLs appear only as direct website anchors; official provider URLs retain their attribution parameters. Unknown hard features and prices are flagged. The ranking system matches explicit specification phrases and rejects recognized negative evidence; it does not infer technical equivalence or certify compatibility.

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
