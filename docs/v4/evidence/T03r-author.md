# T03r author verification

Implemented the bounded private provider registry using the accepted query schema and `approvedUrl` policy checker. Construction validates closed registration/descriptor shapes, limits and URL policy probes; it snapshots and freezes descriptor/secrets, keeps adapter function references, and indexes IDs in a `Map`. Selection parses/defaults query input and returns enabled registrations with eligible merchants plus required unsupported-constraint evidence. It performs no transport work.

## RED

Before `registry.ts` existed, ran `sh scripts/runtime-npm.sh run test:contracts -- provider-registry` from the worktree root. Vitest exited 1 because the test module could not resolve `../src/providers/registry.ts`; it reported one failed suite and zero tests executed. This established the missing implementation, but did not execute behavioral assertions.

## GREEN

The focused Node 24 filter:

```text
sh scripts/runtime-npm.sh run test:contracts -- provider-registry
```

Observed exit 0: one test file, 8 tests passed. Test cases cover arbitrary provider/merchant IDs, routing filters and order, disabled providers, required/optional unsupported constraints (including the inherited `constructor` key), empty registry, strict limits and fields, unsafe URL policies and deny-all images, secret scanning and `api_key` policy names, mutation isolation, closed errors, prototype-like lookups, and absence of fetch calls.

Scoped strict typecheck, run from `runtime/`:

```text
sh ../scripts/runtime-npm.sh exec -- tsc --noEmit --target ES2023 --module NodeNext --moduleResolution NodeNext --strict --skipLibCheck --allowImportingTsExtensions --types node src/providers/registry.ts src/providers/types.ts src/providers/urls.ts src/providers/observation.ts src/contracts/v4/common.ts src/contracts/v4/operations.ts contracts-tests/provider-registry.test.ts
```

Observed exit 0 with no diagnostics. `git diff --check` on the three assigned paths passed. No network, real credentials, provider calls, dependency installation, or commit was performed. This is an author candidate for independent verification and does not claim full T03 acceptance.

## Secret-in-query-key repair

Sol review found that skipping `queryKeys` values admitted a configured secret stored there. Added cases requiring rejection when `apiPolicy.queryKeys` contains `real-private-secret` or a string containing it, while allowing the name `api_key` when the configured secret is distinct. Before the repair, the provider-registry filter exited 1: 1 test failed and 7 passed because the exact-secret query key did not throw `INVALID_PROVIDER`.

Removed the query-key array exemption from the recursive descriptor secret scan. The same Node 24 focused filter then exited 0: 1 test file, 8 tests passed. The scoped strict typecheck above exited 0 with no diagnostics. No other source path was changed.
