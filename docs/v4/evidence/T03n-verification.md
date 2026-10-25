# T03n final acceptance

Current verdict: **ACCEPT** private normalizer candidate `fb4c096b40e84bf719661d3b8a779c476eb8bc18` after independent spec/quality re-review. Author Luna; resumed independent Sol verifier. Prior rejection/measurement history remains below. The accepted helper may be consumed by SDK work; acceptance does not claim SDK integration, provider dispatch or deployment.

## Stage 1 — repair compliance

Exact source diff from prior candidate is one line: ASCII-only A–Z folding replaces Unicode-wide lowercasing in `findUrlStart`. ASCII folding preserves UTF-16 positions while matching the same ASCII HTTP/WWW/punycode markers. Added regression test covers Unicode prefix preservation. No common source change: `git diff 37d441f fb4c096 -- runtime/src/contracts/v4/common.ts` is empty. Common and operations targeted acceptance recorded at `37d441f` therefore remains valid; unaffected baseline checks were not replayed.

Fresh direct independent assertions covered prefix `'İ'.repeat(n)` with n=1,4,20,64 against each suffix `https://x/path`, `HTTPS://SHOP.EXAMPLE/p`, `WWW.X/path`, and `shop.xn--p1ai/item`: **16/16** returned the exact unchanged prefix plus `[link omitted]`. This includes the original failure on short scheme-only hosts and the long expanded prefix. No remaining specification mismatch identified in this bounded change.

## Stage 2 — quality/performance

The one-line fix is index-stable for ASCII marker detection and retains bounded scanning. The same subprocess reran 2 KB, 20 KB, 200 KB and 2 MB malformed hyphen strings; each produced 500 characters. Measured function times were 0.360, 0.206, 0.211 and 0.855 ms respectively. Entire Node child completed within Python timeout 0.9 seconds, exited 0 and was reaped normally. No remaining blocking finding identified. Earlier measured common improvement and independent JSON Schema parity evidence remain applicable because common bytes did not change.

## Fresh commands/results and scope

At HEAD `fb4c096b40e84bf719661d3b8a779c476eb8bc18`:

- Worktree root: `sh scripts/runtime-npm.sh run test:contracts -- provider-observation`: exit 0; **1 file / 42 tests passed**.
- From runtime/: `sh ../scripts/runtime-npm.sh exec -- tsc --noEmit --target ES2023 --module NodeNext --moduleResolution NodeNext --strict --skipLibCheck --allowImportingTsExtensions --types node src/providers/observation.ts src/providers/identity.ts src/providers/urls.ts contracts-tests/provider-observation.test.ts`: exit 0, no diagnostics; existing installed compiler only.
- Python `subprocess.run([existingNode24,'--input-type=module','-e',code], capture_output=True,text=True,timeout=.9)` executing the 16 asserted Unicode cases and four timed samples: wrapper and child exit 0, results above.
- `git diff --check fb4c096^ fb4c096`: exit 0.
- Exact source/test diff inspected: one source-line repair and one regression test; no v3/runtime integration change.

SHA-256:

- observation.ts: `8e1f63181449ceb3c13b34764156bbe83b0621343df1402af7dd0673cf542710`
- provider-observation.test.ts: `633849126b6f9b606841ecbf72f413126486909740cfe88466f5694fbd439791`
- unchanged reaccepted common.ts: `834374bfe4f675dad6391b7a4b7e3e3b3dc427016b156c39b1519b5b07b1de33`

Only this report edited. No source/tests/ledger/audit writes, providers/network/install, deployment or build performed.

---

# T03n repair review at 37d441f

Current observation verdict: **REJECT** candidate `37d441f99db422763ba4501af08746cbd15956ba` for the Unicode indexing defect below. Original CPU blocker is resolved in measured probes. Original rejection and follow-up evidence remain below.

Affected dependency verdicts: **common text revalidation ACCEPT** at changed common SHA-256 `834374bfe4f675dad6391b7a4b7e3e3b3dc427016b156c39b1519b5b07b1de33`; **operations dependency revalidation ACCEPT** against this common candidate. These targeted results do not accept the separate observation scanner or complete T02/T03. No baseline suite replay performed.

## Stage 1 — specification review

