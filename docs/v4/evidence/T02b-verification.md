# T02b repair acceptance

Current verdict: **ACCEPT** at repaired candidate `c8056b83f13ef23538432e55b0f79e8d416304ce`, prerequisite accepted common `5c686a6`. Independent resumed Sol verifier; author remains Luna. The original rejection report below is retained as history.

Review ran with HEAD `f78dfb2662c1473a2ae9e01a800850f2adf30142`; `git diff c8056b8 HEAD -- runtime/src/contracts/v4/operations.ts runtime/contracts-tests/v4-operations.test.ts` was empty. The later observation-helper change does not alter this candidate's operations source/tests.

## Stage 1 — repaired specification compliance

Repair closes the export-parity blocker: scalar reference/key arrays export `uniqueItems`; source status/page/error and workspace action/selector use discriminated strict branches; ZIP, query status/source truth, structured batch status and products/null-expiry implications export standard conditional constraints. Named metadata remains for cross-value and cross-array runtime semantics. Defaults are truthful in exported input mode (`io: 'input'`). Runtime ceilings, neutral fields and five exact names remain intact. No v3 source changed by repair.

Fresh independent Node24-to-Python Draft202012Validator probe covered **15 cases**, comparing both Zod and exported input JSON Schema with the expected result. All 15 matched:

- Original five rejected counterexamples: non-US ZIP; duplicate merchant_filter; successful source with zero pages; create with workspace selector; duplicate selected refs.
- Valid omitted defaults: query (including ZIP with omitted country default US), search (max_upstream_calls 0), publish (default draft selection/affiliate mode), create without selector.
- Rotation missing selector rejected; valid success query accepted; success with zero sources rejected; zero-source error accepted; partial-page result with retained refs accepted; false partial with all-success sources rejected.

The probe used `z.toJSONSchema(schema, {io:'input'})` and actual `Draft202012Validator(...).is_valid(value)`, rather than keyword-presence assertions. No fixture/network dispatch was involved.

## Stage 2 — quality and security

Repair reviewed after spec compliance. No remaining blocking finding identified. Conditional export metadata only adds constraints; strict branches retain bounded safe field shapes and runtime behavior. Error/partial/null-expiry logic is preserved. Pure schema code introduces no provider client, credentials, network access or side effect. Cross-batch correlation remains assigned to T02c.

## Fresh commands and results

Working directory `/home/director/worktrees/aislemarker-v4`:

- `sh scripts/runtime-npm.sh run test:contracts -- v4-operations`: exit 0; **1 file / 14 tests passed**.
- `sh scripts/runtime-npm.sh run contracts:typecheck`: exit 0; full contract typecheck, no diagnostics (including current disjoint helper tests).
- Existing Node24 executable `--input-type=module` piped emitted JSON cases to Python `jsonschema.Draft202012Validator`: exit 0; **15/15 expected runtime and JSON Schema decisions**. Same command pattern retained in rejection history below, with input-mode export and expected-decision comparison added.
- `git diff --check c8056b8^ c8056b8`: exit 0.
- `git diff-tree --no-commit-id --name-only -r c8056b8`: exit 0; exactly author evidence, operations source and operations tests. No v3 change.

SHA-256:

- operations.ts: `8373b80033f9a131a756390f9695ed3a07fe68df525f3fe73cf6d7416f420638`
- v4-operations.test.ts: `3839fe4c853871cdeb0544af3773f77d31c20b0f525db99c8b0e5f992b17c63f`

Only this verifier evidence file was edited. No source/test/audit/ledger changes, install, provider request, network, build or deployment performed. T02c may consume the exact repaired candidate after coordinator records this acceptance; parent T02 remains incomplete until its other gates pass.

---

# T02b independent verification

Historical verdict: **REJECT** at candidate `8aae2f314cbe9f64165002b04ecc0f59725ba106`. That original candidate was not accepted for T02c.

Author: Luna. Independent verifier: resumed Sol verification lead (Codex GPT-6.1 Sol); no authorship of implementation or tests. Prerequisite common schema: accepted `5c686a6`. Reviewed exact task card, accepted-state ledger, source and tests. No accepted baseline work was rerun.

## Stage 1 — specification compliance

Blocking finding: **exported JSON Schema omits standard-expressible constraints**, violating the task card's explicit export/runtime parity requirement. Metadata names these rules but does not implement their standard JSON Schema meaning.

Five independent counterexamples were rejected by runtime Zod and accepted by Python `jsonschema.Draft202012Validator` against `z.toJSONSchema(schema)`:

