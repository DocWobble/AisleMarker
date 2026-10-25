# T02f author evidence

Status: GREEN observed; submitted for independent verification.

## RED

- Candidate HEAD at RED: `996acc3` (task assignment candidate: `9918be0`); prerequisites accepted per task card: common `37d441f`, operations `c8056b8`, tools `dcdcf76`, exchange `46aad13`, examples `ba1c5e8`.
- Added `runtime/contracts-tests/v4-export.test.ts` for explicit-directory inventory and schema parity, metadata/rule collection, determinism, read-only check behavior, stale/missing artifacts, strict CLI arguments, barrel exports, and requested package/typecheck entries.
- Command: `sh scripts/runtime-npm.sh run test:contracts -- v4-export` from the worktree root.
- Result: exit 1; Vitest ran 7 tests, 6 failed and 1 passed. The export invocations reported Node v24.19.0 `MODULE_NOT_FOUND` for `runtime/scripts/export-v4-contracts.ts`; barrel import also failed because `index.ts` was absent; package-script assertion observed the requested scripts were absent. The unknown-argument test passed only because the missing exporter exits nonzero.
- No exporter, barrel, package/config changes, or default/generated artifacts were created before RED. No network/install/provider activity or commits were performed.

## GREEN

- RED checkpoint `089066c` was coordinator-pushed. Implemented only the T02f barrel, exporter, tests, two package scripts, one contracts typecheck include, and provisional `docs/v4/contracts/` outputs.
- Focused command: `sh scripts/runtime-npm.sh run test:contracts -- v4-export` from the worktree root. Result: exit 0; 1 test file, 7 tests passed.
- Export command: `sh scripts/runtime-npm.sh run v4:contracts:export` from the worktree root. Result: exit 0; generated 23 deterministic files (10 operation schemas, 10 shared schemas, examples, tools, semantic rules).
- Default-path check from `/tmp`: `/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node /home/director/worktrees/aislemarker-v4/runtime/scripts/export-v4-contracts.ts --check`. Result: exit 0, confirming default output resolution does not depend on working directory.
- New check command: `sh scripts/runtime-npm.sh run v4:contracts:check`. Result: exit 0.
- Existing v3 drift command: `sh scripts/runtime-npm.sh run contracts:check`. Result: exit 0; legacy artifacts remained current.
- Full contract tests: `sh scripts/runtime-npm.sh run test:contracts`. Result: exit 0; 11 files, 264 tests passed.
- Full contracts typecheck: `sh scripts/runtime-npm.sh run contracts:typecheck`. Result: exit 0 with no diagnostics.
- `git diff --check` exited 0. Tests export/check only in owned temporary directories; the tracked provisional output directory was generated once by the explicit export command.
- During implementation, an initial exporter test run failed because repeated metadata IDs have distinct descriptions on different schemas; the semantic map now groups sorted descriptions with sorted, deduplicated file/pointer locations. A subsequent test run failed because the repeat-export assertion compared mtimes; it now compares bytes for repeated exports and checks unchanged bytes/mtimes only for `--check`. The final focused and full suites above pass.
- No version/engine/dependency/lockfile changes, provider/network calls, installs, credential use, deployment, plugin freeze, v3 source edits, or commits were performed.

## SHA-256

