# T02c2 author verification

Candidate implements pure request/response validation in `exchange.ts`, parsing request defaults and output through the accepted operation contracts before checking cross-exchange facts. It does not import `tools.ts` or execute or persist operations.

## RED

Before `exchange.ts` existed, ran `sh scripts/runtime-npm.sh run test:contracts -- v4-exchange` from the worktree root. Vitest exited 1 because the test module could not resolve `../src/contracts/v4/exchange.ts`; it reported one failed suite and zero tests executed. This established the missing implementation, but did not execute behavioral assertions.

## GREEN

The synthetic contract suite covers the five operations, query correlation and order, query and product membership, status truth, success/error call ceilings, edit ordering/clear/version, publication snapshot and preview checks, batch-selection boundary, state pagination, unknown operation names, and malformed objects. It has 8 tests with the listed semantic cases.

Focused Node 24 command:

```text
sh scripts/runtime-npm.sh run test:contracts -- v4-exchange
```

Observed exit 0: one test file, 8 tests passed.

Scoped strict typecheck, run from `runtime/`:

```text
sh ../scripts/runtime-npm.sh exec -- tsc --noEmit --target ES2023 --module NodeNext --moduleResolution NodeNext --strict --skipLibCheck --allowImportingTsExtensions --types node src/contracts/v4/exchange.ts contracts-tests/v4-exchange.test.ts
```

Observed exit 0 with no diagnostics. `git diff --check` on the three assigned paths passed. No network, provider calls, dependency installation, or commit was performed. This is an author candidate for independent verification, not self-acceptance.
