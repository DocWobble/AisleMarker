"""One-off reviewed renderer-only redeployment; no migration or provider request."""
import argparse
import asyncio
import hashlib
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path('/home/director/worktrees/aislemarker-v4')
sys.path.insert(0, str(ROOT))
from scripts.cloudflare_runtime import CloudflarePlugin
from scripts.deploy_initial_v4 import current_version, metadata_for, read_regular, remote_snapshot
from scripts.release_checkpoint import checkpoint

parser = argparse.ArgumentParser()
parser.add_argument('--bundle-sha256', required=True)
parser.add_argument('--source-revision', required=True)
args = parser.parse_args()
bundle_path = 'dist/runtime/v4/worker-t14-visual.mjs'
body_bytes = read_regular(ROOT, bundle_path)
assert hashlib.sha256(body_bytes).hexdigest() == args.bundle_sha256, 'Reviewed artifact differs'
assert subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip() == args.source_revision, 'Reviewed revision differs'
assert not subprocess.check_output(['git', 'status', '--porcelain'], cwd=ROOT, text=True).strip(), 'Commit all reviewed inputs before deployment'
changed = subprocess.check_output(['git', 'diff', '--name-only', '39be917', 'HEAD', '--', 'runtime/src', 'runtime/migrations', 'dist/runtime/assets.json', 'deploy/runtime/config.json'], cwd=ROOT, text=True).splitlines()
assert set(changed) == {'runtime/src/worker/catalog-render.ts', 'deploy/runtime/config.json'}, 'Unexpected runtime change outside renderer/tested compatibility'
config = json.loads(read_regular(ROOT, 'deploy/runtime/config.json'))
assert config['compatibility_date'] == '2026-10-18'
receipt = {'scope': 'renderer-only; preserve existing public snapshot/data/expiry/bindings/quota', 'source_revision': args.source_revision, 'bundle_sha256': args.bundle_sha256}
output = Path('/tmp/T14-visual-deployment.json')

async def main():
    async with CloudflarePlugin() as plugin:
        await plugin.call('search', {'code': "async () => Object.keys(spec.paths).filter(p => p.includes('/workers/scripts/{script_name}') || p.endsWith('/d1/database/{database_id}/query'))"})
        before = await remote_snapshot(plugin, config)
        receipt['before'] = before
        assert before['module']['sha256'] == 'ef54bfc866618b2b2eff06fd440e7abe0b8904a9257c55e472cd1249f658a621', 'Live renderer changed; reconcile before upload'
        assert before['settings']['compatibility_date'] == config['compatibility_date'] and set(before['settings']['compatibility_flags']) == set(config['compatibility_flags'])
        old_version = current_version(before)
        metadata = metadata_for(config, before['settings'])
        base = f'/accounts/{config["account_id"]}'
        script = f'{base}/workers/scripts/{config["worker_name"]}'
        query = f'{base}/d1/database/{config["database_id"]}/query'
        proof_sql = "SELECT r.name,r.items_json,r.published_at,r.expires_at FROM runtime_revisions r JOIN runtime_lists l ON l.current_revision_id=r.id WHERE l.slug='5b47889b90b9f34e3f9dc16152c5924f'"
        proof_code = "async () => { const r=await cloudflare.request({method:'POST',path:" + json.dumps(query) + ",body:{sql:" + json.dumps(proof_sql) + "}});if(!r.success||r.result[0].results.length!==1)throw Error('Missing saved publication');const v=r.result[0].results[0],bytes=new TextEncoder().encode(JSON.stringify(v));return {sha256:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join(''),published_at:v.published_at,expires_at:v.expires_at};}"
        before_proof = await plugin.call('execute', {'account_id': config['account_id'], 'code': proof_code})
        receipt['publication_before'] = before_proof
        assert before_proof['published_at'] == 1793145337070 and before_proof['expires_at'] == 1793231464442
        receipt['checkpoint'] = checkpoint(ROOT, bundle_path)
        output.write_text(json.dumps(receipt, indent=2) + '\n')
        assert hashlib.sha256(read_regular(ROOT, bundle_path)).hexdigest() == args.bundle_sha256
        boundary = 'aislemarker-v4-visual-' + args.bundle_sha256[:24]
        source = body_bytes.decode('utf-8')
        assert boundary not in source
        payload = '\r\n'.join([f'--{boundary}', 'Content-Disposition: form-data; name="metadata"', 'Content-Type: application/json', '', json.dumps(metadata), f'--{boundary}', 'Content-Disposition: form-data; name="worker.mjs"; filename="worker.mjs"', 'Content-Type: application/javascript+module', '', source, f'--{boundary}--', ''])
        code = 'async () => {const r=await cloudflare.request({method:"PUT",path:' + json.dumps(script) + ',contentType:' + json.dumps('multipart/form-data; boundary=' + boundary) + ',rawBody:true,body:' + json.dumps(payload) + '});return {success:r.success,status:r.status,id:r.result?.id,deployment_id:r.result?.deployment_id};}'
        receipt['upload'] = await plugin.call('execute', {'account_id': config['account_id'], 'code': code})
        assert receipt['upload']['success'] is True
        after = await remote_snapshot(plugin, config)
        receipt['after'] = after
        assert after['module']['sha256'] == args.bundle_sha256 and current_version(after) != old_version
        assert metadata_for(config, after['settings']) == metadata
        assert after['settings']['compatibility_date'] == config['compatibility_date'] and set(after['settings']['compatibility_flags']) == set(config['compatibility_flags'])
        assert after['counts']['all_provider_rows'] == before['counts']['all_provider_rows'], 'Provider ledger changed during deployment'
        receipt['publication_after'] = await plugin.call('execute', {'account_id': config['account_id'], 'code': proof_code})
        assert receipt['publication_after'] == before_proof, 'Immutable publication data or deadline changed'
        receipt['passed'] = True
        output.write_text(json.dumps(receipt, indent=2) + '\n')
        print(json.dumps({'passed': True, 'module': after['module'], 'version': current_version(after), 'provider_rows': after['counts']['all_provider_rows'], 'publication_unchanged': True}))

try:
    asyncio.run(main())
except Exception as error:
    receipt['passed'] = False
    receipt['error_type'] = type(error).__name__
    output.write_text(json.dumps(receipt, indent=2) + '\n')
    print('Renderer deployment stopped: ' + type(error).__name__)
    raise SystemExit(1) from None
