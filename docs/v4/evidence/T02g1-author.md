# T02g1 author evidence

## Scope completed

Updated only the assigned v4 contract files and regression test. Offers now require bounded, strict listing facts using the existing safe product-summary field schemas. Product summaries retain their existing field requirements and freshness rules. Product validation checks that each included offer thumbnail expires after its source retrieval and that product expiry does not exceed any included offer-fact thumbnail deadline.

Query outcomes now require an ordered match entry for every `product_ref`; each entry has distinct nonempty offer references. Saved search batches retain full query criteria, matches, and the `evidence_current` boolean, with unique query IDs and matched product references checked within each batch. Runtime-rule metadata describes cross-field/date semantics that JSON Schema cannot express directly.

The assigned regression file covers conflicting offer ratings, nullable/bounded/safe listing facts, standalone and product-level offer-thumbnail deadlines, ordered query/product mapping, duplicate and empty references, error outcomes, saved stale evidence, saved-query uniqueness, and generated JSON Schema required/strict constraints and empty/error bounds.

## Checks observed

- `sh scripts/runtime-npm.sh run test:contracts -- v4-offer-matches` — passed: 1 test file, 5 tests.
- `sh scripts/runtime-npm.sh run contracts:typecheck` — passed.
- `sh scripts/runtime-npm.sh run v4:contracts:export -- --output-dir /tmp/aislemarker-t02g1-schema` — generated current schemas to a temporary directory.
- Python `jsonschema` 4.10.3 `Draft202012Validator.check_schema` and outcome probes — passed. Empty error outcome and nonempty success mapping validated; error with nonempty matches, empty/nonempty mapping mismatches, and nonempty product refs with empty matches were rejected.
- `git diff --check` on the four assigned files — passed.

The initial RED run at checkpoint `b09301c` failed the positive per-offer facts, query matches, and state `query_matches` assertions against the prior contract. Independent review `G1a9b20b0` rejected two gaps. The rejection RED at checkpoint `96b4648` reproduced standalone offer thumbnail acceptance at the source retrieval time and the missing JSON Schema empty/error bounds. The focused GREEN run passed after the scoped refinements. JSON Schema now expresses zero/nonzero and error/empty bounds; exact equality and order across the `product_refs` and `matches` arrays remains runtime Zod validation with named metadata because standard JSON Schema cannot express that cross-array sequence relation.

## Handoff boundary

No legacy shared fixtures, exchange schemas, examples, catalog helpers, engine code, checked-in generated contract artifacts, or runtime/provider behavior were changed. Temporary schema output was written under `/tmp` for the independent Python validator probe and removed after the probe. Contract consumer updates and independent acceptance remain with the assigned follow-up/reviewer.
