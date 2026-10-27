# T12 local clock-control repair

The compiled baseline expiry case set its clock to deadline-1ms, then received410. The existing bridge implemented realNow()+offset; HTTP/D1 latency continued advancing time across the 1ms margin. Production expiry behavior was not changed.

Added optional local-control JSON field `freeze:boolean`. `freeze:true` fixes Date.now() at the supplied safe integer; omitted/false retains the original moving-offset behavior. Invalid nonboolean freeze or nonsafe-integer time returns400. This endpoint lives only in Miniflare bridge modules, never production Worker bytes.

Observed meaningful RED: `sh scripts/runtime-npm.sh run test:contracts -- v4-clock` failed1test, returning1028 after a requested frozen1000 and25ms HTTP delay. After the bridge-only repair, the same actual-Miniflare test passed1test; it also checks moving-mode restoration, frozen0 and invalid-field rejection. git diff --check passed.

`sh scripts/runtime-npm.sh run contracts:typecheck` additionally exposed earlier T11 test integration errors: tidal-folio.test.ts mock typing and its imports of Bundler-mode core/configuration through a NodeNext contract-only type project. No new clock-test type diagnostic was reported. This integrated test-layout issue remains a separate T12 repair; no contracts-typecheck pass is claimed here.

No production source/schema/SDK change, deployment or provider request occurred. Matrix execution paused pending independent bridge verification and precise frozen-clock calls.
