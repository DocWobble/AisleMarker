# Runtime v2 evaluation — 2026-10-16

Recommendation: adopt the Worker-native/D1 direction after correcting the contract. This removes the separate container-host dependency, but requires a backend migration and substantial new list functionality. The package contains three specification/agent-guidance documents, not executable runtime code. Preserved originals are in proposals/runtime-v2/; their implementation instructions have not been adopted or installed.

## Evidence and scope

- Reviewed all three supplied documents against current config, MCP registration, provider adapter, search service, SQLAlchemy persistence, route handlers, affiliate builder and deployed-Worker source.
- Authenticated Cloudflare D1 database listing returned HTTP 200/success with zero databases. This confirms read access, not database-creation or binding-write permission. No resources were created.
- D1 is available on Workers Free, subject to its read/write/storage limits. Unlike Cloudflare Containers, this topology does not inherently require a Workers Paid upgrade. Account-specific write permission, deployed resource limits and actual runtime behavior remain unverified.
- The new credential attachment contains one plausible SerpApi key matching the previous attachment. It was inspected privately, not printed, installed or sent to SerpApi. This is credential availability evidence, not current account authentication evidence.
- No catalog requests were made. The previously authorized ceiling of two live catalog requests remains unspent. No release or runtime deployment occurred; release checks were not rerun for this documentation review.

## What to retain

Explicit catalog admission; no provider work from page views, editing or publication; optional selective detail retrieval; cache reuse and call coalescing; rich model-visible product facts without Amazon destination links; separate drafts and public revisions; random read-only public slugs; workspace capabilities; stable URL republishing; source-based field freshness; first-party trends; deterministic processing with no backend LLM; the approved visual contracts. Essential rules belong in handlers and registered tool descriptions as well as agent guidance.

## Corrections before implementation

1. **Preserve compatibility.** Contract lines 76–78 limit the interface to five new tools, removing the required `search_amazon_products`. Retain its name, input/output contract and existing `/amzn/{search_id}` resolution through an explicit compatibility adapter. Decide its legacy immediate-publication behavior separately from new explicit draft/publish tools; silently changing it breaks callers. Add the v2 tools without creating a second catalog backend.

2. **Count ambiguous attempts.** Line 201 says only provider-confirmed calls are charged internally. This contradicts repository instructions and the existing reservation behavior. Reserve before dispatch; retain charges for timeouts, disconnects and unknown outcomes. Report attempts/reserved units, confirmed provider consumption when known, and possibly-consumed units separately. Every retry needs a fresh reservation and consumes the request-local ceiling. Do not label uncertain billing as an actual confirmed charge.

3. **Publish the edited draft.** Lines 122–123 and MCP_TOOL_TERMS line 53 default publication to the latest broad search, while `edit_list` promises curation. A search → remove/reorder → publish sequence could restore removed items. Default publish must use the current draft; a successful replace-mode search initializes that draft. Explicit refs/batch IDs override it. Define the winner or reject input when both selectors are supplied.

4. **Resolve sponsorship semantics using real data.** Line 236 excludes absent sponsorship flags. The recorded genuine search had four explicit ads and 28 records with missing flags: the proposed default would discard all 28 remaining candidates. Current code excludes known ads and flags unknowns. Preserve that honest distinction, or explicitly accept the empty-result consequence of strict mode. Neither the collection name nor an absent flag proves a product is organic. Add the real-response replay as an acceptance case.

5. **Specify anonymous admission and capability recovery.** Lines 67–70 correctly separate correlation from authorization, but do not establish how a first anonymous call becomes authorized. Public workspace creation cannot by itself prove a trusted agent/user; arbitrary clients can mint workspaces and spoof metadata. Define supported host authentication where available, anonymous bootstrap limits, capability transport, rotation/loss behavior and a non-bypassable global budget. Verify actual conversation-metadata behavior separately in ChatGPT and Codex. The OpenAI changelog confirms ChatGPT correlation metadata, not authentication or cross-client support.

6. **Implement quotas with atomic database writes.** Sequential execution within one Worker request does not serialize different requests or isolates. Use conditional atomic D1 quota/lease/idempotency operations and unique constraints; reserve agent, workspace and global budgets consistently. D1 batch transactions can support atomic publication, but a prior read followed by an unconditional write is still a race. Workers rate-limit bindings are local and eventually consistent; they cannot be the billing ledger. Add concurrent admission, lease-expiry and duplicate-request tests. Bind each request ID to workspace, operation and canonical input hash; changed input must conflict. Bound batch/page/product counts and output size.

