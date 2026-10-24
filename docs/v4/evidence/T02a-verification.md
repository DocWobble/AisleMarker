# T02a independent neutral-common contract verification

Initial verdict: **REJECT** submitted candidate `e3f2e06ca09ec4a71433930e5c8fce262e913740` for exported-schema parity. Current independent verdict: **ACCEPT** repaired candidate `5c686a6922fd0ee1e53e1d1a93bbe76bb30b5990` for T02a. T02b remains a separate implementation gate.

## Independent re-review of `5c686a6`

The repair retains runtime validation and makes the URL exclusion an exported standard regex with explicit case classes. Direct pinned Node 24 probes found both runtime parsing and every exported text pattern reject `homedepot.com/p/123456`, `shop.example.org?item=123`, mixed-case `HTtP://shop.example.org/item/42` and mixed-case `WwW.HoMeDePoT.CoM/p/123456`; both accept ordinary `TEST neutral product`. Identity now exports three `oneOf` basis branches; GTIN basis requires a string GTIN, and manufacturer/model/variant basis requires its exact facts. The earlier runtime-only branch omission is closed.

Interval, source, freshness, product, publication, thumbnail, workspace, accounting and local-accounting exports now carry stable `x-aislemarker-runtime-rules` IDs with descriptions; direct export inspection confirmed their presence. They explicitly describe relational checks that JSON Schema cannot enforce, while Zod remains the server authority. The focused suite tests representative invalid fixtures against those Zod rules. This is transparent about the remaining JSON Schema limits and closes the silent-omission finding.

Independent `sh scripts/runtime-npm.sh run test:contracts -- v4-common` exited 0 with 21/21 tests in one file. Full `sh scripts/runtime-npm.sh run contracts:typecheck` exited 0 with no diagnostics; the concurrent URL-helper source happened to be present, but this result does not accept it. `git diff --check 5c686a6^ 5c686a6` exited 0. Candidate changes only the v4 common source, focused tests and author evidence; no v3 source changed. SHA-256: common source `a37cde21fe7609717dc28f71471821558da1c3a3d461757de700d40659d9c544`; focused tests `1da5e42f77bea8b829d9427df9446fea1880138544cd3d51f0227f59ae5f568b`. No new blocker was observed in this bounded re-review.

- Author: Luna (see `T02a-author.md`). Independent verifier: `sol_verifier` (`gpt-6-sol`). Accepted prerequisites: T00 `25201ae`, T01 design `57f8d1a`, acceptance `1036e20`.
- Candidate changes only `runtime/src/contracts/v4/common.ts`, `runtime/contracts-tests/v4-common.test.ts` and the T02a author report. No v3 source, dependency, generated file or runtime route changed. `git diff --check e3f2e06^ e3f2e06` exited 0. Source SHA-256 `f75e392a26e57fdd0f8bd5431918342c0dc4fdf6181dab349eeb894b07856d45`; focused test SHA-256 `4b954828a883e3a5ad060d0d1b600cdaf8da15da363179f560f728f73e454419`.
- Independent commands: `sh scripts/runtime-npm.sh run test:contracts -- v4-common` exited 0 (1 file, 16 tests); `sh scripts/runtime-npm.sh run contracts:typecheck` exited 0 with no diagnostics. This typecheck also passed with concurrent T03a files present; it does not accept those files.

## Stage 1 — specification compliance

Runtime Zod parsing covers the card's five-field version isolation, arbitrary provider/merchant IDs and EUR offer, strict unknown-field/destination rejection, generic bare-merchant URL exclusion in title/signal/native ID/fault message/workspace label, source and field intervals, required freshness, offer uniqueness, product deadline containment, publication host and expiry, and collection bounds. The focused tests exercise these boundaries. The v4 file imports neutral legacy primitives but does not edit or re-export legacy product/publication/version. No separate runtime-parser blocker was found in the bounded review.

## Stage 2 — exported schema mismatch

The T02a card requires JSON Schema export without silently dropping refinements; the accepted v4 plan calls for complete executable public schemas. The tests at `v4-common.test.ts:260-263` only assert that `z.toJSONSchema(schema)` returns a truthy value. Zod omits the `.refine` predicates from the output. A direct pinned Node 24 probe showed:

- `text(500).safeParse('homedepot.com/p/123456')` rejects, while the exported text JSON Schema contains only min/max, nonwhitespace and control-character patterns. The same string passes all exported patterns; the bare-domain URL exclusion is absent.
- `identity.safeParse` rejects `basis:'gtin'` with `gtin:null`, but its exported JSON Schema has only object properties/required keys and no top-level basis-dependent condition.
- `interval.safeParse` rejects an expiry before retrieval, but its exported JSON Schema contains only independently formatted timestamp properties, not the ordering/24-hour rule. Product source/freshness/thumbnail deadline and uniqueness refinements are likewise runtime-only.

This is schema drift, even though server-side Zod parsing currently rejects those examples. A client or reviewer using the exported schema would be told those invalid values are allowed. Fix by making representable constraints explicit in the exported JSON Schema and by identifying relational constraints that cannot be expressed there as enforced runtime-only rules in machine-readable metadata/contract descriptions, with tests that detect and document every such gap. At minimum, the URL-like text exclusion must not disappear silently from the exported public schema. Do not claim `z.toJSONSchema` success alone proves parity.

No provider calls, deployment, merchant visit or author-source edit was made by the verifier.
