> Current status: revalidated on shared-ingestion repair `39be917`. The original T11 run below is historical evidence; it does not claim that the repaired engine retains its old hash. [Revalidation observations](T11-revalidated.json) and [independent repair verification](T12-identity-verification.md) record the exact old-to-new engine transition, unchanged original baseline, fresh compiled challenge and deployment preflight limitation. The sealed protocol and SDK/client bytes remain unchanged. Acceptance covers initial v4 deployment only after a fail-closed check for pre-existing v4 facts/cache/operations; it does not certify repaired imports of tainted pre-fix databases.

# T11 unknown-provider independent evaluation

**ACCEPT for the bounded offline SDK extension exercise.** Application candidate `ebbfb30af8a814cc4b59c6bb56b8f6dc9794f1d1`; observed checkout `c7c1639ac301d0fc15920ff2c90e5e4e2df23410` has identical application source (subsequent change is documentation only). Protocol was independently sealed at `8af8cf4` against accepted base `8fcf2ca` / T10 application `9029875`. [Machine observations](T11-unknown-provider.json), [exact protocol](../tasks/T11-protocol.md), [evaluator harness](../../../runtime/scripts/v4-challenge-oracle.ts).

This is an independent evaluator and fresh Luna integrator exercise with fictional API fixtures and intercepted networking. It establishes the internal offline Scene C/B02 mechanism; it does not establish an external human engineer's visit, installed ChatGPT client execution, genuine provider eligibility, production deployment or merchant visit.

## Independence and source scope

Evaluator read the audit log, canonical policy, mirror requirements, SDK, type authority, normalization/registry/query interfaces and owner Scene C/B02 text before choosing Tidal Folio. No existing concrete provider implementation or its fixtures was inspected before the protocol choice. The coordinator supplied no wire mappings. Tidal Folio introduces positional column vectors with arbitrary column order, UTF-8 URN-to-hex native identifiers, two merchant scopes, a refillable boolean capability, unknown truth states, per-page authentication and a seven-minute TTL. The integrator received the protocol and four wire fixture documents; expected assertions and frozen baseline were evaluator-owned.

The only existing application edits are `configured.ts` private import/configuration/registration branches and the optional `TIDAL_FOLIO_KEY` Env declaration. New adapter source is confined to `runtime/src/providers/challenge/tidal-folio.ts`. Review found networking only through `context.request`, no enrichment/retries/automatic pagination, strict response-shape checks, explicit null mappings and pure source destinations. No broker, normalization, filtering, publication, session, schema or client behavior was modified. Independently compared 103 unchanged baseline hashes; manually reviewed registration diff and mechanically verified Worker bytes differ only by the private Env field. The remaining two of 105 baseline files are these explicitly allowed extension points. Both freeze checks verified all 55 frozen files, archive and actual discovery/instructions unchanged.

## Observed checks

Independently reran `sh scripts/runtime-npm.sh run test:contracts -- tidal-folio`: three tests passed. `sh scripts/runtime-npm.sh run typecheck:worker` exited zero. No broad historical suites were rerun.

The evaluator built the actual Worker, used production registration without aliases, and exercised OAuth registration/PKCE/consent/token exchange and authenticated MCP. The final harness passed eleven scenario groups:

- Frozen discovery/instructions, actual SerpApi + Tidal federation, both new merchants, independently permuted response columns, exact UTF-8 hexadecimal native identifiers, prices and unknown stock/sponsorship, with exact 420000ms source lifetimes.
- Ordered mixed-source publication, actual HTTP GET/HEAD and D1 saved revision readback, exact approved purchase destinations and publication expiry equal to the earliest included source deadline. State/edit/publish/idempotent replay/public reads caused zero upstream dispatches.
- Two explicitly requested Tidal pages, verbatim Unicode continuation, terminal exhaustion and four counted auth/catalog attempts. Required unsupported Prime capability prevented dispatch; optional unsupported Prime stayed unknown with zero exclusions. Required refillable used the new native capability and returned the matching offer.
- A one-call ceiling permitted auth only and denied the following catalog dispatch. Auth401, catalog503 and malformed catalog responses produced partial results with unaffected baseline source success; the existing published page retained identical bytes.
- D1 snapshots and model responses excluded configured and issued secrets. Process restart with Tidal removed from the registry preserved the saved mixed-source page and request ledger. Advancing the independent clock to its saved minimum deadline returned410 GET/HEAD without purchase/source facts or new calls.

Final run recorded **20 intercepted outbound attempts and exactly20 D1 ledger rows**: SerpApi catalog4 completed; Tidal auth8 completed/1 possibly consumed; Tidal catalog6 completed/1 possibly consumed. Failure attempts were not refunded. All hosts and paths were checked before the fixture response; zero real provider requests occurred. Compiled Worker SHA256: `6c0f294acc0a974cff123ba06c5a42f78687e9a32943f450157d7b7dc0645397`.

## Harness corrections and limits

The first invocation stopped before provider dispatch because the evaluator set DAILY_CAP100 above the accepted maximum50; only the harness setting changed. The second reached and passed initial three-dispatch federation/mapping checks, then the evaluator supplied stale draft version0 to edit; the application correctly returned conflict. Only harness version tracking changed to use returned workspace versions. The third invocation passed; these were evaluator errors, not application defects or repairs. No application source changed during evaluation. The final harness SHA256 and attempt details are in the machine report.

The published artifact was an isolated local Worker HTTP response, read by the harness; no external browser or human visit is claimed. Provider availability, real inventory, independent external integrator provenance and installed-host acceptance remain separate release gates. Within this bounded challenge, no SDK defect was observed.
