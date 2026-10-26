# T04j restored-core recovery rehearsal

**Result: PASS.** The current-source temporary Worker completed all nine recorded check groups and 62 counted assertions against synthetic persistent D1. The closed original persistence was copied to a separate restored directory, then used through actual workerd disposal and restart. A second independent copy of the untouched original booted as the rollback rehearsal.

The rehearsal applied all four current migrations, derived the legacy session and shared owner budget with `oauthAssociation`, seeded a two-product legacy workspace plus historical reservations and a v3 publication, and confirmed the restored baseline before import. Current `LegacyAdmissionCore` and scoped `Access` imported into a distinct v4 owner namespace while preserving the original source workspace, access row, publication bytes, source timestamps, refs and ledger rows. `LocalWorkspaceOperations` then committed an ordered draft edit and a separate unmonetized immutable publication.

A fresh Miniflare/workerd instance recovered the same admission, private state, ordered publication, source dates and historical ledger from the restored persistence. At the exact original source/publication expiry, the public read returned `expired` with no items, while the imported access window and source expiry remained unchanged. The rollback copy retained the original v3 workspace/access/publication and ledger, contained no v4 access row, and exposed only the original workspace.

Run command:

```text
/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node runtime/scripts/v4-core-recovery.ts
```

Observed final run: **9 check groups, 62 assertions, 0 application provider dispatches, 0 outbound attempts, 0 real provider requests**. The script created and removed its temporary Worker entry, bundle, original/restored/rollback persistence directories. The original database directory was copied only after disposal and was never reopened; its SQLite binary was not hashed. Current imported-source and migration SHA-256 values, fixture input hash, generated publication slugs, and the machine-readable check list are in [T04j-core-recovery.json](T04j-core-recovery.json).

Harness bring-up failures repaired before the final run: workerd rejected a bundle initially placed outside its starting directory; it then rejected top-level random generation in the test Worker; the first completed flow also exposed an incorrect expected ordering for the fixture ledger query. The temporary paths and fixture assertion were corrected, and the final rehearsal passed. Cleanup now removes the temp tree even if Miniflare disposal itself throws.

This verifies the shared core migration/recovery path on the named synthetic fixtures. It does not exercise production Worker routing, actual MCP/OAuth transport, or the production bundle.
