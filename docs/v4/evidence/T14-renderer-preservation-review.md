# Bounded candidate renderer preservation review

Verdict: CHANGES REQUIRED. Read-only source comparison; no tests, network, browser, provider calls or edits performed.

Additional blocker: product.review_count was previously rendered with canonical product rating, but the new productDetails retains only product.rating. Displayed primary review count now comes from offer.facts.review_count and can differ or be absent. Preserve canonical product review count inside collapsed product details.

The new visual regression test explicitly asserts primary offer-1-1.jpg absent even though that fixture image differs from the canonical image. That assertion encodes a known data loss; cover unique thumbnail preserved in collapsed offer details and only exact duplicate suppressed.

Confirmed root findings: compactSpecs escapes already escaped attribute HTML again (including potential entity truncation); full product description is truncated without retained full text; unique primary-offer thumbnail is dropped; desktop flex rating conflicts with inherited base grid placements. Root owns style/visual acceptance and will batch repairs.

Safety findings: escapeHtml and safeHttps unchanged; imageTag retains its32-origin cap and exact safe-origin collection. catalog-pages.ts CSP handler remains unchanged: exact HTTPS origins only, no credentials/port, max32; fixed shell assets are same origin. All product-controlled markup paths reviewed still escape content; compactSpecs is a display corruption issue, not an escaping bypass. Additional merchant offers continue to show CTA, price and currency outside collapsed evidence. Primary CTA preserves offer_ref/merchant matching and sponsored/noopener/noreferrer. JavaScript string is byte-identical to HEAD. Expired output uses fixed brand/horizon same-origin images, no dynamic product facts or image origins.

Candidate renderer SHA256: 411f263115bf591fa383353f33d559313d7ec4e72e767316c5e0a23c7fd7ab4f
