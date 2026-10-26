# T04 shared engine parent verification

Verdict: **ACCEPT** shared-engine milestone T04 at recovery candidate e69b480, retaining accepted application bridge0166223 and earlier bounded subreports. Recommend coordinator records tally **5/16** and unlocks T05. No shared ledger or checklist edited by verifier.

Plan T04 criteria are met by the combined accepted evidence, not by treating a single small suite as the whole engine:

- Generic store and atomic aggregate quota/owner accounting: T04a1408ece; direct actual-D1 mixed-provider/global/owner races and historical reserved/possibly-consumed preservation. No refund/reset.
- Metered broker and safe snapshots: T04b6ead513 plus encoded cleaning and separately accepted private protocol7708110. Closed charged failures, shared call ceiling, time/body limits, no automatic retries; known credentials removed at durable/public boundaries.
- Generic identity/offer/source consolidation7e7517f and filter2d69524; revised G2bc37dbf per-query matched-offer truth and current source-specific facts. Matching/nonmatching constraints, strict/broad same physical product and newest listing behavior independently probed.
- Search404dc60: scoped page cache with effective descriptor/config TTL, partial failure and normalization accounting, coalescing, CAS/idempotency and bounded results. Prior direct-D1 assertions retained.
- Local operations/scoped access905af10: zero-call reads/edits/immutable ordered publications, dated historical mappings, complete pagination, isolated admitted URL policy and final-clock admission guards. Original four blockers independently reproduced and closed.
- Pure legacy conversion1bf5483 accepted by separate coordinator review; isolated admission bridge0166223 independently accepted after final version/window/association recheck repair. Original source bytes/deadlines/refs preserved, foreign/anonymous/capability-only import prohibited, once-only concurrent winner/clone cleanup; shared budget identity unchanged.
- Opt-in nested retention5d9e381: same-count CAS, original public facts/policies/deadlines unchanged, unused expired private observation removed without ledger changes; independent CAS conflict/retry probes.
- Recoverye69b480 independently executed: 9 groups/62 assertions, closed original backup copied to restored persistent D1, new workerd recovers imported/private/public state, source-expiry closure, distinct untouched-backup rollback with old data/ledger and no v4 admission. T04j-verification.md contains exact command/hashes/cleanup.

Final shared-source regression: coordinator reports `sh scripts/runtime-npm.sh run test:core` **107 passed** and `sh scripts/runtime-npm.sh run test:worker` **116 passed**, both exit0 on final application source after accepted0166223. These are coordinator-observed results, not duplicated or claimed as this verifier's fresh executions. Verifier freshly ran affected local/access/protocol/import/retention suites and consumer typechecks in their individual reports; no unchanged whole-project rerun. Recovery candidate adds harness/evidence only, application scoped diff unchanged.

No remaining blocker identified within plan T04 shared-core scope. Acceptance does not claim real MCP/OAuth transport, omission-warning projection, production Worker bundle, withheld provider exercise, paid/live API behavior or deployment. These remain their named later gates (T06/T08 and subsequent milestones). Current implementation uses separate neutral modules rather than replacing legacy service/routes; preserving v3 behavior and postponing routing to T06 is intentional and does not imply T06 completion. No schema migration was needed.

Only assigned evidence reports/generated recovery JSON changed. No implementation, source tests, audit, shared ledger, commits, external/provider calls or deployment.
