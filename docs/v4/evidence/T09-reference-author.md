# T09 v4 command reference author evidence

Added a v4-specific generator that imports the executable v4 tool definitions, instructions, examples, input parser, and exchange validator. It verified the exact five advertised tool names, validated all **12** source calls with `validateExchange`, and confirmed all **5** source invalid inputs are rejected by `parseInput`. Each command page uses the first successful source example for that tool. The generated references contain full input schemas, validated synthetic request/response examples, output schemas, the verbatim v4 instructions, and the fixed v4 error catalog.

Generated references with the cached Node 24 runtime:

```text
/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node runtime/scripts/export-v4-command-reference.ts
```

Observed exit 0: **11 files generated in each of the submission and personal-plugin reference directories**.

Deterministic drift check:

```text
/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node runtime/scripts/export-v4-command-reference.ts --check
```

Observed exit 0: verified 11 files in both directories, with 12 valid calls and 5 rejected invalid inputs.

Contract and artifact checks:

```text
sh scripts/runtime-npm.sh run v4:contracts:check
```

Observed exit 0. Additional read-only checks confirmed byte-identical indexes and command files across both directories, verbatim v4 instruction inclusion, valid JSON for all 10 generated output schemas, and absence of `marketplace`, `prime_only`, `expected_revision`, `create_new`, SerpApi, or Creators text in the generated command references.

No full suites, provider calls, installs, deployments, or package/client edits were performed. The v3 exporter and existing `options.md` files were not changed.

## Coordinator dependency verification

Coordinator independently read the full generator and ran its --check:22files matched,12calls validated,5negative examples rejected. Re-ran v4:contracts:check successfully. Accepted generator dependency for initial client snapshot; parent independent review remains pending. Removed both obsolete provider-specific options.md files separately after verifying the new skill points to generated generic command references.
