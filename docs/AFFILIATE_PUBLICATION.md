# Affiliate links for explicitly published lists

Research checked 2026-10-16 (operator timezone). Scope: US product links on the temporary AisleMarker shopping-list website; direct Amazon links remain excluded from plugin output.

Operator supplied tracking ID: `aislemarker-20`. It is configured in the ignored local `.env` as `AMAZON_ASSOCIATES_TAG`. The future production Worker adapter must pass this value into `CatalogCore` as `associatesTag`; local dotenv configuration does not configure a remote Worker. Account standing and real attribution have not been independently verified.

## Operator-confirmed bootstrap sequence

The operator confirmed that runtime product retrieval uses SerpApi initially and Creators API later; publication compiles the selected products from those retrieved results, retaining their source deadlines. The operator reports needing ten commissions to unlock Creators API. Treat that as the operator's migration trigger, not an independently verified account-eligibility claim. Initial end-to-end implementation and the ChatGPT release use **SerpApi plus `aislemarker-20`**; do not make unavailable Creators credentials a technical prerequisite for this bootstrap or suppress returned product facts. The account test must succeed before plugin submission. Existing contracts, `search_amazon_products`, and `/amzn/{search_id}` remain stable across the later provider migration.

Public-list reads use the selected revision built from runtime retrieval; they do not issue new SerpApi requests or renew the age of cached content. Affiliate links are locally constructed at explicit publication. Freshness, metered retrieval, publication, public deployment, real ChatGPT testing, submission, commissions and cleared revenue are separate evidence stages. The primary-source conditions recorded below remain documented external facts rather than blanket runtime display gates.

## Finding

Automatic link construction is supported by Amazon's documented self-created Special Link mechanism. There is no per-product registration or link-minting API needed for this mechanism. This is distinct from obtaining product content through an authorized source and from proving a qualifying commission.

Primary sources:

