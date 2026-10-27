# T10b fictional retailer fixture author evidence

Implemented `retailerFixtureProvider(apiKey)` in `runtime/src/providers/retailer-fixture.ts` as an offline-only provider for the card's fictional `catalog-retailer.example.test` protocol. The registration has provider `fixture_retailer` version `1.0.0`, merchant `fixture_retailer_shop`, US/USD and DE/EUR, relevance sorting, one-hour freshness, a 20-record page bound, exact destination/image host policies, no affiliate requirement, and private key registration metadata.

The adapter preflights missing keys, delivery ZIP, unsupported country/currency, required constraints, unsupported sorting, invalid page and cursor combinations before requesting. A valid page issues one `context.request` catalog GET with a Bearer header. The optional category is joined to the query text in the `term` parameter, keeping the exact API policy query keys valid. It projects the documented `inventory.records` fields into native observation fields, validates SKU and GTIN through the accepted identity helper, preserves zero prices, maps unavailable or unknown money to null, bounds attributes, maps known stock/sponsorship states, sets observation times from `context.now()`, and enforces bounded page cursors. It does not use global fetch or construct affiliate links.

Verification performed:

- `sh scripts/runtime-npm.sh run test:worker -- retailer-adapter.test.ts` — exit 0; 1 file, 7 tests passed.
- `sh scripts/runtime-npm.sh run typecheck:worker` — exit 0.
- `sh scripts/runtime-npm.sh run v4:freeze:check` — exit 0; 55 frozen files, archive, actual discovery and instructions verified.

The exact-request assertion verifies the final URL also passes the accepted `approvedUrl` policy with only `term`, `country`, `currency`, and `page` query keys.

An independent card review identified two adapter conformance cases; regressions were first run red, then fixed. An omitted `next_page` now yields a null cursor and uses `total` only to decide whether exhaustion is proven, while malformed supplied cursors still fail. SKU validation now rejects any URI scheme and scheme-relative prefix before destination construction.

- Final `sh scripts/runtime-npm.sh run test:worker -- retailer-adapter.test.ts` — exit 0; 1 file, 8 tests passed.
- Final `sh scripts/runtime-npm.sh run typecheck:worker` — exit 0.
- Final `sh scripts/runtime-npm.sh run v4:freeze:check` — exit 0; 55 frozen files, archive, actual discovery and instructions verified.

The Worker adapter test covers exact request URL and authorization including category folded into `term`, US/USD and DE/EUR mapping, zero and unknown money, checksum GTIN and safe SKU, URI-scheme and scheme-relative SKU rejection, hostile/sparse field projection, pagination including unknown continuation, malformed payload and foreign-currency failures, zero-effect preflight rejection, approved unmonetized destination normalization, and no global-fetch use. No live retailer, provider, network, or paid request was used.
