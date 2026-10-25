# T03r independent verification

Verdict: **REJECT** candidate `f45695f643cf258e81dbeb5cf5cc2c26188213d0` before registry consumption. Author Luna; independent resumed Sol verification lead. Prerequisites reviewed: SDK contract89fa9fc, common37d441f, operationsc8056b8, observationfb4c096.

## Stage 1 — specification blocker

Configured secret rejection has an unconditional descriptor-value bypass. In `containsSecret`, `if (keyName === 'queryKeys' && Array.isArray(child)) continue` skips every queryKeys string, even when it contains an actual configured secret value. Task card requires a recursive walk rejecting any descriptor string value or key containing a configured secret, while allowing ordinary credential parameter NAMES rather than blacklisting them.

Independent direct constructor probes with otherwise valid descriptor:

| API queryKeys | Configured secrets | Observed |
| --- | --- | --- |
| `["api_key"]` | `["real-private-secret"]` | accepted, correct |
| `["real-private-secret"]` | `["real-private-secret"]` | accepted; actual secret remains in descriptor |
| `["prefix-real-private-secret-suffix"]` | `["real-private-secret"]` | accepted; actual secret remains in descriptor |

The latter two should reject with INVALID_PROVIDER under the configured-value rule. Allowing api_key as a parameter name needs no blanket bypass when the configured value is different. Existing author test instead uses secrets=['api_key'] and expects that exact descriptor string to pass, conflating the name/value distinction. Correct that case and add real secret-value query-key cases, including substring containment. No production exposure is claimed: this is observed admission into the documented nonsecret descriptor boundary, not an observed MCP leak.

Other specification checks align: bounded strict descriptor/merchant/policy validation; deny-all images; key/operator own-property handling; required unsupported source retained for error evidence; empty registry honest; enabled routing order and merchant/country/currency filters; immutable descriptor/secrets/function-reference snapshot; disabled lookup retained and not routed; no networking.

## Stage 2 — quality/security

No additional blocker identified. Record/array validation rejects unexpected own properties/accessors; errors close constructor/select failures. Snapshot clones use null-prototype objects and deep freezing; Map lookup prevents prototype dispatch. Source/country/currency eligibility is separate from capability failure. The configured-secret bypass above undermines the intended descriptor hygiene and must close before acceptance. This pure registry does not claim transport, budget, persistence or full T03 conformance.

Independent **11 additional assertions** passed: empty registry; absent prototype-named constraint reported unsupported; same optional constraint not required; unsupported currency gives no source; prototype get undefined; original caller descriptor/secrets/function mutation cannot change snapshot routing/values/function; nested policy array frozen; quote-containing label secret rejected; wildcard host rejected. These assertions do not negate the three secret-query-key observations above.

## Commands/results

At HEAD `f45695f643cf258e81dbeb5cf5cc2c26188213d0`, worktree root unless specified:

- `sh scripts/runtime-npm.sh run test:contracts -- provider-registry`: exit0; **1 file / 8 tests passed**.
- `sh scripts/runtime-npm.sh run contracts:typecheck`: no diagnostics, successful completion.
- Scoped from runtime/: `sh ../scripts/runtime-npm.sh exec -- tsc --noEmit --target ES2023 --module NodeNext --moduleResolution NodeNext --strict --skipLibCheck --allowImportingTsExtensions --types node src/providers/registry.ts contracts-tests/provider-registry.test.ts`: exit0; installed compiler only.
- Existing Node24 `--input-type=module` descriptor-value probes: exit0; all three table cases admitted, exact retained queryKeys printed.
- Additional direct Node24 assertions: exit0; **11/11** expected results listed above.
- `git diff --check f45695f^ f45695f`: exit0.

SHA-256:

- registry.ts: `7993dee34162139425c13d0f059b7252c4409145a1444c28634b3a3cb7820852`
- provider-registry.test.ts: `e072b21e9fa91c1fe83ba5611a3463f34514c59b0f51fb15da0b03dd5276abc3`

Only this report edited. No source/test/ledger/audit modifications, installs, provider/network calls or deployment.
