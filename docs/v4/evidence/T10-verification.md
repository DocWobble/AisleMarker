# T10 parent independent verification

**ACCEPT** candidate `9029875c2fc21e82409a79131603c2a7cd227e17`, consuming accepted Creators920b70b and repaired retailer0d49dea slices, with production registration/Env change15ca412. Slice evidence is reused from [T10-slices-verification.md](T10-slices-verification.md). This accepts offline production replacement and isolated registration-only federation, not real source access, deployment or installed-host acceptance.

Read parent task/author evidence and reviewed configuredProviders, Env diff, configuration tests, compiled provider oracle and report. No application source edits, real API calls or merchant visits occurred. No Python/contract full suites were repeated.

## Commands and observed results

From `/home/director/worktrees/aislemarker-v4`:

| Command | Result |
| --- | --- |
| `/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node runtime/scripts/v4-provider-oracle.ts --report docs/v4/evidence/T10-provider-worker.json` | exit0; replacement5 intercepted fake dispatches/5 D1 rows, federation10/10, zero real requests |
| `sh scripts/runtime-npm.sh run test:core` | exit0; 10 files / 140 tests passed |
| `sh scripts/runtime-npm.sh run test:worker` | exit0; 16 files / 144 tests passed |
| `sh scripts/runtime-npm.sh run typecheck:core` | exit0 |
| `sh scripts/runtime-npm.sh run typecheck:worker` | exit0 |

This was one combined core/Worker regression pass, including the now-GREEN configuration tests. No repeated broad regression was run. The oracle independently checks freeze before/after: 55 exact client files/archive/discovery/instructions unchanged, and 35 shared core/SDK/contracts/Worker behavior files byte-identical to ca71595.

## Actual compiled observations

Replacement executes the actual production configuredProviders build with CATALOG_BACKEND=creators and a deliberately present SerpApi key. Only Creators auth and catalog hosts dispatch: three auth and two catalog attempts, matching five D1 reservations. The max0 miss dispatches/reserves zero. The separate max1 cold query consumes only auth and errors before catalog. Local read/edit/publication/replay and anonymous page reads add zero calls. Configuration tests preserve omitted/default SerpApi mode, explicit Creators-only replacement, missing-credential disablement and fail-closed unknown mode.

Federation differs only by a temporary esbuild alias for the backend registration module, adding the explicitly fictional retailer. First query produces three physical products: matching checksum GTIN A has two distinct merchant offers at0/12.50; scoped B and other-GTIN C retain separate identities despite similar titles. Second query provides distinct cross-batch selection. Exact selected order survives edit/state, stored snapshot and actual anonymous HTML. Saved hrefs match persisted per-offer destinations without following them; price0 and each offer's own evidence remain distinct. Hostile source script text is escaped. Secrets, client ID and dynamic token are absent from inspected model outputs.

An explicit retailer500 search produces partial source status and consumes its Creators auth/catalog plus retailer attempts without retry, while the old publication HTML remains unchanged. Including that partial search and one auth-only cold query, the federation log has ten dispatched attempts and ten D1 rows. No SerpApi dispatch occurs in either mode.

Actual workerd is disposed and restarted on the same isolated persistent D1/KV with provider credentials/retailer registration disabled. Previously saved page bytes and consumed ledger totals persist; anonymous reading performs no retrieval. Local bridge clock advancement with cleanup disabled gives exact-deadline GET/HEAD410, empty HEAD body and no source text, images or merchant destinations, without changing dispatch/ledger totals. Fixture controls are local bridge modules, never production source/artifact.

## Additional reviewer-only compiled assertions

The submitted oracle directly checked no-store/escaping and that the mixed deadline precedes the longest source deadline, but did not explicitly assert live image CSP or exact minimum across every relevant deadline. Coordinator authorized bounded temporary assertions. No application/harness source file in the repository was edited.

Executed this command twice after the original oracle run:

`/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node /tmp/aislemarker-t10-review-imeclozo/oracle.ts --report docs/v4/evidence/T10-provider-worker.json`

Both exited0 with the same replacement5/5 and federation10/10 counts. The first supplemental run asserted product/offer minimum; after coordinator clarification, the final temporary patch also explicitly included workspace admission, per-field freshness and image deadlines. Three oracle invocations total in this review therefore made45 isolated intercepted fake dispatches and zero real provider requests. No full suites were repeated for these supplements.

Reproducible temporary patch: copy candidate runtime/scripts/v4-provider-oracle.ts to a temporary directory, replace `resolve(import.meta.dirname,'../..')` with the absolute repository root string, rewrite `./v4-worker-bridge.ts` and `../src/` import prefixes to their absolute repository paths, add temporary package.json with type module and a node_modules symlink to runtime/node_modules. Immediately after the existing `const mixed=...;assert.equal(mixed.links.length,federation?2:1);` statement, append these exact assertions (formatting may be expanded without changing behavior):