| Schema / invalid instance | Runtime accepts | JSON Schema accepts |
| --- | --- | --- |
| query: country DE plus delivery_zip 12345 (otherwise fully parsed/defaulted valid query) | false | true |
| query: merchant_filter `["store", "store"]` | false | true |
| sourceOutcome: success, pages_completed 0, error null | false | true |
| openWorkspaceInput: create with workspace_id | false | true |
| selection: products with duplicated product_ref | false | true |

Relevant source: `operations.ts` lines 6–11 (uniqueness helpers), 58–65 (ZIP rule), 94–109 (source status), 164–172 (action/selector). `uniqueItems:true` expresses whole scalar-array uniqueness; conditional branches or discriminated unions express ZIP/action/source status rules. Query outcome status branches, structured batch error shape, and empty-products/null-expiry implications also contain standard-expressible parts that must be exported. Retain stable named metadata for genuinely cross-value/cross-array checks such as budget comparison, summed max_results, keyed-object uniqueness, maximum source page counts and earliest expiry.

Repair expectation: implement standard constraints in exported JSON Schema and add independent JSON Schema validation assertions for malformed instances, rather than only checking metadata presence and Zod rejection. Existing test at lines 306 onward confirms export succeeds and metadata exists, so it does not catch this mismatch.

Other inspected requirements align at runtime: exactly five neutral names; strict inputs; no provider selector/client/native API arguments; ceilings/defaults and draft versions; partial-page retention; all-error and zero-source outcomes; null expiry for empty results and earliest product expiry otherwise; explicit publication. Direct probes accepted a partial source with one of two pages completed and retained product refs, and a zero-source error with no refs. Cross-batch correlation is correctly reserved for T02c.

## Stage 2 — quality and security

Reviewed after Stage 1. No additional blocking source/security finding identified in this bounded schema change. Inputs and nested outputs use strict objects, safe shared scalars, bounded arrays and finite numeric fields; no provider/network client or dispatch side effect is introduced. Failure outcomes preserve bounded source/query evidence. Runtime semantic metadata is useful, but assigning standard-expressible checks to metadata alone is the blocker above. Two unused imports/helper declarations are nonblocking cleanup only.

## Commands and observed results

All commands ran from `/home/director/worktrees/aislemarker-v4` at candidate HEAD.

- `sh scripts/runtime-npm.sh run test:contracts -- v4-operations`: exit 0; **1 file, 13 tests passed**.
- `sh scripts/runtime-npm.sh run typecheck:contracts`: exit 1; missing script (verifier invocation typo; no compiler ran).
- `sh scripts/runtime-npm.sh run contracts:typecheck`: exit 0; full contract TypeScript check, no diagnostics.
- Direct Node 24 `--input-type=module` probe imported Zod and v4 operations, exported query/source/selection/open schemas and called runtime `safeParse`; exit 0. Five names observed: `open_workspace`, `search_products`, `get_list_state`, `edit_list`, `publish_list`; retained partial-page and zero-source error probes both accepted.
- Independent export validation: the same existing Node24 binary emitted JSON `{name,schema:z.toJSONSchema(schema),value,runtime:schema.safeParse(value).success}` for the five table cases into `python3 -c 'import json,sys; from jsonschema import Draft202012Validator; rows=json.load(sys.stdin); [print(json.dumps({"case":r["name"],"runtime_accepted":r["runtime"],"json_schema_accepted":Draft202012Validator(r["schema"]).is_valid(r["value"])})) for r in rows]'`. Exit 0; exactly **5 counterexamples**, all runtime false / JSON Schema true. Query base was `query.parse({query_id:"query_test_0001",query:"pump"})` before injecting invalid fields, eliminating defaults/required-field confounds. All IDs and contract_version (`4.0.0`) were valid.
- `git diff --check 8aae2f3^ 8aae2f3`: exit 0.
- `git diff-tree --no-commit-id --name-only -r 8aae2f3`: exit 0; exactly author evidence, v4 operations source and v4 operation tests. **No v3 file changed by candidate.** Initial `git status --short` was empty.

No package resolution/install, providers, network, deployment or build/config change performed. Verifier writes only this report; no source/test/ledger/audit edits.

## SHA-256 at review

| File | SHA-256 |
| --- | --- |
| runtime/src/contracts/v4/operations.ts | `68858c7e6afe70d5074f55ab8510b80ce1a27aa9c295e1436111f759761726c6` |
| runtime/contracts-tests/v4-operations.test.ts | `710e191691f5a80b08fd6f318aad05f3c188b1edc0283c75f83a40bc4dc8b425` |
| runtime/src/contracts/v4/common.ts | `a37cde21fe7609717dc28f71471821558da1c3a3d461757de700d40659d9c544` |
| docs/v4/tasks/T02b.md | `5fda4620406e05b0bf0c8791ad3674676ab76b3b514c8a96b02431b1d64d0362` |
