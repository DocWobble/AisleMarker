# AisleMarker Operational Oracle v1

A deterministic, external **black-box acceptance oracle** for the next AisleMarker provider-neutral architecture. It describes what an agent, separate catalog providers, the durable list service, and an unauthenticated recipient must actually observe. It is **not** the production implementation and **does not** certify the current v3 Worker.

## Run the reference oracle

Requirements: Python 3.10+ standard library. No network, API keys, Cloudflare account, or installed dependencies required for the synthetic target.

```sh
python3 oracle/seal.py --verify
python3 oracle/runner.py
python3 oracle/runner.py --negative-control  # intentionally exits nonzero: must detect an injected link leak
```

The normal run must report **11 PASS, 0 FAIL**. The negative control must report **11 PASS, 1 FAIL**, with failure code `FORBIDDEN_AGENT_FIELD`. The report is written to `reports/last-run.json` unless `--report` is specified. Report files are run-generated evidence, **not part of the sealed authority**.

To test an actual isolated Worker through its bridge (not included yet):

```sh
python3 oracle/runner.py \
  --bridge 'python3 -u /path/to/actual_worker_bridge.py' \
  --plugin-dir /path/to/frozen/submission/aislemarker \
  --require-plugin-dir \
  --report reports/worker-v4.json
```

The bridge must route MCP calls through the real Worker and read D1/dispatch state independently. See `bridges/BRIDGE_PROTOCOL.md`. `bridges/reference_bridge.py` implements an **illustrative synthetic target** so that the judge can be tested before the real bridge exists. A green reference run is evidence about the judge only.

## Scenarios

- **C00** frozen public contract equality
- **C01** agent search, selection, explicit publish, and anonymous HTML access
- **C02** SerpApi-to-Creators replacement without a public contract change
- **C03** multiple retailers with canonical product deduplication and distinct offers
- **C04** partial provider outage with truthful degraded results
- **C05** later-added GTIN-based catalog provider
- **C06** idempotent retries and immutable independent publications
- **C07** expiration enforced without relying on cleanup
- **C08** cross-actor workspace isolation
- **C09** hostile catalog content escaped in the public page
- **C10** zero-call quota enforcement

The reference world starts at a fixed time and uses synthetic, explicitly fictional products. It never requests real catalog data or clicks a merchant link.

## Source layout

- `oracle/world.json`: scenario transitions, enabled providers, expected dispatches, timing and limits
- `fixtures/catalog.json`: four provider-native response shapes, including an adversarial payload
- `oracle/contract-v4-candidate.json`: **candidate** provider-neutral five-tool public contract; not current production schema
- `oracle/runner.py`: independent assertion engine and HTTP browser-content reader
- `bridges/reference_bridge.py`: intentionally separate synthetic reference target
- `bridges/BRIDGE_PROTOCOL.md`: production-equivalent Worker bridge specification
- `oracle/verify_host_transcript.py`: separate recorded ChatGPT final-message check
- `oracle/seal.py`, `SHA256SUMS.json`: integrity hashes of the controlled oracle files
- `CODEX_HANDOFF.md`: coding-agent handoff, boundaries and acceptance order
- `render_dashboard.py`, `ORACLE_DASHBOARD.html`: optional visualization of a sample result

## What passing means

All provider configurations must run through **the same five MCP operations**. The provider implementation and merchant identity cannot require a change to the installed plugin. Publication must output an independent, anonymous, immutable, expiring AisleMarker list; agent-facing tool results cannot contain direct retailer purchase URLs. Read requests and editing cannot accidentally cause paid catalog retrieval.

The existing AisleMarker v3 contract requires Amazon-specific identifiers, so a deliberate transition to the provider-neutral candidate contract is expected **once**. The candidate must be frozen before comparing backend provider swaps and additions. Preserve unexpired legacy list links across migration or record source-bound limitations as a separate gate.

**Out of scope for a reference pass:** actual v3/v4 Worker acceptance, production browser health, OpenAI plugin-directory approval, licensing/data rights, genuine provider credentials, affiliate revenue, and the ChatGPT host's final response. Each requires independent evidence. Do not infer any of them from green reference tests.

## Oracle integrity

Run `python3 oracle/seal.py --verify` before execution. The SHA-256 manifest protects the scripts, fixtures, contract and bridge protocol. Keep an external copy of the manifest hash. Implementation changes must not edit the oracle to make failures disappear. To intentionally release a **new** oracle version, document the change, reseal with `python3 oracle/seal.py --seal`, and update the externally held anchor.
