# T02e independent verification

Verdict: **REJECT** candidate `a3aa2c9841293849c52bf62e480454d3c079fca8`. Author Luna; independent resumed Sol verification lead. Prerequisites accepted common/operations; independent pair checks also use accepted exchange `46aad13` without changing the author's intentionally independent examples module.

## Stage 1 — specification blocker

Successful publish example does not increment draft version. `publishInput.expected_draft_version` is 2, but `publishedWorkspace` spreads `editedWorkspace` (draft_version 2) and only sets active_list_id. T02e explicitly requires workspace versions open0/search1/edit2/publish3. Accepted `v4.exchange.publication` also requires returned draft_version=expected+1. The publish fixture parses its input and output separately but `validateExchange('publish_list',...)` rejects it.

Repair: set published workspace draft_version to3 and add a direct fixture version assertion in the author's allowed test scope. Examples need not import exchange; verifier separately checks all exchanges. No source edit made by verifier.

All **12/12** example input/output pairs individually parse; **11/12** accepted exchange checks pass, with only successful publish rejected. All **5/5** labeled invalid inputs reject. The structured zero-source error and retained partial page pair pass exchange validation, including budgets, pages, membership and statuses.

## Stage 2 — quality/security

No additional blocker identified. All outputs are fixture-mode; notice explicitly disclaims live calls/products/merchant links/host acceptance. Recursive inspection finds **0 undefined values** and exactly one URL, the synthetic AisleMarker publication URL. No retailer destination, credentials/raw provider body, native provider-brand requirement or executable side effect is introduced. Original source/freshness deadlines and private shopper order are retained in other examples. The publication version defect above is the sole observed acceptance failure.

## Commands/results

At candidate HEAD `a3aa2c9841293849c52bf62e480454d3c079fca8`, worktree root:

- `sh scripts/runtime-npm.sh run test:contracts -- v4-examples`: exit 0; **1 file / 7 tests passed**.
- `sh scripts/runtime-npm.sh run contracts:typecheck`: completed with no diagnostics (exit0 observed within compound command).
- Existing Node24 `--input-type=module` loop over every call using `contracts[tool].input.safeParse`, matching output safeParse and `validateExchange`: exit0; **12/12 schema pairs, 11/12 exchanges**, failing publish success as above. Probe recorded failures rather than asserting their absence.
- Same direct probe: **5/5 invalids rejected**, **undefined0**, URL list only `https://aislemarker.xyz/list/fixture-publication-0001`.
- `git diff --check a3aa2c9^ a3aa2c9`: exit0.

SHA-256:

- examples.ts: `dd876b0907987580d856d575ebe3975c7a9d4b0b87fee2bf3fd3ee386d800356`
- v4-examples.test.ts: `508adcc60a2a073fddf92b96edbee012bb6111fa6fe95fce41b349ac3fcc008e`

Only this report edited for T02e. No source/test/ledger/audit edits, installs, provider/network calls or deployment.
