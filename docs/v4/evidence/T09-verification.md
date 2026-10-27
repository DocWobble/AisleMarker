# T09 independent combined review

**REJECT** candidate `7f15a6997bbaf2ae8a9c645d13d8894523cb299c` (client source `fb18d3629b8dd87f9eb7e759214ea9ee411d6489`). Two concrete blockers remain below. This does not invalidate the unchanged T08 production implementation or the passing archive/schema/freeze checks.

Read T09 task, author/reference evidence, manifest, generator/freezer, client manifests/skills/references, packaging implementation/tests and the controlling plan T09 acceptance line. No source edits, production rebuild, deployment, installation, public URL requests or merchant visits performed. All HTTP verification probes use httpx.MockTransport.

## Blockers

1. **Bearer challenge parsing accepts missing/invalid resource_metadata parameters.** `scripts/package_plugin.py` searches a regex inside the entire parameter string, without tracking quoted strings or requiring complete consumption/unique parameter names. Independent mocked `/mcp/v4` requests returned `True` for all three challenges below, issuing three mocked requests each:

```text
Bearer realm="contains, resource_metadata=https://aislemarker.xyz/.well-known/oauth-protected-resource/mcp,still realm"
Bearer resource_metadata="https://aislemarker.xyz/.well-known/oauth-protected-resource/mcp", resource_metadata="https://evil.example/metadata"
Bearer resource_metadata="https://aislemarker.xyz/.well-known/oauth-protected-resource/mcp" junk
```

The first challenge contains no actual resource_metadata auth parameter: it is text inside realm. The other cases contain duplicate metadata parameters and unparsed trailing junk. Serving otherwise coherent canonical resource/authorization metadata makes the current verifier accept them. Expected: False. Actual: True. This violates the required valid challenge parsing/fail-closed malformed-metadata boundary. Repair requires quoted-string/escape/separator-aware parameter parsing with duplicate rejection and complete consumption; regression tests should preserve valid realm-free Bearer challenges and ancestor-resource handling.

2. **Generated examples have no compiled-Worker replay evidence.** The plan's T09 acceptance explicitly requires “examples execute against Worker.” The generator runs parseInput and validateExchange against authored synthetic request/response pairs. Accepted T08 executes separately handwritten five-command flows with runtime IDs; it does not take generated-reference example requests and bind their dynamic identifiers/versions to compiled Worker state. Therefore the combined evidence does not prove those examples execute. The synthetic notices are honest and must remain; they do not discharge the replay requirement. Bounded closure: replay the five generated per-tool successful example requests through the accepted compiled Worker using explicit substitutions for ephemeral workspace/product/batch/query/request identifiers and expected versions, validate actual outputs through executable contracts, and execute invalid examples as rejections with unchanged dispatch counts. This requires no client schema/package change.

Both findings were sent to the coordinator before final review. Repair/replay candidates require focused follow-up; no acceptance is implied by the counts below.

## Commands and passing observations

From `/home/director/worktrees/aislemarker-v4`:

| Command | Result |
| --- | --- |
| `/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node runtime/scripts/export-v4-command-reference.ts --check` | exit 0; 11 files in each of 2 directories, 12 valid exchanges and 5 rejected invalid inputs |
| `sh scripts/runtime-npm.sh run v4:contracts:check` | exit 0 |
| `/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node runtime/scripts/freeze-v4-client.ts --check` | exit 0; 55 frozen files plus archive/discovery/instructions verified |
| `PYTHONPATH=/home/director/worktrees/aislemarker-v4/src /home/director/aislemarker/.venv/bin/python -m pytest -q tests/test_package_plugin.py tests/test_v4_freeze.py` | exit 0; 24 passed |

No full core/Worker suite or production rebuild repeated. The focused Python checks include public packaging remaining blocked by missing demo material and offline requiring development mode, deterministic archives and frozen skill/extra-file/archive drift controls. Tests did not detect blocker 1; the three independent counterexamples above did.

## Archive, freeze and compatibility checks

