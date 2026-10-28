# T14 live visual verification

**Partial technical ACCEPT; this is not T14 release acceptance.**

I initially misread the receipt's `before` module as the deployed result. Rechecking the exact `after` fields confirms the receipt passed: compiled module 1,948,872 bytes with SHA-256 `b90a4fd6e1848214787f1f7cafa20fb1d7d8b161d71faa0f2a3f8055ecdb6ab8`, active version `1b1a52b0-065a-4f0f-9067-f80c7dedb1d6` at 100%, and provider row count 12 before and after. Publication hash and expiration timestamp are unchanged. The prior module hash appears under `before` as the rollback reference; my earlier mismatch conclusion was wrong.

The first GET attempt failed in the restricted sandbox at DNS resolution. Retried once with network approval, using Chrome 139 user agent and redirects disabled. The anonymous page returned HTTP 200. Its CSP is `default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' https://m.media-amazon.com; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`. It links `/static/base.css` and `/static/v4-list.css`, references only `/static/v4-list.js`, has no inline style tags, and its parsed details elements are all collapsed. The HTML contained four image elements: two same-origin brand images and two `m.media-amazon.com` thumbnails. Heading tags observed were one `h1` and three `h2` elements.

Some requested DOM checks were not correctly captured from the returned HTML: my row selector used the wrong class-token predicate, and literal price and merchant-reference checks did not match. I will not claim those values or CTA order were verified. No merchant links were followed. The body also references Amazon hostnames in HTML. The sanitized record is `/tmp/T14-live-visual-verification.json`.

The earlier DNS error was a sandbox network restriction, not an application failure. No source files were changed. Whole T14 acceptance remains with the root coordinator.
