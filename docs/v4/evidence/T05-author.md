# T05 SerpApi Amazon adapter author evidence

## Scope and implementation

Added `runtime/src/providers/serpapi-amazon.ts`, its focused local tests, and one explicit include in `runtime/vitest.core.config.ts`. No core engine, SDK, public contract/schema, or existing legacy SerpApi code was changed. No paid or live request was made.

The registration is `serpapi` v1.0.0 with the credential-free `amazon_us` merchant, US/USD, 24-hour TTL, 100-row page limit, and all five v4 sort values. It is enabled only for a trimmed, nonempty, bounded key without whitespace/control characters. The key and optional Associates tag remain in private closures/registration secrets, never in the descriptor.

Each adapter call performs at most one `context.request` GET to `https://serpapi.com/search.json`. It builds only the documented Amazon query parameters: engine/domain/language/US shipping, query plus optional category, explicit numeric page, optional user ZIP, mapped sort, supported `rh` refinements, and the configured key. Required malformed Prime/department semantics fail before transport. Optional malformed values do not create provider syntax. The adapter never follows pagination URLs; it extracts only a validated next numeric page marker. Missing pagination evidence does not claim exhaustion.

Response normalization reuses the existing pure `normalizeSearch`, preserving its envelope/status checks, ASIN and Amazon link/wrapped-link rules, first-100-row bound, drops and duplicate-ASIN sponsorship precedence. An explicit foreign Amazon domain or non-USD currency claim rejects the response. The adapter then maps to narrow native items only: ASIN, safe title/description/specs, numeric facts, explicit booleans, safe image, canonical unmonetized Amazon destination, and current source deadlines. Unknown booleans/availability remain unknown; department evidence appears only from an explicit numeric-string `department_id` field. Prime inference uses only the exact legacy delivery-offer phrase and adds the required qualifying attribute. No detail lookup, GTIN/MMV inference, title-derived department, or raw source payload is returned.

The image policy is a fixed `m.media-amazon.com` allowlist. Selected-item destination building validates the native ASIN and canonical original destination, then uses the existing pure direct-affiliate builder. Without a tag it returns the canonical unmonetized destination. Neither search nor link construction performs network work.

## RED and GREEN

The initial focused run produced **0 tests** because the imported adapter module did not yet exist. After implementation, the focused core run passed **7 / 7**:

```text
sh scripts/runtime-npm.sh run test:core -- serpapi-amazon
Test Files 1 passed (1)
Tests 7 passed (7)
```

The tests cover exact request parameters and all sort mappings, omitted ZIP, required Prime/department refinements, old/new parser parity for sponsored wrapper/deduplication/invalid ASIN/zero price and 100-row limit, positive/unknown grocery and badge values, exact Prime evidence qualification, unsupported currency/domain/error with one attempt, pagination-marker handling, pure affiliate-link building, and a local D1 registry/engine boundary that checks output redaction and no dispatch for unknown required capability.

An independent review then identified two adapter defects. A RED run with added cases produced **2 failed / 5 passed**: an optional `department_id` `contains` constraint emitted raw `n:` syntax, and conflicting USD/foreign claims were accepted because null-coalescing hid the foreign claim. The adapter now emits `n:` only for `department_id eq`, and checks every explicit supported domain/currency field (including top-level, search parameters, and returned rows) for foreign claims. The final focused run passed **7 / 7**.

The existing options suite passed **38 / 38**:

```text
sh scripts/runtime-npm.sh run test:worker -- options.test.ts
Test Files 1 passed (1)
Tests 38 passed (38)
```

## Type checks

- `sh scripts/runtime-npm.sh run contracts:typecheck` — passed.
- `sh scripts/runtime-npm.sh run typecheck:core` — passed.
- `sh scripts/runtime-npm.sh run typecheck:worker` — passed.

All three typechecks were rerun after the independent review repairs and passed.

Department membership still requires explicit returned `department_id` evidence. Sending the verified numeric department refinement or Prime facet is request assistance, not proof that any returned item satisfies it. Real SerpApi behavior and the US Prime facet remain unverified until the separately budgeted live gate.
