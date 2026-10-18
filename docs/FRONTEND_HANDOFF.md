# Current frontend integration contract

The binding visual contracts are `ui-contracts/{desktop-home,desktop-results,mobile-home,mobile-results}.jpg`. The implementation uses Jinja templates and same-origin CSS/JavaScript/SVG/font assets. See `FRONTEND_ALPHA.md` for deployed scope and `DEPLOYMENT.md` for the remote backend connection.

## Browser transaction

1. Submit JSON to same-origin `POST /api/search`, using `ProductSearchRequest` without the MCP `request` wrapper.
2. Disable submission while pending. Render 422 field errors, 429 Retry-After, network errors and explicit unavailable responses. Never retry automatically.
3. Validate `results_url` against the expected origin and `/amzn/{12 URL-safe characters}` path, then navigate to it.
4. `GET /amzn/{id}` loads stored search metadata and fresh cached product records. Reloading never searches the provider.
5. Only a deliberate visitor action follows a supplied Amazon anchor. Send a nonblocking `POST /api/events` beacon with `search_id` and `asin`; navigation is independent of telemetry.

The public frontend alpha currently returns 503 for its disconnected dynamic routes. The local Python backend implements the database-backed transaction above. These are separate observed states; no public search success is claimed.

## Request and response

Source of truth: `schemas.py`. Current generated schemas and illustrative, visibly labeled examples are under `frontend-contracts/`.

ProductSearchRequest: query (2–160 trimmed characters), marketplace (US), optional category and positive budget_max, required_features/preferred_features/excluded_terms arrays, max_results (1–10). Optional blanks should be omitted or null. Unknown fields, URLs and control characters are rejected. The website sends arrays and numeric budgets, not raw comma-separated strings or numeric strings.

SearchResponse: search_id, title, results_url, status, result_count, searched_at, products, message, data_mode. Findings include rank, asin, name, match_reason, unverified_requirements, description, numeric price, currency, rating, review_count, attributes and source_data. Unknown values remain null/absent. Numeric prices now participate in budget filtering.

Status values include success, empty_results, provider_unavailable, quota_exhausted, throttled, invalid_input and legacy permissions_unverified. Business outcomes can be HTTP 200 with a saved permalink. HTTP success alone does not establish catalog success. Validation errors use 422 with FastAPI detail entries; rate limiting uses 429 and Retry-After. Unknown saved IDs produce 404.

## Results page projection

`SearchService.page(record)` returns record, parameters, items, expired, fixture and message. The renderer also adds settings; never serialize the complete settings object or ORM record into the browser.

Each item supplies rank, asin, title, description, attributes, reason, unverified, nullable price/rating/review_count/image_url/link, currency, source_data, source and retrieved_at. Use these fields without client-side link construction or extra detail calls. source_data is the credential-redacted original selected product record, displayed in an expandable details section; it is not the full provider response envelope.

Desktop is a table-like ordered list; mobile is ordered cards. Rating cells have fractional fills in tenths and an accessible numeric label. Missing prices/ratings/images are explicit unavailable states. Price sort uses present numeric prices, including zero, and keeps unavailable prices last. Relevance restores the stored rank. Newest remains disabled until product release dates are present. The retained stored rank is not renumbered during visual sorting.

Expired content does not claim current details. Fixture data is local/test only and visibly labeled. When link is available, use the supplied direct anchor with its attribution parameters, rel=sponsored and event data attributes. No Amazon redirects, prefetch, automatic visits or simulated clicks occur.

## Homepage and navigation

Four fixed category panels contain up to ten qualifying real, trailing-30-day search counts. The closed trend vocabulary avoids publishing arbitrary visitor queries. Mobile shows three entries and an expansion control for additional entries. Empty panels do not contain invented traffic. Example searches only fill and focus the search input; the visitor submits deliberately.

Policy/support/about routes are server rendered. Pre-affiliate mode does not claim Associates membership. If a real tag is configured later, the footer conditionally displays the Associate statement. Existing link builders still require a tag; frontend code never fabricates one.

## Operator override: rich product data

The operator explicitly removed blanket withholding of prices, ratings, review counts, images, descriptions and specifications. Retain useful information from each catalog call; do not buy extra calls just to populate presentation. Legacy content-verification flags do not suppress fields.

The plugin is a separate output rail. Rich product findings are allowed, but direct Amazon links are not: URLs are removed recursively from plugin data, while AisleMarker permalinks remain allowed. Provider credentials and raw response envelopes stay private.

## Controls and assets

Keep same-origin scripts/styles/fonts under the current CSP; authorized Amazon image hosts are listed explicitly. Render source text with escaped template expressions or textContent. Keep body limits, validation, request accounting and explicit live-provider controls. No standalone results JSON endpoint, third-party webhook destination or affiliate-link cache API has been invented; the frontend consumes the existing Python projection.
