# Independent T14 verification

Verdict: technical persisted/publication checks pass; T14 and user-visit UX are NOT ACCEPTED. Human-host next-turn recovery remains UNPROVEN by this verifier.

A fresh anonymous Python urllib HTTPS request returned HTTP 200 at Tue, 27 Oct 2026 23:57:04 GMT. The response has Kitchen tools v4, ordered refs p_147115b09c514d998b61185e4d1a68b9 then p_d60775ffcd2341e188eae1607c83ed14, USD 5.99/43.90, publication 2026-10-27T23:55:37.070Z and unchanged expiry 2026-10-28T23:51:04.442Z. Exactly two selected Amazon affiliate anchors and disclosure are present. HSTS, CSP, nosniff, referrer policy and no-store are present. No runtime fetch URLs occur in HTML. The same-origin list script only sends trusted merchant-click analytics; no such event was triggered.

Independent connected Cloudflare D1 SELECTs returned HTTP200 and zero written rows. Ledger count is 12 (delta +2 versus parent-supplied baseline10); latest two rows are SerpApi/catalog/completed. Workspace version4 has six products, two batches, expected draft order and label. Two v4:wire:search_products records are success/4.0.0 with exactly one dispatched and confirmed call each. Edit/publish success records dispatch zero. Current revision has matching ordered refs, title, publication1793145337070 and expiry1793231464442. The provider rows have no direct workspace association in the queried workspace_id grouping, so attribution uses ledger timing plus operation accounting, not a claimed direct provider-row join.

## Formatting diagnosis

Both /static/v4-list.css (1022 bytes, text/css) and /static/v4-list.js (1296 bytes, text/javascript) return200 with the same fresh client User-Agent and exactly match catalog-render.ts embedded assets. CSP permits same-origin stylesheet loading. An earlier default urllib User-Agent JavaScript probe returned403; this is recorded separately and does not establish the browser asset status.

The published route uses a separate v4 renderer with a light system-font card stylesheet. FRONTEND_ALPHA.md specifies dark CRT, mint typography/borders, pixel wordmark, self-hosted Share Tech Mono, desktop result table and mobile result cards. The actual source therefore differs in design, without evidence of missing CSS under the successful client. Amazon US anchors occur beneath repeated product/offer titles, images, ratings and metadata; titles/images are not links and there is no prominent purchase CTA. The owner's report of no visible links and missing intended formatting is not overruled by HTML anchor existence. Browser rendering, human visit acceptance and root design judgment remain outside this verification.

## Commands and limits

Read AUDIT_LOG.md first and canonical AGENTS.md; inspected only relevant renderer and visual contract. Python anonymous page read: initial sandbox DNS exit1, escalated read exit0/HTTP200. Default-identity JS read exit1/403; same-identity CSS/JS diagnostic batch exit0/200 each. Connected Cloudflare D1 schema and selected-data queries: HTTP200, rows_written0. No source, app, deployment or provider configuration edits; no catalog/auth/provider requests, merchant visits, browser operations or test suite runs. Sanitized observations: /tmp/T14-independent-observations.json.

## Offline preview fixture

Created `/tmp/T14-public-snapshot.json` from the exact existing revision with a connected Cloudflare SELECT, HTTP200, rows_written0. It has PublicListResult shape: status active; label=row.name; publishedAt/expiresAt from revision millisecond timestamps converted to ISO; items from immutable envelope.items projected only to product and approved public links. Original two refs, timestamps and two website links are preserved. This is an offline preview fixture, not a new live API claim.

SQL: `SELECT r.name,r.items_json,r.published_at,r.expires_at FROM runtime_revisions r JOIN runtime_lists l ON l.current_revision_id=r.id WHERE l.slug='5b47889b90b9f34e3f9dc16152c5924f'`

SHA256: `c89f849bbfa687103a4fb3eb1693d506b69dc64a7dbdb53fe4689577e585d669`; bytes 11433. Python fixture assertions exit0. No provider, merchant or auth requests or state changes.
