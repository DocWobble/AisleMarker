# Current release-command update — 2026-10-28

One-command build/deploy/push is verified end to end. The new first-contact catalog directory and five-command help are live as Worker99a5baa8-7257-4ea3-9606-b7b94983a8d0; exact bundle70861fc4... and frozen client archive22960ea8.... Deployed HTTPS/OAuth/isolation/max0 checks passed; provider ledger remains12 and saved revisions were preserved. See [operator command](v4/RELEASE_COMMAND.md), [live receipt summary](v4/evidence/R0-live-verification.json) and [restart ledger](v4/STATUS.md). Fresh actual ChatGPT discovery/natural-language proof and final edited video/permanent reviewer URL/public portal gates remain pending; tally15/16. Dated sections below retain historical evidence.

---

# Current v4 status — 2026-10-27

**15/16 implementation checkpoints accepted. Production v4 and genuine private ChatGPT/human acceptance are complete; public submission remains incomplete.**

The current five-command client is frozen at0.4.0/contract4.0.0 on /mcp/v4. Renderer repair is deployed as version1b1a52b0-065a-4f0f-9067-f80c7dedb1d6, exact tested bundleb90a4fd...; saved list data and original expiry were preserved. Actual two-search/ordered-selection/publication/next-turn recovery and the owner’s visual/manual-link confirmation are recorded in [v4 host acceptance](v4/evidence/host-acceptance.md). Two of four newly authorized provider requests were used; earlier allowances below are historical.

The [v4 verdict](v4/VERDICT.md) and [running checkpoint ledger](v4/STATUS.md) are current authority. Final public preparation still requires the genuine recording, permanent demo URL as the last packaging step, and separate publisher/domain/portal scan/case/attestation receipts. Real nonbaseline provider credentials/visits remain explicitly unproven. No public submission or approval is claimed.

---

# Historical project status — 2026-10-18

**Stage: hardened production candidate with actual ChatGPT acceptance; public submission remains incomplete.** This dated section supersedes older status and allowance figures below.

