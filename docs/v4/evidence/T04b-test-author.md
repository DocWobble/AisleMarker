# T04b test-author evidence

## RED observation

Ran `sh scripts/runtime-npm.sh run test:core -- broker` after adding the broker test include and test file. Vitest selected `test/broker.test.ts` and failed during module loading with:

```text
Error: Cannot find module '../src/core/broker' imported from /home/director/worktrees/aislemarker-v4/runtime/test/broker.test.ts
Test Files  1 failed (1)
Tests  no tests
```

This is the expected RED state before the broker implementation is present.

## Harness corrections made after RED

- Set the default per-budget maximum to 10, matching the accepted `max_upstream_calls` ceiling.
- Changed `createHarness` so the counted fetch wrapper records each dispatch exactly once for both the default fetcher and injected fetchers. Separate callback counters remain in the concurrency, failure, redirect, and timeout tests.

No production source was changed. The RED command was not rerun after these test-harness-only corrections.
