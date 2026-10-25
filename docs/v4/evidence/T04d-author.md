# T04d author evidence

Implementation candidate observed at HEAD `b09301c67fbe75769dce64a95fa46ce8a1ae629e`; `runtime/src/core/catalog-filter.ts` was untracked while these checks ran. The implementation remains submitted for independent review, with no acceptance claim.

## RED

The committed RED checkpoint was `dd0e6a2`. Ran:

```text
sh scripts/runtime-npm.sh run test:contracts -- catalog-filter
```

Vitest selected `contracts-tests/catalog-filter.test.ts` and failed before loading tests because `../src/core/catalog-filter.ts` was missing (24 tests were not run).

## GREEN candidate checks

| Command | Observed result |
| --- | --- |
| `sh scripts/runtime-npm.sh run test:contracts -- catalog-filter` | Passed: 1 test file, 27 tests. |
| `sh scripts/runtime-npm.sh run contracts:typecheck` | Passed. |
| `sh scripts/runtime-npm.sh run typecheck:worker` | Passed. |
| `sh scripts/runtime-npm.sh run typecheck:core` | Failed in the concurrent T04e test candidate: missing `../src/core/catalog-engine` in `test/catalog-engine.test.ts`, followed by six TS7006 implicit-`any` diagnostics in that same test file. No diagnostic named `catalog-filter.ts` or `catalog-filter.test.ts`. |

An intermediate `contracts:typecheck` run reported TS2339 for `facts` in the concurrent `contracts-tests/v4-offer-matches.test.ts`; the final rerun passed. The core typecheck failure is the known in-progress T04e missing-module dependency; its files were outside T04d ownership and were not changed. No provider/API calls were made. The focused contract test includes local-only fixtures and validates returned coverage rows with the V4 coverage schema.

## Independent review repair: safe optional-filter warning

Independent review of candidate `0808ad8` found that an optional constraint key such as `eligibility.snap` was interpolated into warning prose. V4 `text(1000)` treats the dotted suffix as URL-like, so the warning failed public safe-text validation. The key itself is still preserved as the structured coverage criterion.

RED command:

```text
sh scripts/runtime-npm.sh run test:contracts -- catalog-filter
```

Observed: 1 test failed, 27 passed (28 total). The failure was the new assertion that every returned warning passes `safeText(1000).safeParse`; the criterion `eligibility.snap` assertion passed.

The implementation now uses the fixed generic warning `Optional requested filter is unverified in returned data.` without interpolating a criterion key. GREEN checks after this repair:

| Command | Observed result |
| --- | --- |
| `sh scripts/runtime-npm.sh run test:contracts -- catalog-filter` | Passed: 1 test file, 28 tests. |
| `sh scripts/runtime-npm.sh run contracts:typecheck` | Passed. |
| `sh scripts/runtime-npm.sh run typecheck:worker` | Passed. |

No key schema or URL-safety rules changed. No provider/API calls or commits were made.
