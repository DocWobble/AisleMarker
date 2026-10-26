# T04h admission bridge independent verification

Verdict: **REJECT** candidate 10d47cf for one concrete source-version publication race. Pure converter acceptance1bf5483 and scoped Access acceptance905af10 retained; actual routing/import conversation is not wired or accepted here.

Stage1/2 blocker: bridge validates original source version after conversion, then awaits engine.createWorkspace and clone save without another source-version check before returning the converted clone. Independent actual-D1 probe wraps engine.createWorkspace: increment original runtime_workspaces.version using actual SQL, then delegate actual clone creation. Bridge returns IMPORTED with legacyImport.sourceVersion1 while actual original sourceVersionNow2. This bypasses the card's version validation before publishing conversion. Require final original association/window/version validation after awaited clone save and before returned admission, with unadmitted clone cleanup on conflict. Coordinator independently accepted this finding and is preparing bounded regression/repair; source was not repaired by verifier.

Positive code review: exact old oauth:subject:session/default then chatgpt:forwarded association derivation; shared oauth-budget:subject unchanged. Anonymous association omitted; selector/capability are not import proof. Initial query excludes v4 namespace and expired original windows. Conversion does not update source rows or copy public lists/operations/capabilities/ledger. Original admission timestamps returned to accepted Access. Save failures clean unadmitted clones; scoped Access determines concurrent winner. These do not close final version race.

Fresh evidence:

- `sh scripts/runtime-npm.sh run test:worker -- legacy-admission`: exit0, **1 file / 6 actual-D1 tests passed**. Tests cover foreign/changed session/anonymous/expired no-import, original bytes/dates/refs/budget, single concurrent winner/orphan cleanup, no later resync, earlier source-read version/expiry races and failed save cleanup.
- `sh scripts/runtime-npm.sh run typecheck:worker`: exit0.
- Standalone Node24 CommonJS stdin, installed esbuild write:false bundles actual source with fixture construction helpers extracted in memory; isolated Miniflare actual D1 applies existing migrations. Independent engine.createWorkspace wrapper updates original source version before delegating. Exit0, observed `{"result":"IMPORTED","sourceVersionNow":2,"importedVersion":1}`. No source/test files written, no network/provider dispatch, D1 disposed finally. This models a concurrent source write at an existing async boundary, not a mock stale ownership row.
- Candidate-scoped source/test diff from10d47cf empty when measured. No unchanged full suites repeated.

Parent T04 assessment: **not yet accepted**. Bridge blocker above remains. Plan explicitly requires fresh core/Worker regression and direct isolated-D1 restart/migration/rollback rehearsal on local restored database. Prior bounded reports establish many shared-core/quota/cache/filter/expiry/local-operation invariants, but this reviewer has not observed a final shared-source regression run or actual process restart/local-restored-DB rollback evidence for this milestone. Do not substitute fresh empty-D1 fixtures for restored-database rehearsal. Real MCP/transport composition and public omission-warning projection are separately T06, not claimed here.

Only this verification report edited for this task. No implementation/ledger/audit edits, commits, install, external calls or deployment.

## Repair addendum — 0166223

Current bounded verdict: **ACCEPT** candidate 01662232d0c9144232ecf3918593c8a0831178bf for the isolated admission bridge. Original10d47cf rejection retained above. Parent T04 regression/restart/restored-database rehearsal gates remain pending their own observed evidence; actual transport and omission-warning projection remain T06.

Inspected exact source/test diff: final original association/window/version query now runs after awaited clone save and immediately before returned conversion, followed by current-clock check. Conflict enters existing unadmitted-clone cleanup. No unrelated implementation changes reviewed.

- `sh scripts/runtime-npm.sh run test:worker -- legacy-admission`: exit0, **1 file / 7 tests passed**.
- Original independent actual-D1 concurrent-write probe rerun unchanged: exit0, now returns REJECTED/conflict instead of stale IMPORTED.
- Repeated with explicit assertions: error.code===conflict and runtime_workspaces count===1 (original source only), exit0; output `{"result":"REJECTED","code":"conflict","workspaceRows":1}`. Source updated through actual SQL inside async clone factory, actual creation/save delegated, no mock ownership rows or real transport. Miniflare disposed finally.
- Candidate-scoped implementation/test diff empty; `git diff --check`: exit0. Prior6-test/source-byte/owner/budget/expiry positive evidence retained. No redundant whole-suite rerun; coordinator owns final parent regression/rehearsal.

Only this report edited, no implementation or commits.
