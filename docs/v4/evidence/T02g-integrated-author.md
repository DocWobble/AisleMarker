# T02g integrated author evidence

## Shopper-facing semantics

Updated v4 instructions and tool descriptions to explain that product summaries describe physical items generally, while query `matches` identify qualifying offers and `offer.facts` carry merchant-specific evidence. Saved `evidence_current: false` mappings are original dated history and do not establish current eligibility; current claims require an explicit fresh search. Publication selects physical products and currently admitted offer facts; one matched offer does not establish SNAP eligibility for other offers or the whole list.

Added neutral assertions for those instructions/descriptions and a concise matching note to `docs/v4/PROVIDER_SDK.md`. The five tool names, tool inputs, schemas, and provider registration behavior were not changed by this step.

## Generated artifacts

Ran `sh scripts/runtime-npm.sh run v4:contracts:export` after the coordinator reported exchange ready. The exporter regenerated the checked-in `docs/v4/contracts/` inventory: 23 files, 1,041,565 bytes total. Deterministic digest computed as SHA-256 over sorted `filename + NUL + file bytes + NUL` records: `f118c8726ed308003f63fb4f694be6cc9bcd5346911141a843480a336991e663`.

Selected artifact hashes:

- `tools.json`: `12520af095cf24cc91e196726db68c494c93468e38af9efa89d3a53f73fb0fab`
- `semantic-rules.json`: `7b43f46f241969b2bcb1508dbead0bad904dd9ea1a4358f00411d93de9f2847c`
- `search_products.output.schema.json`: `70db5349bcbfdb4ef64a8d3f140982396cdf3cfb38d9bc6aa0242f34da35b9ef`
- `get_list_state.output.schema.json`: `989c728060effde83329d8f3011df4987170d8248cfba112e94fbff6f1384cc8`
- `offer.schema.json`: `35c561061cf18c67809f15de9f952543d5e81dc30632207ef75b4ff517f9bee4`
- `product.schema.json`: `15291c7aef25e8cca4b53a8ee82157c1aa0f7499ae3ccdc41ba7e3fa99e00d38`
- `examples.json`: `a29e630860d7ed8bc67b9d0dad0f174947adb9e82df03cba4fe834960ce54868`

## Integrated checks observed

- `sh scripts/runtime-npm.sh run v4:contracts:check` — passed.
- `sh scripts/runtime-npm.sh run contracts:check` — passed; legacy contract artifacts remained current.
- `sh scripts/runtime-npm.sh run test:contracts` — 14 of 15 files passed; 305 of 306 tests passed. The sole failure was the new `v4-tools.test.ts` regex requiring `evidence_current=false` to precede “original dated evidence”; the instruction had the correct concepts in the opposite order.
- Corrected that owned assertion to check both concepts without an ordering requirement; `sh scripts/runtime-npm.sh run test:contracts -- v4-tools` — passed, 1 file and 10 tests.
- `sh scripts/runtime-npm.sh run contracts:typecheck` — passed.
- `sh scripts/runtime-npm.sh run typecheck:worker` — passed.
- `git diff --check` on the assigned source, docs, generated artifacts, and evidence paths — passed.

No exchange source/tests, engine code, exporter implementation, or provider adapters were changed by this author. No commits were made; the shared coordinator/reviewer owns integrated acceptance and commit.
