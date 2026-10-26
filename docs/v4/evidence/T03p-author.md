# T03p author implementation evidence

Implemented the bounded private response protocol in the provider contract, broker, and catalog engine.

- `ProviderRequest.responseFormat` accepts `json` or `text`; omitted means JSON. Unsupported values fail during local validation before reservation.
- `ProviderReply` exposes the parsed/raw response body and up to 32 response headers with at most 16 KiB aggregate name/value text. `set-cookie` and `set-cookie2` are omitted. This is a private transport view for trusted installed adapters; adapters must parse and return validated native records, and the engine cleans those records before normalization and persistence.
- Text replies are returned as text. Default JSON parsing, streaming body limit, timeout, manual redirect handling, reservation and settlement behavior remain in the broker path.
- Catalog snapshots still store `clean(payload)`; auth snapshots still omit response bodies. Response headers are never persisted. Auth response credential-key values and credential response headers are remembered for later cleaning. Catalog pagination keys are not collected as authentication credentials.
- The engine rejects a non-null continuation string when broker cleaning changes it, before page data or that cursor can be saved to the private page cache.

Validation performed with Node 24 through `sh scripts/runtime-npm.sh`:

- RED: `run test:core -- broker.test.ts` failed four new/updated expectations against the old behavior.
- GREEN: `run test:core -- broker.test.ts catalog-engine.test.ts` passed 35 tests.
- `run typecheck:core` passed. `run contracts:typecheck` and `run typecheck:worker` also passed after adding the required empty response-header maps to the provider SDK test mocks.

No provider network calls were made. Files changed by this implementation: `runtime/src/providers/types.ts`, `runtime/src/core/broker.ts`, `runtime/src/core/catalog-engine.ts`, `runtime/test/broker.test.ts`, `runtime/test/catalog-engine.test.ts`, `runtime/contracts-tests/provider-sdk-example.test.ts` (mock reply-shape updates only), and this evidence file.
