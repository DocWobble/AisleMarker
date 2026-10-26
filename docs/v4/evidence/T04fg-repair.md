# T04f/T04g bounded repair: author evidence

Base candidate observed: `0d36234a122399e509a79463c280e918e4afe526`.

## RED regressions

Added three actual-D1 local-workspace regressions and two actual-D1 V4 access regressions, then ran the focused suites before source changes.

- `sh scripts/runtime-npm.sh run test:core -- local-workspace`: 1 file, 14 tests; 11 passed and 3 failed. Mixed-case pagination returned an empty second page for `product_B_0001`; the saved query match disappeared after its product was removed; a destination builder changed the admitted policy and publication succeeded instead of failing closed.
- `sh scripts/runtime-npm.sh run test:worker -- v4-access`: 1 file, 12 tests; 10 passed and 2 failed. Both selector/capability recovery and newly created V4 metadata returned at the exact admission expiry after injected asynchronous HMAC work advanced the clock.

## Changes

- Local workspace pagination now uses codepoint key ordering consistently for product, batch, and mixed-entity sorting and cursor comparison. Publication SQL explicitly uses SQLite `BINARY` collation for both cursor predicate and ordering.
- Batch query matches preserve their original product and offer refs as dated history. Missing current products/offers only set `evidence_current: false`; the currently live `product_refs` projection remains filtered.
- Destination builders receive JSON-isolated copies of the admitted merchant and normalized observation. Destination approval still uses the untouched admitted merchant policy.
- V4 access resolution checks the current clock immediately before every V4 admission/private-metadata return after async work. The guard is scope-gated, preserving legacy-default behavior.

## GREEN verification

- `sh scripts/runtime-npm.sh run test:core -- local-workspace`: exit 0; 1 file, 14 tests passed.
- `sh scripts/runtime-npm.sh run test:worker -- v4-access`: exit 0; 1 file, 12 tests passed.
- `sh scripts/runtime-npm.sh run typecheck:core`: exit 0.
- `sh scripts/runtime-npm.sh run typecheck:worker`: exit 0.
- Scoped `git diff --check` for the four implementation/test files and this report: exit 0.

No external or paid calls, commits, or edits outside the four assigned source/test files and this report were made.
