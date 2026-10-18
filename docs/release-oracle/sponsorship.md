# Sponsorship normalization oracle

This oracle adds five fixture-only Worker tests in `runtime/worker-tests/sponsorship-oracle.test.ts`. Its synthetic provider rows cover explicit `sponsored` true/false/null/missing, non-booleans (`"true"`, `"false"`, `0`), title text that conflicts with the explicit boolean, direct Amazon ASIN URLs, the documented `/sspa/click` wrapper paired with a canonical `link_clean`, contradictory redirect rows, and duplicate ASIN rows with contradictory booleans in both orders. The Miniflare Worker test config redirects outbound traffic to a local 599 response; the suite does not contact SerpApi or Amazon.

## Expected outcomes

- Six unique, structurally valid fixture records normalize: ASINs `B000000001`, `B000000002`, `B000000003`, `B000000004`, `B000000008`, and `B000000009`. The three non-boolean sponsorship records and two contradictory redirect records are rejected. Two valid direct links and the valid sponsored redirect remain usable.
- Default policy excludes only the two known-sponsored records (`B000000001` and `B000000009`): four products remain (`B000000002`, `B000000003`, `B000000004`, `B000000008`), with sponsorship coverage `{unknown_count: 2, excluded_count: 2}`.
- `unknown_sponsorship="exclude"` leaves the two explicit false records and reports `{unknown_count: 2, excluded_count: 4}`.
- `exclude_sponsored=false` includes all six valid normalized records. Explicit booleans stay intact; null and missing remain null with `Sponsorship status unverified`; explicit true carries `Sponsored listing`. A title containing “Sponsored” does not change an explicit false signal.
- Replaying the same cached provider response under the other policies returns those exact memberships with zero reservations or dispatches and one cache hit each; the fixture fetcher is called once total.
- Duplicate-ASIN policy: explicit true dominates regardless of order; otherwise known false dominates null or missing; all-unknown remains null. Only sponsorship status and its warning merge, while other fields stay from the first valid row. Titles never determine sponsorship.

## Observed local result

The targeted suite passed all 5 tests. It observed the six expected normalized rows, excluded non-boolean and contradictory redirect rows, preserved known and unknown status/warnings, and replayed alternate policies with zero added provider calls. Duplicate checks passed for true/false in both orders, true/null in both orders, false/null in both orders, and null/missing in both orders; the first row's title remained unchanged while only sponsorship status and warning merged.

Fixture adapters explicitly enable trusted synthetic session context. This isolates the sponsorship normalization assertions and does not establish deployed host authentication behavior.

Command (run with working directory `runtime`):

```sh
sh ../scripts/runtime-npm.sh exec -- vitest run --config vitest.worker.config.ts worker-tests/sponsorship-oracle.test.ts
```

Vitest reported `Test Files 1 passed (1)` and `Tests 5 passed (5)`.

## Runner path note

`scripts/runtime-npm.sh` forwards arguments to `npm --prefix <repo>/runtime` but does not change the current working directory. Calling `exec` from the repository root caused Vitest to resolve `vitest.worker.config.ts` and its include filter at the wrong paths. Running the same wrapper from `runtime/` with the command above resolved both paths and executed the targeted suite.