Independently rebuilt offline development ZIP into a temporary output using the existing Python environment and `scripts/package_plugin.py --development --offline --output <temporary path>`. Output printed UNVERIFIED. ZIP bytes exactly equal the committed archive SHA-256 `22960ea87f450354b59baa52d93b5d478f07c0d828c961c13b49ee97484bf353`.

Inspected all 18 entries: exact sorted submission-source inventory and file-byte parity, common aislemarker/ prefix, no absolute/traversal entry, no .app.json/.env/.dev.vars file, fixed 2026-01-01 timestamp and 0644 mode. The source package contains no installed app binding. Submission and personal reference trees/skills have matching generated bytes and exactly five names: open_workspace, search_products, get_list_state, edit_list, publish_list. Complete input/output schemas, annotations, security schemes and verbatim instructions are source-derived; generator detects file/content drift.

In a separate isolated copy, independently observed freeze rejection after deleting an input schema, adding a symlink, adding a secret-named file, or corrupting the actual authenticated discovery hash. Appending a comment to the existing provider registry passed without changing client hashes. Restoring the baseline passed. Author-suite controls also reject changed skill, unexpected client file, archive corruption and attempted snapshot overwrite.

Frozen tools/instructions match actual authenticated accepted T08 observations exactly:

- tools_sha256 `6d62b1e990b1c00530c7a06a867353da4b18750379ef7977a59bf35f8f5e7342`.
- instructions_sha256 `e96e7fe5221cf0b106c700056b5ece1113a6f3f954ef8aa01d2f06246ae5166a`.
- T08 report SHA-256 `ae0c6c201adb7eb3d333cd80318105e0c031361b96989488b484709f70f5cee3`.
- Compiled bundle baseline `e0440a009a6893d50d2662032a689db6292032adc72f71fc8e7baea5e09ef68d`.

Intentional client migration is submission version0.4.0 and /mcp/v4, neutral operations/reviewer scenarios, and personal source version1.0.2. Personal app IDs are unchanged. `git diff --quiet 3ea76f5 -- runtime/src runtime/scripts/export-contracts.ts runtime/scripts/export-command-reference.ts docs/runtime-contracts deploy/personal-plugin/.app.json` exited 0: production source, legacy export entrypoints/contracts and installed binding provenance remain untouched. Repository candidate updates do not claim installed-host migration. Production availability, installed v4 provenance, real interactions and external review remain explicitly unproven/separate.

Skills preserve supplied-ZIP-only behavior, country/currency constraints, exact ordered returned refs, offer-specific uncertainty, explicit publication, website-only merchant links, no hidden retry/detail/checkout, and grocery quantities/substitutions/unresolved lines in conversation across batches. No new client contract issue was found in that wording.

## Review identities (SHA-256)

| File | SHA-256 |
| --- | --- |
| scripts/package_plugin.py | cc80cb763e5bf8b15554545b7d697f8fb5cabf0930e0b18f84c288661a4ca1a9 |
| runtime/scripts/freeze-v4-client.ts | 45951c4d2a11bcf552c78353bde8efca0c2bb1a38364f2b46d8a25d2639816ec |
| runtime/scripts/export-v4-command-reference.ts | 7550b52dd41720e91904960d69694ad103afb6f804657a2cd32e9cb4a81fd16c |
| docs/v4/freeze/manifest.json | f0ac27612ee552958ab55ffd1f2043b033c46a5df10520a3dd934a94421c1d1d |

T10 remains blocked on T09 independent acceptance and coordinator freeze decision.

## Repair review — final ACCEPT at 43ad9c1

**ACCEPT** repaired candidate `43ad9c1eedeab71da84b822c15dc4fbb23dcd865`. Both blockers recorded above are closed. The initial REJECT remains a factual record of the earlier candidate; this appended verdict is the current independent acceptance result. Coordinator still owns the initial freeze decision and downstream dispatch.

Reviewed the complete parser repair and seven added package regressions. The new parser consumes the complete Bearer auth-param list, tracks quoted strings and quoted escapes, validates separators and rejects duplicate parameter names case-insensitively. Canonical ancestor-resource, segment/origin checks and dev-only offline/public-readiness boundaries remain in place.

