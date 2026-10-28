# v4 deployment history and procedure

Current deployment — 2026-10-28: the reviewed one-command release pipeline completed actual --apply from sourceab57afd and pushed artifactcommit7b2c100. Version99a5baa8-7257-4ea3-9606-b7b94983a8d0 at100%, exact1951465byte bundle70861fc4ace8592e12d21c19b9d3bb6866f81f2e1ea4d13e402cc34fc17ee4b7. Provider ledger12before/after; all10saved revision rows/hash preserved; bindings/caps unchanged. [Live acceptance](evidence/R0-live-verification.json), [receipt](evidence/pipeline-ab57afd258289c376b15399e50c832e490c3098e.json), [HTTPS max0 proof](evidence/T15-runtime-help-https.json), [maintained release command](RELEASE_COMMAND.md). The T14 and initial deployment procedures below are historical.


Latest recorded deployment: renderer-only repair at2026-10-28UTC (2026-10-27Pacific), version1b1a52b0-065a-4f0f-9067-f80c7dedb1d6 at100%, exact1948872byte SHA256b90a4fd6e1848214787f1f7cafa20fb1d7d8b161d71faa0f2a3f8055ecdb6ab8. [Receipt](evidence/T14-visual-deployment.json), [tested artifact/review](evidence/T14-visual-verification.md), [reviewed one-off operator](evidence/T14-visual-deploy-operator.py). No migration or data reset; entire saved publication row/hash/expiry and provider count12before/12after were preserved. Prior v4 version32f0c0da... and exactef54... module are retained as the code rollback reference with v4/list-route compatibility; no rollback was executed.

The initial zero-v4-state procedure below is historical and must not be rerun against current content. Do not weaken its initial-state guard to perform a later code update.

State: initial v4 uploaded at2026-10-27T19:00:21Z, version32f0c0da-ebab-45be-9bd4-dc036dfcff86 at100%. Downloaded module matches the tested SHA and provider ledger stayed10. See evidence/T13-deployment.json. T13 HTTPS/OAuth/session/isolation/zero-call acceptance is recorded in evidence/T13-live-verification.md after verifier repair; both attempts added zero provider requests. Genuine ChatGPT/human visits remain T14.

## Exact inputs and preserved state

- Production module: `dist/runtime/v4/worker-t12.mjs`, SHA256 `ef54bfc866618b2b2eff06fd440e7abe0b8904a9257c55e472cd1249f658a621`, 1936563 bytes. Independently downloaded/hash-checked production bytes must match it. Do not rebuild templates/assets during upload.
- Source: application39be917, matrix harness4175ff5, independent full evidenceb080c56; see `evidence/T12-verification.md` and immutable `T12-independent-gates.json` (SHAe9b8bb571a47fa8de8834640f97470235b08c9fed484495867c0d9330b145997).
- Compatibility:2026-10-18, nodejs_compat and global_fetch_strictly_public, as exercised by the compiled matrix. Only the compatibility date changes in the existing nonsecret deployment config; provider selection remains default SerpApi.
- Preserve DB519e1548-59a5-412c-9ed2-3178e7de3456, OAuth KVcd50b851dabf4366acd053dbf3b44ef7, SESSION_SECRET and all existing secret bindings. No credentials are read/exported/replaced. Preserve current plaintext variables, including daily/monthly/lifetime20, owner10 and LIVE_REQUESTS=true. This does not authorize verification catalog calls.
- Existing `/mcp` definitions and `/amzn/` behavior remain; new frozen five-tool client uses `/mcp/v4`, public snapshots use `/list/`. Frozen55 client files/archive/discovery/instructions remain unchanged.

## Initial-state gate and upload

Run with the existing Python environment from the implementation checkout:

```sh
PYTHONPATH=. /home/director/aislemarker/.venv/bin/python scripts/deploy_initial_v4.py verify
PYTHONPATH=. /home/director/aislemarker/.venv/bin/python scripts/deploy_initial_v4.py preflight
# Only after independent deployment-tool review and inspection of the receipt:
PYTHONPATH=. /home/director/aislemarker/.venv/bin/python scripts/deploy_initial_v4.py deploy
```