- `runtime/src/contracts/v4/index.ts`: `33c033b64ada60997ad1d233bd3f6a94ef9232dcbb221a502ebe5c1e231a4f6e`
- `runtime/scripts/export-v4-contracts.ts`: `96d88762b5adb05aab1e9bceac067295a1346c6bb9a9b15d1a2996c35e92889b`
- `runtime/contracts-tests/v4-export.test.ts`: `8346dbb9f421629ffc540c6a3eeed7426c9d50ad33173c06d0be29ec71f6c595`
- `runtime/package.json`: `27545994aa36b37fe9f74be2fd9a130f359a53dcb75a9f3dcf2f49b4934712c1`
- `runtime/tsconfig.contracts.json`: `cf21ffa5a00c3baf94312ed1ad17b8540ef91c58c23e4f4920b2f0d973a00d36`
- `docs/v4/contracts/edit_list.input.schema.json`: `1e3b377f5811f87931a425ba0384aeff8a0375d27fdeb54c2b9ce53ea699cf65`
- `docs/v4/contracts/edit_list.output.schema.json`: `7a34f26bdc102dddf1438b0c193d36994bb21d78f926af896ed5cc0418d767d2`
- `docs/v4/contracts/error.schema.json`: `9bd3da4ec7e4fcc9874f23052f49121113e15e7e3229ee20d1ac0d63be964c69`
- `docs/v4/contracts/examples.json`: `5a340d891ecf28259775f3311a37b7966b79bd86c75208f56185b87eaf2f38b7`
- `docs/v4/contracts/freshness.schema.json`: `02e6b45efa99cc4ac365c6506828be8140507b68f4d122f4c0203fbd0552af42`
- `docs/v4/contracts/get_list_state.input.schema.json`: `077c45874474c71aa53d6c9fe96cc3b2cf15a5dd0e14323b4e85fa265a11eaa5`
- `docs/v4/contracts/get_list_state.output.schema.json`: `27b1bcd4ede664d077246f99131c40209366e3ca7f5d6c51721816c30eca8303`
- `docs/v4/contracts/identity.schema.json`: `1bfd71afaf403a5b3b419fa9750e0193cc615ec3fadd45dade970630b1ae0f3d`
- `docs/v4/contracts/offer.schema.json`: `f6380958d4d6217201ec4930b5af6c3f9ea3e4a1c65c7f19ac24f9ade63a8ae1`
- `docs/v4/contracts/open_workspace.input.schema.json`: `b8ebc66d028a4ef52b4c0e28ac59ccc9ef62e56bd23366df0dabcee8903e1bd5`
- `docs/v4/contracts/open_workspace.output.schema.json`: `21c44708150f97b92a66f01f93780cf40f6e028526dc0cd5dd768adcc93d284f`
- `docs/v4/contracts/private-result-meta.schema.json`: `53e02eb6ab316cf72959a761533b2487ca4b4b546cfd693b941280b7fe694558`
- `docs/v4/contracts/product.schema.json`: `b74b47aab26ee190de449f6d55b098622dd4217d26a16fb5fc4b976d7101a882`
- `docs/v4/contracts/publication.schema.json`: `e2d8bbc03954edae56277b4ab292261b55b5fb5337b941fb994e66c510eb3c6e`
- `docs/v4/contracts/publish_list.input.schema.json`: `6d2a5c8f12c445b7c2c19e979063fc2cf6ea4aa76a30ef1e061c453e6f35e3f3`
- `docs/v4/contracts/publish_list.output.schema.json`: `b89802f336696a5230e65f238c268ea84c378ca061ef77ded8f399d3cf353695`
- `docs/v4/contracts/request-meta.schema.json`: `b3b0ede78aea929bcac20f79b2379fac7d49bb06addef7d9bff6cdeb31744f45`
- `docs/v4/contracts/search_products.input.schema.json`: `f6c0b2ecf65cc30aa1e2390f8c376a3c276c750dc784e8e2c55f977547c98ec5`
- `docs/v4/contracts/search_products.output.schema.json`: `7d3de0d831b90926a962843c2479458efd18f78e1923e8f5f0e9af3353c64388`
- `docs/v4/contracts/semantic-rules.json`: `1811948bbf9191c63970f34e3811f0993511798dd6680c2ec14e14f53dbf5fcf`
- `docs/v4/contracts/source.schema.json`: `5111f08f495258cb777fa3ca490f223bfda0925552a8e62fef77e025f0f3e220`
- `docs/v4/contracts/tools.json`: `329a0eeccc4fa582401af98af36c3c9e4b5edc051a4186e7fcb6b1dfa9a6df5e`
- `docs/v4/contracts/workspace.schema.json`: `4cfdeedd1ff721fa91574be059d5e19f717aa85f5a9bd34354b04d901a5a7a09`

Independent verification is pending; this evidence records author-observed results only.
