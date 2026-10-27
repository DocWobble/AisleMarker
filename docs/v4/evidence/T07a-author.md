# T07a generic public renderer — author evidence

Implemented the pure `renderCatalogList` renderer and local CSS/JS asset map in `runtime/src/worker/catalog-render.ts`. The renderer consumes the accepted public snapshot DTO and preserves item/offer order, product and per-offer facts, merchant/native references, original source dates and actual disclosures. It renders only structurally guarded HTTPS snapshot links and thumbnails, escapes all display text and attributes, returns at most 32 image origins in render order, and produces an expired-status page without stale catalog content. The local deferred script sends only `{event, slug, offer_ref}` for trusted clicks on a real linked offer and checks the original snapshot deadline before tracking or navigation; it clears the catalog DOM at expiry and replaces it with a generic expired message. CSS and JS are exposed as local assets; there is no inline script/style or provider interaction.

Added five pure renderer tests in `runtime/test/catalog-render.test.ts` and included the file in the explicit core Vitest include. Test fixtures are typed public snapshot DTOs and perform no HTTP or provider calls.

RED observed before renderer implementation:

```text
sh scripts/runtime-npm.sh run test:core -- test/catalog-render.test.ts
```

Vitest failed to resolve the not-yet-created `../src/worker/catalog-render` module.

GREEN focused verification:

```text
sh scripts/runtime-npm.sh run test:core -- test/catalog-render.test.ts
```

Result: 1 test file and 5 tests passed.

Type verification:

```text
sh scripts/runtime-npm.sh run typecheck:core
sh scripts/runtime-npm.sh run typecheck:worker
```

Both TypeScript checks passed. No full suite, live network, provider request, paid call, HTTP integration, deployment or commit was performed. Root owns HTTP, migration and metrics integration.

SHA-256 at author verification:

- `runtime/src/worker/catalog-render.ts`: `0705d838e7b81c4adeb41deb32c635942599999a9f5a6cde230cc2bde8bcb5a1`
- `runtime/test/catalog-render.test.ts`: `c88593b534106f293795188402074c29d4bf1e6d843859d2723602fb2a8e3377`
- `runtime/vitest.core.config.ts`: `5c8cb3c921056d09cf33b8018b4593f35d4fa5085ffd530512ef8ef72f069c9d`
