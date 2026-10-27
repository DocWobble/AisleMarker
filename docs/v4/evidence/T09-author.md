# T09 initial client candidate author evidence

Migrated repository submission MCP URL to /mcp/v4 and manifest version0.4.0; retained portable identity, contact/assets/country listing and existing private app IDs. Replaced provider-operating skill instructions with neutral v4 schema-based workflow in both source packages, retaining grocery quantities/substitutions/unresolved lines, explicit supplied ZIP, ordered references, per-offer evidence, bounded calls and explicit immutable publication. Personal compatibility manifest version1.0.2 is a source candidate; no installed plugin was changed. Removed obsolete provider-specific options references. Updated five positive/three negative reviewer cases without product/ASIN hardcoding. Old v3 endpoint/contracts/exporter remain intact.

Packaging RED:23focused tests initially16passed/7failed because /mcp/v4 was probed as a page and offline mode absent. Implemented v4 MCP recognition, same-origin canonical ancestor-resource metadata with segment-bound matching, and development-only offline archives. Remaining2failures exposed valid Bearer resource_metadata without realm being incorrectly parsed; fixed parameter extraction. Final tests23passed, Ruffpassed. Offline archive creation prints UNVERIFIED; public packaging cannot use offline flag. Development bytes are deterministic under tests. No external URLs queried in these checks.

New freeze script snapshots every file under submission client, personal-plugin client and v4 contract artifacts, plus deterministic ZIP and actual authenticated discovery/instructions hashes from accepted compiled T08. --create refuses an existing snapshot; --check compares exact inventory/content, metadata/schema/instructions and archive hashes. Provider backend source lies outside the client inventory. Initial --check before snapshot creation failed missingmanifest as expected. Created the initial candidate snapshot from fb18d36; --check verifies55files plus archive and actual discovery/instructions. Added isolated-copy drift controls: changed skill, unexpected file and corrupted archive fail; a provider-only new file passes; --create cannot overwrite the snapshot. Initial test-copy setup omitted catalog-options.ts and failed before baseline validation; corrected it to copy runtime/src, without changing application source. Final24focused Python tests and Ruff pass. Independent acceptance remains pending.

Coordinator independently inspected and checked the Luna generator:22files match,12valid exchanges/5invalid inputs validated, v4contractscheck passes. Synthetic static documentation examples are illustrations with nonusable IDs; T08 separately executes actual five-command workflows against the compiled Worker using runtime-generated IDs. No live source request, deployment, installed-host migration, publisher attestation, portal scan or public submission performed. Existing app-binding provenance remains historical and v4 installed-client provenance UNPROVEN untilT14.

## T09 Bearer challenge parser repair

Added a complete RFC-style Bearer auth-parameter parser to packaging verification. It parses token names and token or escaped quoted-string values, treats commas inside quoted values as data, requires the entire parameter list to be consumed, and rejects malformed quoting, controls, trailing junk, and duplicate names without regard to case. Only an actual `resource_metadata` auth parameter is returned. Unknown parameters remain allowed when syntactically valid. Existing same-origin/resource-coverage/PKCE and packaging behavior remains in place.

RED check for the three independently reported malformed challenges and valid quoted metadata cases:

```text
/home/director/aislemarker/.venv/bin/python -m pytest -q tests/test_package_plugin.py -k 'malformed_bearer or quoted_resource_metadata'
```

Observed before the fix: **4 failed, 1 passed, 23 deselected**. The three reported attacks were accepted; a valid quoted metadata challenge without a realm passed, while the valid quoted-comma realm case was rejected.

After the fix, the same focused selection observed **7 passed, 23 deselected**. The malformed cases, case-insensitive duplicate and unterminated quote all stop after the initial mocked `POST /mcp/v4`; neither metadata endpoint receives a request. Valid quoted `resource_metadata` with and without a quoted-comma realm reaches the protected-resource and authorization-server metadata endpoints and passes. The realm fixture also contains an escaped quote and fake metadata text; it is not treated as a parameter. An unknown syntactically valid parameter is accepted.

Final focused package checks:

```text
/home/director/aislemarker/.venv/bin/python -m pytest -q tests/test_package_plugin.py
/home/director/aislemarker/.venv/bin/python -m ruff check scripts/package_plugin.py tests/test_package_plugin.py
```

Observed **30 package tests passed** and Ruff passed. All challenge and metadata requests in these tests use `httpx.MockTransport`; no live URLs were queried. No package freeze/client files, dependencies, deployment state, or commits were changed by this repair.

## Generated-reference Worker replay repair

Added --examples-only to the isolated compiled harness, writing only T09-reference-worker.json. It reads the five generated Markdown input JSON blocks verbatim, substitutes current workspace/product/version/request identifiers, and performs an explicit one-query cache warmup so the documented two-query search retains its one-new-call ceiling. Actual outputs are validated; none are replaced by authored example outputs. The first attempt completed five positive examples then misapplied validateExchange to intentionally invalid input, which rejects the input by definition. Corrected only the negative-case harness branch to validate output schema and asserted error/zero additional dispatch. Final direct cachedNode24 run exited0:5successful examples,5negative examples rejected,2fake dispatches/2D1rows,0real; compiled bundle SHA remains e0440a009a6893d50d2662032a689db6292032adc72f71fc8e7baea5e09ef68d. Frozen client files/ZIP/T08 report unchanged. T09 rejection and repair history remain in the independent review report.
