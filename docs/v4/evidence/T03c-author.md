# T03c author verification

Added two development-only, fictional `ProviderRegistration` factories in `runtime/test/provider-sdk-example.ts`. Both use one-page `context.request` GETs with Bearer credentials, distinct exact host/path policies, private registration secrets, and native-shape mapping into `NativeCatalogItem`. Responses are capped at 20 items and provider/request/native-shape failures are surfaced only as `PROVIDER_UNAVAILABLE`. No global fetch or follow-up request is used.

## RED

At the pre-implementation HEAD `74cd773964f7daf1a0a08833e861e9098869f8ca`, ran `sh scripts/runtime-npm.sh run test:contracts -- provider-sdk-example` from the worktree root. Vitest exited 1: one suite failed, zero tests executed, because `../test/provider-sdk-example.ts` could not be imported from the existing test at line 7.

## GREEN

Focused Node 24 command, run from the repository root:

```text
sh scripts/runtime-npm.sh run test:contracts -- provider-sdk-example
```

Observed exit 0: one test file, 3 tests passed. The suite drives both fixture providers through registry selection, exactly two mocked `context.request` calls, URL-policy checks and the shared normalizer; it checks common GTIN identity while keeping native and merchant IDs distinct. It also checks source TTL, unknown-field and unknown-truth handling, credential privacy, malformed/error/oversize input, no retry, no later-page dispatch, disabled selection, unsupported required-constraint evidence, and zero global fetch calls.

The supplied test expected two total calls after an initial malformed page-1 response followed by page-2 and non-null-cursor attempts. The card requires those unsupported page/cursor values to fail before dispatch; both attempts therefore leave the single prior call count unchanged. Changed only that assertion from 2 to 1, consistent with the card's one-page/no-extra-calls rule.

`contracts:typecheck` command, run from `runtime/`:

```text
sh ../scripts/runtime-npm.sh run contracts:typecheck
```

Observed exit 0. A scoped strict TypeScript check for the example and test also exited 0:

```text
sh ../scripts/runtime-npm.sh exec -- tsc --noEmit --target ES2023 --module NodeNext --moduleResolution NodeNext --strict --skipLibCheck --allowImportingTsExtensions --types node test/provider-sdk-example.ts contracts-tests/provider-sdk-example.test.ts
```

Appended a runnable development-fixture section to `docs/v4/PROVIDER_SDK.md`; prior reviewed text was not changed. The examples use fictional APIs and do not establish real provider eligibility, shared-engine deduplication, Worker dispatch, broker budget behavior, D1 persistence, or actual MCP behavior. No network, API call, dependency installation or commit was performed. This author report does not claim independent acceptance.

## Core and Worker typecheck repair

Before the repair, `sh scripts/runtime-npm.sh run typecheck:core` exited 1 with TS5097 for v4 `.ts` imports in `common.ts`, `operations.ts`, and `observation.ts`, and TS2339 for `globalThis.crypto` in `identity.ts`. `sh scripts/runtime-npm.sh run typecheck:worker` exited 1 with the same TS2339 in `identity.ts`.

Enabled `allowImportingTsExtensions` in `runtime/tsconfig.core.json`, which already uses `noEmit`. Changed the identity digest to the worker-typed bare `crypto.subtle`; algorithm and input are unchanged.

GREEN checks, each run from the repository root:

```text
sh scripts/runtime-npm.sh run test:contracts -- provider-identity
sh scripts/runtime-npm.sh run test:contracts -- provider-sdk-example
sh scripts/runtime-npm.sh run typecheck:core
sh scripts/runtime-npm.sh run typecheck:worker
sh scripts/runtime-npm.sh run contracts:typecheck
```

Observed exits 0: provider-identity 1 file/10 tests passed; provider-sdk-example 1 file/3 tests passed; core, Worker, and contracts typechecks completed with no diagnostics.
