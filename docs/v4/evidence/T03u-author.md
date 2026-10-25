# T03u author evidence — provider URL policy helper

## RED checkpoint

Added the focused URL policy contract tests before the helper, then ran from the repository root with the Node 24 helper:

```text
sh scripts/runtime-npm.sh run test:contracts -- provider-urls
```

Observed exit 1. Vitest selected `contracts-tests/provider-urls.test.ts` and failed to load `../src/providers/urls.ts`; 0 tests ran. The coordinator reported that this RED checkpoint was pushed as `8350230` before implementation continued.

## GREEN checkpoint

Implemented the isolated policy validator and reran the same filtered command:

```text
sh scripts/runtime-npm.sh run test:contracts -- provider-urls
```

Observed exit 0: 1 test file passed, 47 tests passed. Cases cover exact HTTPS host/path/query policy, host and URL syntax rejection, localhost and IPv4 canonicalization forms, malformed policies, normalized path traversal, duplicate/unknown query keys, 2048/8192 length limits, a separate retailer allowlist, and no `fetch` call.

Ran the required contract typecheck:

```text
sh scripts/runtime-npm.sh run contracts:typecheck
```

Observed exit 0 with no diagnostics. `git diff --check` on the three T03u-owned files exited 0. No network, provider calls, package installation or commit was performed. This uncommitted candidate is based on `5c686a6922fd0ee1e53e1d1a93bbe76bb30b5990`; exact source/test bytes submitted for review:

```text
218adce9f893e30143c806f6ba4b6621f7bc0e8784be1716e948524ff6109ed0  runtime/src/providers/urls.ts
0d744a015c91f494cf705770afe74658b95a34f6c2c56f43c56492ca5b3c611a  runtime/contracts-tests/provider-urls.test.ts
```

## Encoded-path traversal repair

The verifier rejected candidate `b4245ac7526cf87d165854fa9e556452dfa5ca1e` after direct calls approved encoded path separators that some destination servers may decode before routing. Added regression cases first for encoded slash, backslash, mixed separators, repeated percent encoding, and encoded control bytes. Also added positive cases for percent-encoded spaces and nonseparator path characters, and for encoded slash and percent values in an explicitly allowed query value.

The pre-fix filtered test run:

```text
sh scripts/runtime-npm.sh run test:contracts -- provider-urls
```

Observed exit 1: 1 file, 58 tests, 10 failed and 48 passed. All ten new encoded path traversal/separator/control cases returned non-null URLs; the safe encoded path and query cases passed.

The repair rejects encoded `/`, `\\`, `%`, and control bytes in the parsed pathname only. Query values retain their policy behavior. After repair, the same filtered command exited 0: 1 file, 58 tests passed.

Scoped Node 24 typecheck from `runtime/`:

```text
sh ../scripts/runtime-npm.sh exec -- tsc --noEmit --target ES2023 --module NodeNext --moduleResolution NodeNext --strict --skipLibCheck --allowImportingTsExtensions --types node src/providers/urls.ts contracts-tests/provider-urls.test.ts
```

Observed exit 0 with no diagnostics. An initial invocation from the repository root used package-relative paths and exited 2 with TS6053/TS2688 file/type-resolution errors; rerunning from `runtime/` with the command above passed. No network, provider call or commit was made. The uncommitted repair is based on `a92d396abdb4d4ce97427c7cf4672b0f8e41b2ee`; exact source/test bytes submitted for review:

```text
98109b9a1edc1e5e75bd97fe38370fe3208f1d50a2ee82b05ef6be919e791e8c  runtime/src/providers/urls.ts
a68ac748212d81c72736d521d0c16af339e5c1147cd1e0f27054a4cb9fa7bf77  runtime/contracts-tests/provider-urls.test.ts
```
