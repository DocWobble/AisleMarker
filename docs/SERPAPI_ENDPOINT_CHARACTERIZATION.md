# SerpApi Amazon endpoint characterization — 2026-10-15

## Executed requests and actual consumption

One request per catalog engine was sent to https://serpapi.com/search.json.
Both returned HTTP 200 and search_metadata.status=Success.
No retries, pagination, related-product fetches, returned-link visits or Amazon
affiliate clicks occurred. Requests used a 30-second timeout and disabled redirects.
The supplied attachment credential was read privately; it was not installed in
the application configuration, printed, or included in saved response files.

The free Account API was checked before and after: Free Plan, $0 monthly price,
250 monthly searches, renewal date 2026-11-15. Remaining searches changed
250 -> 248; monthly usage changed 0 -> 2. Thus the two catalog calls consumed
exactly two credits during the observation interval. These were isolated operator
probes, not public application searches; consumption is recorded in the private
probe usage file rather than represented as website/MCP traffic.

| Engine | Actual parameters, excluding private api_key | Source ID | Provider processing time |
| --- | --- | --- | --- |
| amazon | amazon_domain=amazon.com; k=DDS direct digital synthesizer; s=review-rank; page=1 | 6ad02d043ee4c2b5bbd44c1f | 2.02 seconds |
| amazon_product | amazon_domain=amazon.com; asin=B07T1B72XY | 6ad02d0600a7fb6bd0aab7a9 | 5.65 seconds |

The provider echoed device=desktop by default. Search creation time was
2026-10-15 01:31:48 UTC; product lookup creation time was 01:31:50 UTC.

## Product selection and limits

The requested DDS means direct digital synthesizer, as confirmed by the operator.
Search requested Amazon's customer-review sort. The $500 constraint was evaluated
locally against returned extracted_price; no undocumented numeric price-filter
syntax was assumed. Selection required a validated ASIN, relevant DDS/function/
signal-generator title, numeric price strictly below $500, and a numeric rating.
Explicit sponsored listings and obvious case/cable/replacement accessories were
excluded. Candidates were ordered by rating descending, review count descending,
source position ascending, then ASIN. Missing sponsorship remained unknown.

The selected listing was PUSOKEI FY1005S DDS/Function Generator Module,
ASIN B07T1B72XY, source position 6, extracted price $54.81, search rating 5.0,
and 10 reviews. Another eligible listing, B0DRK4RGJS, reported 5.0 with one review.
This establishes the highest reported rating among eligible records on this one
returned page, with review count breaking the tie. It is not a global Amazon
maximum, a purchase recommendation, or a statistically validated quality ranking.

The direct lookup returned the same ASIN, title and $54.81 price, but conflicting
rating fields:

| Location | Rating | Review count |
| --- | --- | --- |
| Search organic_results record | 5.0 | 10 |
| Detail product_results | 4.4 | 10 |
| Detail product_details | 5.0 | 10 |

The disagreement remains unresolved. Do not select a preferred rating arbitrarily
or claim the detail call confirmed the highest-rating criterion.
These price/rating observations are operator diagnostics; the public application
still excludes SerpApi prices and ratings under its existing content policy.

## Observed JSON structures

Both bodies were JSON objects with search_metadata and search_parameters objects.
Metadata includes provider ID, status, UTC timestamp strings, timing and archive
references. Parameters echo the request. Records are not a fixed complete schema:
fields depend on the page, engine, device, location and available content.

Search returned:

- search_information: object, reporting total_results=28 and page=1.
- organic_results: array containing 32 records, including four sponsored=true
  entries. The other 28 omitted sponsored; none explicitly returned false.
  The collection name does not imply advertising-free results.
- sponsored_brands: object; categories: array; filters: object of named arrays.
- Listing identifiers, titles and URLs are strings; position and reviews integers;
  rating and extracted_price floats; price formatted text; delivery and offers
  arrays. Optional flags include top_rated, small_business,
  climate_pledge_friendly and no_featured_offers_available.
- Some records include stock, options, purchase_options, sustainability_features,
  thumbnails, previous prices, or more-buying-choice links.
- No record in this response included specs or brand. A parser must not require
  them or infer absent technical specifications from marketing titles.
- Actual array length differs from search_information.total_results. Count the
  returned records separately from the provider's estimated/result-count metadata.

Product lookup returned:

