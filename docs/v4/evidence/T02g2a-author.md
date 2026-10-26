# T02g2a author evidence

## Fixture and example changes

Updated only the assigned examples and contract-test files. Existing synthetic offer facts now copy their corresponding product-summary title, description, attributes, rating, review count, reviews, and thumbnail values. Existing price, dates, currency, identity, and provenance values were preserved. Query outcomes now map each query's ordered product refs to its fixture offer refs; zero/error outcomes use empty mappings. The saved-state example retains full criteria and each query mapping with `evidence_current: true`.

The existing twelve example calls and five invalid-input examples remain. The successful search example now has a strict title query that returns item one and a broad query that returns both items, using the existing fixture titles. Added assertions prove the strict mapping is a subset of the broad mapping, each saved query round-trips the original criteria/matches, and a separate `evidence_current: false` state copy remains valid as original dated history rather than a current eligibility claim. Added a contract test proving two offers retain different synthetic ratings independently.

Existing negative tests were kept and their related `matches` values were aligned where a mutation targets `product_refs`, so failures continue to exercise their original rule.

## Checks observed

- Pre-edit RED at checkpoint `3a8625e`: `sh scripts/runtime-npm.sh run test:contracts -- v4-common v4-operations v4-tools v4-examples v4-export` — 4 files failed, 1 passed; 12 failed tests, 59 passed (71 total). Failures reflected old fixtures missing required offer facts and query matches/state mappings, plus exchange validation rejecting four stale search/state examples.
- GREEN: the same focused command — 5 files passed, 72 tests passed.
- `sh scripts/runtime-npm.sh run contracts:typecheck` — passed.
- `git diff --check` on the assigned files — passed.

No generated schema/export artifacts were refreshed. The focused example exchange validation passed against the shared worktree state during the GREEN run; exchange implementation changes are outside this author scope and are not attributed here.
