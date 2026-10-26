# T02g integrated output-revision verification

Verdict: **ACCEPT** integrated candidate `bc37dbfe064620bcc585793b9966c237cc3c8b3f`. **Restore T02 provisional integrated contract acceptance at this candidate.** Client remains **not frozen / not deployed**. Root coordinated integration; Luna authors identified in G2a/G2b/integrated author reports; independent resumed Sol verifier authored no reviewed source.

Accepted prerequisites reused: G1 repaired schemas14e0c4b; filter2d69524; revised consolidation7e7517f; unchanged query/SDK/ledger boundaries. Original T02 and rejection/repair history remains in its existing reports. This is one combined output-revision decision, not separate per-file gates.

## Stage1 — specification/integration review

Offer.facts supplies strict safe merchant/source-specific title, description, attributes, rating/review evidence and thumbnail. Query matches preserve exact product order and nonempty distinct own-offer subsets. Search exchange enforces globally unique offer refs and exact union coverage: public pool cannot include an offer unclaimed by every current query. Product summary is explicitly presentation evidence, not universal query eligibility. Instructions/descriptions explain matched offers, per-offer facts, saved noncurrent history and publication's physical-product selection without whole-list SNAP claims.

State carries original full criteria and ordered matches. Exchange checks own-offer scope only for current evidence whose product appears on that page; historical mappings and paginated-away products remain expressly unverified. No schema/exchange claim that boolean evidence_current proves saved fingerprints, time or persistence. Actual engine/state fingerprint freshness remains an implementation gate.

Examples and tests align with revised facts/matches/history shapes. All12 examples pass accepted runtime exchange validation and actual exported JSON Schema. Generic errors, zero-source error and retained partial pages remain truthful. Unchanged query inputs and five tool names remain neutral; no provider-specific client seam introduced. Generated schemas, discovery, runtime/exchange rule descriptions and example bytes are coherent.

## Stage2 — independent adverse/quality checks

Independent Node24 synthetic exchange probe passed **25 assertions/cases**:

-12 original example exchanges accepted;5 labeled invalid inputs reject.
- Constructed one canonical physical product with summary rating2, merchant A offer rating5 and merchant B offer rating2. Strict min_rating4 query maps only A; broad query maps A+B; exact exchange accepts while own facts remain separate. This demonstrates representation, not a claim the pure exchange executes numeric filtering.
- Foreign matched offer ref rejected; globally returned offer with no query match rejected; duplicate offer refs across distinct products rejected.
- Current saved mapping naming a foreign offer of a product present on page rejected; same historical evidence_current=false mapping accepted; current mapping to a product absent from page left unattested/accepted as required by pagination policy.

Membership validation does not replace engine qualification: actual source facts must be selected before filter evaluation; saved fingerprints/date validity and prior-offer non-resurrection require upcoming engine probes. No additional blocking finding identified within this contract/exchange/output scope.

## Fresh integrated checks

At candidate HEAD `bc37dbfe064620bcc585793b9966c237cc3c8b3f`:

- `sh scripts/runtime-npm.sh run test:contracts`: exit0; **15 files / 306 tests passed** on final bytes (including corrected order-independent instruction assertion).
- `sh scripts/runtime-npm.sh run contracts:typecheck`: exit0.
- `sh scripts/runtime-npm.sh run typecheck:worker`: exit0.
- `sh scripts/runtime-npm.sh run v4:contracts:check`: exit0, no drift.
- `sh scripts/runtime-npm.sh run contracts:check`: exit0, legacy artifacts unchanged/current.
- Existing Node24 independent exchange assertions: exit0; **25** expected decisions above.
- Python Draft202012Validator against actual generated schemas: exit0; **12/12 input/output example pairs**.
- Independent recursive rule collection matches semantic index exactly: **36 IDs / 520 distinct description+file+pointer locations** across generated schemas/discovery. Existing exchange mapping expanded coherently with two new rule IDs (9 total).
- `git diff --check bc37dbf^ bc37dbf`: exit0.

23 generated artifacts total1,041,565 bytes; independent sorted filename+NUL+bytes+NUL digest `f118c8726ed308003f63fb4f694be6cc9bcd5346911141a843480a336991e663`, matching author record.

Exporter source is unchanged from independently accepted2a9f961 (`git diff 2a9f961 bc37dbf -- runtime/scripts/export-v4-contracts.ts` empty), SHA256 `96d88762b5adb05aab1e9bceac067295a1346c6bb9a9b15d1a2996c35e92889b`. Prior independent CLI readonly/missing/stale/cwd determinism proof is reused; fresh full suite also executes its7 temporary-directory regression tests. No need to repeat unaffected external/ledger/core/Worker97 test suites.

Reviewed source hashes: exchange.ts `2c7e4b8f78b71bf6210a7b47e7c888d0b4981768fc63d0b0fdcc0264a135fd9e`; tools.ts `bf64847ba18fee75c891eadc349219a058573e6d9243b5300eafc6d8f469ec20`.

Known missing-engine RED / catalog-engine.ts.pending is outside G2 and was neither inspected as submitted source nor repaired. No whole-core pass claimed. Only this report edited; no source/test/config/ledger/audit/artifact writes, installs, external network/provider calls or deployment.
