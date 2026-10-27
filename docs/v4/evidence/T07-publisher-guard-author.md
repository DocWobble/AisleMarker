# T07 publisher disclosure secret guard author evidence

## Change

`LocalWorkspaceOperations.destination` now applies the seeded `ProviderBroker.clean` to the complete proposed `PublicLink` after existing URL/disclosure schema checks and URL-policy approval. If cleaning changes any public link field, publication fails with `internal_error` before the snapshot and workspace commit. The guard covers offer ref, merchant ID and label, approved URL, affiliate state, and disclosure together.

Added a D1-backed local workspace regression using the existing fixture registration and builder. It tries both the raw configured API secret and its percent-encoded form as part of the disclosure. For each attempt, the test verifies fail-closed `internal_error` without secret text in the error, no list/revision/snapshot rows, unchanged workspace version, no secret in persisted operation results, and zero provider calls/ledger rows. Existing clean affiliate and unmonetized publication tests remain in the same focused suite.

## RED and GREEN

The new test first failed because publication succeeded and the test received no `internal_error` code for the raw/encoded secret disclosure. After guarding the complete returned public link, the focused suite passed **15 / 15**:

```text
sh scripts/runtime-npm.sh run test:core -- local-workspace
Test Files 1 passed (1)
Tests 15 passed (15)
```

## Type checks

- `sh scripts/runtime-npm.sh run typecheck:core` — passed.
- `sh scripts/runtime-npm.sh run typecheck:worker` — passed.

No network or provider request was made and no commit was created.
