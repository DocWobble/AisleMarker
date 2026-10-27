# T08 bundle options author evidence

Implemented the pure `parseBundleOptions(args, root)` helper and wired the existing release-bundle oracle to its resolved bundle/report paths. Defaults remain `dist/runtime/worker.mjs` and `docs/release-oracle/release-bundle-blackbox.json`, resolved against the supplied repository root. The harness parses options before creating the report directory, temporary persistence directory, or Miniflare instance. Invalid, missing, duplicate, positional, and unknown arguments throw during parsing.

RED check before adding the helper:

```text
sh scripts/runtime-npm.sh run test:core -- test/bundle-options.test.ts
```

Observed exit 1: the new test failed to import the not-yet-created `bundle-options.ts` helper.

GREEN focused check:

```text
sh scripts/runtime-npm.sh run test:core -- test/bundle-options.test.ts
```

Observed exit 0: **1 test file, 11 tests passed**. Cases cover legacy defaults, repository-root-relative paths, absolute paths, unknown and positional arguments, duplicates, and missing or empty values.

Core type check:

```text
sh scripts/runtime-npm.sh run typecheck:core
```

Observed exit 0. An initial type-check identified that this project's core TypeScript configuration does not include Node path typings; the helper now normalizes POSIX paths without a Node module dependency, and the final type check passes.

The historical release-bundle harness was not run, so its default report and bundle artifacts were not written or overwritten.
