# Release-oracle delegation plan

Assessment prepared 2026-10-18. This describes proposed work, not completed gates.
The supplied release-oracle YAML is the acceptance authority; the HTML is its summary.

## Allocation principle

Use GPT-6 Luna for bounded collection, execution and implementation with fixed
assertions. Keep specification interpretation, threat modelling, shared harness
design, difficult diagnosis and acceptance decisions with the coordinating agent.
Optimize total execution plus review and repair cost, rather than maximum concurrency.
Do not create a second agent just to review mechanical work a validator can check.

## Before implementation

The coordinator fixes the case manifest, evidence format, counted fake-provider
interface, release identity and ownership boundaries. Reuse existing workerd/D1
tests and scripts instead of building a parallel test framework.

Resolve these interpretations explicitly before assigning implementation:

- A06 requires a fixed published snapshot. Current code supports explicit
  republication at a stable URL. Distinguish ordinary draft edits, publish retries
  and a new explicit publication; decide URL/version behavior against the oracle.
  Source inspection alone does not establish a failed black-box gate.
- A04 requires known-sponsored exclusion. Current options permit explicit ad
  inclusion. Define the required release behavior before writing assertions.
- A11's prohibition on internal session handles needs an explicit distinction
  between leaked identifiers and intentionally private capability metadata.
- A03 requires both global and per-session budgets: verify the actual admission
  design rather than assuming existing global limits cover both.

## First wave: bounded discovery, no implementation

Use three fresh-context Luna agents; no conversation-history fork. Each receives
the oracle path, this plan, exact input files, output format and its own output path.
All three are read-only outside their assigned report. No deployment, provider
requests, merchant visits, package installation or shared-document updates.

| Assignment | Inputs and output | Completion check |
| --- | --- | --- |
| Test inventory | Runtime test/config files; report exact test titles, source locations, commands, assertions and candidate A01–A11 mappings. | Each reference resolves to an actual assertion; every gate has mapped candidates or an explicit gap. Existing tests do not automatically become gate PASS. |
| Baseline execution | Coordinator-approved existing offline commands; report command, exit code, test counts, environment/build identity and log paths. | Parse runner output and independently check exit status; outbound provider access is disabled. Failed checks remain failures. |
| Submission/evidence inventory | Existing submission package and evidence documents; list required fields, files, URLs, recording/reviewer-case status, evidence revision and contradictions. | Every observation has a file/field reference; evidence is separated into current-revision, historical and missing. No inferred identity or legal assertions. |

The coordinator inspects only the gap matrix, contradictions, failing assertions
and a small reference sample. Do not reread every report's underlying files.
Submission inventory checks existing materials; verification of current platform
requirements is a separate task using official sources.

## Second wave: fixed test batches

The coordinator writes expected outcomes first. Luna adds cases in separate test
files using the shared harness; production code and shared harness changes remain
outside those assignments. Split further if a batch needs substantial interpretation.

| Gates | Luna work | Required acceptance evidence |
| --- | --- | --- |
| A01, A04, A07 | Enumerated malformed-input and adversarial-product cases; public-page assertions. | Exact error/output assertions, executable browser checks where script execution matters, no unintended state change and zero unexpected provider/network calls. |
| A05, A06, A08 | Specified multi-search selections, publish retries, draft edits, source-deadline boundaries and cleanup cases. | Exact ordered IDs/snapshots, unchanged prior snapshot where required, exact deadline tests, removal of expired operational content and measured call deltas. |
| A02, A03, A09, A10 | Execute coordinator-designed isolation, race, saturation and injected-failure schedules. | Exact admitted/dispatched counts, reservation ledger reconciliation, session/state invariants and bounded failures. Passing repeated random runs alone is insufficient. |
| A11, submission | Scripted schema/artifact/header comparisons, reference validation, fixed-field package checks and report assembly. | Deterministic comparisons against the release manifest; coordinator review of privacy, privilege and side-effect claims. |

Test-author acceptance has two checks: tests pass on the intended candidate, and
each new case demonstrably fails against its targeted broken fixture or controlled
fault. Do not weaken assertions, replace behavior with mocks at the boundary under
test, skip failures, or change expected results to match the implementation.

## Work retained by the coordinator

- Interpret the oracle and approve acceptance predicates and coverage adequacy.
- Design authorization, atomic budgets, idempotency, failure injection and the
  deterministic concurrent schedules; review their substantive assertions.
- Diagnose failures and make cross-cutting production fixes. Delegate a small
  mechanical patch only after defining the defect, file scope and regression.
- Review all security-sensitive production diffs and validate fixes independently.
- Manage release checkpointing, deployment, budget authority and real ChatGPT A12.
- Reconcile machine evidence and determine PASS/FAIL/UNPROVEN and readiness.

Luna can execute a frozen live/public verification script once authorized and
guarded, but cannot increase live limits, silently retry, deploy, submit, make legal
attestations or perform the human merchant-link step.

## Standard task contract and return format

Every dispatch states: task ID; model `gpt-6-luna`; exact input paths; owned output
paths; allowed commands; prohibited operations; fixed cases and expected results;
validator command; and the condition for escalating instead of improvising.

Evidence records carry case/gate ID, source/build identity, environment, input,
expected/actual result, state before/after, provider-call delta, command/exit status
and artifact references. Logs contain no credentials or unnecessary private data.
Local evidence names the candidate build; deployment checks later establish its
identity with the deployed bundle. A changed release invalidates affected proof.

Returns are short: outcome, changed files, validation command and result, artifact
path and unresolved blocker. Store full logs on disk, not in agent messages.

Use one active writer per file and at most three child agents. Reuse an agent only
for closely related tasks; start a fresh small context for a different domain.
After one unsuccessful bounded repair, return the reproducer for diagnosis rather
than entering an open-ended repair loop. The coordinator then decides reassignment.

## Completion and cost control

Persist task states as pending/running/needs-review/accepted/blocked. Agent completion
is not acceptance; accepted tasks still do not make an entire gate PASS unless all
its required cases are covered. Run the integrated suite after combining a batch;
repeat only affected tests during iteration, then the full release suite at freeze.

Track input/output usage where available and coordinator review time. Compare
accepted deliverables and repair effort before widening delegation. No unsupported
percentage savings or token-cost guarantee is assumed.
