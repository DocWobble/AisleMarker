# T11: Tidal Folio protocol (sealed evaluator choice)

Offline fictional API, independently chosen after reading only SDK/type/normalization/registry/contracts and the owner Scene C/B02 oracle. No existing concrete provider implementation or fixture was read before this choice. This exercise is internal agent integration, not an external engineer or installed ChatGPT visit. Base: `8fcf2ca`, accepted application `9029875`.

## Integrator card

Implement only `runtime/src/providers/challenge/tidal-folio.ts`, focused `runtime/contracts-tests/tidal-folio.test.ts`, and private import/configuration/registration branches in `runtime/src/providers/configured.ts`. The only permitted Worker change is adding optional `TIDAL_FOLIO_KEY?:string` to its Env interface. No other engine, SDK, schema, client, package, transport, publication, session, filtering, or public-interface changes. Stop and report an SDK defect if integration cannot fit this scope. No live requests/deployment. Do not inspect evaluator `expected.json`, baseline or oracle files. Do not change protocol/fixtures. Coordinator owns commits.

Factory export: `tidalFolioProvider(key:string):ProviderRegistration`. Provider ID `tidal-folio`, version `1`, TTL 420000 ms, maxPageSize 2; country US, currency USD; merchant IDs `tidal-quay` (label Tidal Quay) and `tidal-cove` (label Tidal Cove). Both affiliateRequired false, no images (deny-all policy). Native sorts only relevance. Only semantic capability `refillable: ['eq']`, boolean value. Register backend `tidal-folio` for this provider alone and `serpapi-tidal` for existing SerpApi registration plus this provider. Credentials remain server-only and supplied to registration secrets. Empty key makes search fail before dispatch; never publish credentials in descriptors.

## Exact network contract

Every requested page performs exactly one auth then one catalog request through context.request; no auth cache, retries, details, automatic extra pages or other network path. Both HTTPS API host `api.tidal-folio.example`, allowed paths `/v1/seal` and `/v1/folios`, no URL query keys. Both POST, Content-Type application/json, default JSON response format.

Auth operation `auth`: URL `https://api.tidal-folio.example/v1/seal`, body JSON exactly `{ "seal": KEY }`, no Authorization header. Status200 object exactly `{ "ticket": nonempty string <=200, "kind":"Folio" }`. Request catalog only after valid auth. Catalog operation `catalog`, URL `https://api.tidal-folio.example/v1/folios`, header `Authorization: Folio TICKET`. Body has exactly: `words` (query.query unchanged), `territory` "US", `money` "USD", `order` "folio", `take` 2, `after` (null for page1, received cursor for page2/3), `stalls` (context.merchants IDs mapped to quay/cove in context order), and `refill` (boolean required refillable eq constraint value, otherwise null). Optional refill preference remains unverified; never send it as a hard constraint. No additional native filters exist; standard price/rating/sponsorship filtering belongs to accepted shared engine. Unsupported country/currency fails; non-relevance sorts use shared local semantics, never claim native sort support.

Any non200 response fails this source/page; any malformed response fails, never becomes empty success. Transport errors propagate. Page1 requires null cursor; later page requires nonempty string <=120. A null continuation means exhausted true; nonnull continuation means exhausted false. Return it without rewriting. No automatic following. HTTP503,401 and malformed variants in fixtures are deliberate failures.

## Columnar response mapping

Fixtures: `runtime/scripts/fixtures/t11/auth.json`, `page-1.json`, `page-2.json`, `errors.json`. Column order in JSON `columns` is authoritative, may be permuted; each name must occur exactly once. Require exactly these 13 distinct names and each vector length13; reject wrong envelope/types or >2 vectors. `continuation` must be null or nonempty string <=120. Every row:

|Column|Wire and native mapping|
|---|---|
|folio|nonempty UTF-8 string <=60 bytes beginning `urn:tidal:folio/`; nativeId lowercase two-digit hex encoding of **all UTF-8 bytes**, no hash/truncation or URL identifier|
|stall|quay or cove, maps to tidal-quay/tidal-cove; must be in context.merchants|
|caption|string, title verbatim through normalizer (never derive identity)|
|cents|nonnegative safe integer; price cents/100|
|iso|literal USD -> currency USD|
|barcode|null or nonempty string; if nonnull identity.gtin unchanged, no model fallback|
|refill|Y,N,? -> signals.refillable true,false,null|
|stock|in,out,? -> available true,false,null|
|placement|paid,organic,? -> sponsored true,false,null|
|stars|null or finite number0..5 -> rating unchanged|
|votes|null or nonnegative safe integer -> reviewCount unchanged|
|leaf|ASCII `[a-z]{1,20}` destination query folio value|
|seal|ASCII `[A-Z]{1,8}` destination final path component|

Destination is exactly `https://{stall}.tidal-shop.example/leaf/{seal}?folio={leaf}`. Merchant policy: its exact host, pathPrefixes ['/leaf/'], queryKeys ['folio']; no other hosts/paths/query keys. No affiliate builder needed; unmonetized pure source destination publication. No thumbnails, reviews, description, model/manufacturer evidence or location claims. Set retrievedAt=context.now(), expiresAt=retrievedAt+420000. Unknown facts stay null; never infer stock/refill/sponsorship from title. Reject malformed row, invalid native vocabulary or unselected stall rather than laundering it. Invalid supplied GTIN is left for shared identity normalizer to reject.

## Bounded completion

Focused adapter conformance and worker typecheck only; reuse accepted T10 regressions. Independently observed mapping must cover reordered columns, both pages, every truth enum, auth failure, catalog503, malformed rows, invalid cursor, no extra outbound operations and pure publication. Evaluator independently compares frozen hashes, actual compiled OAuth/MCP/D1 upstream ledger, ordered public mixed-source snapshot, zero-call state/edit/publication/read, unknown capability reporting, aggregate budget across auth/catalog, source failure isolation and exact TTL expiry. Shared-engine defects stop T11; do not repair them inside this challenge.
