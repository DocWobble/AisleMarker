# Public-plugin release oracle execution

Owner-approved objective (2026-10-18): public OpenAI plugin submission, with
security assurance for host, users and server as the primary release criterion.
The attached twelve-gate oracle is authoritative, with this clarification:
known sponsored listings are excluded by default, explicit opt-in is allowed and
labeled, and unknown sponsorship remains a separate explicit policy.

## Locked decisions

- Every distinct explicit publication creates a new immutable public URL. Replays
  of the same request return the same snapshot; original source deadlines remain.
- Agent guidance is an exact typed command reference: all advertised tools,
  fields, defaults, enums, limits, omission/null semantics, side effects, errors
  and retry rules. Structural content derives from executable schemas, with drift
  and example validation. No invented inputs or product-fact inference.
- Owner authorized ten additional test calls: cumulative ceiling is now 20; retain all existing ledger attempts. Synthetic negative, boundary,
  concurrent and failure scenarios precede any real calls. No automated merchant
  clicks or purchases. Human attestations remain with the verified publisher.
- Gate results are PASS/FAIL/UNPROVEN with expected-versus-actual evidence tied to
  the candidate and deployed bundle. Historical proofs are labeled historical.
- Luna handles bounded inventories, command execution and predetermined cases;
  coordinator owns security decisions, difficult fixes and acceptance. At most
  three child agents; one writer per file; short summaries and durable artifacts.

## Implementation sequence

1. Inventory tests, run offline baseline, inventory submission evidence.
2. Resolve authorization boundary, atomic session/global admission and retry
   behavior; implement immutable snapshots and exact sponsorship regressions.
3. Extend existing workerd/D1 harness with counted fake provider, clock control,
   controlled races, fault injection and adversarial HTTP/MCP/browser cases.
4. Generate complete agent reference and validate advertised schema parity,
   examples and behavior; review all security-sensitive production changes.
5. Freeze source/dependency/configuration identity, run integrated checks, deploy
   and prove matching bundle, cleanup/retention, privacy and public guards.
6. Run bounded real ChatGPT two-search/multi-turn/publication acceptance with
   ledger reconciliation; human merchant visit; exact source expiry evidence.
7. Close publisher/domain/policies/assets, five positive and three negative
   reviewer cases, recording, package validation, required skill/tool scans.

## Current task state

| Task | State | Evidence |
| --- | --- | --- |
| Inventory and baseline | Completed; final candidate checks in progress | release-oracle/test-inventory.md; release-oracle/validation-current.md |
| Public package source | Updated, development archive built | SUBMISSION.md; release-oracle/submission-inventory.md; release-oracle/listing-assets.md |
| Immutable publication | Implemented and tested | runtime/worker-tests/publication-oracle.test.ts |
| Authorization | Anonymous OAuth deployed; actual ChatGPT connection succeeded | runtime/src/worker/oauth.ts; runtime/worker-tests/oauth-oracle.test.ts; worker-public-evidence.json |
| Catalog acceptance | Two distinct actual ChatGPT searches completed | D1 ledger observed 8 before, 10 after; two original 24-hour source deadlines |
| Selection acceptance | Three-product cross-search selection, removal and reorder observed in ChatGPT | Acceptance conversation 6ad4e839-a0e4-83e8-9863-87839d00a4e8; publication checks in progress |
| Saturation | Counted fake-provider and admission races implemented | release-oracle/a10-mixed-race.md |
| A01–A12 final verdict | Pending final revision/evidence reconciliation | No submission-ready or vulnerability-absence claim |

OAuth is used because caller-supplied session metadata is correlation, not proof
of workspace ownership, and the intended host forwards OAuth bearer credentials.
The consent flow requests no shopper profile or signup. Workspace identity is
namespaced by a validated grant, with PKCE, bounded credentials and explicit
browser-bound consent. The lifetime provider cap remains 20 across day/month
rollovers; a new day does not grant additional operator test credits.

The browser acceptance caught two consent-policy issues that synthetic HTTP
tests missed: `no-referrer` prevented the expected same-origin form Origin, and
`form-action 'self'` blocked the validated cross-origin OAuth callback. The
consent page now uses `same-origin` referrers and allows the validated callback
origin in its form policy; actual ChatGPT connection succeeded afterward.

## Release completion

All twelve gates pass, submission material is complete, no unresolved release
blockers remain, and deployed revision matches evidence. Monitor sanitized
authorization errors, budget consumption, cleanup and failures; verify retrieval
disable/rollback without damaging still-valid snapshots. Submission, approval and
public availability are separately observed milestones. No universal vulnerability
absence or approval guarantee is claimed.
