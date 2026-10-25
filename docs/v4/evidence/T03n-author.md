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

## Bounded URL-text CPU repair

The RED tests and exact terminator decision were checkpointed by the coordinator at `3e5ad12`. Before source changes, the Node 24 provider observation filter exited 1: 1 file, 41 tests, 1 failure, 40 passed. The failure was the bounded subprocess test: the child hit its 900 ms timeout while processing the first, 200 KB malformed `a-` input and was killed/reaped; the 2 MB case was not reached in that test run. The common filter exited 0: 1 file, 31 tests passed, including the pre-repair URL/model and 12,000-character malformed-token cases.

Separate pre-repair Node 24 probes used `subprocess.run(timeout=0.9)` for each raw input. The 200 KB child timed out after 905.9 ms and was killed/reaped; the 2 MB child also timed out after 905.9 ms and was killed/reaped.

Replaced only the v4 common text URL regex with the suffix-marker negative-lookahead pattern. It recognizes explicit mixed-case HTTP(S)/WWW markers, ASCII TLD suffixes, and punycode TLD suffixes, using the accepted `(?![A-Za-z0-9-])` terminator. The regex uses an explicit all-character class instead of dot so URL checks cross Unicode line separators and the pattern survives JSON Schema export. The catalog text path now clips to `max + 2048` before scanning, tokenizes the bounded prefix while retaining whitespace and HTML delimiters, redacts explicit and bare-domain URL spans, preserves the exact trailing punctuation class, then validates and caps the output. No other schema fields or observation behavior changed.

After repair, the Node 24 provider observation filter exited 0: 1 file, 41 tests passed. The common filter exited 0: 1 file, 32 tests passed, including runtime and exported-pattern Unicode-separator checks. Scoped strict typecheck from `runtime/` exited 0 with no diagnostics:

```text
sh ../scripts/runtime-npm.sh exec -- tsc --noEmit --target ES2023 --module NodeNext --moduleResolution NodeNext --strict --skipLibCheck --allowImportingTsExtensions --types node src/contracts/v4/common.ts src/providers/observation.ts src/providers/identity.ts src/providers/urls.ts contracts-tests/v4-common.test.ts contracts-tests/provider-observation.test.ts
```

Post-repair bounded Node 24 subprocess measurements (same `a-` inputs and `catalogText(input, 500)` call):

| Raw input | Subprocess wall time | In-function time | Output |
| --- | ---: | ---: | --- |
| 200 KB | 88.4 ms | 0.675 ms | 500 characters; exact prefix |
| 2 MB | 93.5 ms | 1.377 ms | 500 characters; exact prefix |

Each subprocess had a 900 ms timeout and exited 0. `git diff --check` on the five authorized paths passed. No network, package install, provider call or commit was made.

Maximum-length common text validation was separately profiled in Node 24 with the schema constructed once. The wrapper exited 0 in 91.0 ms wall time under a 900 ms timeout:

| Input | Length | Accepted | In-function time |
| --- | ---: | --- | ---: |
| `'a-'.repeat(6000)` | 12,000 | yes | 0.274 ms |
| `'a.'.repeat(6000)` | 12,000 | yes | 0.056 ms |
| `'a.'.repeat(5998) + 'com '` | 12,000 | no | 0.083 ms |
| `'pump '.repeat(2400)` | 12,000 | yes | 0.042 ms |

The uncommitted candidate is based on `46a2d88608116450fe172d479fbb149149acecb9`; source/test SHA-256:

```text
834374bfe4f675dad6391b7a4b7e3e3b3dc427016b156c39b1519b5b07b1de33  runtime/src/contracts/v4/common.ts
b69906218c233be8fa610ff36593c2da72cb333a63a40da762d0220a8f3ca170  runtime/contracts-tests/v4-common.test.ts
4854d76b3fea72eeed8371ef925041be42ad0f0161d5f1d5dfa1fa2a6c0918c7  runtime/src/providers/observation.ts
1e7c244df180e6a5f7ab55dade0d22f0da10363c1f6a4b0c3019b2d494bade67  runtime/contracts-tests/provider-observation.test.ts
```

## Unicode prefix index repair

An independent review found that JavaScript `toLowerCase()` can expand Unicode characters, shifting indices used to redact URL markers. Added regressions for `İ` prefixes before HTTPS, WWW, and bare punycode URLs, including a 64-character prefix. The first RED run exited 1: 1 file, 42 tests, 1 failure and 41 passed; the HTTPS case produced `İh[link omitted]` instead of `İ[link omitted]`.

Changed only `findUrlStart` to lowercase ASCII uppercase characters with `/[A-Z]/g`, preserving UTF-16 indices without Unicode case expansion. GREEN focused provider-observation filter exited 0: 1 file, 42 tests passed. Scoped strict typecheck exited 0 with no diagnostics:

```text
sh ../scripts/runtime-npm.sh exec -- tsc --noEmit --target ES2023 --module NodeNext --moduleResolution NodeNext --strict --skipLibCheck --allowImportingTsExtensions --types node src/providers/observation.ts src/providers/identity.ts src/providers/urls.ts contracts-tests/provider-observation.test.ts
```

No common.ts change, network, provider call, package installation or commit was made.