7. **Retain source deadlines and handle backups explicitly.** Publication cannot restart the provider TTL. Compute publication expiry as the earlier of publication + 24h and required source deadlines; evaluate volatile fields separately. Amazon's current table gives both Offers and BrowseNodeInfo a one-hour TTL; the latter is missing from this package. Enforce expiry on every read and use scheduled cleanup for active tables, revisions and snapshots. D1 Time Travel is always on (7 days Free / 30 days Paid); deleting active rows cannot meet the package's literal promise of no expired content in backups. Resolve the retention/rights interpretation or choose a different catalog-payload storage design before making that claim. This review does not establish legal permission to retain any particular source content.

8. **Define pre-affiliate behavior.** Lines 17/186–187 require tagged links and affiliate disclosure on every publication, but no real Associates tag is configured and enrollment is pending. Specify the unmonetized alpha behavior without fabricating a tag or implying membership. Also keep marketplace support US-only initially unless provider, currency, eligibility and link generation are implemented and tested for each additional locale.

9. **Specify concurrent draft/publication semantics.** Atomic pointer movement prevents half-published pages but does not prevent a delayed earlier search from replacing a newer draft, or two editors overwriting each other. Add expected draft/revision versions, conflict responses and deterministic partial-batch behavior. Clarify whether `create_new=true` changes the conversation's active default list; preserve the prior URL either way. Publishing currently fresh selected fields should freeze their values/provenance and source deadlines, not read a subsequently mutable shared product row.

10. **Make unknown filters and shared caches honest.** Missing Prime, shipping, currency or rating information cannot pass a hard constraint by default. Return unknown/not-applied coverage explicitly. Cache keys must include provider/source, marketplace, upstream query/sort/page/refinements and relevant locale/delivery settings; detail-cache coverage must include resources/fields. A provider-neutral output schema does not justify sharing cache entries across sources without provenance/TTL separation. Retain the existing full-response snapshot capability with private access and bounded retention, rather than silently dropping it during migration.

11. **Reconcile site and policy changes.** The proposal makes paid retrieval agent-only; today's homepage has a direct search flow. Define its new agent-handoff or authenticated-admission behavior instead of leaving a nonfunctional form. Preserve the approved layout. Update privacy statements for hashed conversation IDs, capabilities and distinct-session telemetry: current copy says no persistent visitor identifier is collected. Trend semantics also change from request events to deduplicated successful user intents; implement that deliberately and retain the existing publication threshold unless explicitly changed.

## Migration and proof sequence

1. Correct the contract and compatibility rules. Select the Worker implementation language based on runtime/SDK support; the proposal need not force TypeScript, but FastAPI/SQLAlchemy/Alembic cannot simply be bound to D1 unchanged.
2. Build one Worker/D1 service, reuse the existing assets and visual acceptance cases, and port normalization/ranking/output-redaction behavior with fixture parity. Keep the existing Python suite passing during migration; add Worker/D1 integration tests. No split Python/edge catalog authorities.
3. Demonstrate anonymous admission, concurrent quota enforcement, draft/revision behavior, source expiry and retention handling with mocks/local or preview runtime. Verify deployment permissions and preserve all existing Worker bindings/domain/mail configuration.
4. Install SerpApi as a server secret, reconcile account allowance without catalog retrieval, and enforce a global two-attempt probe ceiling across all catalog routes. Do not expose an unlimited search window during testing.
5. Use the public site integration for one broad search and one selected-product detail retrieval (at most two catalog attempts, including ambiguous outcomes). Exercise cache hits, edit, publish, republish and public-page reloads without further provider calls; verify D1 persistence across a deployment and inspect links without following Amazon URLs. Reconcile reservations and provider account evidence. Two successful API responses alone do not prove the zero-spend operations or identity boundaries.

## Sources checked

- [OpenAI plugin changelog: conversation metadata](https://developers.openai.com/plugins/changelog)
- [Amazon Creators API best programming practices: batching and resource TTLs](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/concepts/best-programming-practices)
- [D1 pricing and Free limits](https://developers.cloudflare.com/d1/platform/pricing/)
- [D1 batch transactions and primary/sequential reads](https://developers.cloudflare.com/d1/worker-api/d1-database/)
- [Workers rate-limit locality and accounting limitations](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
- [D1 Time Travel and backups](https://developers.cloudflare.com/d1/reference/time-travel/)

Amazon policy compliance, Associates acceptance, Creators eligibility, cross-client conversation identity and live retrieval remain external gates. This evaluation is not deployment or provider-activation evidence.
