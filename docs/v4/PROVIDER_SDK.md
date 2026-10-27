# Provider extension contract

Status: accepted extension surface through offline T10 at9029875; production deployment and genuine installed-client visits remain pending. [Design](DESIGN.md), [acceptance](ACCEPTANCE.md), [checkpoint ledger](STATUS.md).
Type authority: `runtime/src/providers/types.ts`. Its dependencies are the accepted neutral query contract and independently verified identity, URL and observation helpers. T03 and shared transport integration are accepted; use the checkpoint ledger and independent reports for exact evidence.

## One catalog role, unchanged client

An adapter implements `CatalogProvider` for the same five shopping commands. Add its module and one server registration/configuration entry; never add a public provider tool, merchant enum or API-specific client argument. Provider credentials/configuration are server-only. Registration may change when a provider joins; broker business logic and reviewed client must not. `enabled=false` stops new routing but may retain pure link policy for saved source observations. Already-published snapshots never require an adapter to remain installed or enabled.

A descriptor identifies a versioned provider, one to eight merchants, API URL allowlist, supported semantic constraint operators, native sorting, page size<=100 and TTL<=24h. Country/currency IDs are extensible ISO-shaped strings; each merchant advertises its supported scopes. IDs obey the neutral bounded key syntax. Merchant names/descriptions are safe bounded text. Policies use exact approved DNS hosts, normalized path prefixes and explicit query keys; no wildcards, IP hosts, credentials, ports, fragments, redirects or encoded path-policy escapes. API policy permits only the provider's reviewed auth/catalog endpoints.

`searchPage(query,page,cursor,context)` translates one explicitly requested page into native API operations and returns `ProviderPage`. Each item names a configured eligible merchant and a `NativeCatalogItem`; the shared normalizer computes defensible identity, validates source dates and currency, scrubs text, and validates destinations/images. Private source destinations are never spread into MCP. A page has a bounded private cursor or explicit exhausted=true. A source ending early is not a claim about the completeness of all marketplace inventory.

## Transport, authentication and cost

Use only `context.request`, never global fetch, a separate HTTP client, dynamic code loading or an unmetered worker/proxy. The broker owns admission, leases/cache, atomic aggregate owner/global/request reservations, timeout<=15s, response<=2MB, redirect rejection and ledger settlement. Every outbound attempt—including provider authentication needed for the requested page—consumes the same finite call ceiling. No hidden detail retrieval, automatic catalog retry or automatic pagination is permitted. A provider API that requires additional auth steps can implement them through this counted context without changing the client or broker.

Provider factory closures may contain private credentials; `ProviderRegistration.secrets` supplies configured sensitive values to broker redaction. Request header/query/body credentials and newly used auth tokens must join that private redaction set before public projection. Auth responses may be read by trusted adapter code to perform the requested catalog transaction; do not redact a required token out of the private auth parser. Snapshot copies are redacted, and normalized/public facts must be redacted before output even when a provider echoes a secret in an ordinary title. Never persist unredacted request/response bodies or credentials. This clarifies the earlier integration note's 'before parser': the final product-fact normalization/public projection boundary must never see credentials; a private auth parser is not a model-facing surface.

All descriptor and adapter code is reviewed server code, not a sandbox for arbitrary third-party execution. Admission reviews reject adapter-owned networking and imports outside the documented SDK/normalization/cryptographic helpers. Fixture conformance intercepts every outbound destination and independently counts actual dispatch. Types alone do not enforce network isolation. Transport exceptions/denials cannot be swallowed into a false successful page; actual partial failure and quota outcomes must be reflected in source/query coverage.

## Truth and publication

The product summary is general presentation data for a physical item. A query outcome's `matches` maps each returned product reference to the offer references that qualified for that query; read those offers' `facts` for merchant-specific evidence. In saved state, `evidence_current: false` marks original dated history that no longer establishes present eligibility. Make an explicit fresh search before asserting stale eligibility. Publication selects physical products and their currently admitted offer facts; one strict query matching one offer does not make other offers or the whole published list SNAP-qualified.

Use explicit GTIN or manufacturer-controlled model/variant evidence for physical equivalence; otherwise retain provider/merchant/native-ID scoped identity. Titles never establish equality. An invalid supplied GTIN cannot be laundered into a model-based merge. If native identifiers are URLs, the adapter must map them deterministically into safe opaque native IDs and retain actual request/destination information privately; do not expose retailer purchase URLs as identifiers.

Unsupported required constraints/country/currency cannot be silently ignored or substituted. Registered provider semantic keys can evolve without changing the generic client constraint schema. Standard price/rating/sponsorship predicates may be enforced over returned facts by shared local filtering; coverage must say retrieved subset rather than whole catalog. Optional preferences remain explicitly unverified if not enforceable. No inferred location, Prime/SNAP eligibility or inventory certainty.

`buildDestination`, when supplied, is pure and called only for selected observations at explicit publication. The shared service revalidates returned URLs under the saved merchant policy and stores approved link/disclosure bytes in the immutable snapshot. Affiliate=true requires a safe nonempty disclosure; affiliateRequired merchants fail if required configuration is unavailable. Unrelated merchants do not require Amazon configuration. No publication/read operation may dispatch a link-resolution API call or follow a merchant URL. A provider that cannot publish from its retrieved authorized data must fail conformance rather than create a hidden retrieval operation.

## Conformance and independent integration

Registry tests must reject malformed/duplicate/secret-bearing descriptors, >8 enabled providers, invalid policies/scopes, unsupported operators and invalid page/cursor shapes. Routing selects only enabled providers with eligible merchant/country/currency scope; optional merchant filtering is factual IDs, never a source selector. Duplicate known merchant identities are consolidated by the shared engine without merging unproven physical models. Provider version participates in cache keys.

Transport tests must prove aggregate budgets across auth/catalog/failure, no refund of ambiguous dispatch, source-scoped cache/leases, redaction, bounded failure and zero-calls read/edit/publish. Normalization tests already cover unknown truth, exact source deadlines and hostile content; they are prerequisites, not proof of the actual Worker. New adapter conformance must also invoke the compiled Worker through authenticated MCP and independent D1/HTTP observations.

The post-freeze withheld-provider exercise must change only adapter/registration/backend configuration. Capture before/after client/schema/engine hashes and actual source dispatch/public mixed-source lists. Fixed fixtures or a coached rehearsal cannot alone claim the independent stranger visit or real provider eligibility.

## Runnable development fixture and focused conformance

`runtime/test/provider-sdk-example.ts` exports `exampleOrganicProvider(apiKey)` and `exampleInventoryProvider(apiKey)`. These are development-only `TEST FIXTURE` mappings for two fictional response shapes. Their API hosts, merchant destinations, and credentials are fictional; they do not establish an installed plugin or eligibility for a real provider. Credentials are sent only as `Authorization: Bearer ...` through `context.request` and held in registration secrets.

Run the bounded mapping example from the repository root:

```sh
sh scripts/runtime-npm.sh run test:contracts -- provider-sdk-example
```

The test selects both registrations with one accepted query, counts two mocked `context.request` calls, validates API and destination URLs, and passes both records through the shared normalizer. Both records use the same explicit GTIN but retain separate merchant and native IDs. The test rejects malformed/error/oversize responses and later-page requests, and checks credentials, unknown fields, and unavailable sponsorship/availability truth.

This is interface mapping evidence only. It does not prove shared-engine deduplication, real Worker dispatch, aggregate broker budgets, D1 persistence, actual MCP behavior, or a real provider's eligibility. Those require their separate Worker, persistence, and integration gates, including the later T04/T08 work.
