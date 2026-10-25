# T03n author evidence — private observation normalization

## RED checkpoint

Added the focused provider observation tests before the implementation, then ran from the repository root with the Node 24 helper:

```text
sh scripts/runtime-npm.sh run test:contracts -- provider-observation
```

Observed exit 1. Vitest selected `contracts-tests/provider-observation.test.ts` and failed to load `../src/providers/observation.ts`; 0 tests ran. The coordinator reported that this RED checkpoint was pushed as `a0d309c` before implementation continued.

## GREEN checkpoint

Implemented the provider-private observation mapper and ran the same filtered command:

```text
sh scripts/runtime-npm.sh run test:contracts -- provider-observation
```

Observed exit 0: 1 test file passed, 40 tests passed. Assertions cover the exact private output shape, EUR retailer data, accepted identity derivation, context/native/currency/destination rejection, image-only dropping, unknown truth handling, URL text scrubbing, hostile HTML preservation, collection bounds, source dates and TTL, fixed warnings, and no `fetch` call.

Ran the scoped Node 24 typecheck from `runtime/`:

```text
sh ../scripts/runtime-npm.sh exec -- tsc --noEmit --target ES2023 --module NodeNext --moduleResolution NodeNext --strict --skipLibCheck --allowImportingTsExtensions --types node src/providers/observation.ts src/providers/identity.ts src/providers/urls.ts contracts-tests/provider-observation.test.ts
```

Observed exit 0 with no diagnostics. The typecheck includes only T03n and its accepted helpers; no operation schema is imported. No network, provider calls, package installation or commit was performed. This uncommitted candidate is based on `a0d309c3f099353e366ba77b016e1c6902ada5e9`; exact source/test bytes submitted for review:

```text
90a317ac9f0dc8a3ab5b43a8e4d1d6d7bb793a666cadbbedefa7c2425e77b0a4  runtime/src/providers/observation.ts
9c97deba4d76ed74015987e2f0f1effd41a398684661f48ddbe861c9a6cad35d  runtime/contracts-tests/provider-observation.test.ts
```