Common suffix-marker implementation follows the revised repair card, including explicit punycode and original ASCII terminator; schemas retain exportable checks. Existing common/operations/normalizer suites pass. Independent URL corpus confirmed uppercase schemes/WWW and punycode redaction, preserved `pump.model-1`, Japanese/Latin/Greek ordinary text, HTML delimiters, and `Visit(shop.example.org?item=1)` -> `Visit([link omitted])`. Independent Draft202012Validator checks match runtime text decisions in **13/13** URL/control/Unicode/max-length cases.

Remaining concrete defect in observation `findUrlStart`: it searches `token.toLowerCase()` by indexes later applied to the original token. Unicode lowercase can expand UTF-16 length: U+0130 LATIN CAPITAL LETTER I WITH DOT ABOVE becomes `i` plus combining dot. Thus original-token offsets are not preserved.

Direct Node24 observations (`catalogText(s,12000)`):

| Input | Actual | Required prefix-preserving output |
| --- | --- | --- |
| `İhttps://x/path` | `İh[link omitted]` | `İ[link omitted]` |
| `İWWW.X/path` | `İW[link omitted]` | `İ[link omitted]` |
| `İ`.repeat(4) + `https://x/path` | `İİİİhttp[link omitted]` | `İİİİ[link omitted]` |
| `İ`.repeat(20) + `https://x/path` | null | original 20-character prefix + `[link omitted]` |

Final common validation prevents a usable URL leak in these probes, but catalog text is incorrectly lost/corrupted. Fix case-insensitive ASCII URL matching without using an expanded Unicode string's offsets (e.g. ASCII-only case folding or original-position comparisons). Add these regressions. No source code authored by verifier.

## Stage 2 — performance and quality

Independent subprocess performance probes used existing Node24 with Python timeout **0.9 seconds** per child. Every child and wrapper exited 0; no timeout or hanging process:

| Input to catalogText(max=500) | Output length | Milliseconds |
| --- | --- | --- |
| 2 KB `'a-'` repetition | 500 | 0.629 |
| 20 KB repetition | 500 | 0.695 |
| 200 KB repetition | 500 | 0.765 |
| 2 MB repetition | 500 | 1.423 |

Common `text(12000)` accepted 12 KB hyphen input in 0.330 ms and dotted input in 1.140 ms. This closes the earlier measured CPU finding for the exact samples. Bounded-prefix scanning is explicit; no provider/public projection/date/currency/identity code changed. Unicode indexing above is the only additional blocker identified.

## Fresh verification commands/results

At HEAD/candidate `37d441f99db422763ba4501af08746cbd15956ba`, working directory worktree root unless specified:

- `sh scripts/runtime-npm.sh run test:contracts -- v4-common v4-operations provider-observation`: exit 0; **3 files / 87 tests** (32 common, 14 operations, 41 observation).
- Initial scoped tsc command invoked from root: exit 2, files/node types not found because relative paths were runtime-relative (verifier invocation error).
- Corrected from `runtime/`: `sh ../scripts/runtime-npm.sh exec -- tsc --noEmit --target ES2023 --module NodeNext --moduleResolution NodeNext --strict --skipLibCheck --allowImportingTsExtensions --types node src/contracts/v4/common.ts src/contracts/v4/operations.ts src/providers/observation.ts contracts-tests/v4-common.test.ts contracts-tests/v4-operations.test.ts contracts-tests/provider-observation.test.ts`: exit 0, no diagnostics. Existing installed tsc used; no package installation.
- Node24 direct scalar corpus and Unicode counterexamples: exit 0; observations above.
- Node24 JSON output piped to Python Draft202012Validator: exit 0; **13 common runtime/export parity cases**, zero mismatches. Operations focused suite also verifies retained uniqueness/conditional export rules.
- Same Python subprocess harness retained below, with n=[1000,10000,100000,1000000] and timeout=0.9: exit 0; all performance children exit 0. Common text probes used the same timeout.
- `git diff --check 37d441f^ 37d441f`: exit 0.

Changed-source/test SHA-256:

- common.ts: `834374bfe4f675dad6391b7a4b7e3e3b3dc427016b156c39b1519b5b07b1de33`
- observation.ts: `4854d76b3fea72eeed8371ef925041be42ad0f0161d5f1d5dfa1fa2a6c0918c7`
- v4-common.test.ts: `b69906218c233be8fa610ff36593c2da72cb333a63a40da762d0220a8f3ca170`
- provider-observation.test.ts: `1e7c244df180e6a5f7ab55dade0d22f0da10363c1f6a4b0c3019b2d494bade67`

Only this report edited; no source/tests/ledger/audit, network/provider, install or deployment actions.

---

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
