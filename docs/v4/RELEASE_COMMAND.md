# One-command runtime and client release

From a clean, committed checkout of `feat/provider-neutral-v4`, with the existing Python environment, Node24/runtime dependencies, GitHub authentication and Codex Cloudflare connection available:

```sh
/home/director/aislemarker/.venv/bin/python scripts/release_v4.py --apply
```

`--apply` builds the website assets/privacy, compiles the Worker, runs the core/Worker tests, types, frozen-client check and compiled-Worker oracle, and builds the development client ZIP. It refuses registry downloads. It uploads the exact tested Worker through the existing Cloudflare connector, verifies module/version/settings/data preservation, then commits and pushes only generated artifacts, checkpoint, receipt and release state. It never commits source work for an agent. Agents must finish and commit their source first.

For offline build/test/package only:

```sh
/home/director/aislemarker/.venv/bin/python scripts/release_v4.py --check
```

`--check` is the default. It does not authenticate, deploy, push, install a client or submit for public review. Its generated files are retained for inspection. Commit reviewed generated source/assets and receipts before a subsequent invocation if they make the worktree dirty; do not reset or erase unrelated work to satisfy the clean-tree guard. Outputs are under `dist/runtime/pipeline/<source-HEAD>/` and `docs/v4/evidence/pipeline-<source-HEAD>-compiled.json`.

## Extension schema for contributing agents

The script docstring and `deploy/runtime/release-pipeline.json` define schema_version1. The exact targets are `worker` and `client`, in that order. Arbitrary commands and unknown fields/targets are rejected.

- Backend adapters register through `runtime/src/providers/configured.ts` and the SDK. Registry descriptors automatically populate first-contact help; no client patch for a new provider.
- Website assets use the existing source templates/static files and generated map/privacy overlay. Include new source files in the normal imports and static tree.
- The five MCP command names, schemas, base instructions and portable client are frozen. A change to that surface needs explicit review and a revised contract/freeze; the script will reject drift.
- Database migrations are never run automatically. SQL changes require a separately reviewed migration and explicit update of the migration hash baseline after its deployment is verified.
- A genuinely new release target requires updating `validate_pipeline_config`, `build_commands` and `allowed_generated_paths` together, with tests covering failure before any external mutation. No arbitrary executable strings in JSON.

## Interrupted or failed releases

Inspect the sanitized receipt before retrying. An unresolved upload cannot issue another PUT merely because one snapshot still shows the old module. Recovery accepts an already-active desired artifact only when prior source/module/ledger/publication/binding/version/secret-name evidence matches; failed verification requires explicit reconciliation. Receipts retain evidence and the script performs no automatic rollback or data rewrite. A Git push failure after a successful upload is a synchronization failure, not proof the deployment failed; inspect the receipt and local commit first.

Production caps, resource bindings, existing secret bindings, saved publications and original source deadlines are preserved. The client output is a development artifact mirrored to private GitHub. Genuine ChatGPT behavior, final edited video/permanent reviewer URL, public package checks and portal/legal attestations remain separate release gates. The permanent reviewer URL is still the final public packaging step.
