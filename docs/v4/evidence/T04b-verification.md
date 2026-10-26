# T04b repaired transport acceptance

Current verdict: **ACCEPT** candidate `6ead513f1d0547861947b08a2ceabfc0954c3a62`. Root authored source; resumed independent Sol verifier. Original rejected candidate/history retained below. This accepts only metered transport, not full T04/engine/cache/MCP integration.

## Stage 1 — repair specification review

Exact source diff replaces opaque request-envelope snapshotting with structurally cleaned operation/method, endpoint origin+decoded path, decoded query object, normalized headers and body presence/byte count. Raw URL and raw body are never persisted. Auth payload snapshots still omit the entire response while the private auth parser receives it. Reservation, transport and settlement logic is unchanged.

Independent isolated actual-D1 encoding probes passed **23 assertions** with four exactly counted dispatches:

- Original synthetic secret `s"ecret/+é` in percent-encoded token query and JSON-escaped body: catalog reply redacted; snapshot contains no raw URL/body or recoverable original representations.
- Same value in form-urlencoded body; arbitrary opaque percent-encoded body; base64-containing auth body: raw bodies omitted, only nonzero byte count/presence retained.
- Configured credential encoded character-by-character in path: decoded path is structurally redacted.
- Dynamic Authorization/X-Client-Secret header values and other-source constructor fifth-argument secret redact from ordinary and unknown nested catalog fields/snapshot metadata.
- All four callback meters remain attempted1/confirmed1/possible0, with exactly four completed D1 request rows. Auth return remains private/raw while persisted auth payload is auth_response_omitted.

## Stage 2 — security/quality re-review

The structural representation closes the confirmed reversible serialization bypass without general credential-decoding guesses. Omitting raw body handles arbitrary auth body formats. URL policy remains authority before dispatch; decoded paths are snapshot metadata only. No additional blocker identified.

Fresh rerun of the entire independent actual-D1 adverse harness passed **38 assertions**: cross-instance shared request ceiling; eight-way mixed-provider global race; invalid-envelope no-charge behavior; snapshot/reservation D1 failure counters and closed errors; fetch/stream ignoring abort; rejecting cancellation with zero unhandled rejections; empty redirect/empty200 handling; fifth-argument configured secrets/final clean; bounded deep JSON. These are fresh results on the repaired source, not just carried-forward prior results.

## Fresh commands/results

At HEAD/candidate `6ead513f1d0547861947b08a2ceabfc0954c3a62`, worktree root:

- `sh scripts/runtime-npm.sh run test:core`: exit0; **2 files / 56 tests passed** (including9 broker regressions).
- `sh scripts/runtime-npm.sh run test:worker`: exit0; **9 files / 97 tests passed**.
- `sh scripts/runtime-npm.sh run contracts:typecheck`: exit0.
- `sh scripts/runtime-npm.sh run typecheck:core`: exit0.
- `sh scripts/runtime-npm.sh run typecheck:worker`: exit0.
- Existing Node24 in-memory-bundled standalone Miniflare D1 encoding probe: exit0; **23 assertions / 4 exactly counted dispatches**.
- Same independent actual-D1 adverse harness as original report: exit0; **38 assertions / 0 unhandled rejections**.
- `git diff --check 6ead513^ 6ead513`: exit0; source/test diff to final HEAD empty.

SHA-256:

- core/broker.ts: `6af20d52143978535041f68f04d08d56909300c0313b913c36737b2095be63b5`
- test/broker.test.ts: `7e76eb5feaccd959c3d6b6801a24b6a94484e2e20da48befeb25f411782b3cab`

Only this report edited. No source/tests/config/ledger/audit changes, installs, external network/provider requests or deployment. Actual local D1 was isolated and disposed. Engine consumers still must bind grant-derived owner, seed all configured source secrets, share one request budget and clean native records before normalization; those implementations and actual MCP/persistence outcomes remain separately unproven.

---

# T04b independent verification

Verdict: **REJECT** candidate `55095064c18be3fbff334b7fd0a24ca925f211e9` for recoverable serialized request credentials in D1 snapshots. Root authored source; independent resumed Sol verification lead. Accepted store1408ece and catalog50672e5 prerequisites retained. No consumer should use this candidate before repair acceptance; full T04 remains incomplete.

## Stage 1 — specification blocker

Snapshot `parameters_json` stores raw URL/body strings, then clean() searches them for the unencoded configured/request-used secret. Percent encoding and JSON escaping defeat that substring match. Actual D1 probe with injected counted transport:

```javascript
const secret = 's"ecret/+é';
const request = {
  operation:'catalog', method:'POST',
  url:'https://api.example.test/?token='+encodeURIComponent(secret),
  headers:{'Content-Type':'application/json'},
  body:JSON.stringify({token:secret})
};
```

Allowed API policy explicitly included token. After one callback, **one actual mock fetch and one persisted snapshot** were observed. Catalog response `{title:secret}` correctly became `{title:'[redacted]'}`. But reading/parsing actual D1 parameters_json showed:

- `new URL(parameters.url).searchParams.get('token') === secret`.
- `JSON.parse(parameters.body).token === secret`.

