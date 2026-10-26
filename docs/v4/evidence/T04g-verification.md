# T04g isolated scoped-access verification

Verdict: **REJECT** isolated v4 access primitive in submitted `479527d` for expiry race. Root author; resumed independent Sol verifier. Actual Worker routing/grant extraction and legacy import are **not wired or accepted** by this review. Later HEAD0d36234 adds only planning docs, implementation unchanged.

## Stage1/2 — concrete blocker

V4 resolve() captures now once before async HMAC/database work and compares row expiry only against that old time. Independent actual D1 probe:

- Create valid owned grant-a admission and retain its capability.
- Start a selector/capability recovery request while its admission is live.
- Delegate SELECT to actual D1, then advance the injected clock to exactly that row's expires_at before returning its result (models async boundary crossing).
- resolve returns AUTHORIZED with `now===expires_at===1792972800000`.

V4 must recheck current clock immediately before every returned admission/private metadata after asynchronous authorization/readback, including new/raced creation. Expired admission should close workspace_expired; retain legacy-default behavior deliberately rather than changing unrelated legacy derivation. No production cross-session leak is claimed: this proves the isolated primitive can return an expired admission, and future local operations may add their own checks but do not make this primitive's return current.

Original imported-window patch is correct on final bytes: INSERT binds fresh.created_at rather than captured now, and the original created/expiry test passes. Owner/namespace prefix is checked before capability/session shortcuts, owner tuple HMAC separates grants/roles, rotation uses current stored hash/CAS, and same-grant capability recovery permits changed host session without granting foreign owner/legacy access. These positive checks do not close the final-clock race.

## Fresh evidence

- `sh scripts/runtime-npm.sh run test:worker -- v4-access`: exit0; **1file/10tests**, including original-window timestamps, stolen-capability owner/role isolation, legacy/v4 separation, duplicate/rotated bootstrap and concurrency cleanup.
- contracts:typecheck, typecheck:core, typecheck:worker: all exit0 in combined affected-source review.
- Standalone actual Miniflare D1 Access probe: exit0, returns `{"result":"AUTHORIZED","now":1792972800000,"expires":1792972800000}`. Actual SELECT was delegated; only injected clock advanced after completion. No mock ownership row or source edit.
- `git diff --check`: exit0.

Source SHA256 access.ts `978d839f941b1b96623487565b22519eba68e4688d1b53698f30c716ee4c6f3c`; v4-access.test.ts `254ef84572c764d567391ffb043bcbd9ffc9e861bc621d696e8aa22413d8d729`.

Only report files edited. No implementation/test/config/ledger/audit changes, commits, external calls or deployment. Actual import owner proof, once-only mapping and source data preservation remain later separate gates.


## Repair addendum — 905af10

Current bounded verdict: **ACCEPT** candidate 905af106a5c2e882f4999b880e035be7f8ba1001 for isolated optional-v4 access. Original rejection retained above. Actual Worker routing/principal extraction/legacy import and full T04 remain separate gates.

Stage1/2: current-clock expiry guard is v4-only and executes immediately before existing-row return, fresh-row metadata return and raced-row authorization return after awaited work. Owner/namespace/capability logic and legacy-default behavior unchanged.

- `sh scripts/runtime-npm.sh run test:worker -- v4-access`: exit0, **1 file / 12 tests passed**, including existing/new admission HMAC-boundary expiry, original-window and owner/isolation regressions.
- Independent standalone Node24/esbuild-in-memory/Miniflare actual-D1 combined harness: exit0, **8 combined assertions** (local details in T04f report). Wrap actual prepared statement first(), delegate SELECT to D1, then advance injected clock to exact original expires_at before returning result. Capability recovery now rejects workspace_expired; now===expires_at asserted. This repeats original DB-boundary failure independently of authored HMAC tests.
- Actual provider-request rows0. Exact candidate scoped source/test diff empty; `git diff --check` exit0.
- Prior type/contract evidence retained; no fresh typecheck claimed. Unrelated converter/protocol WIP excluded.

SHA256 access.ts: 100014302e42e1e5d3603a3710d2eb04cc0dc2434fd76a0b098668e89e959049. Only assigned reports edited; no source/test/config/ledger/audit edits or commits.
