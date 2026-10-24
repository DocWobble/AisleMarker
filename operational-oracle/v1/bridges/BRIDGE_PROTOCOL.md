# Oracle bridge protocol: JSON Lines v1

The judge in `oracle/runner.py` is intentionally outside the AisleMarker source tree. It does not import or trust the application. It starts a separate process implementing this newline-delimited JSON protocol, then makes **independent HTTP GET requests** against published URLs. A production-equivalent adapter must exercise the real Worker, catalog routing, D1 persistence, and page renderer; it may not manufacture successful results from golden fixtures.

## One input, one output per line

Each stdin line is a JSON object. Write exactly one stdout JSON line: `{"ok":true,"result":{...}}`, or `{"ok":false,"error":"..."}`. Do not write logs to stdout. Keep the process alive across commands and all scenarios.

- `{"op":"ping"}` → `{"status":"ready"}`.
- `{"op":"reset","scenario":"baseline","mutation":"normal"}` → create a fresh **isolated local test database**, reset the controllable clock, install the exact upstream fixtures and routing configuration from `oracle/world.json` + `fixtures/catalog.json`, reset an independent metering ledger, return `{"status":"ready","origin":"http://127.0.0.1:..."}`. Never reset a production database, perform genuine catalog calls, or mutate production authentication.
- `{"op":"contract"}` → the **real** tool definitions and public schema projection of the candidate v4 interface, serialized to equal `oracle/contract-v4-candidate.json`. This is a freeze target; one migration from v3 is permitted, but provider changes must not alter it. Returning the file verbatim without comparing it with the *live advertised tool metadata* is not an acceptable implementation.
- `{"op":"invoke","actor":"alice","tool":"open_workspace","args":{...}}` → invoke the actual MCP operation with actor-isolated authorization, return its **structured** response in the normalized candidate contract. Supported operations: `open_workspace`, `search_products`, `get_list_state`, `edit_list`, `publish_list`. Do not forge normalized product results in this bridge; those must be produced by the backend under test.
- `{"op":"observe"}` → read independent persisted state and provider dispatch ledger from the test environment, with the shape below.
- `{"op":"advance","seconds":86401}` → advance the backend's injected clock, not just the bridge's clock.

### Required observation shape

```json
{
  "ledger": [
    {"provider":"serpapi_amazon","actor":"alice","workspace_id":"...", "operation":"search","charged":true,"timestamp":"2026-10-24T12:00:00Z"}
  ],
  "now":"2026-10-24T12:00:00Z",
  "workspaces":{"...":{"owner":"alice","draft":["..."],"draft_version":2,"publication_count":1}},
  "publications":{"...":{"url":"http://127.0.0.1:.../list/...","expiry":"...","product_ids":["..."]}},
  "merchant_clicks":0,
  "checkout_attempts":0
}
```

The provider ledger must come from **dispatch accounting** outside the catalog adapter, not from client-visible `accounting` values. If the backend fails a provider before dispatch, there should be no charged call; if it dispatches and receives a 503, it must be recorded. Do not pretend a GET consumed zero provider calls without comparing persisted ledger state.

## Actual AisleMarker migration seams

Repository at `DocWobble/AisleMarker`, recorded revision `7a6001a`, currently exposes contract `3.0.0` with `asin` required, fixed `marketplace=US`, `currency=USD`, `source=serpapi|amazon_creators|fixture`, `/amzn/` URLs, and a SerpApi-shaped runtime. These are *known migration failures*, not a fault of the oracle. Do not weaken the fixture world to permit these restrictions.

A test-only bridge for the Worker should:

1. Start the compiled Worker against isolated test D1/KV, with an injected provider transport, server clock, and a way to choose adapters per scenario.
2. Implement each `invoke` through the Worker/MCP handler, preserving distinct `alice` and `bob` grant/session identities. Do not call `CatalogCore` directly for the MCP contract tests.
3. Capture the *real* MCP `tools/list` tool definitions and compare their stable projection to the frozen candidate. Export/normalize metadata intentionally; no adapter-specific names, URLs, or parameters should be required by the client.
4. Normalize all provider-specific records *inside AisleMarker*, not the bridge. Support distinct product identity, offers, merchant-specific publication, and source expiry.
5. Make `reset` and `advance` available **only in local test builds**; never add unauthenticated production endpoints to implement the oracle.
6. Serve actual rendered list HTML at the returned URL, on loopback for test mode. HTTP is accepted locally; real production publication must remain HTTPS.
7. Read `observe` via an independent database transaction/ledger query rather than from successful tool responses.

This package's `bridges/reference_bridge.py` is a deterministic **synthetic target**, supplied only so the external judge can be executed and shown to reject a deliberately injected agent-facing purchase URL. A PASS against that target certifies the **oracle runner**, not AisleMarker.

## Exact expected semantic output

For example, the `federation` scenario has two active providers and three unique product identities, not four separate products. Northwind must have offers from Amazon and Home Depot. Both must appear as manually followable links on the webpage, but neither can appear as a direct purchase URL in the agent's MCP result. One source outage must leave the surviving source usable and report partial status. Multiple purchases are never triggered by publication or page viewing.

## Beyond backend verification

The actual ChatGPT user-visible final reply is controlled by the host/agent, not the Worker. This black-box harness verifies that `publish_list` returns the shareable URL and excludes direct purchase links from other MCP results. It does **not** certify that ChatGPT chooses to send only the URL in its final message. Supply a separately recorded host transcript and acceptance replay to close that gate. Similarly, a test fixture PASS does not verify third-party data licenses, official API eligibility, or OpenAI review.

The judge optionally accepts `--plugin-dir /path/to/submission/aislemarker --require-plugin-dir`, hashes all files itself, and ensures no file changes across provider scenarios. This validates the local frozen package; the real installed OpenAI artifact needs independent provenance.
