# T07 combined independent verification

**ACCEPT** candidate `4b627db50b130bbd160b7bfe16a3929d8984c749`, including privacy dependency `4acb815009f3d69147d55ffe4aaab75acf631978` and unchanged renderer/secret guard candidate `e9ddb2090fc44b15f367f39649a758786707fa9b`.

Reviewed HTTP controller, index integration, additive SQL migration, HTTP tests/author evidence, canonical Python privacy copy, privacy-only generator branch, committed generated asset and focused Python regression. Reused [T07-slices-verification.md](T07-slices-verification.md): all six recorded source/test/dependency hashes still match, and `git diff --quiet e9ddb20 --` those six paths exited 0. No application source edits, real provider requests, merchant visits or deployment occurred. Compiled bundle proof remains T08.

## Regression commands and results

From `/home/director/worktrees/aislemarker-v4`, one combined regression pass (core and Worker commands started together):

| Command | Observed result |
| --- | --- |
| `sh scripts/runtime-npm.sh run test:core` | exit 0; 8 files, 120 tests passed |
| `sh scripts/runtime-npm.sh run test:worker` | exit 0; 14 files, 134 tests passed |
| `sh scripts/runtime-npm.sh run typecheck:worker` | exit 0 |
| `PYTHONPATH=/home/director/worktrees/aislemarker-v4/src /home/director/aislemarker/.venv/bin/python -m pytest -q tests/test_worker_privacy_asset.py` | exit 0; 1 passed |

The actual Worker regression includes persisted mixed-merchant publication, all hrefs inspected as strings without following them, zero price and item order, live GET/HEAD/assets/privacy, private-ID rejection, method/event guards, daily-only click persistence, expiry 410, legacy `/amzn/` compatibility and unchanged provider ledger across HTTP operations. Its one legacy retrieval is an injected local synthetic response, not a network request. Cloudflare test outbound service is disabled.

## Additional independent HTTP/D1 probe

Created only temporary harness files outside the repository, importing current source and reusing synthetic snapshot setup. Successful command:

`sh scripts/runtime-npm.sh exec -- vitest run --config /tmp/aislemarker-t07-review-67oi0lcl/vitest.config.ts -t 'independent boundary probes'`

Observed exit 0: 1 test passed, 3 copied author cases skipped by the name filter. Temporary config explicitly selects the runtime root and original Worker plugin; this is a bounded new probe, not a repeated combined regression.

Observed through the actual exported Worker and test D1:

- Removing provider API-key and affiliate-tag configuration still gives live HTTP 200. Every stored merchant href appears in the rendered page; no merchant URL is visited.
- HEAD is 200 with empty body and unchanged list-view count. Private list UUID, uppercase slug, unknown 32-hex slug and suffix path all return 404.
- Wrong JSON MIME returns 415; malformed JSON, extra URL field, private list ID and unknown offer return 400; foreign origin returns 403; 32,769-byte body returns 413; GET events returns 405.
- A valid event returns 200. `PRAGMA table_info(runtime_catalog_clicks)` exposes exactly `day,count`, and the only row is the current UTC day with count 1.
- At the exact original deadline, GET and HEAD return 410, HEAD remains empty, all supplied product titles and merchant URLs are absent, event submission returns 410, and view/click counts remain unchanged.
- Provider ledger count is unchanged; injected generic provider transport counter remains zero.

Harness SHA-256: independent.test.ts `1ff72ed12053cf101e7b885a945b269098527742722bd22cb4f13524cdbf67c1`; vitest.config.ts `efb4027131fdce4e7178bd0899465ab3d6ee67f683a3a775d154bd7f4fc023f1`.

Two preliminary harness starts failed before running tests: missing temporary package ESM declaration, then missing runtime root causing `vitest/worker` resolution failure. Adding temporary `package.json` with type module and explicit runtime root corrected the harness; neither failure was an application result.

## SQL, security and Python observations

SQL 0005 adds only the day-keyed nonnegative click counter. Parameterized values and strict event schema accept no URL/content/visitor fields. Reads require exact public slug lookup before CoreStore's alias-capable read. Snapshot reads instantiate an empty provider registry and depend on persisted source deadlines, not current affiliate configuration. Existing global host/origin checks remain before routing; controller repeats origin checks and uses existing keyed short-lived admission throttling. Generic HTML uses no-store, bounded image CSP and final deadline checks after rendering and after awaited view recording. The new route/asset paths leave legacy Amazon routes, metrics and asset bundle separate. No concrete blocking SQL/security issue was observed.

The privacy generator's explicit branch writes one requested JSON and returns before legacy asset generation; focused pytest verifies unchanged default bundle bytes. Independently invoked the generator through a temporary output and compared parsed JSON with the committed privacy asset: exact equality. Decoded privacy copy accurately describes daily view/merchant-click totals and keyed short-lived abuse counters. The existing Starlette/httpx TestClient deprecation warning appeared during generation; generation and tests passed, and no dependency changes are needed for this task. No concrete blocking Python issue was observed.

## Reviewed parent SHA-256

| File | SHA-256 |
| --- | --- |
| runtime/src/worker/catalog-pages.ts | b9512232173936bf4ed31ea6b0a508bb3a3508a1f07d97f292f268f3632a4358 |
| runtime/src/worker/index.ts | eb1a8e73ca6c13d6c6fe639d569a6e42c815a18aa204c65d5ef1ef1af5a885ee |
| runtime/migrations/0005_catalog_click_metrics.sql | 50022afec9ab85daa2866d2e986de935efc05edc1dc9f72cee5547f8b46f9c2a |
| runtime/worker-tests/catalog-pages.test.ts | 1c3b1172fa28b1ad27aac3a3e1e61006ac4b39c5b9b74a7384b313e2b402691c |
| scripts/build_worker_assets.py | 8cfad8919a3d18c90b7ad8cbd9b40f482dfc780fb16f652498666a080df78e05 |
| src/aislemarker/web/routes.py | f8462867ec8427f2f8a1a8437716a2cdb610ac8f5f9c333b29dc1a59482d0cfa |
| runtime/src/worker/privacy.generated.json | 710bc1f4be6c9e8c4b6dec6c1c1ce8b4779a6ceb4cd6ff690b23fbd48d8dbe45 |
| tests/test_worker_privacy_asset.py | 0340b4653920251232a47f2b464925029143201bb7678119a3a2118522339723 |

Parent acceptance covers the local source HTTP/D1 implementation and privacy integration at these bytes. It does not claim deployed behavior, compiled-bundle acceptance or real merchant traffic.
