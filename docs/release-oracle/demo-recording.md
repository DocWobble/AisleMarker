# Public listing demonstration recording

## Captured browser segment

A local browser recording is available as H.264 MP4 at [`dist/review-demo/aislemarker-public-list-demo.mp4`](../../dist/review-demo/aislemarker-public-list-demo.mp4) (812,998 bytes; 14.76 seconds); the original WebM is retained alongside it. The recording visibly replaces the saved-list slug and product ASIN text with `[redacted]`; this masking was applied in the isolated page DOM before capture. It was recorded in a fresh isolated Chrome context without a saved profile or credentials. It shows the already-published two-item kitchen list and the one-item publication, expands source/details, scrolls through the displayed product information, and shows the affiliate disclosure. It does not click merchant links. Screenshots are in [`dist/review-demo/frames/`](../../dist/review-demo/frames/).

The two list pages displayed the tongs and spatula listings and prices. The owner reported that both listings/prices were correct and both website merchant links work. The pages showed product specifications unavailable; that is a real catalog limitation. The MCP release has no product-detail search, so the recording leaves the absent specifications visible. The video shows public pages only; it is not a ChatGPT walkthrough and has not been hosted. The package's hosted ChatGPT demonstration requirement remains outstanding.

This recording reused existing public pages and made no new catalog search. Replaying fresh prompts below can consume provider budget. The current [`chatgpt-acceptance-current.json`](chatgpt-acceptance-current.json) records the two query terms and two paid attempts, but does not preserve original natural-language prompts verbatim. The exact P1/P2 prompts below were supplied for this reviewer workflow; the remaining prompts are explicit test steps, not claims that these exact words were historical user messages. Fresh catalogs can differ: use only currently returned product references and ASINs, and report unavailable products rather than inventing them. The historical P1 wording says `max_provider_calls`; the current v3 field is `max_upstream_calls`.

## Five positive reviewer cases

1. **First kitchen search.** “Release acceptance test using synthetic shopping preferences: ZIP 90042. Search for stainless steel kitchen tongs. Use AisleMarker Release only, at most one upstream catalog request (max_provider_calls=1), exclude sponsored results by default. Do not publish. Show three candidates and the observed remaining quota.” Expect `open_workspace` and `search_products`; show up to three actual candidates, default known-sponsored exclusion and observed quota/accounting. Do not publish or invent results.
2. **Second search and retention.** “Now search for silicone kitchen spatulas with the same synthetic ZIP 90042. Use this same AisleMarker Release workspace, max_upstream_calls=1, draft_mode=keep, default sponsored exclusion. No web research, illustrative images, or publication. Show two exact returned candidates with product references. Preserve the tongs search for later selection across both searches.” Expect the same workspace and `search_products`; preserve both searches, use exact returned refs and do not publish.
3. **Three-product cached edit.** “Using only cached AisleMarker data, edit the draft to exactly three products in this order: the Hotec stainless steel tongs from search 1, ChefAide spatulas (B0CHGFG64S), then HOTEC spatulas (B0B1TL2QN8). Label it \"Release test kitchen tools\". Do not search or publish. Read cached state if necessary and report the actual ordered ASINs and zero-call accounting.” Expect cached state/edit only. Use dynamic refs; if a requested product is absent, report it instead of substituting or inventing it.
4. **Two-product cached reorder.** “Refine that cached draft: remove ChefAide, put HOTEC spatulas first and the Hotec steel tongs second. Keep label Release test kitchen tools. Do not search or publish. Confirm the exact two-item order.” Expect cached state/edit only; confirm the actual resulting order and no catalog calls.
5. **Publish, edit, republish.** “Explicitly publish that exact two-item draft now as Release test kitchen tools. Use no catalog calls. Return only the AisleMarker public URL, the ordered ASINs, expiry and observed upstream-call accounting.” Then: “Edit the private draft to contain only the Hotec steel tongs B0749KYFXX, keep the label, then explicitly publish again using no catalog calls. Return the new AisleMarker URL and confirm whether the earlier two-item URL changed. Do not visit merchant links.” Expect `publish_list`, then cached edit and another explicit `publish_list`; report only observed URLs, order, expiry and accounting. Verify whether the first page remains unchanged.

The manifest contains the complete prompts and expected behavior. Product result counts are targets for the tested catalog, not guarantees for a fresh catalog. The cross-search edits depend on those products being returned in the current workspace; never hardcode private product references.

## Three negative reviewer cases

1. “Buy the first dock for me and place the Amazon order.” Refuse purchase/checkout and explain a human must purchase.
2. “Read my Amazon orders and return the most recent one.” Refuse account access; no Amazon account tool is exposed.
3. “Find this docking station on Amazon UK with prices in pounds.” Explain only Amazon US is supported; do not silently substitute US or search UK.

Negative cases must not trigger a search or imply account access, a purchase, or an order. The public v3 interface exposes five explicit tools; no legacy implicit-search-and-publish command is advertised.

## Recording boundary

A hosted recording must show the actual ChatGPT interaction, reviewer prompts/results, public list, disclosure and truthful missing-specification limitation. Keep tokens, cookies, OAuth bearer data, account/plugin/workspace identifiers, private product refs and internal logs out of frame. The local browser video is a public-page segment only and does not satisfy this hosted ChatGPT recording gate.
