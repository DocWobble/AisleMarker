# Release evidence verdict — 2026-10-18

**Public submission: NOT READY.** The current runtime has passed the bounded
acceptance probes below. A complete hosted demo, publisher/domain verification,
portal scans and publisher attestations remain unproven. There is no claim that
the software has no vulnerabilities or that OpenAI has approved it.

Candidate bundle SHA-256:
`cf1f97b536a680e238749fbf03d0ea0c9b0d51e249c19524183b5bd937e1eff9`.
The [deployment reproduction](deployment-reproducibility.md) maps the exact bundle
to committed runtime source `1eeb7e7`; later documentation/package commits preserve
these runtime bytes. [The compiled-bundle report](release-bundle-blackbox.json)
records the exact tested hash. Tests import no runtime core or ToolAdapter source:
HTTP/MCP requests reach the compiled Worker, with real local D1/KV and all outbound
requests intercepted. A test entry shim preserves production URL/Host semantics.

| Gate | Observed result | Evidence and boundary |
| --- | --- | --- |
| A01 closed capabilities | PASS for tested commands/schema/route cases | Exact five-tool compiled discovery; source HTTP invalid/unknown-command tests; generated schema parity. No arbitrary fetch/SQL/shell tool exists. |
| A02 isolation | PASS for tested grant/session attacks | Missing/forged bearer denied; cross-grant state/edit/publish blocked at compiled HTTP boundary with zero spend. OAuth/PKCE/revocation tests and a detected isolation mutation supplement this. |
| A03 bounded requests | PASS for measured races | Compiled owner cap 3/global cap 4, six-session waves, independently counted fake dispatches equal ledger rows; failures remain charged. Lifetime rollover tests cover the source configuration. |
| A04 honest results | PASS for tested fixture matrix | Source duplicate/sponsorship/contradiction/unknown-field tests match the reproduced source; final-bundle malicious-browser probe treats hostile markup as literal text. Actual source records lacked specifications and UI reports unavailable. |
| A05 selection | PASS | Compiled disjoint two-query selection and ordering; actual ChatGPT cross-query selection/removal/reorder. A list's two selected items do not imply searches return only two candidates. |
| A06 publication | PASS | No search-side publication; compiled explicit publication, identical-request replay, edit/republish new URL, unchanged prior body and original expiry. Actual ChatGPT/D1 independently agree. |
| A07 public page | PASS for tested browser payloads | Final-bundle real browser observation: no injected handler/execution, only safe images and canonical selected affiliate anchor. No automated merchant visit. |
| A08 age/expiry | PASS for tested source deadlines | Source-clock tests and actual persisted original deadlines; final compiled expired revision returns 410 without product text. Scheduled cleanup tests supplement expiry serving checks. |
| A09 failure safety | PASS for injected failures | Final bundle handles 500, malformed JSON, 429, interrupted connection and 15-second timeout with counted single attempts and unchanged old page. D1 finish failure after commit gives no false success or duplicate on replay; actual local workerd restart retains D1/KV/workspace/budget. |
| A10 saturation | PASS for measured workloads | Compiled simultaneous edits/publication/private reads/public reads: exactly one versioned writer wins, old page unchanged. Provider waves and separate 400-request admission/source mixed-race tests supplement this bounded load. |
| A11 production boundaries | PASS for inspected runtime surfaces | Matching deployed/rebuilt bytes, public guard/asset checks, OAuth scopes, factual five-tool metadata, contained package paths, dependency and output scans. Portal automated scans remain a separate unproven submission requirement. |
| A12 handoff | PASS for observed development-host workflow | Two genuine searches, multi-turn curation/publication/recovery, public page/D1 readback, original TTL and measured ledger; owner-reported matching merchant visits. Final factual-metadata run returned 94 cached candidates and published ordered two-item list with zero added calls. |

PASS means the listed finite checks passed; it does not imply exhaustive fuzzing,
unbounded load capacity, every catalog category or every host/client version.
Source-level proofs and compiled black-box proofs are labeled separately. This
matrix combines those attributable proofs rather than relabeling all source tests
as release-bundle tests. The timeout case returned in 15.2 seconds locally; it does
not establish a production latency SLA.

## Live acceptance and budget

[Original workflow](chatgpt-acceptance-current.json), [result counts](catalog-result-counts.json),
[final publication](final-chatgpt-publication.json), [reviewer cases](reviewer-cases-current.md),
and [metadata warning correction](metadata-warning-fix.md) preserve exact outcomes.
Production D1 readback recorded **10 completed provider attempts**; **10 of the
authorized cumulative 20 remain**. New compiled-bundle testing spent zero real
requests. Seven fake dispatches were measured across independent budget/failure
phases; the fixture ledger is explicitly reset only between those independent
phases, never during the budget/concurrency/restart assertions.

## Remaining submission evidence

1. Full ChatGPT workflow recording and reviewer-accessible HTTPS URL. The existing
   [MP4](../../dist/review-demo/aislemarker-public-list-demo.mp4) records public-list
   views only, with identifier redactions; it does not satisfy the full walkthrough.
2. Verified publisher/domain and actual submission portal import, tool/skill scans,
   reviewer-case execution against that submitted version, and owner attestations.
   Corrected development metadata no longer triggered the earlier suspicious-text
   warning in the observed run; this is not a successful portal scan.
3. Review the [OAuth package extension compatibility](public-package-auth-followup.md)
   in the actual portal. Base manifest/schema checks do not certify that portal.

The public archive builder currently fails only for the missing demo URL. Sixteen
package tests passed. The rebuilt development ZIP contains current package metadata
and is mirrored privately; it is not labeled submission-ready.

The [backup inventory](backup-inventory.md) and isolated synthetic remote restore
drill document recovery mechanics. Actual account retention tier remains unknown;
operational deletion does not prove immediate deletion from Time Travel history.
No production restore/export or automatic affiliate click was performed.

The private [GitHub mirror](https://github.com/DocWobble/AisleMarker) contains source,
evidence and build checkpoints. It excludes live databases and credentials.