Both exact original credential values remained recoverable from the request snapshot. This violates the card's no-verbatim-credentials snapshot requirement; serialization is reversible, not redaction. Constructor fifth-secret parameter and raw catalog cleaning do not fix encoded request representations. No live secret or production exposure is claimed: the probe used a synthetic secret in an isolated local database.

Repair should persist a structurally redacted request representation rather than raw encoded URL/body. Coordinator proposes separate origin/path and parsed query object, cleaned headers, and body presence/byte count with raw body omitted; independently test encoding/escaping cases after submission. No source fix authored by verifier.

Other reviewed semantics align: validated approved URLs/method/headers/body, pre-reservation guards, synchronous shared pending slots, atomic aggregate ledger, actual provider ID and grant-owner scope, conservative charging, no retry/followed redirects, bounded stream processing and closed errors.

## Stage 2 — security/quality and independent adverse probes

No additional blocker identified in this bounded review. Independent actual Miniflare D1 harness uses actual CoreStore/ProviderBroker compiled in memory (esbuild write:false), independent injected transport counters, and existing local migrations. **38 assertions passed** beyond the credential counterexample:

- Two distinct broker instances sharing budget maximum1 admit exactly one callback/one dispatch; other closes CALL_LIMIT_REACHED. Global daily2 across8 source callbacks admits exactly2 calls/reservations, others close QUOTA_EXCEEDED.
- Bad method/host/forbidden header/header value>8192/33 headers/aggregate headers>16KB/body>64KB/array headers all reject before SQL or dispatch; usage remains0 and persisted request count0.
- Snapshot D1 failure after dispatch closes PROVIDER_UNAVAILABLE with attempted1/possible1; reservation failure throws a raw-secret-bearing SQL error internally but closes as PROVIDER_UNAVAILABLE with attempted0/no dispatch. Real reservation rows exist for charged paths.
- Fetch promise ignoring abort and body stream ignoring abort both return bounded failure under1second using20ms timeout; each attempted1/possible1. Stream cancel rejecting with secret text produces **0 unhandled rejections** after40ms observation.
- Empty302 returns status302/payloadnull with manual redirect and possible charge; empty200 closes with possible charge. No follow-up fetch.
- Fifth configured OTHER SOURCE secret plus dynamic Bearer/query/body values echoed in ordinary title and unknown nested field all redact in catalog reply/final clean for ordinary unescaped strings.
-1000-level arbitrary object clean returns omitted structure within1second (bounded depth); no runaway recursion.

These tests do not establish engine/cache/page orchestration, auth grants, D1 owner provenance, final public MCP projection or real outbound network isolation. Adapter code remains trusted/reviewed; later engine must pass every source's configured secrets and one shared budget, and clean final native records before normalization.

## Commands/results

Worktree `/home/director/worktrees/aislemarker-v4`, initial reviewed HEAD4edc509:

- `sh scripts/runtime-npm.sh run test:core -- broker`: exit0; **1 file / 8 tests passed** on final candidate bytes.
- `sh scripts/runtime-npm.sh run contracts:typecheck`: exit0.
- `sh scripts/runtime-npm.sh run typecheck:core`: exit0.
- `sh scripts/runtime-npm.sh run typecheck:worker`: exit0.
- Existing Node24 CommonJS stdin isolated actual D1 serialized-secret probe: exit0; one counted dispatch, recoverable query/body secret, redacted catalog title as above.
- Same standalone actual-D1 adverse harness: exit0; **38 assertions**, independent transport counters, **0 unhandled rejections**.
- Final `git diff 5509506 HEAD -- runtime/src/core/broker.ts runtime/test/broker.test.ts` at HEAD1e008bd shows only the coordinator's newly added escaped-credential RED regression test; broker source is unchanged. The 8-test result predates that concurrent repair test and applies to candidate5509506. No claim of a pass on the new RED test.
- `git diff --check 5509506^ 5509506`: exit0.

Author's prior full55core/97Worker results were read but are not claimed as independently rerun on this review. Focused final-byte broker tests/typechecks and independent actual-D1 adverse probes are verifier-observed.

SHA-256:

- core/broker.ts: `6c7d52043a76f3e536fa00cae029aba863d491a052e5c370e0c262ccfff1459c`
- test/broker.test.ts: `0fca24b63546602584a830195dda2f3914fb8c96547a0a2a5490a5739fb2e0dc`

Only this report edited. No source/test/config/ledger/audit/migration writes, installs, external network/provider requests or deployment. Ephemeral D1 state was isolated verifier fixture data and disposed in finally.

## Encoded-cleaning validation in combined engine candidate c8bcc3c

Combined candidate remains **REJECT** under T04e-verification.md for cache policy/coverage; this is not a separate consumer unlock. Broker text-clean change independently reviewed: bounded percent-run, JSON escape (including surrogate pair) and form decode checks, at most3 passes; whole affected string redacts; >2MB string omitted.18 independent raw/URI1..3/JSON/Unicode forms across three synthetic secrets pass, including astral Unicode. Final core suite74/3files includes11broker tests and passes; core/Worker typechecks pass. Prior actual-D1 charging/timeout/snapshot evidence remains, with engine probes confirming input-secret guards and charged byte-limit failure. New broker SHA256 `756f79190bdefd565efd72eecadd80cde6dc930bbdb8e383f0f42535caef3b7b`. No broker source edits by verifier; no production/network/deployment claim.
