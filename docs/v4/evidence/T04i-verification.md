# T04i nested evidence cleanup verification

Verdict: **ACCEPT** candidate 5d9e381c1d0a53ff9cad3cf3b140d4b6109909b4 for opt-in generic sweep callback and pure catalog retention helper. Worker cron composition/routing and full T04 remain separate gates.

Stage1 spec: callback runs only on live parents, null removes, same object is unchanged, replacement triggers CAS even with unchanged product count. Removal retains existing draft/batch ref pruning; workspace conflict handling and bounded SQL paging unchanged. Helper uses original strict observation expiresAt>now, returns same object for no-op, null for expired parent and shallow replacement otherwise. Public data, original source dates/refs, retained observations and admitted policies are not rebuilt or modified.

Stage2 quality/security: callback remains opt-in and synchronous; no global shape heuristic, network or ledger refund introduced. Exceptions propagate before affected workspace save. Existing reservation/ambiguous-lease retention and cache/snapshot/operation cleanup unchanged. Same-count CAS conflict cannot overwrite another writer's state.

Fresh independent evidence using existing Node24 helper:

- `sh scripts/runtime-npm.sh run test:core -- catalog-retention.test.ts`: exit0, **1 file / 5 actual-D1 tests passed**. Includes same-count persistence/version increment, original public JSON/dates/refs/draft, exact expiry, no-callback behavior, null removal, exception no-write, reserved other-provider row and ambiguous lease unchanged.
- `sh scripts/runtime-npm.sh run typecheck:core`: exit0.
- `sh scripts/runtime-npm.sh run typecheck:worker`: exit0.
- Standalone Node24 CommonJS stdin harness, installed esbuild write:false bundles actual CoreStore/helper, isolated Miniflare D1 applies existing migrations: exit0, **15 independently authored assertions**. Callback invoked only for live parent; exact-deadline private observation removed; public data/admitted policy retained; input observation array unmutated; removed-parent draft pruned; repeated helper and default sweep do not increment version. Inject actual competing save immediately before cleanup CAS: sweep skips conflict, concurrent label and unpruned winning state preserved; later sweep prunes successfully. Throwing callback leaves affected workspace version unchanged. No authored test harness reused, source/test files untouched, D1 disposed finally.
- `git diff 5d9e381 -- runtime/src/core/store.ts runtime/src/core/catalog-retention.ts runtime/test/catalog-retention.test.ts`: empty.
- `git diff --check`: exit0. No unrelated full-suite rerun; accepted prior generic-store/ledger evidence retained.

SHA256 store.ts: f43fa11c6d973f9a78d4df12ae861ccc165304703d234bd5c602b094b24bedef. catalog-retention.ts: 8a7baf37001aadad9455167544a9dd950f299f7ca4be335e9c31593ed9a04ad1.

Only this verification report edited for this task. No implementation, audit, ledger, commits, installs, external/provider calls or deployment. Composition must invoke catalog pruning only for admitted v4 records, as the card requires.
