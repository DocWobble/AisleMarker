# T02e author evidence

Status: GREEN observed; submitted for independent verification.

## RED

- Candidate baseline at RED: `9b2ede2`; accepted/revalidated dependencies per coordinator: common `37d441f`, operations `c8056b8`.
- Added `runtime/contracts-tests/v4-examples.test.ts` for deterministic fixture labeling; one success/error pair per five operations; input/output schema validation; ordered zero-source total failure; page-one partial retention; ordered edit/publication selection; per-operation invalid inputs; fixture provenance; and absence of credentials/retailer destinations.
- Command: `sh scripts/runtime-npm.sh run test:contracts -- v4-examples` from the worktree root.
- Result: exit 1 before tests loaded; Vitest reported `Cannot find module '../src/contracts/v4/examples.ts'` imported by `contracts-tests/v4-examples.test.ts`.
- The examples source was not created before observing RED. The examples module itself does not import tools or exchange. No v3 imports, provider/network calls, installs, generated files, other-source edits, or commits were performed.

## GREEN

- RED checkpoint was coordinator-pushed at `b408ca6`; implementation resumed without rerunning the missing-module check.
- Added `runtime/src/contracts/v4/examples.ts` within the T02e writable scope. The `examples` export contains five success/error pairs, one structured zero-source total-failure search, one partial page-one-retention search, and five explicitly invalid requests. All examples are fixture-only with fixed source/deadline timestamps and no merchant destinations.
- Focused command: `sh scripts/runtime-npm.sh run test:contracts -- v4-examples` from the worktree root.
- Result: exit 0; 1 test file, 7 tests passed.
- Contract typecheck command: `sh scripts/runtime-npm.sh run contracts:typecheck` from the worktree root.
- Result: exit 0 with no diagnostics.
- During test authoring, an initial attempt exited 1 at Vitest transform because a TypeScript fixture type omitted a closing `>`; corrected the test type and reran. The final RED observation recorded above was the expected missing-module failure.
- The examples module itself does not import tools or exchange. No v3 imports, provider/network calls, installs, deployment, generated files, changes outside T02e scope, or commits were performed.

## Source/test SHA-256

- `runtime/src/contracts/v4/examples.ts`: `a0d142121973523f644f082b9f13c5c5386f4f2502c47bb6f74fd3b74d398b12`
- `runtime/contracts-tests/v4-examples.test.ts`: `9ec170a36c53dd8d25c5cbe20344cc16f157d2a22f70483b0223957e027e05f6`

## Exchange-validation repair after review

- Sol rejected candidate `a3aa2c9` because the successful publication returned draft version 2 although its request expected version 2; accepted exchange rule requires a one-step increment.
- Exchange validator test RED: after exchange `46aad13` was accepted, imported only `validateExchange` in `v4-examples.test.ts` and checked all 12 call pairs. `sh scripts/runtime-npm.sh run test:contracts -- v4-examples` exited 1 with 7 tests passed, 1 failed; the sole failure was `publish_list: invalid_exchange`.
- Changed only the successful publication fixture workspace draft_version from 2 to 3 and added a direct assertion that expected version 2 returns version 3. The examples module remains a pure literal fixture module and does not import exchange.
- Repair GREEN: the focused command exited 0; 1 test file, 8 tests passed. `sh scripts/runtime-npm.sh run contracts:typecheck` exited 0 with no diagnostics. `git diff --check` exited 0.
- No commits, provider/network calls, installs, deployment, v3 edits, or changes outside the three T02e-owned files were performed.

Independent re-verification is pending; this evidence records author-observed results only.
