# T11 Tidal Folio integrator record

Integrator implementation record for the sealed offline protocol exercise. The adapter and focused test use only the four permitted T11 wire fixtures. No live request or deployment was performed.

## Changed files

- `runtime/src/providers/challenge/tidal-folio.ts`: private provider descriptor, auth/catalog request sequence, strict columnar response mapping, private folio-to-native-ID encoding, typed truth mapping, and source destination construction.
- `runtime/contracts-tests/tidal-folio.test.ts`: focused fixture mapping and failure conformance, including reordered columns, both pages, all truth states, request count and body, unsupported country/currency, invalid cursor, empty key, auth failure, catalog 503, malformed response, registration, and pure publication facts.
- `runtime/src/providers/configured.ts`: private `tidal-folio` and `serpapi-tidal` backend registration with server-side key configuration.
- `runtime/src/worker/index.ts`: optional `TIDAL_FOLIO_KEY` environment type.

## Observed validation

- Red state: `sh scripts/runtime-npm.sh run test:contracts -- tidal-folio` exited 1 because the adapter module was missing.
- Green focused test: the same command exited 0; Vitest reported 1 test file and 3 tests passed.
- `sh scripts/runtime-npm.sh run typecheck:worker` exited 0.
- `sh scripts/runtime-npm.sh run v4:freeze:check` exited 0 and reported 55 frozen files, archive, actual discovery, and instructions verified.
- `git diff --check` exited 0.

No commit, push, or synchronization check was performed by the integrator; commit and independent evaluation are assigned to the coordinator.
