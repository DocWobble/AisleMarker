# T12 Tidal Folio test layout author record

Moved `runtime/contracts-tests/tidal-folio.test.ts` to
`runtime/node-tests/tidal-folio.test.ts` without changing fixtures or test
coverage. Registered `node-tests/**/*.test.ts` in the existing Node Vitest
configuration and strict Bundler-mode core typecheck. The core typecheck now
includes Node ambient types for this Node test. Kept the NodeNext contract-only
typecheck configuration unchanged. Typed Vitest mocks directly and added
count assertions before non-null indexing required by `noUncheckedIndexedAccess`.

Before edits, `sh scripts/runtime-npm.sh run contracts:typecheck` exited 2 with
13 TypeScript errors: six in the Tidal Folio test and seven from NodeNext
resolving runtime core/configured imports. After edits, all requested checks
exited 0:

- `contracts:typecheck`
- `typecheck:core`
- `test:contracts -- tidal-folio` (1 file, 3 tests passed)
- `typecheck:worker`

No application, SDK, contract, schema, or compiler-mode changes were made. No
full suite, dependency installation, real provider request, deployment, commit,
or push was performed.
