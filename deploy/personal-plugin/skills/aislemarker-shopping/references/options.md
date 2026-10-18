# Shopping options and provider boundaries

This reference ships inside the plugin. Live tool discovery is authoritative. A user preference is not evidence of provider support; unsupported requirements must remain visible.

## Available structured search choices

US marketplace; explicit delivery ZIP; Prime-only; known-sponsored exclusion and unknown-sponsorship policy; rating threshold and strict/inclusive comparison; minimum review count; minimum/maximum budget; required/preferred features; excluded terms; query/category keywords; explicit pages and result count; relevance, price ascending/descending and rating descending; draft replace/append/keep; provider-call ceiling. Newest sorting is sent to the provider. Explicit known-ad inclusion is supported and labeled; exclusion remains the default. Numeric price/rating sorts span all requested pages before truncation, with missing values last. Category expands keywords; department_id enforces a verified numeric department refinement with keywords.

## Grocery and product preferences to offer when relevant

| Choice / returned flag | Status and interpretation |
| --- | --- |
| Amazon Fresh / `amazon_fresh` | `store: "fresh"`; strict local filter on explicit returned flag |
| Whole Foods / `whole_foods_market` | `store: "whole_foods"`; strict returned flag, independent of Prime |
| SNAP/EBT / `snap_ebt_eligible` | `snap_ebt_only: true`; product-level evidence only, no guarantee about fees or checkout |
| Prime / `prime` | Supported; preserve explicit evidence and inference warnings |
| Ads / `sponsored` | Known ads excluded by default; unknowns remain flagged unless excluded |
| Amazon brand / `amazon_brand` | `amazon_brand_only: true`; explicit boolean required |
| Top-rated badge / `top_rated` | `top_rated_only: true`; distinct from numerical rating |
| Featured offer / `no_featured_offers_available` | `featured_offer_only: true` requires explicit `no_featured_offers_available: false`; missing is unknown |
| Climate Pledge / `climate_pledge_friendly` | `climate_pledge_friendly_only: true`; explicit boolean required |
| Small business / `small_business` | `small_business_only: true`; explicit boolean required |
| Alexa compatibility / `works_with_alexa` | `works_with_alexa_only: true`; explicit boolean required |

Nested purchase-option flags (`free_with_subscription`, `free_with_ads`, `listen_with_amazon_music`, `no_featured_offers_available`) are offer-specific facts, not general search arguments. A returned filter's `used` flag describes whether that provider filter was applied. Missing booleans are unknown, not false. Enabled `_only` filters require explicit matching evidence (the featured-offer check inverts its negative flag); flags remain nullable in tool output. These local filters cover the retrieved subset, not the entire marketplace. All enabled constraints combine with AND. `store` defaults to `any`; each `_only` flag defaults to false (no restriction). Do not infer allergy safety, organic certification, store availability or EBT eligibility from names or neighboring products.

## Provider execution switches are not shopper options

SerpApi documents `dc` (exclude autocorrected results), `no_cache`, `async`, `zero_trace` (Enterprise), plus product-only `other_sellers` and `all_related_products`. These belong to runtime translation/operation. The plugin must not send raw provider switches, API keys or refinement URLs. Our public SerpApi release has no paid detail tool. `no_cache` and `async` are incompatible; no instruction grants permission to bypass caches or force additional spending.

Most shopping modifiers map to provider-specific refinements rather than input booleans. For SerpApi the runtime owns `rh`, `s`, country/ZIP and any verified department mapping; a future Creators adapter must translate the same semantic preferences through its own supported fields. Never copy SerpApi parameter names into a Creators request.

## Full-list target

Offer one named grocery list combining selections across batches, retaining missing items and substitution decisions. Today provider quotas, five queries per batch and 100 selected products still apply. The official-provider phase should support larger complete-list planning within confirmed runtime capacity. Request throughput, product coverage, content freshness and actual fulfillment remain separate facts. No shopping-account login, automatic basket creation or checkout is part of this workflow.
