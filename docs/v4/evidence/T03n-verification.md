# T03n independent verification

Verdict: **REJECT** candidate `f78dfb2662c1473a2ae9e01a800850f2adf30142` before SDK consumption. Author Luna; independent resumed Sol verification lead. Accepted dependencies: common `5c686a6`, identity `11b808d`, URL policy `1573bcc`. Review writes only this report.

## Stage 1 — specification compliance

Reviewed T03n task card, implementation and author tests. Functional schema/data requirements pass the bounded review: explicit arbitrary EUR scope/native identity; explicit matching currency; private approved destination; unsafe thumbnail dropping; scalar-only text conversion; fixed warnings; bounded emitted collections; no invented stock/sponsorship facts; accepted identity helper; original source dates and shorter expiry; no fetch.

Fresh direct probes observed:

- now=10000, retrievedAt=8000, supplied expiry=12000, ttl=5000 returns original retrievedAt=8000 and expiry=12000.
- Same source with expiry absent returns expiry=13000, not now+ttl=15000.
- Expiry equal to now, future retrievedAt, mismatched USD currency and unapproved destination each return null.
- Object `{secret:'raw'}` and boolean true text inputs return null; `buy https://shop.example/p?a=1 next` becomes `buy [link omitted] next`; `pump.model-1` and hostile HTML `<b>data</b>` remain text data.
- `rg` across runtime source finds observation exports only in the private module; this change does not project the destination to MCP. Exact private output shape is asserted in focused tests. Public broker integration is not claimed by this subcheckpoint.

## Stage 2 — quality/security blocker

**URL scrubber spends unbounded CPU on a malformed non-URL token before truncation.** `catalogText` runs `converted.replace(urlToken, ...)` on the entire raw input, then trims/slices to max. Regex at observation.ts line 68 has nested greedy domain-label matching and retries candidate starts in hyphenated input.

Measured independently in isolated subprocesses using the existing Node24 executable, `catalogText('a-'.repeat(n),500)`:

| n | Input bytes | Observed result |
| --- | --- | --- |
| 1000 | 2000 | 500-character result; ~2.834 ms |
| 10000 | 20000 | 500-character result; ~138.759 ms |
| 100000 | 200000 | exceeded 3-second subprocess timeout; child killed and reaped |

The 200 KB case is below the proposed 2 MB transport ceiling, so that ceiling would not eliminate this concrete input. A synchronous scrubber stall affects shared Worker processing. These are measured samples, not a claimed asymptotic proof or production outage. The original 40 tests contain no such case.

Repair should bound work before expensive processing or replace the ambiguous matching with bounded/linear token scanning, while retaining URL removal for arbitrary retailers, ordinary `pump.model-1`, safe scalar behavior and safe final truncation. Add a bounded adversarial regression. No source change was made by verifier.

## Commands and observed results

Working directory `/home/director/worktrees/aislemarker-v4`:

- `sh scripts/runtime-npm.sh run test:contracts -- provider-observation`: exit 0; **1 file, 40 tests passed**.
- `sh scripts/runtime-npm.sh run contracts:typecheck`: exit 0; full contract typecheck, no diagnostics.
- Direct existing Node24 `--input-type=module` probes for the six timestamp/currency/destination cases and five scalar text cases above: exit 0; results stated above.
- `git diff --check f78dfb2^ f78dfb2`: exit 0.
- `git diff-tree --no-commit-id --name-only -r f78dfb2`: exit 0; exactly observation source, observation tests and author evidence. No v3 source, deployment or public projection changed.
- Performance probe: Python wrapper exit 0, first two Node children exit 0; final child timed out (no successful completion), killed/reaped by `subprocess.run(timeout=3)`. Reproduction:

```python
import subprocess
node='/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node'
for n in [1000,10000,100000]:
    code="import {catalogText} from './runtime/src/providers/observation.ts'; const s='a-'.repeat(%d); const t=performance.now(); console.log(JSON.stringify({bytes:s.length,result:catalogText(s,500)?.length,ms:performance.now()-t}));" % n
    try:
        p=subprocess.run([node,'--input-type=module','-e',code],capture_output=True,text=True,timeout=3)
        print(n,p.returncode,p.stdout)
    except subprocess.TimeoutExpired:
        print(n,'TIMEOUT after 3 seconds; child killed and reaped')
        break
```

No network/providers, install, source/test/ledger/audit edits or deployment. Only this verifier report written.

## SHA-256

- observation.ts: `90a317ac9f0dc8a3ab5b43a8e4d1d6d7bb793a666cadbbedefa7c2425e77b0a4`
- provider-observation.test.ts: `9c97deba4d76ed74015987e2f0f1effd41a398684661f48ddbe861c9a6cad35d`
- T03n.md: `b6f8ec11fa6d8427c3f66cb7a15287eff39646faf7371422246a07b5ba84e09c`

## Follow-up — accepted common text validator measured at its 12000-character ceiling

Coordinator requested measurement only, without implementation. Independently tested `text(12000).safeParse(s)` in existing Node24 subprocesses, each limited by Python `subprocess.run(timeout=3)`. All completed successfully (Node and wrapper exit 0); no timeouts. Schema constructed once per subprocess, followed by three parses of the same input:

| Input expression | Length | Accepted | Three elapsed milliseconds |
| --- | --- | --- | --- |
| `'a-'.repeat(1000)` | 2000 | true | 1.658, 1.419, 1.561 |
| `'a-'.repeat(6000)` | 12000 | true | 52.332, 51.182, 50.112 |
| `'a.'.repeat(6000)` | 12000 | true | 92.479, 93.077, 92.561 |
| `'a.'.repeat(5998)+'com '` | 12000 | false | 0.300, 0.033, 0.031 |
| `'pump '.repeat(2400)` | 12000 | true | 0.314, 0.074, 0.101 |

Separate initial single-parse probes also completed: `'a.'.repeat(5999)+'a-'` accepted in 92.356 ms; `'a'.repeat(11998)+'.x'` accepted in 0.355 ms; `'a-'.repeat(5999)+'.x'` accepted in 47.197 ms. Schema construction was included in those initial timings, unlike the repeated measurements above.

Reproduction command uses the same subprocess harness as above, replacing JS payload with:

```javascript
import {text} from './runtime/src/contracts/v4/common.ts';
const schema=text(12000);
const s='a.'.repeat(6000); // substitute each table expression
const times=[];
let result;
for(let i=0;i<3;i++) {
  const start=performance.now();
  result=schema.safeParse(s);
  times.push(performance.now()-start);
}
console.log(JSON.stringify({length:s.length,accepted:result.success,ms:times}));
```

Conclusion limited to observed evidence: accepted common text validation also has material repeated cost on these maximum-length non-URL strings. A 12000-character pre-scrub cap would bound the earlier raw-input stall but retains this measured validator cost. A linear token scan / bounded matching implementation merits repair with preserved URL rejection semantics and normal model-token acceptance. The coordinator's suggested domain-suffix scan is a plausible approach, not reviewed implementation; retain a corpus covering schemes, WWW, bare multi-label domains, punycode, ports/path/query, surrounding punctuation and ordinary dotted model tokens. Any common-source repair changes accepted T02a bytes and therefore needs targeted independent reacceptance before further consumers, rather than claiming prior acceptance covers it. No baseline suite replay is implied.
