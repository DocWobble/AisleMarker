# Codex handoff: make the actual AisleMarker Worker satisfy the external oracle

**Working repository**: `DocWobble/AisleMarker`, recorded October 18 revision `7a6001a`.

**Acceptance authority:** The sealed `aislemarker_operational_oracle_v1/` package is external to the repository under test. The working implementation, generated code, and tests may change. The oracle's world, fixture products, actor sessions, expected observables, and judge **must not change** merely to obtain green results.

## Target behavior (experience, not implementation instructions)

A shopper asks their agent for candidate ceiling fans and chooses two. The agent retrieves enough structured product information through AisleMarker to make the selection. On explicit user approval, AisleMarker publishes a new immutable, self-expiring list. The agent sends the shareable AisleMarker URL to the user. The recipient opens that URL without installing anything or possessing the original session. Merchant destinations and affiliate links reside on the list page and are human-initiated. Catalog retrieval never occurs because somebody read a saved list.

Replace SerpApi with Amazon Creators API, and the same agent interaction must still work. Add a separate retailer API, and the same agent interaction must now support products and offers from both retailers, including distinct native IDs for the same physical product. Add a third, GTIN-based provider not anticipated by the original implementation, and the client must not change. A provider failure may degrade source coverage but must not corrupt the transaction or hide failures. Source TTL, idempotency, authorization, injection containment and quotas continue to apply.

## Known baseline mismatch and permitted migration

The existing v3.0.0 public product schema requires an Amazon ASIN and `USD`/`US`; its `source` enum and public `/amzn/` URL are provider-shaped. Generalization therefore requires exactly one deliberate migration of the public schema to the candidate v4 capability contract. **After this migration, freeze MCP tool names, input/output schemas, and the plugin package. Provider replacement or addition is thereafter a backend-only change.**

Do not break or silently erase existing, unexpired legacy list URLs during the migration. Introduce a compatibility path, or document any source-imposed limitation as its own independent release gate. The new list URL shape is an implementation choice as long as it is stable, origin-bound, unguessable and source-expiring.

## Engineering order of work

1. Run the supplied reference oracle (`python3 oracle/runner.py`). Confirm eleven green checks. Run `--negative-control` and confirm the expected deliberate red check. Preserve `SHA256SUMS.json` and its external SHA-256.
2. Build a **local-only instrumented Worker bridge** implementing `bridges/BRIDGE_PROTOCOL.md`. It must use compiled Worker bytes, isolated D1/KV, real MCP transport, a fake provider network, an injected clock, and an independently readable dispatch ledger. Never reuse production credentials or write to the live account.
3. Introduce and freeze the provider-neutral v4 public tool projection, including product identity versus merchant offer and source observation. Preserve the five operation names. Capture real `tools/list` metadata and do not fake it in the bridge.
4. Run each oracle scenario against the production-equivalent Worker. Fix violations in the Worker and its provider adapters, not by changing the oracle data or teaching the bridge to manufacture success.
5. Once all checks pass, independently freeze the plugin package with `--plugin-dir ... --require-plugin-dir`. Repeat all world configurations against that single frozen artifact.
6. Collect a genuine ChatGPT-host acceptance trace in addition to the tool-level witness. Run `oracle/verify_host_transcript.py` against the **recorded** final reply and retained publication URL; preserve actual conversation evidence.
7. After the offline target passes, execute separately budgeted live-provider smoke tests and public browser checks. These are distinct gates; never burn catalog credits during the fixture suite.

## Required final evidence (for the actual Worker)

`reports/worker-v4.json` with zero failed cases; the exact deployed/tested build SHA, plugin-directory SHA, frozen tools/list SHA, fixture/clock identifiers, independently obtained provider ledger, live D1 state readback, actual HTTP list pages, source expiry results, and the real ChatGPT host transcript. Unavailable observations are explicitly unverified and must not be inferred from tool success.

## Operator acceptance

The single decisive test: keep the OpenAI-installed plugin unchanged, replace the catalog backend and then add a new retailer, and let the same agent produce a useful shareable list in both environments. The user should not need to know which catalog implementation handled the search. No product purchase is initiated by the agent. The list remains independently reachable until its verified expiry and inaccessible as product content afterward.
