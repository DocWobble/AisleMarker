# T04e policy repair: author evidence

Candidate HEAD observed: `c8bcc3c459fc522943d7c01dbb32abe54c9656f4`.

## RED observations

Before changing `catalog-engine.ts`, added four actual-D1 regressions to the focused engine suite and ran:

`sh scripts/runtime-npm.sh run test:core -- catalog-engine`

Observed 20 tests total, 16 passed and 4 failed:

- Tightening effective engine TTL from 60,000 ms to 1,000 ms after advancing the shared clock by 2,000 ms still returned the old cached product with its 60,000 ms expiry under a zero-call budget.
- A native record with invalid currency had no normalization coverage row, either on first fetch or on a subsequent page-cache read.
- When D1 failed the final operation update after a provider call and workspace CAS, the D1 error escaped instead of an `outcome_unknown` error carrying the charged per-request usage.
- At the 30-row coverage bound, no normalization omission row existed for the rejected native item, even though required constraint keys were present.

## Changes

`catalog-engine.ts` now includes the effective minimum of configured and descriptor TTLs in page-cache identity. Page records persist a rejected-normalization count, and source outcomes report fixed local coverage for rejected native records on fresh fetches and cache hits. Search now attaches a copy of per-request usage to global failures, maps post-CAS completion failures to `outcome_unknown`, and treats operation completion as best-effort so it cannot mask the original failure. Stored failed operations replay with zero current usage and `replayed: true`. Coverage is bounded only after provider, local-filter, normalization, and offer-limit rows are assembled; it first removes the exact synthetic provider query row, then the synthetic engine sort row if needed.

Added an actual-D1 maximum-coverage regression with 20 required signal constraints, category, ZIP, sort, budget, rating, review count, sponsorship, feature and excluded-term criteria, one invalid-currency native record, and 17 valid same-GTIN listings. It asserts the 30-row maximum, both omission rows, all 20 constraint rows, and retained category/delivery coverage.

## GREEN verification

- `sh scripts/runtime-npm.sh run test:core -- catalog-engine`: exit 0; 1 file, 20 tests passed.
- `sh scripts/runtime-npm.sh run typecheck:core`: exit 0.
- `git diff --check -- runtime/src/core/catalog-engine.ts runtime/test/catalog-engine.test.ts docs/v4/evidence/T04e-policy-repair-author.md`: exit 0.

No provider/API calls, dependency installs, commits, or changes outside the three assigned paths were made by this repair.
