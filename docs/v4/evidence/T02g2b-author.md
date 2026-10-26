# T02g2b author evidence

Candidate observed at HEAD `49c14de37aa087d33fa1bcd6b9333de31c87a9c4`. This is an implementation submission for independent review, not an acceptance claim. The committed RED checkpoint was `36b7abd` (test/schema integration references also included `291eff7`); I did not rerun RED before implementation.

## Exchange checks added

- Search responses now require globally unique offer references across returned products.
- Each non-error query match must name a returned product and only that product's offer references. Across all query matches, the union of referenced offers must exactly cover every returned public offer.
- State pages require unique offer references across products present on the page. For `evidence_current: true`, saved match references are checked against that product only when the product is present on the current page. Historical mappings and matches to products absent from the page remain unverified by that page.
- Added the semantic rule names `v4.exchange.search-offer-matches` and `v4.exchange.state-match-scope`.
- Added direct assertions for unqualified extra offers, cross-product duplicate offer references, foreign matched offer references, unmatched references, and state-page duplicate/foreign references. Existing membership and historical-state assertions remain intact.

## Validation

| Command | Observed result |
| --- | --- |
| `sh scripts/runtime-npm.sh run test:contracts -- v4-exchange` | Passed: 1 test file, 10 tests. |
| `sh scripts/runtime-npm.sh run contracts:typecheck` | Passed. |

No provider/API calls or commits were made. Only `runtime/src/contracts/v4/exchange.ts`, `runtime/contracts-tests/v4-exchange.test.ts`, and this evidence report were edited for this task.