- product_results: object with identity, title, links, category array, store/brand
  text, images, rating, reviews, price, promotions, offers, delivery, stock and
  description. brand was “Visit the Tangxi Store”, not a clean manufacturer name.
- purchase_options: object containing single_offer, with formatted/numeric price,
  stock, delivery, and nested shipper/seller, returns and payment features.
- about_item: array. product_details: object with snake_case detail keys,
  including item_model_number, manufacturer, weight, ASIN, first-available date,
  best-seller ranks and its own review metrics.
- protection_plan, related_products, related_product_sections and sponsored_brands:
  arrays. reviews_information: object.
- sponsored_brands was an object in search and an array in detail. Do not reuse
  one rigid schema for similarly named sections across engines.
- No optional enrichment flag was requested. The detail response still included
  recommendations and review information; returning a section is not permission
  to publish it. Related ASINs/URLs were not followed.

## Documented controls

The following are documented capabilities, not additional live tests.

### Search-specific parameters

| Parameter | Meaning |
| --- | --- |
| k | Amazon keywords |
| s | relevanceblender; price-asc-rank; price-desc-rank; review-rank; date-desc-rank; exact-aware-popularity-rank |
| rh | Comma-separated attribute key:value filters |
| node | Category-only search; incompatible with k |
| page | Page number, starting at 1 |
| dc | Exclude autocorrected-query results when true |

