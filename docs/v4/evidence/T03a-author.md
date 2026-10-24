# T03a author evidence — provider identity helper

## RED checkpoint

Added the focused identity contract test first, then ran from the repository root:

```text
sh scripts/runtime-npm.sh run test:contracts -- provider-identity
```

Observed exit 1. Vitest selected `contracts-tests/provider-identity.test.ts` and failed to load `../src/providers/identity.ts`; 0 tests ran. The coordinator reported that this RED checkpoint was pushed as `7439216` before implementation continued.

## GREEN checkpoint

Implemented only `runtime/src/providers/identity.ts` for the helper and reran the same Node 24 helper command and filter. Observed exit 0: 1 test file passed, 6 tests passed.

Ran the required contract typecheck:

```text
sh scripts/runtime-npm.sh run contracts:typecheck
```

Observed exit 0 with no diagnostics. No provider calls or network requests were made by the checks.

## Sol review repair

The independent verifier rejected candidate `3922dcb54d286089f3de77296992e2982cc9b991` because bare-domain URL checks missed `?` and `#` suffixes. Added regression cases first for `shop.example.org?item=123` and `shop.example.org#item` as native IDs, plus URL-like model and authority values. The pre-fix Node 24 run of the same filtered command exited 1: 1 file, 10 tests, 4 failed. Both invalid native IDs were accepted as scoped identities, and both invalid optional values incorrectly enabled manufacturer/model/variant identity.

The repair recognizes query and fragment suffixes in the existing bare-domain matcher. Added a guard that keeps `pump.model-1` valid as an ordinary model token. After the repair:

```text
sh scripts/runtime-npm.sh run test:contracts -- provider-identity
```

Observed exit 0: 1 test file passed, 10 tests passed.

```text
sh scripts/runtime-npm.sh run contracts:typecheck
```

Observed exit 0 with no diagnostics. `git diff --check` on the three T03a-owned files exited 0. No commit was created for this repair. The working tree is based on `6f3a70ad6ac2c5d238eb7da01c1f57b7687e1646`; exact source/test bytes submitted for re-review:

```text
b1edc8c39805d28556e3e48dcdb2b1d8e62512c66b4e8d06e4a5850161824970  runtime/src/providers/identity.ts
eb02e591379f427704e20d7ac9b8d44d4b3e1dd821054a92b548a6ad8e6103c7  runtime/contracts-tests/provider-identity.test.ts
```
