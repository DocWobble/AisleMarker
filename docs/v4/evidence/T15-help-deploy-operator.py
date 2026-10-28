"""One-off runtime first-contact discovery deployment; no migration or provider request."""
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

LIVE_MODULE_SHA256 = 'b90a4fd6e1848214787f1f7cafa20fb1d7d8b161d71faa0f2a3f8055ecdb6ab8'
ACCEPTED_SOURCE = 'e4e15b8'
PUBLICATION_SHA256 = '7b300eec134566809f0bb30102148d0bb39029344649fe8e737610c4a217193c'
PUBLICATION_PUBLISHED_AT = 1793145337070
PUBLICATION_EXPIRES_AT = 1793231464442

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--bundle-sha256', required=True)
parser.add_argument('--source-revision', required=True)
args = parser.parse_args()

bundle_path = 'dist/runtime/v4/worker-t15-help.mjs'
bundle_bytes = read_regular(ROOT, bundle_path)
bundle_sha256 = hashlib.sha256(bundle_bytes).hexdigest()
assert bundle_sha256 == args.bundle_sha256, 'Reviewed compiled artifact differs'
assert subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip() == args.source_revision, 'Reviewed source revision differs from exact HEAD'
assert not subprocess.check_output(['git', 'status', '--porcelain'], cwd=ROOT, text=True).strip(), 'Commit all reviewed inputs before deployment'
changed = subprocess.check_output(
    ['git', 'diff', '--name-only', ACCEPTED_SOURCE, 'HEAD', '--',
     'runtime/src', 'runtime/migrations', 'deploy/runtime/config.json', 'dist/runtime/assets.json'],
    cwd=ROOT, text=True,
).splitlines()
assert not changed, 'Runtime source/config/assets differ from accepted candidate'

config = json.loads(read_regular(ROOT, 'deploy/runtime/config.json'))
assert config['compatibility_date'] == '2026-10-18'
output = Path('/tmp/T15-help-deployment.json')
receipt = {
    'scope': 'runtime first-contact discovery; preserve public row, deadline, bindings and provider ledger; no migration/provider calls',
    'source_revision': args.source_revision,
    'bundle_sha256': bundle_sha256,
}


def publication_proof_code(query_path: str) -> str:
    sql = "SELECT r.name,r.items_json,r.published_at,r.expires_at FROM runtime_revisions r JOIN runtime_lists l ON l.current_revision_id=r.id WHERE l.slug='5b47889b90b9f34e3f9dc16152c5924f'"
    return (
        "async () => { const r=await cloudflare.request({method:'POST',path:"
        + json.dumps(query_path)
        + ",body:{sql:"
        + json.dumps(sql)
        + "}});if(!r.success||r.result[0].results.length!==1)throw Error('Missing saved publication');"
        + "const v=r.result[0].results[0],bytes=new TextEncoder().encode(JSON.stringify(v));"
        + "return {sha256:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join(''),published_at:v.published_at,expires_at:v.expires_at};}"
    )


async def main() -> None:
    async with CloudflarePlugin() as plugin:
        await plugin.call('search', {'code': "async () => Object.keys(spec.paths).filter(p => p.includes('/workers/scripts/{script_name}') || p.endsWith('/d1/database/{database_id}/query'))"})
        before = await remote_snapshot(plugin, config)
        receipt['before'] = before
        assert before['module']['sha256'] == LIVE_MODULE_SHA256, 'Live runtime changed; reconcile before upload'
        assert before['settings']['compatibility_date'] == config['compatibility_date']
        assert set(before['settings']['compatibility_flags']) == set(config['compatibility_flags'])
        old_version = current_version(before)
        metadata = metadata_for(config, before['settings'])
        base = f'/accounts/{config["account_id"]}'
        script_path = f'{base}/workers/scripts/{config["worker_name"]}'
        query_path = f'{base}/d1/database/{config["database_id"]}/query'

        proof_code = publication_proof_code(query_path)
        before_proof = await plugin.call('execute', {'account_id': config['account_id'], 'code': proof_code})
        receipt['publication_before'] = before_proof
        assert before_proof == {
            'sha256': PUBLICATION_SHA256,
            'published_at': PUBLICATION_PUBLISHED_AT,
            'expires_at': PUBLICATION_EXPIRES_AT,
        }, 'Original public row hash or deadline changed'

        receipt['checkpoint'] = checkpoint(ROOT, bundle_path)
        output.write_text(json.dumps(receipt, indent=2) + '\n')
        assert hashlib.sha256(read_regular(ROOT, bundle_path)).hexdigest() == args.bundle_sha256

        boundary = 'aislemarker-v4-help-' + bundle_sha256[:24]
        source = bundle_bytes.decode('utf-8')
        assert boundary not in source
        payload = '\r\n'.join([
            f'--{boundary}', 'Content-Disposition: form-data; name="metadata"', 'Content-Type: application/json', '',
            json.dumps(metadata), f'--{boundary}',
            'Content-Disposition: form-data; name="worker.mjs"; filename="worker.mjs"',
            'Content-Type: application/javascript+module', '', source, f'--{boundary}--', '',
        ])
        upload_code = (
            'async () => {const r=await cloudflare.request({method:"PUT",path:' + json.dumps(script_path)
            + ',contentType:' + json.dumps('multipart/form-data; boundary=' + boundary)
            + ',rawBody:true,body:' + json.dumps(payload)
            + '});return {success:r.success,status:r.status,id:r.result?.id,deployment_id:r.result?.deployment_id};}'
        )
        receipt['upload'] = await plugin.call('execute', {'account_id': config['account_id'], 'code': upload_code})
        assert receipt['upload']['success'] is True

        after = await remote_snapshot(plugin, config)
        receipt['after'] = after
        receipt['after_version'] = current_version(after)
        assert after['module']['sha256'] == bundle_sha256, 'Downloaded Worker differs from reviewed artifact'
        assert receipt['after_version'] != old_version, 'New version did not become active'
        assert metadata_for(config, after['settings']) == metadata, 'Worker bindings changed'
        assert after['settings']['compatibility_date'] == config['compatibility_date']
        assert set(after['settings']['compatibility_flags']) == set(config['compatibility_flags'])
        assert after['counts']['all_provider_rows'] == before['counts']['all_provider_rows'], 'Provider ledger changed during deployment'
        receipt['publication_after'] = await plugin.call('execute', {'account_id': config['account_id'], 'code': proof_code})
        assert receipt['publication_after'] == before_proof, 'Public row hash or original deadline changed'

        receipt['passed'] = True
        output.write_text(json.dumps(receipt, indent=2) + '\n')
        print(json.dumps({
            'passed': True,
            'scope': 'runtime first-contact discovery',
            'module_sha256': after['module']['sha256'],
            'version': receipt['after_version'],
            'traffic_percent': after['deployments']['deployments'][0]['versions'][0]['percentage'],
            'provider_rows_unchanged': True,
            'publication_unchanged': True,
        }))


try:
    asyncio.run(main())
except Exception as error:
    receipt['passed'] = False
    receipt['error_type'] = type(error).__name__
    output.write_text(json.dumps(receipt, indent=2) + '\n')
    print('Runtime help deployment stopped: ' + type(error).__name__)
    raise SystemExit(1) from None
