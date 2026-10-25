# T02e author evidence

Status: RED observed; awaiting coordinator checkpoint before examples implementation.

## RED

- Candidate baseline at RED: `9b2ede2`; accepted/revalidated dependencies per coordinator: common `37d441f`, operations `c8056b8`.
- Added `runtime/contracts-tests/v4-examples.test.ts` for deterministic fixture labeling; one success/error pair per five operations; input/output schema validation; ordered zero-source total failure; page-one partial retention; ordered edit/publication selection; per-operation invalid inputs; fixture provenance; and absence of credentials/retailer destinations.
- Command: `sh scripts/runtime-npm.sh run test:contracts -- v4-examples` from the worktree root.
- Result: exit 1 before tests loaded; Vitest reported `Cannot find module '../src/contracts/v4/examples.ts'` imported by `contracts-tests/v4-examples.test.ts`.
- The examples source was not created before observing RED. No tools/exchange/v3 imports, provider/network calls, installs, generated files, other-source edits, or commits were performed.

Next: coordinator checkpoint of the RED test and evidence, then implement the exact T02e examples object.
