# T02g1 author evidence

## Scope completed

Updated only the assigned v4 contract files and regression test. Offers now require bounded, strict listing facts using the existing safe product-summary field schemas. Product summaries retain their existing field requirements and freshness rules. Product validation checks that each included offer thumbnail expires after its source retrieval and that product expiry does not exceed any included offer-fact thumbnail deadline.

Query outcomes now require an ordered match entry for every `product_ref`; each entry has distinct nonempty offer references. Saved search batches retain full query criteria, matches, and the `evidence_current` boolean, with unique query IDs and matched product references checked within each batch. Runtime-rule metadata describes cross-field/date semantics that JSON Schema cannot express directly.

The assigned regression file covers conflicting offer ratings, nullable/bounded/safe listing facts, offer-thumbnail deadlines, ordered query/product mapping, duplicate and empty references, error outcomes, saved stale evidence, saved-query uniqueness, and generated JSON Schema required/strict constraints.

## Checks observed

- `sh scripts/runtime-npm.sh run test:contracts -- v4-offer-matches` — passed: 1 test file, 5 tests.
- `sh scripts/runtime-npm.sh run contracts:typecheck` — passed.

The initial RED run at checkpoint `b09301c` failed the positive per-offer facts, query matches, and state `query_matches` assertions against the prior contract. The focused GREEN run passed after the schema changes.

## Handoff boundary

No legacy shared fixtures, exchange/export schemas, examples, catalog helpers, engine code, generated contract artifacts, or runtime/provider behavior were changed or validated here. Their contract fixture/export updates and independent acceptance remain with the assigned follow-up/reviewer.
