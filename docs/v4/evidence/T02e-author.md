# T02e author evidence

Status: GREEN observed; submitted for independent verification.

## RED

- Candidate baseline at RED: `9b2ede2`; accepted/revalidated dependencies per coordinator: common `37d441f`, operations `c8056b8`.
- Added `runtime/contracts-tests/v4-examples.test.ts` for deterministic fixture labeling; one success/error pair per five operations; input/output schema validation; ordered zero-source total failure; page-one partial retention; ordered edit/publication selection; per-operation invalid inputs; fixture provenance; and absence of credentials/retailer destinations.
- Command: `sh scripts/runtime-npm.sh run test:contracts -- v4-examples` from the worktree root.
- Result: exit 1 before tests loaded; Vitest reported `Cannot find module '../src/contracts/v4/examples.ts'` imported by `contracts-tests/v4-examples.test.ts`.
- The examples source was not created before observing RED. No tools/exchange/v3 imports, provider/network calls, installs, generated files, other-source edits, or commits were performed.

## GREEN

- RED checkpoint was coordinator-pushed at `b408ca6`; implementation resumed without rerunning the missing-module check.
- Added `runtime/src/contracts/v4/examples.ts` within the T02e writable scope. The `examples` export contains five success/error pairs, one structured zero-source total-failure search, one partial page-one-retention search, and five explicitly invalid requests. All examples are fixture-only with fixed source/deadline timestamps and no merchant destinations.
- Focused command: `sh scripts/runtime-npm.sh run test:contracts -- v4-examples` from the worktree root.
- Result: exit 0; 1 test file, 7 tests passed.
- Contract typecheck command: `sh scripts/runtime-npm.sh run contracts:typecheck` from the worktree root.
- Result: exit 0 with no diagnostics.
- During test authoring, an initial attempt exited 1 at Vitest transform because a TypeScript fixture type omitted a closing `>`; corrected the test type and reran. The final RED observation recorded above was the expected missing-module failure.
- No tools/exchange/v3 imports, provider/network calls, installs, deployment, generated files, changes outside T02e scope, or commits were performed.

## Source/test SHA-256

- `runtime/src/contracts/v4/examples.ts`: `dd876b0907987580d856d575ebe3975c7a9d4b0b87fee2bf3fd3ee386d800356`
- `runtime/contracts-tests/v4-examples.test.ts`: `508adcc60a2a073fddf92b96edbee012bb6111fa6fe95fce41b349ac3fcc008e`

Independent verification is pending; this evidence records author-observed results only.
