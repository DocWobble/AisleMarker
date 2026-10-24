# T03a independent identity-helper verification

Initial verdict: **REJECT** candidate `3922dcb54d286089f3de77296992e2982cc9b991` for the safe-text defect below. Re-review verdict: **ACCEPT** repaired candidate `11b808d25c2ebf12d19a2f46044604fd374919ec` for this independent pure helper. Full T03b SDK integration remains a separate gate after T02 acceptance.

## Independent re-review of `11b808d`

The repair changes only the bare-domain URL matcher in the helper and adds focused required/optional regression tests. The new pattern rejects query and fragment suffixes after a bare domain. Direct pinned Node 24 calls now return `INVALID_IDENTITY` for native IDs `shop.example.org?item=123`, `shop.example.org#item` and `shop.example.org/path?item=123`; URL-like `model` or `authority` becomes null and forces `provider_scoped`. The ordinary token `pump.model-1` still yields `manufacturer_model_variant`. No input is echoed by a required-scope error.

Independent `sh scripts/runtime-npm.sh run test:contracts -- provider-identity` exited 0 with 10/10 tests in one file. `sh scripts/runtime-npm.sh run contracts:typecheck` exited 0 without diagnostics. `git diff --check 11b808d^ 11b808d` exited 0. Independently measured SHA-256: helper `b1edc8c39805d28556e3e48dcdb2b1d8e62512c66b4e8d06e4a5850161824970`; focused tests `eb02e591379f427704e20d7ac9b8d44d4b3e1dd821054a92b548a6ad8e6103c7`. These match the author's submitted hashes. The previous blocker is closed; no new defect was observed in the bounded re-review. Concurrent T02a files were not accepted or changed by this verdict.

- Author: Luna (see `T03a-author.md`). Independent verifier: `sol_verifier` (`gpt-6-sol`). Accepted prerequisite: T01 design `57f8d1a`, adopted at `1036e20`; this pure helper has no dependency on in-progress T02 schemas.
- Reviewed `runtime/src/providers/identity.ts`, `runtime/contracts-tests/provider-identity.test.ts`, the T03a card, accepted identity decisions in `DESIGN.md`, the candidate diff and author RED/GREEN evidence. `git diff --check 3922dcb^ 3922dcb` exited 0. Candidate source changes are confined to the helper and focused tests; the commit also checkpoints task/evidence documents.
- Independent commands from the v4 worktree: `sh scripts/runtime-npm.sh run test:contracts -- provider-identity` exited 0 (1 file, 6 tests); `sh scripts/runtime-npm.sh run contracts:typecheck` exited 0 with no diagnostics. Concurrent T02a files were in progress; the observed typecheck passed, but this report does not accept those files.

## Blocking direct-call finding

The card requires native IDs and optional manufacturer/model/variant/authority facts to have no URL/control syntax. `identity.ts` line 24 recognizes a bare domain only when it ends or is followed by `/`; a query or fragment immediately after the domain escapes the check. A direct call under pinned Node 24 observed:

| Input | Expected | Observed |
| --- | --- | --- |
| `nativeId:'shop.example.org?item=123'` | Throw exactly `INVALID_IDENTITY` | Returned a `provider_scoped` identity. |
| `nativeId:'shop.example.org#item'` | Throw exactly `INVALID_IDENTITY` | Returned a `provider_scoped` identity. |
| `model:'shop.example.org?item=123'` with otherwise valid manufacturer, variant and authority | Treat model as invalid/null; use scoped identity | Returned `manufacturer_model_variant` and retained the URL-like model. |
| `nativeId:'shop.example.org/path?item=123'` | Throw exactly `INVALID_IDENTITY` | Threw `INVALID_IDENTITY`. |

The accepted query/fragment forms can become a cross-source product identity input and public model fact. Repair the bare-domain URL check for `?` and `#` suffixes (without changing the exact-match policy), add focused required/optional tests, and resubmit the source candidate. Keep invalid supplied GTIN on scoped fallback; the existing implementation and tests reflect that rule. I found no separate blocker in GTIN check-digit normalization, GTIN priority, authoritative exact tuple hashing, scoped fallback or source-key validation during this review.

No source file was edited, and no provider, deployment or merchant call was made by the verifier.
