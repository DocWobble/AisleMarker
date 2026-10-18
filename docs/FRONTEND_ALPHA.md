# AisleMarker frontend alpha

Current project status: [RELEASE_READINESS.md](RELEASE_READINESS.md). Operator approved the visual result on 2026-10-16.

Public URL: https://aislemarker.xyz
Cloudflare account: 09b4c01af10eee5fbece1093672824c3
Zone: 4982a5f3b16618847fbf7f24eb01ec51
Worker: aislemarker-alpha
Current Worker version: cc51ee61-7300-4ec3-920c-50fe05ae7a88
Current deployment: f1bd98ee-2bec-4fc5-a8be-08178c4d72ac

## Binding visual contract

The four original operator mockups are preserved under ui-contracts/: desktop-home.jpg, desktop-results.jpg, mobile-home.jpg and mobile-results.jpg. They establish the dark CRT surface, mint typography and borders, glowing pixel wordmark, category panels, two-column desktop homepage, desktop result table, mobile result cards, small horizon illustration and responsive navigation.

The wordmark, icons and horizon are original same-origin SVGs; these are vectors rather than cropped screenshots. Share Tech Mono is self-hosted with its OFL license. No third-party script, font CDN, inline script or inline style is needed. CRT scanlines are a light CSS overlay with no animation. Current browser checks cover desktop and a 390px mobile viewport.

Five-segment rating bars represent the numeric rating to the nearest tenth, using partial cells. Desktop cells fill vertically from the bottom; mobile cells fill horizontally from the left. The accessible label gives the same numeric rating. Every tenth from 0.0 through 5.0 is tested. Missing ratings remain unavailable, never zero.

Mobile top lists show three entries and expand the remaining entries. Counts are actual thresholded, trailing-30-day events. Categories and trend aliases are a closed generic vocabulary; arbitrary user queries are not published. Empty panels remain honest empty states and never show mockup popularity counts. Desktop displays the available ten entries. Prices can be sorted when present; newest stays disabled until product release dates are available. Relevance restores the stored original rank.

## Current public deployment boundary

The public Worker serves exported HTML and the exact same assets from the Python/Jinja presentation. It is a temporary frontend host, not a new catalog implementation. The Python service is not yet remotely deployed or bound to this Worker. Public /api/search, /api/events and /mcp return explicit HTTP 503 unavailable responses; they do not claim accepted work, generate fake results, consume catalog credits or silently discard accepted events. /healthz returns 503 with frontend=ready and backend_connected=false. Unknown saved-search paths return 404.

The local Python routes remain the real database-backed contract: POST /api/search creates a persistent opaque 12-character ID and GET /amzn/{id} loads the stored ordered result set into one responsive template. Page reloads do not request catalog data. Click telemetry is deliberate-interaction-only and cannot delay navigation. No unspecified third-party webhook destination has been added.

The Worker supports BACKEND_ORIGIN as an HTTPS origin binding. Once a durable Python host exists, that binding proxies the entire site to it, including live homepage analytics and database-backed result pages; no second catalog database or alternate search implementation exists. The Python APP_BASE_URL must remain https://aislemarker.xyz. Real catalog calls remain explicitly controlled server-side.

## Domain and support evidence

Cloudflare authenticated API upload and domain attachment succeeded. The custom domain automatically provisioned a managed proxied AAAA record with origin_worker_id; public DNS now resolves to Cloudflare edge A records. Existing MX/SPF/DKIM records were retained. HTTPS homepage, assets and all public policy routes return 200. The support page uses hello@aislemarker.xyz; an enabled existing Cloudflare routing rule forwards that address to the operator. Mail delivery was not tested.

## Product-data correction requested by operator

The previous implementation threw away prices, ratings, review counts, thumbnails and descriptions despite SerpApi returning them. The operator explicitly removed that restriction. Normalization now retains these fields plus the complete returned product record, with credential redaction. Website cards show the structured fields and expose a details disclosure for other returned fields. Missing fields remain missing. Numeric prices now enforce budget constraints. Raw provider envelopes, credentials and unrelated provider metadata remain private.

ChatGPT/plugin findings include rich product information and recursively strip URLs from returned strings and keys. No direct Amazon product link is part of that output. Legacy *_CONTENT_VERIFIED settings no longer suppress content. Pre-affiliate production does not require a tag or print the Associate disclosure. Existing link builders still require a real tag; no fake tag has been introduced.

## Validation and commands

- Python suite: 64 passed, 1 skipped (PostgreSQL integration), no live provider calls.
- Ruff: passed.
- Node edge-wrapper checks: public pages/assets, headers, origin rejection, body limit, unavailable endpoints and unknown result ID behavior.
- Browser: public desktop/mobile homepage, local database search navigation, mobile fractional ratings/prices, deliberate public search yielding the explicit disconnected-catalog message.
- Local visual testing uses /tmp/aislemarker-visual-alpha.db, never the operator database. Illustrative ratings/prices appear only under the fixture banner on localhost; no fixtures are deployed.

Build: `uv run python scripts/build_frontend_alpha.py`
Check: `node deploy/frontend-alpha/verify.mjs`
The generated upload module is dist/frontend-alpha/worker.mjs (gitignored). Upload it to the existing named Worker with Cloudflare's multipart module API, preserving BACKEND_ORIGIN if configured later. Do not reset an existing backend binding during a future frontend-only update.

## Completion check — 2026-10-16

Rechecked the authenticated Worker settings, domain attachment, DNS and thirteen public route responses. Deployed static assets match the current local source hashes. Fixed the zero-price display/sorting edge case, regenerated current API schemas/examples and replaced obsolete deployment/handoff restrictions. The latest upload inherited existing Worker bindings. No hosted backend is connected and no provider calls were made.
