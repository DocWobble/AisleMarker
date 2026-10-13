# Public submission preparation

Current state: separate reproducible package sources at `submission/aislemarker/`, **incomplete and not uploaded**. Neither public MCP access nor portal approval exists yet. `scripts/package_plugin.py` refuses to finalize an archive with missing material; source drafting is not approval or publication.

Current official format checked 2026-10-13: root Agent Plugins 1.0 `plugin.json`; remote endpoint in `mcp.json`; OpenAI listing/review/publication under `extensions.com.openai`. [Package schema guide](https://developers.openai.com/plugins/build/plugins) · [submission workflow and fields](https://developers.openai.com/plugins/deploy/submission).

Supplied brand and descriptions are preserved. The original short description is 33 characters; the current 30-character submission limit requires `Independent Amazon search` (25 characters) or another operator-approved subtitle. No invented developer identity, countries or icons were inserted. Amazon marketplace support is US only; listing country targeting is a separate publisher decision.

## Complete preparation

- Obtain the verified individual/business publisher name and actual support email. Set website support configuration; put publisher identity in the homepage/footer and package author/developer fields.
- Deploy and verify website, privacy, terms and support page contents. Then add their actual HTTPS fields to `extensions.com.openai.interface`.
- Add operator-supplied square PNG logo and composer icons under `assets/`, validate dimensions/size and include contained references. Visual design is deliberately awaiting supplied mockups/assets.
- Record explicit country targeting; do not infer it from `.xyz` or US marketplace support.
- Rehearse and record a real ChatGPT interaction with this deployed version: product query, required-feature/budget limits, permalink, visible disclosure and direct anchors. Show an unsupported order-placement request being declined. Do not click affiliate links automatically or simulate purchases. Host and verify the actual recording, then add `review.demo_recording_url`. A walkthrough script is not a recording.
- Run all five positive and three negative cases from the manifest against the saved ChatGPT connection. All eight are currently **Not run in ChatGPT / blocked by deployment and live access**. Fixture backend tests are separate and do not establish natural-language tool selection.
- Run `uv run python scripts/verify_public.py` and save actual output; run Inspector against the public endpoint.
- Validate the package against current schema and inspect ZIP contents. Run `uv run python scripts/package_plugin.py` to produce the deterministic archive after filling fields and verifying materials.

## Portal final steps

Use the intended verified publisher organization. Upload the prepared ZIP as a draft only when authorized. Connect the stable HTTPS MCP endpoint, inspect scanned tool metadata, complete domain challenge, verify imported descriptions/countries/assets and fix findings. There is no shopper auth; no reviewer secrets belong in the public package. Any publisher legal/policy attestations must be completed by the authorized human developer. Submission, approval and the developer's publication action are separate states; verify them in the portal before claiming completion.

The commerce declaration states the actual model: deliberate human clicks from the registered AisleMarker website to Amazon Associates product links; Amazon handles purchases/payment. MCP supplies no affiliate URLs and never places an order. Do not present this as an Amazon-authorized distribution integration until the applicable access/permissions are verified.
