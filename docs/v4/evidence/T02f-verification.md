# T02f independent verification

Verdict: **ACCEPT** provisional exporter candidate `2a9f961f7f8a21a1213b39f69a45aacebb4ad585`. Author Luna; independent resumed Sol verification lead. Prerequisites common37d441f, operationsc8056b8, toolsdcdcf76, exchange46aad13, examplesba1c5e8. Acceptance is reproducible offline contract export, not client freeze, deployment or full runtime/provider acceptance.

## Stage 1 — specification compliance

Reviewed exact task card, exporter, barrel, package/config diff, tests and generated inventory. Five input/output schemas use correct io modes and object output envelope, with all shared ten schemas, literal accepted examples, provisional discovery and semantic index: **23 artifacts** total. No provider/merchant enum, actual capability value, timestamp/nonced generation or path-dependent output introduced. Barrel only reexports accepted modules. Package diff adds only the two requested scripts; tsconfig adds only this exporter include. No v3 schema/artifact/plugin mutation or actual freeze occurs.

Independent artifact validation:

- Exporting into two temporary directories from different cwd values yields identical bytes for all23 files.
- Actual exported JSON Schema validates all **12/12** example input/output pairs via Python Draft202012Validator.
- Accepted runtime validateExchange accepts all **12/12** example pairs.
- Independent recursive metadata-set collection matches the semantic index exactly: **31 runtime rule IDs / 433 distinct description+file+pointer locations**. Every reported pointer resolves to the named actual rule and exact description. Exchange mapping equals all **7** accepted EXCHANGE_RULES exactly. Metadata does not replace runtime semantic authority.
- Input optional defaults/output required fields and nested uniqueness/conditional metadata match accepted schemas via focused tests. Provisional tools status is exactly `provisional_offline_not_deployed_not_frozen`; artifact contents contain neither local root nor temporary output paths.

## Stage 2 — quality/security

No blocking finding identified. CLI validates arguments before writes. Check branch only reads and compares exact bytes, and never creates the output directory. Import guard avoids running export as a library. Stable lexical ordering, JSON two-space formatting/newline and no environment/time-derived content make output reproducible. Rule pointers correctly escape slash/tilde and sort/dedupe locations. Generator imports accepted pure contracts; no provider dispatch/configuration or credentials are read.

Independent readonly/CLI probes passed:

- Successful check preserves every artifact hash and mtime.
- Stale tools.json fails without changing any bytes/mtime.
- Missing file fails without creating/replacing files.
- Missing output directory fails and remains nonexistent.
- Unknown flag, missing output-dir value, flag used as output-dir value, duplicate check and duplicate output-dir each fail (5 cases).
- Default-path check invoked from a temporary foreign cwd resolves tracked docs/v4/contracts correctly and leaves all hashes/mtimes unchanged.

Temporary directories were verifier-owned and removed with finally/context cleanup. No tracked output generation was performed by verifier.

## Commands/results

At candidate HEAD `2a9f961f7f8a21a1213b39f69a45aacebb4ad585`, worktree root:

- `sh scripts/runtime-npm.sh run test:contracts -- v4-export`: exit0; **1 file / 7 tests passed**.
- `sh scripts/runtime-npm.sh run contracts:typecheck`: successful, no diagnostics.
- `sh scripts/runtime-npm.sh run v4:contracts:check`: successful, no drift.
- `sh scripts/runtime-npm.sh run contracts:check`: successful, existing v3 drift unchanged.
- Independent Python temporary-output harness invoked existing Node24 exporter CLI, hashed contents/mtimes, validated arguments/read-only behavior/schema examples/pointers/provisional/path independence: wrapper exit0; expected CLI success exits0 and intended failure exits nonzero.
- Independent Python recursive rule-set comparison: exit0, **433/433 exact locations**.
- Independent Node24 runtime example/exchange rule check: exit0, **12 examples / 7 exchange rules**.
- `git diff --check 2a9f961^ 2a9f961`: exit0.

SHA-256:

- export-v4-contracts.ts: `96d88762b5adb05aab1e9bceac067295a1346c6bb9a9b15d1a2996c35e92889b`
- v4/index.ts: `33c033b64ada60997ad1d233bd3f6a94ef9232dcbb221a502ebe5c1e231a4f6e`
- v4-export.test.ts: `8346dbb9f421629ffc540c6a3eeed7426c9d50ad33173c06d0be29ec71f6c595`
- package.json: `27545994aa36b37fe9f74be2fd9a130f359a53dcb75a9f3dcf2f49b4934712c1`
- tsconfig.contracts.json: `cf21ffa5a00c3baf94312ed1ad17b8540ef91c58c23e4f4920b2f0d973a00d36`

Only this evidence report written in the worktree. No source/test/ledger/audit/default artifact writes, installs, provider/network calls or deployment. Full264 author test count is not claimed as independently rerun; accepted unaffected baseline was preserved and this bounded exporter suite plus integrated type/drift/schema/exchange checks were independently run.
