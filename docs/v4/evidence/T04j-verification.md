# T04j recovery independent verification

Verdict: **ACCEPT** candidate e69b48093189ff5f80e730aa99afc143ff034225 for synthetic restored-D1 migration, actual workerd restart and backup-copy rollback rehearsal.

Reviewed complete harness/card/author report. It compiles a temporary test-only Worker against current core/access/import code, applies all existing migrations, seeds two ordered legacy products/publication and original completed/possibly-consumed ledger rows under exact shared owner derivation. It disposes workerd BEFORE fs.cp of original persistence, starts a distinct restored copy, checks exact baseline rows, imports through accepted bridge/scoped Access, edits/publishes locally, disposes and starts fresh workerd on the same restored directory, then verifies retained state/publication/dates/ledger. Exact source/publication expiry returns no items without renewal. Independent rollback copy of original closed backup contains original rows and no imported v4 admission. This is actual persistent SQLite/workerd recovery, not a fresh CoreStore handle or empty database substitution.

Independent run, repository cwd:

`timeout 60s /home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node runtime/scripts/v4-core-recovery.ts`

Exit0, **9 check groups / 62 assertions**, started2026-10-26T13:47:30.786Z, completed13:47:33.053Z. Application provider dispatches0, outbound attempts0, real provider requests0. Generated JSON refreshed by authorized harness. Assertions include changed processInstance after full Miniflare.dispose/new instance, exact legacy workspace/access/publication/ledger snapshot equality before/after import and restart, private draft and public selection order, original source dates/deadlines, and original-only rollback workspace count.

Independent Python postcheck: exit0; recomputed SHA256 for all **13 recorded source/harness files** and **4 migrations**, all match refreshed JSON/current bytes; asserted **0 remaining .v4-core-recovery-* temporary trees**. Harness finally disposes active workerd and removes temp tree even if disposal throws. Original backup is closed and never reopened during restore flow; binary DB files are deliberately not hashed. Source/harness scoped diff from candidate empty when measured. Original fixture hash remains924682fd02a5abf21f347075cc7052f43b22406547876bdded07efca7bd6a113.

Limits: synthetic local backup only, no production data migration/rollback or production compiled index acceptance. Temporary fixture endpoint is not MCP/OAuth routing; actual transport remains T06 and production bundle proof T08. No live providers, affiliate clicks or deployment. No app source or historical oracle changed; only generated evidence JSON and assigned verification reports.