```typescript
const reviewCsp=response.headers.get('content-security-policy')??'';
assert.ok(reviewCsp.includes("script-src 'self'"));
assert.ok(!reviewCsp.includes("'unsafe-inline'"));
assert.ok(reviewCsp.includes('https://m.media-amazon.com'));
if(federation)assert.ok(reviewCsp.includes('https://images-retailer.example.test'));
const reviewMinimum=Math.min(
 Date.parse(opened.workspace.expires_at),
 ...saved.items.flatMap((item:any)=>[
  Date.parse(item.product.expires_at),
  ...item.product.freshness.map((field:any)=>Date.parse(field.expires_at)),
  ...(item.product.thumbnail?[Date.parse(item.product.thumbnail.expires_at)]:[]),
  ...item.product.offers.flatMap((offer:any)=>[
   Date.parse(offer.source.expires_at),
   ...(offer.facts.thumbnail?[Date.parse(offer.facts.thumbnail.expires_at)]:[]),
  ]),
 ]),
);
assert.equal(Date.parse(published.publication.expires_at),reviewMinimum);
```

These assertions passed against actual compiled HTTP/D1 data in both modes. Federation's minimum is the retailer's original one-hour deadline, rather than the later Creators deadlines. The final temporary script SHA-256 was `b98949cb50dd35858406562b631283011b9cb5f46925b5c6fe1c4095bea41f68`; reviewer temporary files were removed after verification. T12 can retain these assertions permanently; no production repair was necessary.

## Frozen and historical identity

Final regenerated T10 report source_revision is `9029875c2fc21e82409a79131603c2a7cd227e17`, SHA-256 `9d259555e042d2c7f82a54812dd06e1c3b2982e1467731e5262eb274ffdd5481`. It comes from the final reviewer assertion superset, using unchanged production source/bundle. Both modes report exact frozen authenticated discovery `6d62b1e990b1c00530c7a06a867353da4b18750379ef7977a59bf35f8f5e7342` and instructions `e96e7fe5221cf0b106c700056b5ece1113a6f3f954ef8aa01d2f06246ae5166a`.

Independently verified current artifacts against committed9029875 bytes before and after execution:

| File | SHA-256 |
| --- | --- |
| dist/runtime/v4/worker-t10.mjs (production replacement) | 0c66385a16e3f079971a0580c58a6fcdb273d3fafff04455b29d07b3dbbdd373 |
| Temporary federation build (not deployed/saved) | 34f238f52ebd0e8d1a32f26de0af3917a552f0e0ee9eacb9213af389a81ebd9f |
| dist/runtime/v4/worker.mjs (T08 preserved) | e0440a009a6893d50d2662032a689db6292032adc72f71fc8e7baea5e09ef68d |
| dist/runtime/worker.mjs (historical preserved) | 5b4a2b9d1258818d360360f983c9d3861b51234168ce67732c73f736ab6c0356 |
| docs/v4/evidence/T08-compiled-worker.json | ae0c6c201adb7eb3d333cd80318105e0c031361b96989488b484709f70f5cee3 |
| docs/release-oracle/release-bundle-blackbox.json | 3d04505b4483686d182706bf0bdef9010b3208779293e3f265e8470944552c5f |
| dist/runtime/assets.json | 734e5b3dde6cb28cba966258bae01df5384b1b0a502cc264fea06b1ac0917de2 |
| docs/v4/freeze/manifest.json | f0ac27612ee552958ab55ffd1f2043b033c46a5df10520a3dd934a94421c1d1d |
| dist/aislemarker-v4-development.zip | 22960ea87f450354b59baa52d93b5d478f07c0d828c961c13b49ee97484bf353 |
| runtime/src/providers/configured.ts | 1c13fc82228aa94c291ff8c3f1200ff188b5bd94f232b1e8f2ad6cd16f58bdc0 |
| runtime/src/worker/index.ts | 74dffbc059cee530e38d213d9aee97b4eb02a6e669b362adad720737ef3de313 |
| runtime/scripts/v4-provider-oracle.ts | 3f6f8413934c2be73aad95d3bb2b5a88373f8cdca496df7b687b589d468d7f09 |

Production artifact contains no fixture_retailer/catalog-retailer/TEST_RETAILER_KEY or fixture-clock-route strings. Source comparison to ca71595 changes only the two new adapters, configuredProviders and Worker Env declarations. Independently removing the single added Env declaration line makes index.ts byte-identical to baseline; no Worker behavior edit is hidden in registration work.

No blocking finding remains for the local parent checkpoint. Genuine source eligibility/responses, external host/shopper/withheld-provider visits, deployment and public release remain unproven and outside this acceptance.
