# T02b author evidence

Status: JSON Schema parity repair GREEN observed; submitted for independent verification.

## RED

- RED checkpoint: coordinator-pushed commit `0dfddde`; resumed candidate was `1ab05b0`.
- Added `runtime/contracts-tests/v4-operations.test.ts` importing the absent v4 operations module and asserting the five operation names.
- Command: `sh scripts/runtime-npm.sh run test:contracts -- v4-operations` from the worktree root.
- Result: exit 1; Vitest reported one failed suite, zero tests, `Cannot find module '../src/contracts/v4/operations.ts'` imported from `contracts-tests/v4-operations.test.ts`.
- The behavior tests were then expanded before implementation; the initial missing-module failure was not rerun.

## JSON Schema parity repair RED

- Added an exported-schema assertion test for scalar-array uniqueness and standard conditional/union structure before changing `runtime/src/contracts/v4/operations.ts`.
- Command: `sh scripts/runtime-npm.sh run test:contracts -- v4-operations` from the worktree root.
- Result: exit 1; 1 test file, 13 passed and 1 failed. The first assertion observed `merchant_filter.uniqueItems` as undefined instead of true.
- No source schema changes had been made at this RED checkpoint.

## GREEN

- Added `runtime/src/contracts/v4/operations.ts` and expanded `runtime/contracts-tests/v4-operations.test.ts` within the T02b writable scope.
- Focused command: `sh scripts/runtime-npm.sh run test:contracts -- v4-operations` from the worktree root.
- Result: exit 0; Vitest reported 1 test file and 13 tests passed.
- Typecheck command: `sh scripts/runtime-npm.sh run contracts:typecheck` from the worktree root.
- Result: exit 0 with no diagnostics.
- Covered query/input bounds and defaults, neutral identifiers, duplicate/ZIP policy, source and query status/page/error invariants, partial-page product retention, zero-source structured errors, batch expiry and correlation rules, five-operation contracts, and exported runtime-rule metadata with runtime rejection cases.
- No provider/network calls, package installs, deployment, v3 edits, or commits were performed.

Independent verification is pending; this evidence records author-observed results only.

## JSON Schema parity repair GREEN

- The new exported-schema test first failed on missing `merchant_filter.uniqueItems` (recorded above). After implementation, an intermediate focused run failed because the test expected `sourceOutcome` properties at the schema root; the discriminated union correctly exports four `oneOf` branches. The test was corrected to inspect each branch.
- Focused command after repair: `sh scripts/runtime-npm.sh run test:contracts -- v4-operations` from the worktree root.
- Result: exit 0; 1 test file, 14 tests passed.
- Contracts typecheck command: `sh scripts/runtime-npm.sh run contracts:typecheck` from the worktree root.
- Result: exit 0 with no diagnostics.
- Exported schemas were validated independently with Python `jsonschema.Draft202012Validator`: 14 accepted/rejected cases, zero mismatches. Cases covered omitted query defaults, unique merchant values, US/non-US ZIP, source success page bounds, duplicate selection refs, create/rotate selector semantics, zero-source query error and zero-page success rejection, and structured empty/null expiry behavior. Input schemas used Zod `io: 'input'` and result schemas used `io: 'output'`.
- The first Python probe used Zod's default output mode for query/open input schemas and reported two mismatches because defaulted fields appeared required; rerunning with the correct input mode produced the 14-case zero-mismatch result. No dependency or repository file was added for this check.
- Exported JSON Schema now carries scalar-array `uniqueItems`, query ZIP conditional, source status/page/error `oneOf` branches, workspace action/selector `oneOf` branches, query outcome status/zero-result conditionals, and structured search status/expiry conditionals. Cross-value arithmetic, page maxima, keyed-object uniqueness, and earliest-expiry equality remain named runtime rules.
- No providers/network calls, package installs, deployment, v3 edits, or commits were performed.

Independent verification is pending; this evidence records author-observed results only.