- [Associates Participation Requirements, section 2](https://affiliate-program.amazon.com/help/operating/policies): Special Links may be created by the Associate; each must use the assigned Associates ID/tag and appropriate formatting. Product links may be added or removed without individual approval. Do not assign tracking sub-tags to individual end users.
- [Simple text link format](https://affiliate-program.amazon.com/help/node/topic/GP38PJ6EUR6PFBEC): Amazon documents `http://www.amazon.com/dp/ASIN/ref=nosim?tag=YOURASSOCIATEID`. Use HTTPS in production. ASIN and assigned tracking ID are the variable inputs.
- [Link Checker](https://affiliate-program.amazon.com/help/node/topic/GM23X5M9YQX5MDKE): Amazon describes this tool as intended primarily for people constructing or modifying their own Associate links. Check a representative generated production link in the authenticated account before enabling monetized output.

## Transaction

1. Search/detail retrieval retains the product's exact US ASIN. Search candidates need no newly constructed affiliate links.
2. ChatGPT invokes explicit list publication with the chosen product references, or the edited draft supplies the selection. Resolve those references to fresh products in that workspace; never infer a different variant ASIN from a title.
3. Backend uses the operator-configured US tracking tag to construct one direct product URL per selected item. Current code uses `https://www.amazon.com/dp/{ASIN}?tag={TAG}`, matching the policy's product URL plus tag mechanism. The help page also documents the `/ref=nosim` variant above.
4. Persist URLs inside the website-only immutable publication revision. Reads/reloads use that snapshot. Selection, generation, publication and reads consume zero additional catalog requests.
5. Plugin receives the AisleMarker `/amzn/{slug}` publication URL and permitted metadata/product data, with no Amazon destination URL. The website renders clearly labeled Amazon links and affiliate disclosure. Only a shopper's deliberate click navigates to Amazon; no automatic redirects, visits, link prefetches or checkout automation.

## Actual implementation evidence

### Affiliate-only verification and handoff

This thread owns affiliate-link construction and its tests. The operator explicitly retained runtime integration/deployment and plugin packaging/submission in separate instances. No messages, deployment or submission were performed on their behalf.

- Worker entrypoint: `runtime/src/core/affiliate.ts`, `directAffiliateLink(asin, tag)`. Pure, US-only construction; malformed identities/tags fail with `INVALID_INPUT`. Missing tag returns null for existing pre-affiliate behavior. `CatalogCore.publish` uses this helper for selected products only. Provider credentials and provider destination URLs are not inputs to it.
- Runtime integration must pass `associatesTag: 'aislemarker-20'` into `CatalogCore`. The ignored local Python `.env` already contains the corresponding `AMAZON_ASSOCIATES_TAG` setting. The Worker does not automatically read Python dotenv files.
- Website purchase buttons must exclusively use the generated `amazonUrl` on publication items. Raw `sourceData`/`details` are provenance, not purchase destinations; they can retain the original provider URL or another tracking tag. Do not use `sourceData.link` as a fallback purchase URL. The generated link never inherits that attribution.
- Plugin integrations use the existing projected product results and publication metadata, never the raw `publicList` website snapshot. Direct destination URLs and the configured tag are absent from those tested projections; thumbnails remain available.
- Python entrypoints remain `direct_link` and `official_link` in `src/aislemarker/affiliate.py`. Official-provider URLs retain their original valid parameters only after exact identity, US host and tag checks. Malformed URL/port input now returns null instead of crashing.

Affiliate acceptance tests use synthetic products labeled TEST FIXTURE and the actual operator tag without visiting the resulting URLs. They cover selected-only ordered publication, overriding source attribution, persisted links through a fresh unconfigured service instance, idempotent publication, expiry, no additional provider calls, unchanged pre-affiliate snapshots until explicit republishing, and rejection of corrupted selected ASINs before a revision is written. Python tests additionally cover book-shaped ASINs, host/marketplace/identity mismatch, duplicate tags, credentials in URLs and malformed official URLs. All product facts remain available under the established operator contract.

Latest validation: **35 core tests passed**, **66 plugin contract tests passed**, core TypeScript check passed, `uv run pytest` **81 passed, 1 skipped** (no disposable PostgreSQL), and `uv run ruff check` passed. The Python run reported the existing Starlette/httpx deprecation warning. These are offline/local generation and persistence proofs; no real Amazon attribution/commission claim is made.

`runtime/src/core/service.ts`, `CatalogCore.publish`, already constructs links only for the selected publication products when `associatesTag` is configured, and stores them through `CoreStore.publish`. Without a configured tag, `amazonUrl` is null. `publicList` reads the stored revision without a provider call. `runtime/src/core/model.ts` validates the US tag format; the SerpApi adapter validates product identities.

Earlier research-only validation, before the affiliate-only follow-up above: the local workerd/D1 suite returned **31 tests passed**. Its edited-list test retrieves two labeled fixture products, publishes only the second, observes the second ASIN with the configured fixture tag in the public snapshot, verifies no Amazon link in publication metadata, and confirms the entire search/publish/republish/read sequence makes only the original one fixture provider call. Python regressions also passed: `uv run pytest` returned **65 passed, 1 skipped** (PostgreSQL unavailable), and `uv run ruff check` passed. This is local behavior, not live Amazon validation. That earlier research-only run changed no runtime code or deployment; the affiliate-only follow-up above subsequently added the shared builder and validator hardening.

## External gates and integration work

- Operator supplied `aislemarker-20`; local configuration is complete. Configure it in the production Worker adapter and verify the website's registration in the account. Account/application status has not been verified here. Syntax validation cannot establish account ownership or standing.
- Connect the versioned `publish_list` transport and website renderer to the shared core, provision persistent D1, and deploy. The local core implementation does not establish a working public ChatGPT-to-list transaction.
- Render the required Associate statement and a clear disclosure near monetized links. Verify generated hrefs, identity/variant mapping, plugin exclusion and persisted reloads on the public origin; use the authenticated Link Checker for tagging validation. Do not create automated Amazon clicks or owner/friends' purchases as a commission test. Real reporting/qualifying transactions remain external evidence.
- Preserve the selected list's source-bounded expiry. Enabling/changing a tag does not rewrite prior snapshots automatically; existing pre-affiliate snapshots remain without links until explicit republishing while their content is fresh.
- The operator confirmed the 24-hour expiry exists to prevent stale product information. The current core enforces expiry from retrieval: publication uses the earlier of publication time plus 24 hours and every selected product's existing expiry. Republishing cannot restart the source clock. Expired public reads return no items; database cleanup still needs its production scheduled handler. Amazon IP License 2(h) separately describes up to 24 hours of caching for covered content, while Participation Requirements 2(b) and 6(t) also impose source conditions. Expiry addresses freshness; it does not replace those source conditions. No automatic refresh or paid request was enabled by this configuration.
- Link construction itself does not require Creators API eligibility. Content rights remain separate: current Participation Requirements 2(b) restrict displayed prices/availability to Amazon-served data or Creators/PA API data, and 6(t) restrict customer reviews/star ratings to the specified official API route. SerpApi returning those fields alone does not prove permission for affiliate display. The operator's rich-data behavior has not been suppressed or changed; resolve this source/account permission gate before monetized release. Plugin distribution permission also remains a separate gate; keeping links off that rail does not establish blanket approval for all content distribution.

No paid provider requests, automated Amazon product visits, public writes, real attribution checks, sales or commissions occurred during this research.
