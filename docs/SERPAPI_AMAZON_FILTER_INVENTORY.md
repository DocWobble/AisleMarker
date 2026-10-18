# SerpApi Amazon parameter and boolean inventory

Checked 2026-10-17 against current primary documentation. Scope: `engine=amazon` search, its published result schema, plus the documented switches on `amazon_product`. This is a documentation inventory, not proof every field is present for every query or that every product flag is accepted as an input. No paid requests were used for this research.

## Request switches

| Parameter | Search | Product | Meaning |
| --- | --- | --- | --- |
| `dc` | Yes | Not documented | Exclude autocorrected-query results |
| `no_cache` | Yes | Yes | Force retrieval rather than provider cache |
| `async` | Yes | Yes | Submit asynchronously; retrieve later |
| `zero_trace` | Yes | Yes | Enterprise-only storage suppression |
| `other_sellers` | No | Yes | Include other sellers; documented as a toggle without an explicit type description |
| `all_related_products` | No | Yes | Include all related items rather than the first page |

`no_cache` and `async` must not be combined. These are backend-owned execution controls, not shopper filters. The current release exposes no paid product-detail tool. See [Search parameters](https://serpapi.com/amazon-search-api) and [Product parameters](https://serpapi.com/amazon-product-api).

## Documented returned flags

The published search schema lists these **product booleans**, including those on organic/product sections:

| Field | Meaning | Current v2 plugin projection |
| --- | --- | --- |
| `prime` | Prime delivery signal | Exposed; explicit product delivery-offer inference is separately flagged |
| `sponsored` | Advertisement signal | Exposed; known ads excluded by default |
| `amazon_fresh` | Fresh signal | Exposed as a nullable boolean; strict local semantic filter available |
| `whole_foods_market` | Whole Foods signal | Exposed as a nullable boolean; strict local semantic filter available |
| `snap_ebt_eligible` | SNAP/EBT signal | Exposed as a nullable boolean; strict local semantic filter available |
| `amazon_brand` | Amazon brand | Exposed as a nullable boolean; strict local semantic filter available |
| `top_rated` | Top-rated badge | Exposed as a nullable boolean; strict local semantic filter available |
| `no_featured_offers_available` | No featured offer | Exposed as a nullable boolean; strict local semantic filter available |
| `climate_pledge_friendly` | Climate Pledge signal | Exposed as a nullable boolean; strict local semantic filter available |
| `small_business` | Small-business signal | Exposed as a nullable boolean; strict local semantic filter available |
| `works_with_alexa` | Alexa compatibility | Exposed as a nullable boolean; strict local semantic filter available |

Nested `purchase_options[]` additionally documents `free_with_subscription`, `free_with_ads`, `listen_with_amazon_music` and `no_featured_offers_available`. Filter entries expose `used` to indicate application. These are scoped result facts, not request switches. Missing means unknown; never automatically false. See the [Search result schema](https://serpapi.com/amazon-search-api).

## Shopper filters and modifiers

Amazon refinements are generally carried in `rh`, as comma-separated `key:value` pairs, derived where possible from returned `filters`. Sorting uses `s`; destination uses `shipping_location` and `delivery_zip`. Returned flags do not imply input support: do not send invented `amazon_fresh=true`, `whole_foods_market=true`, `snap_ebt_eligible=true` or `prime=true` request parameters. Our US Prime semantic input maps to `rh=p_85:2470955011`; numeric rating order is also applied locally. Other raw facet IDs vary by context and require evidence. See [Filters](https://serpapi.com/amazon-filters).

Current implementation handles ZIP, US country, Prime refinement, rating/price sort and local product constraints. Its `category` field is appended to keywords. A separate verified numeric `department_id` is applied as `rh=n:ID` together with keywords, avoiding the documented `node`/`k` incompatibility. Newest maps to `date-desc-rank`; numeric sorts also order all explicitly requested pages before the output limit. The plugin now accepts `store` (`any`, `fresh`, `whole_foods`) and `snap_ebt_only`, plus dedicated badge/featured-offer booleans. These are strict local checks on explicit returned flags, independent of Prime; missing evidence is excluded. They do not prove exhaustive local inventory, basket eligibility or delivery slots.

## Fresh and Grocery path

SerpApi's [organic-result examples](https://serpapi.com/amazon-organic-results) contain grocery products with `amazon_fresh=true` and others with `whole_foods_market=true`, alongside SNAP/EBT and delivery facts. This establishes documented extraction examples, not exhaustive local inventory or delivery-slot coverage. Product names containing “Amazon Fresh” alone are not store evidence.

Implement explicit store selection (`any`, `fresh`, `whole_foods`) and optional EBT constraints as stable semantic inputs, separate from Prime. Carry the user ZIP into every query and cache key; pass category/store refinements only where verified. Preserve boolean/null state and source evidence in the plugin projection. Filter Fresh/Whole Foods results by their own returned signals, without automatically imposing ordinary Prime behavior. Preserve pack size, unit price and delivery information when returned; do not invent a local stock count, delivery slot or basket availability.

The smallest useful proof is an explicit Grocery/Fresh query for the user's ZIP with a strict one-request ceiling, followed by inspection of actual store flags, refinements and delivery coverage. Keep ordinary grocery catalog discovery separate from a claim of complete Amazon Fresh fulfillment support. Do not add a generic raw-parameter escape hatch to the plugin.

The operator authorized ten total paid test attempts; the last live ledger verification recorded five consumed, including two historical probes. This research leaves that balance unchanged. No runtime or plugin behavior was changed here.

## Bundled instruction coverage

The complete option inventory now ships in `submission/aislemarker/skills/aislemarker-shopping/references/options.md`, linked by its SKILL.md. The operating workflow treats grocery-list assembly, Fresh, Whole Foods and SNAP/EBT as primary use cases, while clearly separating supported controls from unimplemented contract fields. A fuller Creators-based list is an implementation target; current SerpApi caps and provider accounting remain in force.


## Operator wiring audit — 2026-10-17

The semantic input, shared core parser, SerpApi translation, strict local filtering, nullable product projection, active discovery schemas and bundled skill/reference are now connected. Enabled flags combine with AND; store/EBT do not implicitly impose Prime. `featured_offer_only` requires explicit `no_featured_offers_available=false`; absence remains unknown. Known ads remain excluded by default; explicit inclusion permits validated records and marks them sponsored. Nested purchase-option flags remain offer-specific facts in retained source data, not general shopper filters. Raw provider switches remain backend-owned and are rejected as public query arguments.

No raw store-specific facet IDs were guessed and no paid facet-discovery/detail calls were added. Fresh/Whole Foods/SNAP/badge filtering is local to returned candidates, so absence from a filtered batch is not proof of no matching products. Per-criterion coverage reports actual unknown/excluded row counts. Existing catalog-cache entries can serve additional local constraints without new paid requests. Live store/inventory behavior still needs a separate provider-backed proof; current wiring tests use labeled fixtures with outbound networking disabled.


## Deployed operator integration proof — 2026-10-17

The later [27-check integration run](operator-integration-evidence.json) supersedes the earlier unverified live grocery boundary: one 90042 grocery search supplied explicit Fresh, Whole Foods, SNAP and badge facts, and cache-only predicates returned exact expected subsets. These are observed flags within one provider page, not proof of complete local inventory. Fixed documented sponsored redirect parsing and changed-body request replay error mapping; exact request formatting was checked before the live request. Eight of ten authorized provider attempts have now completed, with two remaining; [D1 evidence](operator-integration-ledger-evidence.json) independently records the echoed country/ZIP/sort and persisted ordered publication.
