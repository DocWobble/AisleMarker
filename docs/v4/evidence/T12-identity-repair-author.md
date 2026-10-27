# T12 shared-engine identity repair author record

## Observed failure

At `8b08f5c595f157f0d7dd6f577aecae133e543838`, the focused catalog-engine suite
reported 2 failures and 22 passes. Both new secret-bearing identity cases returned
one merged product where the regression expected zero. The broker cleaner had
replaced each secret identity value with the same `[redacted]` marker before
normalization and canonical identity assignment.

## Repair

Updated `runtime/src/core/catalog-engine.ts` to retain the raw record alongside
the broker-cleaned record. Before normalization, the page loop now increments
the existing rejected count and skips an observation when cleaning changes its
`nativeId` or identity object. Identity comparison serializes with undefined
values mapped to null so absent optional fields remain equivalent to the
cleaner's null representation. The existing cleaner still processes text fields
and all unchanged records continue through the existing normalizer.

## Validation observed

- `sh scripts/runtime-npm.sh run test:core -- catalog-engine`: 24 passed.
- `sh scripts/runtime-npm.sh run typecheck:core`: passed.
- `sh scripts/runtime-npm.sh run typecheck:worker`: passed.

No SDK, contract, client, broker, or test files were changed. No deployment,
provider request, commit, or push was performed. This repair record does not
claim independent acceptance or completion of any T12 gate.
