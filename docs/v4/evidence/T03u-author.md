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
