# T03 provider contract independent review

Contract-only verdict: **ACCEPT** candidate `89fa9fc` for bounded registry/transport implementation. This does not accept the full T03 SDK, adapters or runtime security enforcement. Reviewer: resumed independent Sol verification lead. Reviewed `runtime/src/providers/types.ts` and `docs/v4/PROVIDER_SDK.md` against accepted DESIGN, implementation T03 gate and owner Three Oracles (especially SDK visit and B01/B02).

## Stage 1 — specification review

The extension seam is server-only and provider-neutral. Public queries come from accepted operations; providers and merchants are extensible IDs rather than client enums; new adapter registration/configuration changes do not add tools or change broker business logic. Private native items flow through accepted observation/identity/URL normalization before public projection. Merchant destinations and credentials do not become MCP arguments.

Two known-shape desk checks:

- API-key GET catalog: factory closure holds credentials; one translated `context.request({operation:'catalog',method:'GET',...})` returns one bounded page of merchant-tagged native items. Provider-native refinement keys remain inside the adapter. Shared normalizer owns public identity/deadline/URL safety.
- OAuth POST authentication followed by a catalog request: asynchronous `searchPage` can await `context.request({operation:'auth',method:'POST',...})`, parse the private token and issue a separately counted catalog request through the same context. No client/broker protocol change or unmetered authentication escape is required. Both attempts consume the same aggregate request/global/owner ceiling; insufficient ceiling must be truthful failure/partial coverage.

Hypothetical capability mismatch: an eligible merchant/currency provider lacking a required semantic constraint is represented by descriptor constraints and selection.unsupportedConstraints; it must not return an unfiltered success or substitute market/currency. Optional preference may remain explicitly unverified. Page/cursor/nativeSorts and normalized null/unknown facts do not require new public fields. These are contract desk checks, not tested actual integrations or a coached withheld-provider demonstration.

Publication has a separate optional synchronous pure `buildDestination` for selected saved observations. Approved URLs/disclosures are revalidated/stored in immutable snapshots; required affiliate configuration fails only for the eligible merchant. Auth/link-resolution HTTP at publication/read is explicitly prohibited. Already-published snapshots do not depend on an installed/enabled adapter.

## Stage 2 — quality/security review

No blocking contract conflict identified. ProviderContext exposes only counted request, current time and eligible merchant descriptors. Request operation distinguishes auth/catalog without separate budgets. SDK documentation explicitly prohibits fetch/HTTP-client/proxy escapes, dynamic loading, retries/enrichment, oversized/redirected responses and hidden dispatches; it correctly states these types are not a sandbox and enforcement requires reviewed code plus intercepted outbound conformance.

Private factory credentials and registration secrets remain server-side. Auth payload tokens can reach the private auth parser to complete the authorized transaction; request credentials/newly used tokens must enter the redaction set before public normalization, while snapshot copies are redacted. Raw request/response bodies may not be persisted unredacted. These obligations must be implemented and negatively tested; their documentation is not proof of an effective redactor or network isolation.

Bounded registry task cards must specify executable descriptor/page/cursor limits and dynamic-token redaction behavior before implementation. Existing string/interface types intentionally do not enforce these limits. Registry/transport admission, actual source accounting, secret echo cases and zero-call publication remain outstanding executable acceptance gates. Full SDK acceptance additionally requires T02 completion and later actual Worker/D1/HTTP conformance; post-freeze stranger/source substitution remains unproven.

## Checks/evidence

- `git diff 89fa9fc HEAD -- runtime/src/providers/types.ts docs/v4/PROVIDER_SDK.md`: empty; reviewed bytes unchanged at current HEAD a3aa2c9.
- From runtime/: `sh ../scripts/runtime-npm.sh exec -- tsc --noEmit --target ES2023 --module NodeNext --moduleResolution NodeNext --strict --skipLibCheck --allowImportingTsExtensions --types node src/providers/types.ts`: exit0, no diagnostics; installed compiler only.
- `git diff --check 89fa9fc^ 89fa9fc`: exit0.
- types.ts SHA-256: `f7250e9391db970b5a7c2370ee356c1533b4bae866ba446b1125e24126d76549`.
- PROVIDER_SDK.md SHA-256: `303bcebf62480753a46d6425985a750d2f1585d8049ea5f36f5d4e1662f9c610`.

Only this review report written for SDK contract review. No runtime SDK implementation, source edits, provider/network calls, installs or deployment performed.
