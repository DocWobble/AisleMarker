# T07 candidate slices independent verification

Verdict: **ACCEPT** for the renderer/assets/core include and complete PublicLink seeded-secret guard at candidate `e9ddb2090fc44b15f367f39649a758786707fa9b`. This is bounded acceptance, not acceptance of T07 HTTP integration or the whole task.

Read `/home/director/AUDIT_LOG.md`, canonical `/home/director/AGENTS.md`, T07 task and both author evidence records. Reviewed candidate additions and destination/publish/broker dependencies. Did not inspect or modify the concurrently authored HTTP controller/index. No application source edits, full suite, provider requests, deployment or merchant visits occurred.

## Commands and observed results

Run from `/home/director/worktrees/aislemarker-v4`:

- `sh scripts/runtime-npm.sh run test:core -- test/catalog-render.test.ts test/local-workspace.test.ts` — exit 0, 2 files / 20 tests passed (the claimed 5 renderer and 15 local workspace tests). The wrapper selects Node 24 and invokes npm with the repository runtime prefix. Cloudflare test outbound service returns local 599 rather than dispatching network requests.
- `sh scripts/runtime-npm.sh run typecheck:core` — exit 0.
- `sh scripts/runtime-npm.sh run typecheck:worker` — exit 0.
- `sha256sum runtime/src/worker/catalog-render.ts runtime/test/catalog-render.test.ts runtime/vitest.core.config.ts runtime/src/core/local-workspace.ts runtime/test/local-workspace.test.ts runtime/src/core/broker.ts` — values below.

Additional independent probes used Node 24 `--input-type=module` heredocs, importing the renderer directly and evaluating the exported script in `node:vm`; no persistent test/source files were added. Ten unsafe URL/thumbnail pairs (javascript, data, HTTP, userinfo, explicit 443/8443 ports, fragments, newline, scheme-relative URL, IPv6 explicit port) produced no merchant anchor/image/origin. A valid non-Amazon HTTPS link retained its query with HTML escaping. Injection markers in title/description/merchant/disclosure/offer-ref/slug stayed escaped. Explicit expired status removed all supplied stale marker/destination/image content. The VM probe observed zero event posts for untrusted clicks, exactly `{event:'merchant_click',slug,offer_ref}` on a trusted live click, and at the exact deadline zero additional posts plus prevented navigation, removed content and revealed the expired message.

A separate in-memory esbuild bundle of LocalWorkspaceOperations exercised the destination method with a store Proxy that throws on any access. Raw and fully percent-encoded seeded secrets in each of offer_ref, merchant_id, label, approved URL and disclosure all rejected with `internal_error`; no store access occurred (10 probes). An initial probe harness failed because its fake registry omitted `registrations`; after adding the required fake registry field, all ten probes passed. This failed harness was not an application failure.

## Code/security observations

All dynamic renderer text and attributes use escaping. Only matching persisted offer-ref/merchant links supply destinations, structural HTTPS validation precedes href/image emission, images are limited to 32 distinct origins in encounter order, and there is no inline script/style/raw provider payload. Product and offer numeric facts use their own fields, zero price survives, malformed numerical facts become unavailable, disclosures are actual deduplicated strings, and expired status ignores stale label/items. Browser click code retains natural active navigation and performs no merchant fetch or URL enrichment.

The complete PublicLink guard applies Broker.clean with registration/config secrets after URL policy approval and before constructing/persisting the publication snapshot or mutating workspace state. Comparison of the whole returned link covers all string fields, not just its URL. D1 regression verifies both disclosure encodings fail without list/revision/snapshot rows, workspace-version change, secret-bearing operation results or provider ledger/call increments. The existing focused suite also passes clean affiliate/unmonetized publication and source-deadline cases. Failed-operation bookkeeping may persist; the no-mutation assertion concerns publication/workspace data, and operation rows are checked for secret leakage.

## Reuse hashes (SHA-256)

| File | SHA-256 |
| --- | --- |
| runtime/src/worker/catalog-render.ts | 0705d838e7b81c4adeb41deb32c635942599999a9f5a6cde230cc2bde8bcb5a1 |
| runtime/test/catalog-render.test.ts | c88593b534106f293795188402074c29d4bf1e6d843859d2723602fb2a8e3377 |
| runtime/vitest.core.config.ts | 5c8cb3c921056d09cf33b8018b4593f35d4fa5085ffd530512ef8ef72f069c9d |
| runtime/src/core/local-workspace.ts | 4535b0e9d7cf1844f8d81a3d1a3b3a958085e9e8cbfd5c39f55dc048c40bc8b9 |
| runtime/test/local-workspace.test.ts | fdb6a934375d9be5c92c351e333192550d7d73b20f4f5aa618839754f78b6fae |
| runtime/src/core/broker.ts | 1e588e6f1a95b663a78e94ff9d3a014369c02ae2d816b7282722c45786128fde |

The first three hashes match renderer author evidence. Reuse these results only while relevant bytes/dependencies remain unchanged. Actual persisted HTTP page/HEAD/expiry/legacy/metrics/CSP behavior remains for the root integration review; this report makes no claim about it.
