# T12 compiled adverse matrix author record

## Scope and current state

Created the standalone `runtime/scripts/v4-adverse-oracle.ts` and preliminary
`gates.json` output. No application, SDK, contract, client, fixture, package, or
legacy harness files were changed. No commit, push, deployment, merchant visit,
or real provider request was performed.

The recorded preliminary run exercised the actual compiled Worker with isolated
persistent D1/KV and intercepted synthetic traffic in five configurations:

| Configuration | Intercepted attempts | D1 ledger rows | Recorded outcome |
| --- | ---: | ---: | --- |
| SerpApi baseline | 2 | 2 | Two source searches returned products |
| Creators replacement | 4 | 4 | Two auth/catalog search pairs returned products |
| Creators plus fixture retailer alias | 6 | 6 | Two three-attempt federated searches returned products |
| SerpApi plus Tidal Folio | 6 | 6 | Two three-attempt searches returned products |
| Tidal removed, SerpApi selected | 2 | 2 | Surviving-source searches returned products |

Across these runs, frozen discovery/instructions hashes matched. Unauthenticated
discovery returned 401, attacker workspace read returned an error, a max-zero
miss dispatched zero provider calls, and the unsupported detail tool was
rejected. The source log contains synthetic intercepted requests only.

These are bounded harness smoke observations, not completed T12 cases. Every
gate in `gates.json` is `UNPROVEN`. The failed/removed mode did not preserve a
pre-removal publication or verify exact expiry. The smoke slice did not cover
publication/CSP/deadline assertions, rollback trigger, CAS race, finite-cap
concurrency, the sequential adversarial response wave, restart/expiry for each
configuration, or the six required altered-observation controls. Follow-up
assertions added to the harness after the recorded run have not been executed.

## Stop condition

Matrix execution stopped after the coordinator reported an independently
reproduced shared-engine identity defect: secret-bearing distinct native IDs
both redact to `[redacted]` and falsely merge. That dependency defect invalidates
the T11 acceptance prerequisite under the project plan. The coordinator owns
the repair and re-establishment of the prerequisite. No T12 gate is claimed as
passed, and this author record does not accept or diagnose the application
defect.
