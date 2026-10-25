# T02c2 independent verification

Verdict: **ACCEPT** pure exchange validator candidate `46aad1326f6fdbef6293ce177911001dbaeb3b3a`. Author Luna; independent resumed Sol verification lead. Prerequisites: common revalidated `37d441f`, operations `c8056b8`. No tool-builder dependency required or imported.

## Stage 1 — specification compliance

Reviewed exact task card, source and tests. Validator parses accepted request/output schemas directly and applies all seven named rule groups. Structured search, including all-query error, checks exact query count/order/IDs/pages/max_results, exact product reference membership, unique refs/canonical identities and batch status truth. Generic request errors return only after call-ceiling validation; both reserved and dispatched calls are bounded on success/errors. Empty success, retained partial and truthful zero-source failures remain representable.

Successful edits require exact ordered refs (including clear) and expected version +1. Publications require expected version +1, revision one, no replaced snapshot, page expiry within workspace expiry, thumbnail lifetimes covering publication lifetime, and ordered preview-prefix/count/truncation rules for explicit products or returned draft selection. Batch membership is explicitly left to persistence evidence. State limits apply separately to products/batches/publications, with page-level ref/canonical uniqueness; complete draft membership is not incorrectly required on a single page.

Independent direct probe added **16 cases** beyond reading the focused suite: default draft-selection publication; incorrect draft-preview order; publication exceeding workspace expiry; thumbnail expiry equal to publication deadline accepted and one second earlier rejected; paginated empty-product state carrying full draft refs accepted; publication and batch page-size overrun rejected; generic errors accepted on each of four local operations; three unknown/prototype names and a throwing secret-bearing getter produce only `invalid_exchange`. All expected decisions observed.

## Stage 2 — quality/security

No blocking finding identified. Own-property operation checks prevent prototype dispatch. Strict parsing happens before semantic casts; all failures are closed, and loops only traverse schema-bounded parsed arrays. The function is pure and imports no tools/provider/persistence/clock/network surface. Rule names/descriptions accurately label cross-exchange checks. Bounded comparisons and sets are straightforward for the accepted ceilings.

Limits are explicit: this pure exchange does not establish grant ownership, actual stored prior draft contents, batch union membership, persisted idempotency, immutable HTTP snapshots or live dispatch truth. Draft publication compares preview/count to the returned draft; preservation against stored pre-operation content remains a persistence gate. No such external outcome is claimed by acceptance.

## Commands and observed results

At HEAD/candidate `46aad1326f6fdbef6293ce177911001dbaeb3b3a`, root `/home/director/worktrees/aislemarker-v4` unless specified:

- `sh scripts/runtime-npm.sh run test:contracts -- v4-exchange`: exit 0; **1 file / 8 tests passed**.
- `sh scripts/runtime-npm.sh run contracts:typecheck`: exit 1; only concurrent `v4-examples.test.ts` diagnostics, beginning TS2307 for intentionally missing examples.ts and resulting implicit-any/indexing diagnostics. No exchange source/test diagnostic.
- Scoped from runtime/: `sh ../scripts/runtime-npm.sh exec -- tsc --noEmit --target ES2023 --module NodeNext --moduleResolution NodeNext --strict --skipLibCheck --allowImportingTsExtensions --types node src/contracts/v4/exchange.ts contracts-tests/v4-exchange.test.ts`: exit 0, no diagnostics; existing installed compiler used.
- Existing Node24 `--input-type=module` direct synthetic exchange probes: exit 0; **16/16 expected cases** listed above, including exact closed errors.
- `git diff --check 46aad13^ 46aad13`: exit 0.
- Candidate scope: source exchange.ts, v4-exchange.test.ts and author evidence only. No v3/common/operations/tools source changed.

SHA-256:

- exchange.ts: `443b4867b3b6d2f50da00b84247345843153c94b5bb1dd41ea85952df2ef4093`
- v4-exchange.test.ts: `370a0ecab22469e41bbb01fbc36b802a6752969df57d2a9cf8a0b579a8ba4267`

Only this verifier report edited. No source/test/audit/ledger writes, installs, provider/network calls, deployment or unaffected baseline rerun.
