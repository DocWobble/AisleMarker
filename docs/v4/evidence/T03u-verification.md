# T03u independent URL-policy verification

Initial verdict: **REJECT** candidate `b4245ac7526cf87d165854fa9e556452dfa5ca1e` pending encoded-path traversal repair. Do not use this helper in the provider SDK until it is corrected and reverified.

- Author: Luna (see `T03u-author.md`). Independent verifier: `sol_verifier` (`gpt-6-sol`). Accepted prerequisite: T01 design `57f8d1a`, adopted at `1036e20`. Full SDK integration still depends on T02.
- Reviewed card `docs/v4/tasks/T03u.md`, candidate diff, `runtime/src/providers/urls.ts`, focused tests and author RED/GREEN evidence. The candidate adds the URL helper and author report; the focused test file was already present from the earlier RED checkpoint. No v3 application source changed. `git diff --check b4245ac^ b4245ac` exited 0. Helper SHA-256 `218adce9f893e30143c806f6ba4b6621f7bc0e8784be1716e948524ff6109ed0` and test SHA-256 `0d744a015c91f494cf705770afe74658b95a34f6c2c56f43c56492ca5b3c611a` match the author evidence.
- Independent `sh scripts/runtime-npm.sh run test:contracts -- provider-urls` exited 0 (1 file, 47 tests). Full `contracts:typecheck` exited 1 only because concurrently authored `contracts-tests/v4-operations.test.ts` imports an absent in-progress T02b module. A scoped Node 24 `tsc --noEmit --target ES2023 --module NodeNext --moduleResolution NodeNext --strict --skipLibCheck --allowImportingTsExtensions --types node src/providers/urls.ts contracts-tests/provider-urls.test.ts` exited 0. The T02b RED is outside this candidate and is not treated as a T03u defect.

## Stage 1 — card compliance

Direct calls independently confirmed exact HTTPS DNS allowlist behavior, default port `:443` rejection, canonical and alternate numeric IPv4 rejection, normalized `/products/../admin` rejection, duplicate/unknown query-key rejection, fragment rejection and canonical success for an allowed URL. The helper does not call `fetch`, and the focused suite also checks no-fetch behavior. Host checks do not accept substring or wildcard authorities. These observed behaviors satisfy the card's corresponding cases.

## Stage 2 — path-policy escape

With policy `{hosts:['shop.example.test'], pathPrefixes:['/products/'], queryKeys:[]}`, these direct Node 24 calls returned nonnull approved URLs:

- `https://shop.example.test/products/%2e%2e%2fadmin`
- `https://shop.example.test/products/..%2fadmin`
- `https://shop.example.test/products/%2F..%2Fadmin`

The URL parser leaves encoded `/` in `pathname`, so `parsed.pathname.startsWith('/products/')` at `urls.ts:72` passes. A destination server that decodes the slash before routing can interpret these as traversal outside `/products/`. The card requires path traversal out of the configured prefix to fail. The existing tests cover `%2e%2e/admin`, which the URL parser itself normalizes to `/admin`, but not encoded separators. Reject encoded path separators and traversal forms before returning an approved URL (or establish an equally strict canonical path policy), then add focused regressions and resubmit. This is a destination-authorization boundary; do not rely on a merchant server's decoding behavior.

No source file was edited, and no network/provider/deployment/merchant request was made by the verifier.

## Coordinator independent re-verification after Sol quota interruption

Final verdict: **ACCEPT** repaired candidate `1573bcc` (author Luna; verifier coordinator, not the author). The earlier rejection and exact probes above remain historical evidence.

- Spec review: the bounded repair rejects percent-encoded slash/backslash, encoded percent (including repeated encoding) and encoded control bytes in parsed pathname before policy prefix approval. Valid encoded spaces/hyphens and allowed encoded query values remain supported. No v3 files or other helpers changed.
- Quality/security review: the reject rule is applied only to pathname, before prefix comparison; all existing exact authority/query/no-fetch bounds remain. This is a conservative URL policy, not proof of arbitrary merchant redirect behavior or product/link identity.
- Independent command `sh scripts/runtime-npm.sh run test:contracts -- provider-urls`: exit0,58 tests passed. Independent direct Node24 probes rejected all three originally reported traversal paths plus double encoding, backslash, null byte, plain traversal, foreign host, userinfo, HTTP and explicit443. Allowed encoded path-space/query-slash returned the canonical expected URL. No network used.
- Independent scoped Node24 TypeScript command (same scope/flags as earlier report): exit0, no diagnostics. Reviewed actual source/test diff; no assertion weakened. Source and test committed and pushed at `1573bcc` before downstream consumption.
