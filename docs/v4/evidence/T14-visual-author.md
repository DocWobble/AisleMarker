# T14 visual renderer repair author report

## Root preview feedback and repair

The root desktop preview rejected the first renderer revision because product metadata still crowded the main row, ratings lacked the five-segment meter, navigation was absent, and secondary merchants were hidden in collapsed details. This follow-up keeps the primary row compact: title, primary image, available description, up to three short attributes, and a compact unverified-requirements summary. Product identities, references, source freshness, dates, signals, full attributes, reviews, match reasons, and other product facts are inside one collapsed “Product source & details” area. Long attributes and unverified requirements remain available there.

The first-offer rating now uses the existing five-cell `rating-meter`/`rating-fill` contract with numeric rating and review count. All secondary merchants appear in a compact visible offer strip with each merchant’s own price, currency and safely validated CTA, with source evidence in its own details panel. Search, Top Lists and About navigation and Privacy, Terms and Support footer links are present. The expired-page test still rejects all stale product/remote image evidence and allows only the fixed `/static/wordmark.svg` and `/static/horizon.svg` assets.

## Changed files

- `/home/director/worktrees/aislemarker-v4/runtime/src/worker/catalog-render.ts`
- `/home/director/worktrees/aislemarker-v4/runtime/test/catalog-render.test.ts`

## Verification

- RED: `cd runtime && /home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node ./node_modules/vitest/vitest.mjs run test/catalog-render.test.ts` — exit 1 on missing compact details semantic.
- GREEN: same focused command — exit 0; 7 tests passed.
- Core typecheck: `/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node ./node_modules/typescript/bin/tsc --noEmit -p tsconfig.core.json` from `runtime` — exit 0.
- Worker typecheck: `/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node ./node_modules/typescript/bin/tsc --noEmit -p tsconfig.worker.json` from `runtime` — exit 0.
- Freezecheck: `/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node scripts/freeze-v4-client.ts --check` from `runtime` — exit 0; verified 55 frozen files, archive, actual discovery and instructions.
- `git diff --check` — exit 0.

Root independent visual acceptance is pending after this repair. No browser preview, release bundle, deployment, provider call, or commit was performed by this author.

## Final bounded data/mobile repair (after root and independent Sol review)

Applied the second review batch in the same two renderer files. Compact specifications now use raw plain attribute pairs, truncate before escaping, and escape exactly once. The complete product description and canonical product review count are retained in the collapsed product details. A distinct safe primary-offer thumbnail is retained inside its offer details; only an exact URL match to the canonical product thumbnail is suppressed. Existing mobile product copy is visually clamped without removing underlying text. Scoped rating and mobile-text layout follow the established base stylesheet contract.

- RED: bundled Node 24 focused renderer command failed first on double-escaped compact facts and missing primary offer thumbnail; the prior root-feedback batch also had RED on the missing collapsed-details semantics.
- GREEN: `/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node ./node_modules/vitest/vitest.mjs run test/catalog-render.test.ts` from `runtime` — exit 0; 9 tests passed, including escaping, full-description and count retention, distinct-image retention, and exact same-image deduplication.
- Core TypeScript: bundled Node 24 `./node_modules/typescript/bin/tsc --noEmit -p tsconfig.core.json` from `runtime` — exit 0.
- Worker TypeScript: bundled Node 24 `./node_modules/typescript/bin/tsc --noEmit -p tsconfig.worker.json` from `runtime` — exit 0.
- Frozen-client check: bundled Node 24 `scripts/freeze-v4-client.ts --check` from `runtime` — exit 0; 55 frozen files, archive, actual discovery and instructions verified.
- `git diff --check` — exit 0.

Expired-page assertion still allows exactly `/static/wordmark.svg` and `/static/horizon.svg` and rejects stale catalog/remote images. Independent compiled visual review remains with root. No browser preview, deployment, provider call, or commit was performed by this author.