[Search reference](https://serpapi.com/amazon-search-api).

### Product-specific parameters

| Parameter | Meaning |
| --- | --- |
| asin | Required product identifier |
| other_sellers | Include other sellers |
| all_related_products | Expand related-product sections; default false, potentially slower |

[Product reference](https://serpapi.com/amazon-product-api).

### Shared parameters

| Parameter | Meaning |
| --- | --- |
| engine | amazon or amazon_product |
| api_key | Private credential |
| amazon_domain, language | Marketplace domain and locale |
| delivery_zip, shipping_location | Delivery localization |
| device | desktop, tablet, mobile |
| no_cache | false permits the exact-parameter one-hour cache; true forces retrieval |
| async | Deferred completion through Search Archive; incompatible with no_cache |
| output | json, html, md |
| json_restrictor | Select response fields |
| zero_trace | Enterprise-only provider retention control |

Cached responses are free. Keep synchronous JSON and default cache behavior for
this application's normal path. Pagination and another product lookup are
separate requests; output projection is a payload-size control, not a promised
credit reduction. See the search/product references above.

### Filter tokens and projection syntax

Use returned filters.*[].rh values rather than inventing IDs. This response
included condition tokens p_n_condition-type:404228011 (New) and
p_n_condition-type:404227011 (Used), shipping token p_76:1249167011,
review token p_72:1248939011 and brand/seller tokens. Labels and IDs may be
category/marketplace-specific. Its price section contained an All Discounts
token, not a numeric $500 ceiling. Applying filters was not tested in these calls.

Combine rh tokens with commas. The category n: token inside rh can accompany
keywords; the separate node parameter cannot. No dedicated budget_max,
required_features, excluded_terms or max_results provider parameter is documented
on these endpoint pages; AisleMarker owns those checks/output limits. Boolean
query operators, exact phrases and exclusion syntax are not a documented
SerpApi expression language here. k is passed to Amazon's own query interpretation.

[Filter reference](https://serpapi.com/amazon-filters).

JSON projection examples: organic_results; organic_results[0:3];
organic_results[].{asin,title,sponsored,specs}. Preserve search_metadata and
search_parameters when projecting if validation depends on them. None of these
projections was separately requested.

[JSON Restrictor reference](https://serpapi.com/json-restrictor).

## Offline replay and saved evidence

The real saved search response was replayed through the current adapter with
no network client: 28 normalized products, zero known ads retained, all 28
sponsorship-unknown, zero specification attribute objects, 10 ranked output rows.
Every ranked row retained sponsorship and unavailable-authorized-price warnings.
This verifies the current parser on this observed response; it does not validate
public deployment or the whole hosted MCP transaction.

Private, redacted responses and request-attempt markers are under:
 /home/director/.local/share/aislemarker/provider-probes/2026-10-15-dds/
Directory permissions are 0700 and files 0600. Files include amazon-search.json,
amazon-product.json, selection.json, candidates.json, usage.json,
account-before.json, account-after.json and adapter-replay.json.
They permit further analysis without spending another query.
Public app live-request configuration remains disabled and its key uninstalled.

[Account API reference](https://serpapi.com/account-api).


## Search versus selected-ASIN enrichment — rechecked 2026-10-17

Re-read the two existing private JSON captures, with no new provider request. For matched ASIN B07T1B72XY, catalog search already supplied ASIN, title, thumbnail, formatted/numeric price, rating, review count, delivery, offers and purchase options. The ASIN response added brand/store text, category breadcrumbs, description, promotions, stock and additional thumbnails for that item. Other search records already had stock, so stock is not categorically detail-only.

The detail envelope additionally contained about-item bullets, manufacturer/model/weight/first-available date and sales ranks in product_details, seller/shipping/return/payment information in purchase_options, review information, protection plans and related-product sections. No search record in this capture supplied specs or brand. Returned fields vary; the observed additions are not a universal guarantee. The previously recorded 5.0 search versus 4.4/5.0 detail rating disagreement remains unresolved.

The Worker detail projection now exposes returned technical attributes, description/about-item fallback and selected review text through the fixed v2 fields. Unrequested fields remain excluded from that particular tool response; all retained detail data remains available in saved website source details. This adds no catalog calls.


## Live MCP modifier diagnosis — 2026-10-17

The two initial sump-pump requests proved provider connectivity but did not send any Prime refinement. `prime_only` was only enforced after normalization, and both responses omitted `prime` on every organic result. That is a confirmed outbound modifier mapping defect, not evidence of absent Prime inventory. The first request additionally lacked explicit shipping localization; the second fixed US locale/country but still omitted the Prime refinement.

The SerpApi adapter now maps the existing semantic fields independently from any future Creators adapter:

| MCP semantic input | SerpApi request | Local verification |
| --- | --- | --- |
| query | `k` | Returned subset only |
| marketplace US | `amazon_domain=amazon.com`, `language=en_US`, `shipping_location=US` | Other marketplaces unsupported |
| user delivery ZIP | `delivery_zip=<explicit ZIP>` | Region-specific cache key |
| rating_desc | `s=review-rank` | Numeric descending rating within retrieved subset, missing last |
| prime_only=true | `rh=p_85:2470955011` | Require explicit product `prime=true`; no free-shipping inference |
| pages | Explicit `page` per admitted request | No automatic pagination |
| exclude_sponsored | No invented upstream parameter | Remove known sponsored records locally; flag unknowns |
| budget/min_rating/review_count/features | No invented upstream parameters | Apply returned-data constraints locally and state coverage |

`rh` is serialized once with URLSearchParams; it is not pre-escaped. Plain and Prime requests have different retrieval keys. No `prime_only`, Creators delivery flag or generic `sort=rating_desc` is sent to SerpApi. Both region and refinement are provider translation concerns; the model uses stable semantic arguments.

Official SerpApi documentation supports `rh=key:value` refinements, `s=review-rank`, `delivery_zip` and `shipping_location`: https://serpapi.com/amazon-search-api and https://serpapi.com/amazon-filters . The US Prime facet value is independently recorded in this implementation's original empirical profile: https://github.com/danielrosehill/Claude-Amazon-Plugin/blob/master/profiles/amazon-us.json . SerpApi's docs do not promise that this specific Prime facet will be honored for every anonymous search; the saved responses offered no Prime facet to derive dynamically. Correct encoding is tested, but effectiveness remains an explicit live gate. Keep the strict local check until actual upstream evidence proves eligibility; never substitute the returned free-shipping facet.

No third provider call was made. The initial two-attempt ceiling remains exhausted. A user-supplied delivery region and approval for an additional metered request are pending before live verification of the refinement. No login or Amazon browsing is proposed.


### Corrected live result — 2026-10-17

With explicit operator ZIP 90042 and additional test allowance, SerpApi echoed every corrected modifier, including `rh=p_85:2470955011`, `delivery_zip=90042` and `s=review-rank`. It returned 48 organic results. The boolean field was absent, but individual product delivery arrays explicitly offered Prime delivery. Conservative normalization now accepts the exact “Join Prime to get FREE delivery” product-offer prefix as inferred eligibility and labels it membership-dependent; it does not accept generic free-shipping text and never overrides explicit false. A fresh public MCP call with zero allowed upstream requests reprocessed the persisted cache and returned 30 deduplicated, descending-rating products without a new catalog request. Total ledger is five attempts including the two historical probes, against the authorized ten. No product page was visited. Earlier pending statements in this characterization are historical; full evidence is in sump-pumps-mcp-live-evidence.json.
