# T03p private response protocol verification

Verdict: **ACCEPT** candidate 770811041da55222021b7e9feb6d1f59bd1b9eba for the bounded private protocol revision. Installed adapters are trusted code; this is not a sandbox, public client freeze, routing acceptance or live-provider proof.

Stage1 spec: optional json/text selector defaults to JSON and validates before reservation. Private reply exposes original parsed/text payload and bounded headers, omitting set-cookie/set-cookie2. Header count32 and aggregate16384 bounds fail through existing charged closed-error path; original body/timeout/manual-redirect/settlement behavior retained. Catalog snapshots clean payload; auth response body omitted; response headers never persisted. Auth payload/header credential values are remembered, while ordinary catalog cursor keys do not become credentials.

Stage2 security/quality: engine cleans each native record before normalization, and rejects a nonnull cursor altered by seeded broker cleaning before storing page/cursor. Its failure cache contains no original cursor. Ordinary continuation remains private and subject to original page deadline. Raw private protocol data is intentionally available to installed adapter only; public/durable boundaries retain cleaning. Source diff inspected, no unrelated whole-project re-review.

Fresh independent commands through existing Node24 helper, repository cwd:

- `sh scripts/runtime-npm.sh run test:core -- broker.test.ts catalog-engine.test.ts`: exit0, **2 files / 35 tests passed**. Includes actual-D1 two separately metered ordinary continuation pages, no cursor in public result, configured-secret cursor rejected/absent cache, native cleaning, text/headers and snapshot assertions.
- `sh scripts/runtime-npm.sh run test:contracts -- provider-sdk-example`: exit0, **1 file / 3 tests passed**.
- `sh scripts/runtime-npm.sh run contracts:typecheck`: exit0.
- `sh scripts/runtime-npm.sh run typecheck:core`: exit0.
- `sh scripts/runtime-npm.sh run typecheck:worker`: exit0.
- Standalone Node24 CommonJS stdin harness, installed esbuild write:false + isolated Miniflare actual D1 applying existing SQL migrations: exit0, **19 independently authored assertions**. Fixture construction helpers extracted in memory, no source/test file writes. Checked header-ONLY auth Bearer credential remembered and cleaned from subsequent benign catalog title/snapshots; private catalog payload remains raw; ordinary cursor remains unchanged by cleaning; Link private, both cookie headers omitted; response headers absent snapshots; 33 response headers one charged failure/one dispatch; malformed default JSON charged once; explicit text succeeds; invalid yaml selector zero attempts/no dispatch. No real transport/network used; synthetic fetcher only; D1 disposed finally.
- Candidate-scoped source/test diff from7708110 empty; `git diff --check`: exit0. Disjoint cleanup/converter WIP excluded.

Accepted unchanged broker/engine/body-limit/accounting evidence retained from prior gates. Only verification reports edited; no implementation, ledger, audit, commits, installs, paid calls or deployment.
