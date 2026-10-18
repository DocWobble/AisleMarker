# Lifetime budget rollover oracle

The new `budget-failure-oracle.test.ts` case uses a fixed Oct. 31, 2026 clock and daily/monthly/workspace caps of 20 with a lifetime cap of 2. It admits two reservations, advances to Nov. 1, then confirms a third reservation rejects with `QUOTA_EXCEEDED` without adding a provider-request row. It resets only its own provider-request ledger before an independent eight-way concurrent case whose attempts alternate across the two dates; exactly two are admitted and total rows remain 2.

## Validation

- Targeted budget oracle: `bash ../scripts/runtime-npm.sh exec -- vitest run --config vitest.worker.config.ts worker-tests/budget-failure-oracle.test.ts` from `runtime/` — exit `0`, 11/11 tests passed.
- `sh scripts/runtime-npm.sh run test:core` — exit `0`, 39/39 tests passed.
- `sh scripts/runtime-npm.sh run test:worker` — exit `0`, 92/92 tests passed.
- `sh scripts/runtime-npm.sh run typecheck:core` — exit `0`.
- `sh scripts/runtime-npm.sh run typecheck:worker` — exit `0`.
- `sh scripts/runtime-npm.sh run contracts:typecheck` — exit `0`.
- `git diff --check -- runtime/worker-tests/budget-failure-oracle.test.ts` — exit `0`.

No production files were edited. No provider, network, or deployment calls were made.