- Production uses the TypeScript Worker and D1 with scoped anonymous OAuth, PKCE and browser-bound consent; session metadata alone grants no access. Exactly five public tools are advertised.
- Explicit publication creates a new immutable URL; replay is idempotent. Original source expiry is retained. Actual ChatGPT selection, reordering/removal and separate publications were independently checked in D1 and on public pages.
- Searches retrieve catalog candidate sets, not a fixed two-item list: two original provider responses contained 60 records each. Defaults returned 20 candidates per query; an expanded cache-only run returned 48 + 46 = 94 unique candidates, enumerated in pages of 30/30/30/4. Known sponsored rows were excluded. This is a retrieved catalog subset, not all Amazon inventory.
- The final ChatGPT publication is https://aislemarker.xyz/amzn/2htIoVvYCmXy . It contains exactly the requested two ASINs, revision 1. Original expiry: 2026-10-19T15:40:25.024Z. The owner separately confirmed both links and prices on the earlier two-item list; missing specifications remain explicitly unavailable.
- Provider ledger: **10 completed of the authorized cumulative 20; 10 remain**. A hard lifetime cap prevents date rollover from granting more credits. The new release-bundle checks use intercepted fake calls only.
- Production bundle SHA-256: `cf1f97b536a680e238749fbf03d0ea0c9b0d51e249c19524183b5bd937e1eff9`. An isolated offline checkpoint rebuild reproduced the bundle and assets exactly. The compiled-bundle oracle passed authorization, budgets, concurrency, immutable publication, injected D1 finish failure, process restart, provider failures and expiry checks.
- Private GitHub mirror: [DocWobble/AisleMarker](https://github.com/DocWobble/AisleMarker). Source, historical evidence, deployment checkpoints, generated bundles, development packages and the partial demo recording are included. Credentials, dependency trees and live databases are excluded.
- A complete hosted workflow video, publisher/domain verification and successful portal tool/skill scans and attestations remain submission gates. The partial public-list recording is not a full ChatGPT demo. Public package preflight rejects the missing recording URL.

The [release verdict](release-oracle/VERDICT.md) identifies expected/actual evidence and limits. Full validation counts and metadata-specific rechecks are in [validation-current.md](release-oracle/validation-current.md); package tests now pass 16/16. Historical source-only tests are distinguished from checks against the final compiled bundle.

---

# Historical project status — 2026-10-17

**Stage: working personal-account prototype proven in ChatGPT; public submission is deferred.**

This section supersedes the historical frontend-only and Python-hosting plans below. The single production authority is now the TypeScript Worker plus Cloudflare D1. No separate Python origin is required.

| Surface | Actual evidence |
| --- | --- |
| Worker | Existing `aislemarker-alpha`, attached to https://aislemarker.xyz; upload returned fetch and scheduled handlers. Operator integration fixes uploaded successfully; bundle SHA-256 `899473e2ca1318f7b4709c57c2dcb90294c21ac10bb50df6168ef2aed11c0aa2` (deployment receipt and post-upload public verification, 2026-10-17). |
| D1 | `aislemarker-runtime`, ID `519e1548-59a5-412c-9ed2-3178e7de3456`; both runtime migrations applied. Binding `DB` verified remotely. |
| MCP | Public legacy Streamable HTTP initialization succeeds; discovery exactly matches all six active exported definitions, including the unchanged `search_amazon_products` schema. Automatic session association persisted across separate public tool calls without a login or provider request. Fallback capabilities are private metadata only. |
| Homepage | `/api/search` uses the same `CatalogCore`, persistent cache and atomic request ledger as MCP; local workerd test proves saved publication and replay with no second upstream call. Invalid input, foreign Origin and oversized body return 422/403/413 publicly. |
| Saved pages | `/amzn/{slug}` renders saved publication snapshots in the approved Jinja page shell; ordered product rows retain descriptions, images, prices, fractional ratings, review counts, specifications and returned source facts. Generated saved `amazonUrl` anchors and disclosure are website-only. Public genuine three-product publication and two identical 200 reloads proven at 2026-10-17T05:29Z; source expiry remains 06:05:18Z. |
| Credentials | Attached SerpApi credential installed privately through the existing authenticated Codex Cloudflare plugin. `SERPAPI_API_KEY` and `SESSION_SECRET` secret names verified; values never printed. Operator tag `aislemarker-20` configured. No Cloudflare login or token extraction was required. |
| Retrieval guard | Operator authorized **10 total test requests**. Daily/monthly caps are 10; two separately observed 2026-10-15 probes are imported as historical ledger attempts. Production now records **8 completed attempts total** (2 historical + 6 Worker calls); **2 remain**. The operator integration test used one grocery retrieval; subsequent filtering, publication and reads used zero. |
| Cleanup | `*/15 * * * *` registered; scheduled handler scrubs expired payloads and records completion without deleting/refunding request reservations. Local handler invocation passed. Remote cleanup completion is now recorded at `2026-10-17T05:00:03.651Z`. |
| Visual assets | All twelve public page/static assets returned 200 and matched compiled SHA-256 hashes. Existing CSS, icons, fonts and responsive layout preserved; affiliate disclosure added. No fixtures deployed. |
| Validation | **66 Worker integration tests, 38 core tests, 67 contract tests** passed. Worker/core/contract TypeScript checks and contract drift checks passed. **uv run pytest: 89 passed, 1 PostgreSQL skip**; **uv run ruff check passed**. Wrangler dry-run passed (1495 KiB / 293 KiB gzip); remote bindings were checked separately because the dry-run uses API-managed configuration. |

Evidence: [worker-public-evidence.json](worker-public-evidence.json), [worker-deployment-evidence.json](worker-deployment-evidence.json). Reproducible commands and deployment configuration: [DEPLOYMENT.md](DEPLOYMENT.md), `deploy/runtime/config.json`.

## Operator integration test — 2026-10-17

Checked current SerpApi primary documentation and request serialization before the live query. Reproduced and fixed rejection of documented sponsored `/sspa/click` wrappers, retaining strict HTTPS/US-host/single-target/ASIN validation and website-only canonical destinations. Added regressions for default exclusion, explicit inclusion, incorrect/external/duplicate targets, contradicted sponsorship and all five sort mappings with exact ZIP/keyword/refinement encoding. The live replay test then exposed a second contract mismatch: changed arguments under an existing request ID were safely rejected as `conflict`; they now return `idempotency_mismatch` with `retry=never`. Local regressions cover both rejection and unchanged provider spend.

One live `rolled oats` search for the operator test ZIP 90042 returned 52 products, including four sponsored products. Independent D1 inspection confirmed SerpApi echoed `shipping_location=US`, `delivery_zip=90042`, `s=price-asc-rank`, and original 24-hour source retention. Resumed from cache after correcting an overly broad test assertion that mistook approved image-CDN URLs for destinations. The completed deployed test passed 27 checks: precise local-filter subsets, combined constraints, unknown required-feature disclosure, unchanged request replay, changed-body rejection, raw-provider-argument rejection, foreign-session denial, stale-edit rejection, ordered two-item publication, identical public reloads, correct website-only affiliate anchors and next-request persisted selection/publication. No Amazon destination was visited. Store and badge filters remain checks on explicitly returned facts within this retrieved subset; zero results do not establish absence from Amazon inventory.

| Live cached predicate | Matching products |
| --- | ---: |
| Exclude known sponsored | 48 |
| Require known sponsorship status | 4 |
| Fresh / Whole Foods / SNAP | 4 / 2 / 21 |
| Amazon brand / top-rated / featured offer | 0 / 2 / 0 |
| Climate Pledge / small business / Alexa | 26 / 8 / 0 |
| Rating at least 4 / strictly above 4 | 46 / 46 |
| At least 100 reviews / USD 1–20 | 32 / 43 |
| SNAP + rating at least 4 + price at most USD 20 | 21 |

Published [the selected two products](https://aislemarker.xyz/amzn/YFLefWTVK6Y4) and independently verified stored ASIN order, one persisted publication revision and a host-session binding. Eight authorized provider attempts are completed; two remain. All 66 Worker, 38 core, 67 contract and 89 Python tests passed (one PostgreSQL skip); TypeScript, Ruff, contract drift and public asset/schema/security-guard checks passed. These are deployed MCP-to-website checks; the earlier personal ChatGPT conversation remains the separate host acceptance evidence.

Reproduce without spending: `uv run python scripts/verify_operator_integration.py --max-upstream-calls 0` while this query's cache is active. Explicit `--max-upstream-calls 1` permits a single retrieval under the unchanged shared allowance; the script never retries automatically. Evidence: [operator-integration-evidence.json](operator-integration-evidence.json), [independent D1 verification](operator-integration-ledger-evidence.json), [deployment receipt](worker-deployment-evidence.json).

## 24-hour retention deployment — 2026-10-17T20:16Z

Changed production source/cache TTLs, wire replay bounds, offer-field projection/validation and Python defaults to 24 hours from retrieval. Workspace lifetime remains a fixed 24 hours; publication inherits the earliest workspace/selected-source deadline. Regression tests prove publication after two hours, reads immediately before expiry, expiry at the exact deadline and no extra provider request. All 53 Worker and 67 contract tests passed; Worker TypeScript, Python (89 passed, one PostgreSQL skip), Ruff and contract drift checks passed.

The authenticated migration dry-run found zero retained active cache, workspace, snapshot or revision rows; no production migration was applied and no expired data was revived. A local SQLite UP/DOWN test verified the guarded migration/rollback. Deployment succeeded. A genuine retrieval at `2026-10-17T20:14:32.133Z` expires at `2026-10-18T20:14:32.133Z`; all eight field freshness deadlines were checked for all three products. A new session reused that cache with zero dispatches and published [three products](https://aislemarker.xyz/amzn/a2esUsVizKY4) with exactly the original source deadline. Two public reads returned identical HTTP 200 pages with three correctly tagged website affiliate anchors; no Amazon destination was visited. Seven authorized test calls have been consumed; three remain.

Evidence: [retention-24h-live-evidence.json](retention-24h-live-evidence.json), [migration dry-run](retention-24h-evidence.json), [migration and rollback procedure](migrations/2026-10-17-retention-24h.md). The earlier personal-account publication below expired under its original one-hour policy and is historical proof.

## Actual personal ChatGPT acceptance — 2026-10-17

Connected the owner-approved private [AisleMarker Runtime](https://chatgpt.com/plugins/plugin_asdk_app_6ad3b4ef3b4481919f78fa1ff04e5aef) to the deployed HTTPS MCP endpoint. Used Plugin Creator to attach the existing shopping skill and option reference to the generated App-backed plugin while preserving its App ID and presentation; version 1.0.1/release `pluginrel_6ad3b54302548191aed8254d49e6715e` was read back successfully. The signed-in page shows both the App and skill and provides Try in chat.

In the actual personal [test conversation](https://chatgpt.com/c/6ad3b573-463c-83e8-a2bb-0c005eee180e), ChatGPT asked for the missing five-digit ZIP before searching. Given the operator's test ZIP 90042, it returned three rating-sorted Prime-offer candidates with one provider call. On the next instruction it selected candidate 3 followed by candidate 1, published exactly those two, and recovered the same stored list on a later turn without another search. It stated that Amazon orders, checkout and order history are outside the integration.

Verified https://aislemarker.xyz/amzn/5hQstV9mVLtk twice: both 200, byte-identical, exactly two website affiliate anchors in requested ASIN order (`B0FKD5W3H8`, `B0HJ4MW1NY`), correct `aislemarker-20` tag and Associate disclosure. No Amazon destination was visited. Independent production D1 reads confirmed six completed attempts total, the two persisted items/order, completed search/edit/publication operations, and a non-null host session binding. Four of the ten authorized test calls remain. Source expiry stays 2026-10-17T18:52:00.442Z.

Evidence: [personal-account-acceptance.json](personal-account-acceptance.json), [personal-account-ledger-evidence.json](personal-account-ledger-evidence.json), [private-plugin-evidence.json](private-plugin-evidence.json). The exact saved account source is in `deploy/personal-plugin/`; its private account-bound ZIP is `dist/aislemarker-personal-account.zip`. It contains the verified account App reference and is not a public-submission archive. The earlier standalone package is retained separately; the App-backed runtime is the tested prototype.

## Security and integration correction — 2026-10-17

Reproduced a session-to-anonymous access failure: the same caller and creation request ID could retrieve a session-owned workspace through anonymous bootstrap and receive its fallback capability. Separated session/anonymous admission namespaces and excluded session rows from anonymous lookup, including rows written before this fix. Added regressions for all workspace-tool foreign selectors, same request ID across sessions, changed-body replay, and the historical-row path. Public zero-provider-call verification now checks the request-ID attack and foreign selector denial against the deployed Worker; both passed.

Reproduced stale-fact replay after an original cached source deadline. Wire-operation expiry now inherits the earliest expiry in the returned facts rather than a fresh one-hour replay window. Reproduced HTTP 200 on expired publications and changed it to 410; the original real publication was observed returning 410 with product content and affiliate anchors absent. Reproduced unbounded batch output during state pagination, paginated all three collections, and bound signed cursors to page size as well as workspace/version.

Deployment now rebuilds templates/assets and the Worker before upload and saves a deterministic source/bundle checkpoint in `dist/runtime/releases/`. [release-restore-evidence.json](release-restore-evidence.json) records an extracted rebuild matching the deployed bundle byte for byte using existing installed dependencies; private dotenv files are excluded. This does not claim a Git remote or database-restore test.

Created the private USER-scoped [AisleMarker development plugin](https://chatgpt.com/plugins/plugins_6ad3b3903b148191a7a8009fce6cf365), release `pluginrel_6ad3b39139948191b1ea0c13ef779244`. The signed-in ChatGPT detail page shows one MCP server and one shopping skill. Its starter button redirected to a desktop-launch page; no ChatGPT tool invocation was observed. Public review was not submitted. [private-plugin-evidence.json](private-plugin-evidence.json) records the exact archive and release. Updated review cases to the ZIP-aware v2 selection/publication workflow; they remain unrun in ChatGPT.

The public domain challenge handler is deployed and returns 503 because no portal challenge token is configured. All checks in this correction requested zero provider calls; allowance remains five of ten. Actual host execution, publisher/listing material, and D1 backup retention/restore remain open.

## Final integration ownership and independent acceptance — 2026-10-17T05:29Z

The operator assigned final integration and deployment management to this session. Rechecked the actual authenticated Worker settings, deployment and D1; the existing `facd058a-959d-4e85-acfe-322446b6eccd` deployment serves 100%. No code deployment was needed for this acceptance check. The configured ten-request ceiling remains unchanged.

A fresh anonymous MCP session replayed the genuine US/90042/Prime sump-pump query with `max_upstream_calls=0`, recording one cache hit. Selected three returned products with `edit_list`, published revision 1 through `publish_list`, then fetched the saved website twice: both 200 and byte-identical. The page contains exactly three generated Amazon product anchors with `aislemarker-20` and the Associate disclosure. All MCP tool responses validated against live discovery schemas, contained no direct Amazon product links and reserved/dispatched zero provider requests. No Amazon link was followed. The publication inherits the original source deadline, 2026-10-17T06:05:18.018Z; this is a time-bounded integration test, not a permanently fresh demonstration.

Public test list: https://aislemarker.xyz/amzn/XJokGeQhRs0C. Sanitized receipt: [final-integration-evidence.json](final-integration-evidence.json). Independently verified D1 before publication: five completed provider attempts, zero publication revisions, cleanup completion recorded. Post-publication read-only D1 verification confirms the saved slug, three revision items, original expiry and unchanged five completed provider attempts. No provider request was needed.

Fresh checks: 44 Worker, 38 core and 66 contract tests; 81 Python tests passed with one PostgreSQL skip. Worker/core/contract TypeScript, contract drift, Ruff and whitespace checks passed. All twelve public assets match compiled hashes; six-tool discovery, session persistence and request guards passed.

Release sequence under the integration owner:

1. Personal-account vertical slice completed: ChatGPT asked for ZIP, searched once, selected two ordered products, published them, and recovered the persisted list on a later turn. D1 independently confirms the host session binding, completed operations, exact ASIN order and six total requests. Broader adversarial and production acceptance remains separate from this prototype proof.
2. Public submission is explicitly deferred by the owner until the personal prototype is working. Public-listing material is not a blocker to the private prototype. `package_plugin.py --development` builds the private test package without public-review requirements.
3. Resolve D1 managed-backup retention versus source-data expiry. Active-row cleanup and source-bound rendering are verified; backup deletion is not.
4. Source checkpoint now exists: the deployed release receipt links a deterministic ZIP containing 99 hashed build/package inputs and the exact Worker bundle. Extracting it and rebuilding with the existing installed dependencies produced the identical bundle SHA-256. Git commit/remote publication and a fresh dependency-install reproduction remain separate unperformed checks.

Live Fresh/Whole Foods/SNAP coverage and affiliate attribution/commissions remain unverified. Homepage popularity aggregation and persisted click analytics are outside the current transaction path. Do not expand the ten-call cap or turn these gaps into fabricated outcomes.

## Search-option wiring audit — 2026-10-17

Reconciled every shopper search choice in the bundled skill/reference with the executable public contract and backend. Before the fix, all fifteen initial option regressions failed: Fresh/Whole Foods/EBT/badge inputs were absent, newest and ad inclusion were rejected, and multipage numeric sorting was not applied across the full selected subset.

Implemented shared structured controls through public schemas, core validation, provider translation, local enforcement, nullable product output, saved publication data and bundled instructions:

| Control | Execution and evidence boundary |
| --- | --- |
| `store` (`any`, `fresh`, `whole_foods`) | Strict local check of `amazon_fresh`/`whole_foods_market`; independent of Prime. Missing/false excluded when selected. No unverified store facet IDs or extra discovery calls. |
| `snap_ebt_only` | Explicit `snap_ebt_eligible=true`; no basket/fee/checkout guarantee. |
| `amazon_brand_only`, `top_rated_only`, `climate_pledge_friendly_only`, `small_business_only`, `works_with_alexa_only` | Strict explicit returned booleans; missing remains null and cannot satisfy the filter. |
| `featured_offer_only` | Requires explicit `no_featured_offers_available=false`; absence is unknown. |
| ZIP, US and Prime | Existing country/ZIP/refinement mapping retained; conservative Prime inference remains disclosed. |
| Newest, numeric price/rating order | Newest maps to documented `date-desc-rank`; numeric sorts span all requested pages before result truncation, zero handled correctly and missing values last. |
| Category / department | Category remains documented keyword assistance. A verified numeric `department_id` composes `rh=n:ID` with keywords/Prime, avoiding the documented `node`/`k` conflict. |
| Ads / unknown sponsorship | Known ads excluded by default. Explicit inclusion preserves validated sponsored records, marks them, and changes the saved-page disclosure. Unknown sponsorship still follows its own selected policy. |
| Existing budgets, ratings/comparison, minimum reviews, features, excluded terms | Regressions cover inclusive/strict thresholds, zero prices, compound AND constraints, specification names and negative feature evidence. Missing hard feature evidence remains flagged. Preferences affect relevance; explicit numeric/newest sort takes precedence. |
| Pagination, result count, batch/draft mode, call ceiling | Existing bounded contract preserved. Additional local constraints reuse the same catalog cache; source expiry and counting do not restart. |

Returned flags are exposed as boolean/null. Per-criterion coverage now reports actual missing-evidence and excluded-row counts; counts are independent and may overlap. The frozen legacy tool schema is unchanged; the plugin uses v2 for these controls. Raw provider execution switches, raw refinements and credentials remain rejected public arguments. No paid detail tool was restored.

Validation: **44 Worker tests (25 new operator regressions), 38 core, 66 contract, 81 Python** passed; PostgreSQL integration skipped once. Worker/core/contract TypeScript, contract drift, legacy schema check, Ruff and diff checks passed. Fixture tests run with outbound networking disabled. Public deployment/discovery exactly matches exported schemas; a public request carrying all new argument types with `max_upstream_calls=0` reached the budget guard (`call_limit_reached`) and reserved/dispatched zero requests, proving acceptance without paid retrieval. Full public asset/health/session checks passed. Evidence: [search-options-public-evidence.json](search-options-public-evidence.json), [worker-public-evidence.json](worker-public-evidence.json), [worker-config-evidence.json](worker-config-evidence.json).

Read-only D1 verification shows the existing five attempts remain five against unchanged ten-call daily/monthly limits. No paid request was added in this audit. Live Fresh/Whole Foods/SNAP inventory and facet coverage remain unverified; these predicates are proven against explicit returned facts, not a claim about whole-store availability. Provider mappings checked against [SerpApi search documentation](https://serpapi.com/amazon-search-api). Current instructions/reference: [bundled options](../submission/aislemarker/skills/aislemarker-shopping/references/options.md).

## Independent deployment recheck — 2026-10-17T04:57:36+00:00

Public health and six-tool MCP discovery were independently rechecked successfully. Authenticated settings confirm D1, associate tag, provider/session secret bindings, enabled retrieval, 2/day and 2/month caps, the fifteen-minute schedule and the recorded current deployment. Read-only production SQL returned 0 provider attempts, 0 publication revisions and no cleanup completion marker. No provider request or remote write occurred; genuine catalog/publication, cron completion and ChatGPT proof remain pending.

## Corrected live Prime/ZIP proof — 2026-10-17T05:06:59.021343+00:00

Operator supplied US ZIP 90042, made US the default country, and authorized up to ten total testing requests. Imported the two previously documented standalone catalog attempts into D1 as explicitly historical operations (using their actual 2026-10-15 timestamps), without inventing website traffic or resetting/refunding any reservation. Raised daily/monthly application caps to ten. After the corrected call, read-only production SQL shows five completed attempts: three real Worker searches plus two historical probes. Five remain. No further paid retrieval is needed to use the current result set.

The third Worker search sent `engine=amazon`, `amazon_domain=amazon.com`, `language=en_US`, `shipping_location=US`, `delivery_zip=90042`, `rh=p_85:2470955011`, `s=review-rank`, `page=1`, `k=sump pumps`. SerpApi echoed all modifiers and returned 48 organic records, with estimated total-results count 436. Missing boolean flags initially still caused zero strict matches; source delivery arrays supplied explicit product-level “Join Prime to get FREE delivery” offers. The adapter now recognizes that narrow offer text as inferred eligibility, with a preserved warning that membership is required. It does not infer Prime from generic free delivery, generic signup banners or faster shipping, and explicit `prime=false` takes precedence.

After deploying this normalization fix, a schema-validated public MCP replay with `max_upstream_calls=0` returned **30 deduplicated products** (the requested maximum), all with explicit Prime delivery-offer evidence and numeric descending ratings. Accounting showed **one cache hit, zero dispatched/consumed calls**; subsequent state read found the same workspace and 30 products with zero calls. Original retrieval/expiry deadlines were preserved across deployment and normalization. No public list was published and no Amazon links were visited. This proves the MCP search/cache path, not a complete ChatGPT-host invocation or final checkout eligibility.

Evidence: sump-pumps-mcp-live-evidence.json; the earlier strict-boolean response is retained in sump-pumps-mcp-prime-boolean-evidence.json and the country-only response in sump-pumps-mcp-us-country-evidence.json. New local tests cover conservative delivery-text inference including negative/contradictory cases and zero-call cache reuse. Final core tests: 38; Worker tests: 19; Worker TypeScript passed. Earlier in the same release turn contracts passed 66, Python passed 81 with one PostgreSQL skip, and Ruff passed. Current deployment and D1 independently rechecked. Remote cleanup completion is also now observed; managed backup retention remains unverified.

## Prime modifier correction — 2026-10-17

Diagnosed a second independent adapter defect: MCP `prime_only=true` had never been translated into an upstream SerpApi Prime refinement. Added the US `rh=p_85:2470955011` mapping and tests for once-only URL encoding, no Creators/request-semantic field leakage, isolation from unfiltered cache entries, and end-to-end MCP ZIP/Prime/rating modifier propagation. Unknown returned eligibility remains excluded. The old two searches therefore do not validate the corrected Prime path. The operator supplied ZIP 90042 and US as the default country. Corrected modifier translation and US-default/explicit-ZIP instructions are deployed and live discovery matches all six exported tools. Additional request approval remains pending; no quota was raised and no third provider request was made. See SERPAPI_ENDPOINT_CHARACTERIZATION.md for exact mappings, primary documentation and the unverified facet-effectiveness boundary.

## Live sump-pump MCP proof and explicit delivery region — 2026-10-17T05:02:40.623129+00:00

Used the Plugin Creator existing-server guidance to discover and JSON-schema-validate actual public MCP `search_products` input/output, initialize the MCP connection and associate state through host-style session metadata. This is a protocol/client probe, not an actual ChatGPT plugin invocation. Requested sump pumps, `sort=rating_desc`, `prime_only=true`, one page and `max_upstream_calls=1`. Two total genuine provider attempts were consumed, with no automatic retries or additional detail calls. Both returned HTTP 200/Success upstream. The first returned 48 organic listings with Pakistan delivery/PKR prices and no Prime flags; the adapter had omitted shipping localization. After setting documented `shipping_location=US` and `language=en_US`, the second returned 52 US/dollar listings, again with no explicit Prime flags. Both model-visible product lists were empty because unknown Prime eligibility is excluded. This does not establish that no eligible sump pumps exist. Evidence: sump-pumps-mcp-initial-evidence.json and sump-pumps-mcp-live-evidence.json. Saved session-state reads consumed zero additional requests; no list was published and no Amazon URL was visited.

Fixed provider localization and numeric descending rating order within the retrieved subset. Following the operator correction, the deployed MCP instructions and source plugin skill now require ChatGPT to obtain the delivery country and five-digit US ZIP explicitly before metered search, never infer localization, use v2 `delivery_zip` on each query and reject unsupported-country assumptions. The previously rejected ZIP field now propagates through the core to SerpApi and participates in the persistent cache key. Legacy tool schema remains unchanged; instructions direct location-aware use to v2. Skill source: submission/aislemarker/skills/aislemarker-shopping/SKILL.md. No plugin was uploaded or submitted and no third provider request was attempted. ZIP-specific live behavior and actual host skill loading remain unverified.

Validation: 37 core tests, 19 Worker tests, 66 contract tests, Worker TypeScript checking, contract export/drift checking, skill frontmatter parsing, 81 Python tests (one PostgreSQL skip) and Ruff passed. New fixture coverage proves numeric rating order, strict known-Prime selection, US localization, ZIP propagation and separate cache retrieval for different ZIPs. The shared initial two-request ceiling is exhausted; retain it until the operator authorizes further live testing. Do not treat the older zero-attempt observations below as current.

## Source freshness and list identity

Every retrieved product retains its source `fetchedAt` and `expiresAt` through cache reuse. Publication expiration is the minimum source deadline of all selected products, capped by the workspace lifetime. Draft edits, page reads and republishing never restart that clock. A regression test republishes the same URL thirty minutes later and proves its deadline is unchanged. Source data is hidden at read time when expired, independently of cron timing. Current production uses a **24-hour source lifetime from original retrieval**, including offer fields; session association lasts at most 24 hours. Earlier configured one-hour records are historical; expired payloads are not resurrected.

No automatic refresh was added. SerpApi documents one `asin` per `amazon_product` request; Amazon Creators `GetItems` supports up to ten `itemIds`. The per-product detail path is retained internally for future provider work and is unavailable through public discovery or dispatch. Future refresh should retain selected ASINs/order and stable affiliate links separately from expiring facts, update only successfully retrieved fields, and preserve old deadlines on failures. This is future work, not a claim about a deployed refresh feature. Sources checked 2026-10-17: [SerpApi product API](https://serpapi.com/amazon-product-api), [Amazon GetItems](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/api-reference/operations/get-items).


## Operator simplification — catalog-only SerpApi release

Removed `get_product_details` from public discovery and dispatch. Its schema and internal core remain development-only for a future official-provider migration; no client can invoke a paid ASIN lookup on the deployed Worker. Added a negative HTTP test proving direct calls to the retired name consume zero requests. Six active tools remain: `open_workspace`, `search_products`, `get_list_state`, `edit_list`, `publish_list`, and legacy `search_amazon_products`.

MCP initialization instructions and the search description now direct ChatGPT to use its own Google/web search with exact product names/models/ASINs for additional facts, prefer manufacturer documentation, cite those sources, and distinguish external research from catalog evidence. The backend performs no LLM call, web-research call or automatic Amazon visit. AisleMarker returns useful catalog-level data and AisleMarker publication URLs; direct Amazon affiliate destinations remain website-only. No Google tool availability or actual host research is claimed by this backend. The development package description carries the same scope.

## Remaining external proof and scope boundaries

- Real ZIP/Prime-modified MCP search, cache reuse and a populated public saved publication are proven above. Actual ChatGPT account acceptance remains pending. No Amazon visit occurred.
- Test in the operator's fresh ChatGPT connection before submission. Successful legacy SDK HTTP probes do not establish actual ChatGPT behavior or approval.
- First remote cron completion is observed. Active-row scrubbing does **not** prove deletion from Cloudflare D1 Time Travel/managed backups; retention and source requirements remain unverified.
- Genuine SerpApi retrieval and application-ledger allowance are proven. Independent provider-account balance, affiliate account standing/attribution, commissions and revenue remain unverified.
- Newest sorting and optional labeled sponsored-result inclusion are implemented in v2 and regression-tested as described above. Live provider effectiveness remains bounded to observed evidence. The public homepage keeps its approved supported controls.
- Homepage popularity panels still contain no activity-derived list aggregation. `/api/events` now stores anonymous daily click totals; see the 2026-10-18 telemetry update below. Neither is needed for the requested catalog transaction path.
- No broad Git staging/commit, remote push, plugin packaging/submission or automatic paid refresh occurred. Existing mixed working-tree changes were preserved.

---

# Historical status and release evidence

# Current project status — 2026-10-16

**Stage: public frontend alpha; visual direction approved by the operator. Public catalog transactions are not connected.**

This section is the authoritative current project-status summary. Historical evidence below records earlier states and does not override this section. Implementation contracts live in FRONTEND_HANDOFF.md; runtime placement is in DEPLOYMENT.md; visual details are in FRONTEND_ALPHA.md. Fresh observations are saved in project-status-evidence.json.

## Current state

| Area | Status | Evidence / boundary |
| --- | --- | --- |
| Visual contract | Implemented; operator approved the look on 2026-10-16 | Original four desktop/mobile mockups preserved in ui-contracts/. Responsive homepage, results table/cards, pixel SVG brand, horizon, icons and self-hosted font implemented. |
| Public website | Live | https://aislemarker.xyz. Homepage, About, Privacy, Terms, Support and six inspected static assets return 200; deployed static bytes match local source hashes. |
| DNS and HTTPS | Working | Enabled Cloudflare Worker custom domain; HTTPS responses verified. Email records preserved. |
| Active release | Serving 100% of traffic | Worker aislemarker-alpha; deployment f1bd98ee-2bec-4fc5-a8be-08178c4d72ac; Worker version cc51ee61-7300-4ec3-920c-50fe05ae7a88. Version and deployment IDs are distinct. |
| Public dynamic endpoints | Disconnected, explicit 503 | POST /api/search, /api/events and /mcp. /healthz reports frontend=ready, backend_connected=false. No BACKEND_ORIGIN or other Worker bindings exist. |
| Public saved results | Not connected | Unknown /amzn/{id} returns 404. There is no remotely connected results database. |
| Local backend | Implemented and tested | FastAPI, maintained MCP SDK transport, provider adapters, whole-response snapshots, normalization/ranking, cache, database persistence, quota accounting, saved 12-character URL IDs, click telemetry and real-activity trend aggregation. |
| Product data | Rich fields retained | Prices, ratings, review counts, images, descriptions, specifications and selected-product source data retained. Legacy content flags do not suppress them. Credentials remain private; direct Amazon product links are excluded from plugin output. |
| Ratings and sorting | Implemented | Fractional rating bars tested for every tenth from 0.0 to 5.0. Price sorting includes zero and keeps missing prices last. Newest remains disabled until source release dates are available. |
| Homepage top lists | Rendering/aggregation implemented; public lists empty | Counts must come from actual qualifying activity. The static alpha does not collect/search against the backend, so it cannot yet update these public panels. No popularity counts were invented. |
| Local configuration | Development, offline | SerpApi selected; live requests disabled; no provider credentials or local support contact configured; operator tag aislemarker-20 configured locally. SQLite selected. Public exported Support separately uses hello@aislemarker.xyz. |
| Support mail | Forwarding rule enabled; delivery untested | Existing hello@aislemarker.xyz rule is enabled. No test email was sent. |
| Local validation | Latest run: 64 passed, 1 skipped; Ruff and Node wrapper checks passed | PostgreSQL integration skipped in the latest run because no disposable database was supplied. Validation did not consume catalog credits. Sixteen current HTTP route probes saved separately. |
| Affiliate / ChatGPT release | Not established | Associates application/acceptance, assigned tracking tag, official Creators eligibility, fresh public ChatGPT connection, submission and monetization remain unverified. |
| Source control | Local changes not checkpointed | HEAD efa16b4fa1012ed91dbc93e6f2f7d678bbbc6bf0 predates this implementation. Capture at inspection: 34 modified tracked files and 27 untracked files, before this status evidence file. No Git remote configured; no push/PR completed. |

## Next work, in dependency order

1. Review and checkpoint the existing mixed implementation changes in Git; configure a remote if desired. No automatic broad staging or commit was performed for this status task.
2. Establish the remote Python runtime and durable database. Hosting/database access and any billing decision are unresolved; no paid service was activated.
3. Migrate the remote database and configure the existing Python service with the public origin and real support contact. Connect the Worker via BACKEND_ORIGIN while preserving all bindings.
4. Install intended provider credentials server-side, reconcile the actual provider allowance, and deliberately enable budgeted live calls. Re-run a genuine search, saved-page reload and runtime-restart persistence check against the public origin.
5. Verify public analytics and click collection, then the SDK/MCP path and a separate fresh ChatGPT connection. External webhook destinations have not been specified or implemented.
6. Complete affiliate enrollment/account configuration and verify real website links/attribution separately. Existing website link builders require a real tag; pre-affiliate startup and the public footer do not claim membership.

The local Worker runtime core now persists selected-product affiliate URLs in publication revisions and compiles products from workspace batches; see runtime/CORE_STATUS.md. Public transport/website integration and deployment remain unfinished. These are not part of the delivered frontend-alpha acceptance. No sales, commissions or received revenue have been established.

Affiliate research 2026-10-16: [AFFILIATE_PUBLICATION.md](AFFILIATE_PUBLICATION.md) records Amazon's explicit self-created Special Link mechanism, the existing publication-only implementation, and a fresh 31-passing-test local workerd/D1 run. Link construction needs the ASIN and assigned tracking tag, with no additional provider request or automated Amazon visit. Production tag configuration, account standing, public integration, disclosures, authenticated tagging validation, content-source permissions and commission attribution remain external gates. Current Amazon rules for displayed prices/availability and reviews/star ratings require separate source-permission resolution; rich-field display behavior was not changed by this research.

Operator follow-up: supplied `aislemarker-20`, now configured in the ignored local `.env`. Production Worker configuration remains pending its adapter/deployment; account standing and attribution remain unverified. The 24-hour source-age expiry is preserved: publication/republication cannot extend product freshness, and expired list reads hide all items. This addresses stale display; source conditions are separate. No live retrieval or deployment was enabled.

Operator-confirmed release sequence: finish the SerpApi end-to-end path with `aislemarker-20`, verify it in the operator's ChatGPT account, then submit the plugin. The operator reports ten commissions as the Creators API access/migration trigger. Creators API credentials are not a prerequisite for implementing the initial SerpApi runtime or retaining useful returned product data. No additional source-permission display suppression was introduced. Public integration, account testing and submission have not occurred in this follow-up.

Affiliate-only follow-up: extracted the Worker pure link builder into `runtime/src/core/affiliate.ts` and connected it at the existing publication point, adding defensive ASIN/tag validation. Hardened Python official-link validation against malformed URLs/ports. Offline tests verify `aislemarker-20`, selected-only ordered snapshots, persistence, expiry, idempotency, source-tag override, plugin exclusion, zero added catalog calls and pre-affiliate republishing. Latest results: 35 core tests, 66 contract tests, core typecheck, 81 Python tests (one PostgreSQL skip) and Ruff passed. The renderer must use `amazonUrl` exclusively for purchase anchors; raw provider provenance is not a purchase-link fallback. See AFFILIATE_PUBLICATION.md for the handoff. Runtime deployment and plugin work remain owned by the separate instances; no remote changes or Amazon visits occurred.

The operator's accepted frontend-first scope permits the current catalog-disconnected public alpha. Visual approval is not a claim of complete public product functionality or external approval.

---

The following sections are retained as historical evidence, including superseded restrictions and older validation counts.

# Historical release evidence — 2026-10-13

**Public MVP is not complete.** The local backend transaction, operational controls, provisional website and fixture-based provider migration are implemented. Real catalog retrieval, hosted HTTPS, fresh ChatGPT connection and submission remain unverified.

## Milestone evidence

| Milestone | Implemented behavior / files | Executed checks and actual observation | External needs / remaining failures |
|---|---|---|---|
| 1: local vertical slice | `mcp_server.py`, `schemas.py`, `providers/`, `ranking.py`, `search_service.py`, `persistence.py`, `web/` | Actual SDK HTTP discovery/call returns typed results and a stored matching page; mock HTTP adapters validate source normalization. Inspector discovers exactly `search_amazon_products`, its schema and output schema. No affiliate URLs in MCP; unverified distribution permission withholds the entire product list, including identifiers. | Real SerpApi key/tag and distribution permissions missing; fixture results are not proof of live retrieval. |
| 2: integrity | Config, cache leases, atomic reservation ledger, short-lived failure cache, request guards, telemetry, migrations, local CLI | Concurrent identical successes/outages use one catalog request. Parallel unique searches stop at caps; ambiguous failures remain counted. Validation, hostile origins, body size, timeout, cache and persistence tests pass. | Real account usage reconciliation not run. Single-instance rate limiting requires Cloudflare edge limits when deployed. |
| 3: website | Replaceable Jinja templates and CSS, homepage/API search, ordered results, policy/support routes, click events and closed-vocabulary trends | Local routes return expected statuses, escaped content, affiliate disclosure, correct anchors and truthful empty/error/expired states. Trends require minimum counts; personal/sensitive text never becomes a trend. | Actual publisher/support contact and public policy publication missing. Styling provisional pending supplied mockups. |
| 4: migration | Current OAuth Creators adapter, provider factory, persisted IDs, explicit batch refresh, migration docs | HTTP test shuts bootstrap server down, changes provider/configuration only, restarts with same DB, loads old URL gracefully and executes new unchanged MCP tool. Mocked OAuth/SearchItems/GetItems validate current request shapes. | Real Creators credentials/eligibility, quota, attribution and licensed rendering unverified. |
| 5: deployment/submission | Dockerfile/lock/start script, deployment docs, public verify script, separate submission draft/generator, five positive + three negative cases | Docker image builds; real container process restart preserves the stored fixture page and provider count. Inspector unconfigured call returns provider_unavailable with no products. | Existing Cloudflare token rejected. Domain registration in progress per operator. Durable hosting/DB decision, all live credentials, public access, ChatGPT/demo, publisher identity, icons and countries still needed. No ready ZIP/upload/approval/publication claimed. |
| 6: visual contract | Functional semantic HTML, isolated templates/styles | Backend behavior independent of final styling. | Operator mockups not supplied; final styling intentionally pending. |

## Saved observations

- `test-results.txt`: **39 passed**, including an actual disposable PostgreSQL 17 integration covering migrations, concurrent quota reservations and record persistence; one upstream Starlette TestClient deprecation warning. SQLite and PostgreSQL checks used the same application models.
- `lint-results.txt`: Ruff reports all checks passed. JavaScript syntax check and wheel build passed; the wheel includes templates and static assets.
- `mcp-inspector-tools.json`: actual Inspector tools/list response from loopback HTTP.
- `mcp-inspector-unconfigured-call.json`: actual tool call with unavailable SerpApi configuration; `isError=true`, `status=provider_unavailable`, empty product list and persisted error-page URL. The production base URL here is configured metadata; it is not public reachability evidence.
- `docker-restart-evidence.json`: real Docker restart with fixture data, persisted search ID, HTTP 200 after restart, provider count unchanged.

All Amazon anchors are inspected as HTML strings. No tests or scripts visit an affiliate URL, launch Amazon automatically, simulate clicks or purchases. Outbound telemetry tests POST directly to the first-party collection endpoint. No commissions, sales or order-level attribution have been fabricated.

## Acceptance status

A local discovery: passed; public discovery pending. B genuine catalog retrieval: blocked by key. C deterministic ranking: passed for covered explicit evidence/unknown/negative cases. D permalink/reload: passed locally. E attribution structure: passed fixtures; real account attribution pending. F hard ceilings: passed local concurrency/outage checks. G persistence/migration: passed fixture/restart checks. H telemetry: passed, with sales expressly separate. I trend privacy/escaping/secrets: passed for tested cases. J public installation/fresh ChatGPT search: pending.

Do not call this production-ready or commission-bearing until the live path and real Associates tag are verified. No automated test proves directory approval, Associates review, official eligibility or settled money.

## Domain verification — 2026-10-14

Live DNS confirms aislemarker.xyz delegates to gwen.ns.cloudflare.com and razvan.ns.cloudflare.com. Cloudflare SOA is present. Apex A, AAAA and CNAME lookups returned no answers, and HTTP/HTTPS homepage, healthz and MCP probes failed address resolution. Domain delegation is established; public service routing and HTTPS remain pending. The existing Cloudflare API token still returned 401 Invalid API Token. Sanitized evidence is in `domain-verification-2026-10-14.json`.

## Cloudflare access repaired — 2026-10-14

The official cloudflare-api MCP server is now explicitly registered and OAuth-authenticated. Actual MCP tools/list discovery returned docs, search, whoami and execute. Using search then a read-only execute GET /zones filtered to aislemarker.xyz returned HTTP 200, success=true and zone status active. Account/zone/DNS read authorization is verified; the invalid environment API token is no longer a blocker for this MCP path. Production deployment, service DNS routing, catalog/affiliate credentials and deployment-specific write permissions remain separate gates. No Cloudflare resources were changed during verification.


## SerpApi manual corrections — 2026-10-14

Implemented the documented `specs` search-result object rather than
`specifications`. Missing sponsorship status remains unknown and is visibly
flagged on MCP findings and website listings, with the configurable ranking
penalty; explicit sponsored entries and ad redirect links are rejected.
Both supplied product links are checked for US Amazon identity and matching ASIN.
Malformed metadata and pending upstream statuses fail safely.

Added `ENABLE_LIVE_PROVIDER_REQUESTS=false` independently of the paid-plan ceiling
override. Credentials alone cannot enable live searches or explicit refreshes.
Existing cached results remain usable when live requests are disabled.

Validation: `uv run pytest -q` returned **56 passed, 1 skipped** in 16.52s.
The optional PostgreSQL test was skipped because no explicit disposable database
was configured in this run. One existing Starlette TestClient deprecation warning
remains. `uv run ruff check src tests alembic scripts` and `git diff --check`
passed. No test failures remain in this run.

New coverage checks exact one-request search parameters, documented specification
shape, missing sponsorship warnings and penalty, malformed envelopes, ad/foreign/
mismatched-ASIN links, disabled-request protection, empty collections, and no
timeout retries. A loopback HTTP MCP call using an explicitly mocked SerpApi
transport produced persisted listings and affiliate anchors; two page reloads
and another cached MCP search left provider call count at one. Tests never visit
Amazon anchors.

**No live SerpApi API calls were made and no search credits were consumed.**
The supplied private key remains uninstalled. These offline results prove the
covered contract and transaction behavior, not genuine live catalog retrieval.
Actual account allowance/renewal date must be checked before enabling the first
live query; local calendar-month ceilings are not the provider billing balance.
Public deployment and real Associates attribution are not verified by this run.
Authority: https://serpapi.com/amazon-search-api and
https://serpapi.com/amazon-organic-results.

## First live SerpApi endpoint probes — 2026-10-15

Authorized isolated probes sent exactly one Amazon search and one ASIN product
lookup; both HTTP 200/Success. Free account checks observed allowance 250 -> 248.
Search returned 32 records including four explicit ads; adapter replay retained
28 unknown-sponsorship records and flagged all sponsorship/budget uncertainty.
The selected ASIN matched the product lookup, but reported ratings conflicted
between search and detail sections. No further query was spent to resolve this.
Full format/parameter characterization is in SERPAPI_ENDPOINT_CHARACTERIZATION.md;
redacted responses remain in private local storage for offline reuse.
No Amazon links were visited, app credentials installed, live request switch
enabled, or website/MCP traffic fabricated. Hosted retrieval remains unverified.


## Full provider-response intermediate storage — 2026-10-15

Added migration 0004 and provider_snapshots: private full JSON response, sanitized
request parameters, source/operation, HTTP status, content type, retrieval
timestamp and expiry. Live catalog adapters capture before parsing/normalization;
normalized caches link to the response ID. Unexpected fields, advertisements and
fields excluded from display remain available internally within the content
lifetime. Failed parsing does not erase the upstream response. OAuth responses
are not captured and configured credentials are redacted.

Retrieval caching now follows the effective provider keywords and marketplace.
Budget/features/exclusions/output count and permission changes rerank/reproject
the stored collection instead of spending again; current permission gates still
govern every field served. Metadata-only backups remove raw snapshots, prune
removes expired snapshots, and local exports create private files exclusively.

Tests: uv run pytest -q -> 58 passed, 1 optional PostgreSQL test skipped in 19.06s;
one existing TestClient deprecation warning. Ruff and git diff --check passed.
Tests verify whole-response preservation, secret removal, capture on parsing
failure, restart persistence, private export, backup stripping, expiry, independent
local ranking and no extra provider calls when constraints or permissions change.

The two previously obtained live DDS response files were imported without any
network call into a private migrated validation database. After reopening it,
the search snapshot still held all 32 upstream records, normalization retained
28, an existing stored results page returned HTTP 200, and a cached request with
a three-result output limit produced three ranked rows with zero provider calls.
The raw product snapshot retained the matching B07T1B72XY lookup. Evidence:
~/.local/share/aislemarker/provider-probes/2026-10-15-dds/snapshot-validation.json.

No new SerpApi credit was spent. This proves local intermediate storage and
serving, not hosted reachability or new publication permissions. Source content
expiry still applies, and new installations must run the migration before startup.


## Frontend builder handoff — 2026-10-15

Added FRONTEND_HANDOFF.md with current public routes, JSON request/response/error
shapes, server-rendered results context, loading/empty/expiry/withholding states,
click telemetry, same-origin/CSP requirements and the separate SPA endpoint gap.
Three JSON schemas are generated from current Pydantic models and two labeled
fixture examples are model-validated in docs/frontend-contracts. Runtime/frontend
code is unchanged and no provider call was made.

The handoff identifies actual pre-affiliate launch changes: production startup
currently requires a tag, disclosure is unconditional, and missing-tag links
are null. It specifies affiliate link generation only for selected ranked products
and a private source/tag-aware link cache. Current generation already follows
selection, but persistent link caching remains a backend follow-up; no nonexistent
route or completed behavior is advertised. Public Amazon policies were reviewed
and no blanket bulk-generation limit was confirmed.


## Plugin output boundary clarified — 2026-10-15

Plugin is a separate output rail; do not send direct Amazon links to the plugin.
Product descriptions and permitted structured findings remain available to
ChatGPT. Affiliate links stay on the site. The overly restrictive text-only rail
was withdrawn before release. No new compilation tool or grouped-page route
was retained; grouping saved searches remains a future integration option.

## Frontend alpha update — 2026-10-14

The binding operator mockups have now been implemented in the Python templates/assets and exported to the Cloudflare Worker aislemarker-alpha at https://aislemarker.xyz. Domain attachment, public DNS, HTTPS and policy/asset routes are verified. The public catalog/backend connection remains pending; public search explicitly returns HTTP 503 and health reports backend_connected=false. The full responsive results template remains database-backed in the Python application and was verified locally. No live provider credits were consumed during this frontend work. The operator removed blanket product-data suppression; see FRONTEND_ALPHA.md and CONTENT_PERMISSIONS.md for the current contract. Earlier permissions, provisional-styling and missing-DNS entries above are historical.


## SerpApi connection verification — 2026-10-16T23:32:49.856251+00:00

Fresh HTTPS GET to https://aislemarker.xyz/healthz returned HTTP 503 with
`status=degraded`, `frontend=ready`, `catalog_configured=false` and
`backend_connected=false`. Effective local Settings select `serpapi` in
`development`, with no configured SerpApi API key and both live/paid provider
request switches false. The application connection is not active. Historical
successful isolated provider probes do not establish application integration.
No catalog requests were made and no search credits consumed in this check.
Remote Python runtime, durable database, server-side provider configuration and
budgeted live retrieval remain unverified external integration gates.


## Cloudflare runtime preparation — 2026-10-16

Authenticated cloudflare-api MCP reads succeeded for Worker settings, deployment,
secret names and D1 listing. Current Worker has zero bindings/secrets and the
account has zero D1 databases. The separate inherited shell token returned 401;
the working MCP OAuth path remains available. No remote writes were attempted.

Installed official Cloudflare/platform, Wrangler and Workers best-practice skills,
and pinned the project-local runtime dependencies under runtime/. The repository
helper uses existing bundled Node 24.19.0 without changing the shell's Node 20.
Three local workerd/MCP/D1 toolchain checks passed; npm reported zero vulnerabilities.
These checks are development-only and do not prove deployed catalog or ChatGPT
operation. No provider credits were consumed and the public deployment was not
changed. Research, commands and unresolved gates: RUNTIME_SETUP_RESEARCH.md;
sanitized evidence: runtime-setup-evidence.json and runtime-toolchain-probe-results.json.

## Plugin interface foundation — 2026-10-16

Implemented contract 2.0.0 in runtime/src/contracts/ with strict Zod validators,
TypeScript input/output types, executable tool metadata, safe MCP result/error
builders and request/response consistency checks. Exported exact JSON schemas,
seven-tool discovery manifest (six additive tools plus the unchanged legacy tool),
and labeled synthetic exchanges under [runtime-contracts/](runtime-contracts/README.md).

The contract covers batched search, selective details, automatic temporary
workspace association, optional fallback capability metadata, exact draft
editing, atomic stable-URL publication semantics, partial errors, call accounting,
source deadlines and bounded thumbnail output. Normal ChatGPT use requires no
additional user authentication. Session metadata is not treated as proof that
arbitrary callers may bypass the global provider allowance. Capability fallback
requires client support and is not assumed to be automatically forwarded by hosts.

Observed validation:

- `sh scripts/runtime-npm.sh run test:contracts`: **66 passed**, including
  adversarial input/output cases, complete synthetic wire exchanges, partial
  outcomes, deduplication/page/ceiling consistency, field expiry and real MCP SDK
  discovery of the additive contract definitions.
- `sh scripts/runtime-npm.sh run contracts:typecheck`: passed.
- `sh scripts/runtime-npm.sh run contracts:check`: passed; generated artifacts
  match the TypeScript source. Legacy exporter `--check` also passed.
- `uv run pytest`: **65 passed, 1 skipped** (PostgreSQL integration), with one
  upstream Starlette TestClient deprecation warning. The added compatibility test
  compares the exported legacy definition against actual Python SDK discovery;
  existing HTTP search/permalink behavior tests still pass.
- `uv run ruff check`: all checks passed.
- `sh scripts/runtime-npm.sh run probe:toolchain`: **3 passed** in the existing
  disposable local workerd/MCP/D1 probe with outbound access disabled.
- `git diff --check`: passed. Added pinned `@types/node` as a development-only
  dependency for contract type checks; npm audit reported zero vulnerabilities
  at installation time.

This completes the interface-contract slice only. Validators do not implement
D1 membership/locking, admission, quota reservations, provider calls, capability
issuance/storage, compilation persistence, widget rendering or deployed routes.
Those remain runtime/integration gates, along with observed ChatGPT/Codex metadata
behavior, optional capability forwarding, source/backup retention, actual
affiliate configuration and operator-account testing. The existing public
frontend was not changed by this work; no deployment, provider request, affiliate
click, approval submission or live end-to-end success is claimed.


## Independent runtime core implementation — 2026-10-17 UTC

Implemented local TypeScript core services and D1 migration under runtime/src/core
and runtime/migrations. Anonymous workspace handles require no shopper account or
login; public-list reads require only the URL identifier. The core implements
sequential budgeted SerpApi retrieval, snapshots, deterministic cleanup, cache and
in-flight reuse, optional details, draft selection, atomic publication, stable
public slugs and source-bounded expiry. Provider credentials remain server-side.
The separate plugin contract files were not changed by this core work.

31 workerd/local-D1 tests passed, core TypeScript checks passed, uv run pytest
reported 65 passed and 1 skipped (PostgreSQL), and uv run ruff check passed.
Provider requests in these tests are labeled fixtures and outbound networking is
blocked. Evidence: runtime-core-evidence.json and runtime-core-test-results.json;
code and integration boundaries: runtime/CORE_STATUS.md.

No real provider requests, production resource changes or plugin submission
occurred. MCP/website adapter wiring, final contract mappings, dynamic rendering,
remote provisioning, cleanup scheduling/source backup retention, live probes and
the operator's ChatGPT test remain unfinished. This is implemented local core
behavior, not an active public catalog or end-to-end readiness claim.


## Runtime-owner affiliate integration verification — 2026-10-17T04:24:59+00:00

Independently confirmed that effective local settings load the operator tag `aislemarker-20` and generate the expected HTTPS US Amazon ASIN path and matching tag. `CatalogCore.publish` uses the pure affiliate helper for selected products; tests cover overriding provider tracking tags, persisted publication reads, expiry, stable republishing and exclusion of Amazon destinations from plugin projections. No Amazon URL was visited and no real provider request was consumed.

Fresh validation: 35 core workerd/D1 tests, 17 targeted Python affiliate tests, core TypeScript checking and Ruff all passed. Authenticated read-only Cloudflare checks returned HTTP 200 with empty Worker bindings and secret-name lists. Local dotenv does not configure Cloudflare: the deployment adapter must supply `AMAZON_ASSOCIATES_TAG` as `associatesTag`, render publication `amazonUrl` destinations with the affiliate disclosure, and complete the previously listed runtime deployment gates. Link-generation integration is locally verified; production operation and real commission attribution are not proven. See [affiliate handoff](AFFILIATE_PUBLICATION.md).

## Amazon modifier inventory and Grocery/Fresh assessment — 2026-10-17

Checked current SerpApi primary documentation and recorded request switches, returned boolean flags, refinement syntax and current projection gaps in [SERPAPI_AMAZON_FILTER_INVENTORY.md](SERPAPI_AMAZON_FILTER_INVENTORY.md). Fresh, Whole Foods and SNAP/EBT result flags are documented, but our v2 contract/projection does not yet expose them or enforce store-specific searches; the current category input is keyword expansion rather than a genuine department constraint. No paid query, implementation change or deployment occurred in this research; live Grocery/Fresh store coverage remains unverified.

## Grocery-first plugin instruction update — 2026-10-17

Updated the portable AisleMarker shopping skill and its contained `references/options.md` to enumerate every researched request/result flag with an explicit current-support boundary. Fresh, Whole Foods and SNAP/EBT are primary user preferences, independent of Prime. The skill instructs the agent to retain quantities, pack requirements, substitutions, unresolved lines and evidence while combining selected product references across searches into one named list URL. It explicitly forbids claiming store/EBT enforcement through invented fields, category keywords, product names or absent flags.

The official-provider target is complete grocery-list planning across successive batches within actual runtime/provider capacity, rather than an arbitrary handful of query result sets. Current SerpApi request accounting, the ten-attempt testing ceiling and existing schema sizes remain unchanged; no unlimited provider access, checkout automation, structured quantity storage or implemented Fresh/SNAP backend filter is claimed. The same concise guidance was added to server initialization instructions; no submission/upload of a plugin package was performed.

Validation for the instruction-only release: 66 contract tests, Worker TypeScript and contract drift checks passed; Python suite passed 81 tests with one PostgreSQL integration skip; Ruff passed. Portable skill YAML and the contained complete option reference were parsed and checked (PyYAML used in an isolated `uv run --with pyyaml` environment). Deployment succeeded and public MCP initialization independently returned the grocery/store/EBT, combined-list, capability-gap and metering guidance. No provider call was made and testing allowance was not changed. Actual ChatGPT loading of the source package remains unverified.

## Anonymous website telemetry and optional ZIP (2026-10-18)

The Worker now persists daily `amazon_click` and `list_view` totals in
`runtime_site_metrics`. POST `/api/events` accepts only `search_id` and `asin`,
validates an active publication and its linked product, and awaits D1 persistence
before HTTP 204. Active list GETs increment views; HEAD and expired reads do not.
Counters contain no visitor, product, list, IP or location identifiers. Privacy
copy describes these counters. Daily click-through rate is clicks / list views;
it measures event counts, not unique people, purchases or Amazon commissions.
An operator can read them with:

```sql
SELECT day,
 SUM(CASE WHEN event='list_view' THEN count ELSE 0 END) AS list_views,
 SUM(CASE WHEN event='amazon_click' THEN count ELSE 0 END) AS amazon_clicks
FROM runtime_site_metrics GROUP BY day ORDER BY day;
```

General catalog searches no longer require a ZIP question. Runtime discovery,
input descriptions, generated command references and both packaged skills request
ZIP only when delivery eligibility or local availability matters, and reuse an
explicitly supplied ZIP without inferring location. No login or shopper profile
was added. Validation: 97 Worker tests, 67 contract tests, Worker typechecking and
contract drift checks passed; no catalog provider requests were used.