The script uses the existing authenticated Cloudflare tool-only app-server transport, without a model turn or token extraction. The connector handles reads and upload; local file transport stays inside the reviewed operator script. Invalid/unaccepted bundle/report/configuration fails before authenticated operations. Initial preflight reads actual settings, deployment IDs, downloaded module hash, and exact D1 counts. Every v4 facts/workspace/page-cache/revision/operation predicate must be zero. Missing fields fail, never default to zero. The provider ledger is retained, not reset; observed preparation count was10.

The identity-ingestion repair does not migrate tainted pre-fix v4 stored identities. If any prior v4 state is found, stop and define explicit data handling before deployment. The earlier zero-state observation is not a substitute for a fresh deployment-time check.

Preflight must match the retained historical `dist/runtime/worker.mjs`. Read-only Cloudflare inspection observed that module SHA5b4a2b9d1258818d360360f983c9d3861b51234168ce67732c73f736ab6c0356 (1689339bytes), version09a01d2a-67bd-48dd-aab3-d4a7ca516b84, deploymentef6912aa-e536-45ad-9452-5887f4e3a74a. A mismatch means reconcile external work before writing.

After the gate, the accepted deterministic checkpoint helper archives the selected v4 bundle and allowlisted source/lock/config/assets, excluding credentials and live databases. The only production SQL is the exact tested `0005_catalog_click_metrics.sql`: CREATE TABLE IF NOT EXISTS for anonymous daily totals. No ALTER, content migration, data restore, ledger deletion or budget refund occurs. Upload preserves secret bindings with keep_bindings and requires all current nonsecret bindings/variables to match configured authority. The script downloads the live module after upload and compares exact SHA, runtime flags, bindings and nondecreasing ledger counts. A successful upload alone is not T13 acceptance. Sanitized preflight/deployment receipts are separate from historical v3 evidence.

## Verification and rollback

After upload, inspect current deployment/version/configuration; verify actual HTTPS OAuth/PKCE and authenticated frozen discovery/instructions, legacy discovery, public policies/support/privacy/assets, no fixture/admin clock routes, and production-safe negative/max0 probes. Read the provider ledger before/after and observe zero added attempts from these checks. Use an isolated legitimate grant; do not seed fictional products or follow merchant URLs. The installed ChatGPT client and live paid catalog/human visit belong to T14.

Retain the previous deployment/version identifiers, exact historical source artifact and new source checkpoint. The already accepted restored-D1/restart/rollback rehearsal is documented in `evidence/fullT04-parent-verification.md`/`T04j-verification.md`; the v4 matrix also tested actual persistent restart and provider removal without altering saved pages or accounting. This is not a claim of production database restoration or managed-backup deletion.

Before any real v4 content exists, a confirmed code rollback may restore the retained previous Worker version, preserving DB/KV/secrets and the additive unused metric table. Once v4 publications exist, containment should disable new retrieval while retaining the tested v4 snapshot routes and original expiry until a tested repair is ready. An old v3 Worker does not serve `/list/`; do not promise v4 URL continuity under that rollback. Never restore a database copy that rewinds consumed allowance. Managed-backup/content retention remains a separately evidenced release concern, not fixed by a code checkpoint.

T14 requires an explicit new finite provider-call allowance and genuine ChatGPT/browser/human observations. T15 requires publisher/domain/scans/attestations and the permanent hosted reviewer-demo recording URL set at the final packaging step. These external results are not inferred from deployment.

### Concrete pre-content rollback request (not executed)

After fresh zero-v4-content verification and checking the retained version against the preflight receipt, the existing authenticated Cloudflare execute tool can POST `/accounts/09b4c01af10eee5fbece1093672824c3/workers/scripts/aislemarker-alpha/deployments` with:

```json
{"strategy":"percentage","versions":[{"version_id":"09a01d2a-67bd-48dd-aab3-d4a7ca516b84","percentage":100}],"annotations":{"workers/message":"Restore retained pre-v4 version; preserve database and accounting"}}
```

The version above is the observed retained version, not authority to disregard a newer preflight. Read back current100% version and downloaded module SHA5b4a2b9d... plus D1 counts afterward. This changes code/version selection only; no database restoration, quota reset, secret replacement or DNS change. Once real v4 content exists, use the containment policy above to preserve its routes. No rollback command has been run by this preparation.
