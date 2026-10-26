# T04b encoded-value redaction author evidence

## Reproduced gap and repair

Added a direct `ProviderBroker.clean` regression and an actual broker request whose synthetic catalog reply echoes a native destination URI containing the explicitly configured secret `s"ecret/+é`. The initial RED run reproduced the gap: direct cleaning retained the URI with `encodeURIComponent(secret)`, and the broker reply also retained it. The test now verifies the D1 snapshot payload contains only `[redacted]` for that field.

`clean` now compares bounded string fields against known secrets through up to three decode passes: valid UTF-8 percent-byte runs, form `+` spaces, and JSON backslash escapes including `\uXXXX` and surrogate pairs. Each decoded view is checked, but never returned; a match replaces the whole original field with `[redacted]`. Invalid percent text outside valid encoded runs does not block detection. Strings over the existing 2 MB response bound are omitted. Ordinary safe URI text and an unrelated invalid-percent URI remain unchanged.

The broker test covers the raw configured value through existing behavior, percent encoding, full-byte percent encoding, two nested percent-encoding layers, JSON escaped quote/slash/Unicode, a malformed `%` prefix alongside a valid encoded secret, form plus-space encoding, safe URI preservation, and reply/snapshot echo redaction. The scope does not claim protection from arbitrary covert encodings.

## Checks observed

- RED: `sh scripts/runtime-npm.sh run test:core -- broker.test` — 1 file, 2 new tests failed and 9 passed. The encoded URI remained visible in direct `clean`; the echoed URI remained in the response.
- GREEN: same focused command — 1 file, 11 tests passed.
- `sh scripts/runtime-npm.sh run typecheck:core` — passed.
- `sh scripts/runtime-npm.sh run typecheck:worker` — passed.
- `git diff --check` on the assigned files — passed.

No dependencies, provider calls, auth-return behavior, snapshot format, counters, or request limits were changed. No catalog engine/test files were changed, and no commit was made.
