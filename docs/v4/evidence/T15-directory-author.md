# Catalog directory helper author evidence

- Read the canonical `/home/director/AGENTS.md`, the AisleMarker audit history, and the a-team test-driven-development skill before editing.
- RED observed with Node 24 and the existing core Vitest config: `test/broker.test.ts` failed at import with `Cannot find module '../src/providers/catalog-directory'` (133 unrelated tests skipped by the name filter).
- GREEN focused regression after implementation and final assertions: 2 catalog-directory tests passed; 146 tests skipped by filter. These cases cover exact Amazon selector, disabled exclusion, empty registry, new merchant discovery, duplicate Amazon deduplication/market union, deterministic order/label, serialization exclusions, and input non-mutation.
- Full broker file: 15 passed. Core TypeScript check: `tsc --noEmit -p tsconfig.core.json` passed. The full broker run occurred before adding the final serialization-exclusion and non-mutation assertions; the focused final regression was rerun after those additions.
- Initial default-shell Node 20 invocation was unsuitable; the repo launcher selected Node 24. Initial sandbox run could not bind loopback (`listen EPERM`); the authorized project test runs succeeded with loopback access. No provider calls, network queries, commits, or deployment performed.
- Changed assigned files only: `runtime/src/providers/catalog-directory.ts` and `runtime/test/broker.test.ts`. Other dirty paths shown by git status were pre-existing/concurrent and untouched.
