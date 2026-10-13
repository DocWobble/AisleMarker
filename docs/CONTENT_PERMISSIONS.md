# Source and channel controls

Checked official sources on 2026-10-13; successful HTTP retrieval does not establish distribution permission.

| Source | Website | MCP | Retention |
|---|---|---|---|
| Fixture | Explicit test labels; development/test only | Explicit `data_mode=fixture` | Configured expiry; never production |
| SerpApi | Titles/brand/specifications withheld until `SERPAPI_WEB_CONTENT_VERIFIED=true` | Product identifiers, names and grounded explanations withheld until `SERPAPI_MCP_CONTENT_VERIFIED=true` | One hour default, at most 24 hours; prune expired content |
| Creators | Titles/brand/features withheld until `CREATORS_WEB_CONTENT_VERIFIED=true` and registered site/access reviewed | Product identifiers, names and grounded explanations withheld until separate `CREATORS_MCP_CONTENT_VERIFIED=true` | One hour default, at most 24 hours; expired content removed and not displayed |

Both live adapters deliberately omit prices, availability, images, reviews and ratings. Thus a requested budget is always unverified. ASINs, ranking order/scores, normalized shopping parameters, timestamps and search outcomes are durable metadata. Licensed product text and derivative explanations are ephemeral. Without verified MCP permissions, only AisleMarker search metadata/counts and its permalink are returned; the product list is withheld. With permission, MCP exposes only its restricted schema, never raw API payloads or product URLs. The rendering path rechecks current permission gates, so revocation also suppresses cached fields. Backups retain durable metadata and remove product caches/explanations, including a SQLite VACUUM so deleted bytes are not retained in free pages.

The SerpApi adapter accepts only `organic_results`, rejects `sponsored=true` and conservatively excludes missing/ambiguous sponsorship status. Missing `sponsored=false` can yield an empty result; this is an intentional conservative rule needing real-response validation. It rejects incompatible marketplace domains and invalid ASINs. A provider connection is not a grant from Amazon to republish content.

The official Creators catalog API is treated as a catalog operation rather than an ad-results collection. Returned detail URLs must use HTTPS, exact Amazon US host, matching ASIN and configured tag. The website preserves all other attribution parameters. This treatment must be confirmed in live validation; the app does not claim Amazon's catalog ordering is independent of Amazon.

## Unresolved before public launch

1. Confirm SerpApi product-text distribution rights for the registered AisleMarker website and separately for ChatGPT/MCP. Record the applicable contract or written permission and permitted fields. Otherwise keep the corresponding gate false.
2. Register aislemarker.xyz in the Associates account and verify the assigned US tag and allowed direct product-link format. `https://www.amazon.com/dp/{ASIN}?tag={tag}` is the bootstrap implementation, pending account-specific live review.
3. Obtain official Creators eligibility and credentials; review the current US IP License and site-only content limitations. Website permission does not imply MCP redistribution permission.
4. Confirm retention, re-display, attribution and backup rules against the actual account agreement. The current implementation drops expired text and requires an explicit refresh or new search to retrieve content; it never claims expired listings are current.
5. Confirm OpenAI review acceptance of the actual affiliate-funded discovery behavior and disclosed commercial model. No approval has occurred.

## Authority links

- [SerpApi Amazon search](https://serpapi.com/amazon-search-api) and [organic results fields](https://serpapi.com/amazon-organic-results).
- [Creators authentication and GetItems](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/get-started/using-curl).
- [Creators SearchItems](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/api-reference/operations/search-items) and [GetItems](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/api-reference/operations/get-items).
- [US Associates policies / IP License](https://affiliate-program.amazon.com/help/operating/policies/) and [participation requirements](https://affiliate-program.amazon.com/help/operating/participation/).
- [OpenAI plugin guidelines](https://developers.openai.com/plugins/plugin-guidelines) and [MCP review requirements](https://developers.openai.com/plugins/deploy/app-review).