Independently reran the exact three original attacks, including a second resource_metadata pointing to evil.example. Each returned False after exactly one mocked POST; no metadata request occurred. The focused suite also covers valid realm-free metadata and a valid escaped quoted realm containing misleading comma/metadata text, both still accepted.

Executed from `/home/director/worktrees/aislemarker-v4`:

| Command | Observed result |
| --- | --- |
| `/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node runtime/scripts/v4-release-bundle-oracle.ts --report docs/v4/evidence/T09-reference-worker.json --examples-only` | exit 0; 5 successful documented commands, 5 invalid examples rejected, 2 intercepted fake dispatches / 2 D1 ledger rows / 0 real requests |
| `PYTHONPATH=/home/director/worktrees/aislemarker-v4/src /home/director/aislemarker/.venv/bin/python -m pytest -q tests/test_package_plugin.py tests/test_v4_freeze.py` | exit 0; 31 passed (30 package + 1 freeze) |
| `/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node runtime/scripts/freeze-v4-client.ts --check` | exit 0; 55 files plus archive/discovery/instructions verified |

The regenerated replay report records exact source_revision `43ad9c1eedeab71da84b822c15dc4fbb23dcd865` and bundle `e0440a009a6893d50d2662032a689db6292032adc72f71fc8e7baea5e09ef68d`.

The replay reads each of the five actual generated Markdown JSON inputs, not handwritten lookalikes. It obtains actual OAuth/workspace state, substitutes only workspace/product references, current returned versions and request nonces, validates real compiled outputs using validateExchange, and observes persisted selected order in anonymous HTTP HTML. An explicitly recorded setup request prewarms the second documented query so the original example's one-new-call ceiling across two queries remains unchanged. Query terms, field choices, budgets and other documented semantics are not rewritten. Invalid source examples are sent through actual compiled MCP and return error with unchanged independent dispatch and D1 totals; because their input is intentionally invalid, their actual output schemas are parsed separately rather than feeding invalid input into validateExchange.

Separately inspected the persisted replay report: all five document hashes match current Markdown; each recorded input equals that document input modulo only the declared identifier/version substitutions; each actual output is success. Source example outputs are not substituted for actual outputs. This closes the generated-example-to-Worker evidence gap without claiming the static fixture response values are production facts.

The shared baseline helper retains validateExchange by default. The optional invalid-input output-only branch is used only by the new examples-only mode. The fixture's extra named documentation query maps to the second synthetic product; baseline TEST COMPILED queries retain their prior behavior. Therefore a full T08 failure/restart rerun was not justified. Its accepted report and production artifact remain unchanged; no full core/Worker suite was repeated. The focused replay compiles into temporary storage and executes the same production hash without replacing the stored production artifact.

Independent `git diff 7f15a69 --` checks confirmed unchanged submission/personal clients, v4 contract artifacts, freeze manifest, deterministic archive, T08 report, runtime/src and production artifact. Existing package/archive/source parity and independent freeze robustness evidence above remains reusable. No installed app IDs, client bytes or actual installed connection changed.

Final reviewed hashes:

| File | SHA-256 |
| --- | --- |
| scripts/package_plugin.py | 88ff784c30ddd2756170c44334ceeff23a50b3b9c455d14275029d764b517d62 |
| runtime/scripts/v4-release-bundle-oracle.ts | 671b7fb62f193485aaae617929f7b2e0cac9989b1762b619a4e505482c521db6 |
| docs/v4/evidence/T09-reference-worker.json | 696770bd7115269e6d3404a661599eea24c7f3cff220cc3b4cc73549e58b8941 |
| docs/v4/freeze/manifest.json (unchanged) | f0ac27612ee552958ab55ffd1f2043b033c46a5df10520a3dd934a94421c1d1d |
| dist/aislemarker-v4-development.zip (unchanged) | 22960ea87f450354b59baa52d93b5d478f07c0d828c961c13b49ee97484bf353 |

No blocking finding remains for T09's local initial client freeze candidate. Public endpoint availability, installed-host provenance, actual shopper interactions and external review remain unproven/separate. No live URLs, provider requests, merchant visits, installation or deployment were performed in this follow-up.
