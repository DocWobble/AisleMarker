# Current operator contract — 2026-10-14

The operator explicitly removed the blanket suppression described in earlier versions of this document. Useful returned product data, including prices, ratings, review counts, descriptions, specifications and image URLs, is retained and served. This is not limited to titles or a separate manual display-permission switch.

Website pages receive rich product fields and a complete returned product-record details disclosure. The ChatGPT/plugin output receives rich product data with URLs removed recursively, including nested product-record strings and keys. Direct Amazon links stay on the website. Credentials are redacted before product-record persistence and output; full response envelopes remain in private snapshots. No additional API requests are made for presentation.

Expiry, quota accounting, explicit live-request control, sponsored-result filtering, input validation and escaped rendering remain operational controls. Legacy *_CONTENT_VERIFIED settings are compatibility fields only and no longer suppress product output. Production can start before Associates enrollment without a tag or a claim of membership. Links currently remain pending until a tag is configured.

This replaces the previous project policy and its requirement for manually recording distribution permissions before displaying fields. The operator direction is the project authority; this document makes no independent legal determination.
