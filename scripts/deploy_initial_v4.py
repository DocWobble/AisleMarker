"""Initial v4 release only: upload accepted bytes, preserving live bindings and quota.

Uses the existing authenticated Cloudflare tool transport. No model turn, token
extraction, provider request, asset rebuild, database restore or credential read.
"""
import argparse
import asyncio
import hashlib
import json
import subprocess
from pathlib import Path

if __package__:
    from .cloudflare_runtime import CloudflarePlugin
    from .release_checkpoint import checkpoint
else:
    from cloudflare_runtime import CloudflarePlugin
    from release_checkpoint import checkpoint

ROOT = Path(__file__).resolve().parents[1]
BUNDLE_PATH = 'dist/runtime/v4/worker-t12.mjs'
REPORT_PATH = 'docs/v4/evidence/T12-independent-gates.json'
APPROVED_BUNDLE_SHA = 'ef54bfc866618b2b2eff06fd440e7abe0b8904a9257c55e472cd1249f658a621'
APPROVED_REPORT_SHA = 'e9b8bb571a47fa8de8834640f97470235b08c9fed484495867c0d9330b145997'
MODES = {'baseline_serpapi', 'replacement_creators', 'federation', 'newcomer_serpapi_tidal', 'failed_removed'}
OFFLINE_GATES = {*(f'A{i:02}' for i in range(1, 11)), 'A11_offline'}
FLAGS = {'nodejs_compat', 'global_fetch_strictly_public'}
STATE_SQL = """SELECT
 (SELECT COUNT(*) FROM runtime_operations WHERE operation LIKE 'v4:%') AS v4_operations,
 (SELECT COUNT(*) FROM runtime_workspaces w WHERE EXISTS
   (SELECT 1 FROM json_tree(w.state_json) j WHERE j.key='observations')) AS v4_fact_workspaces,
 (SELECT COUNT(*) FROM runtime_cache WHERE json_type(payload_json,'$.products[0].observations')='array') AS v4_page_cache,
 (SELECT COUNT(*) FROM runtime_revisions r WHERE EXISTS
   (SELECT 1 FROM json_tree(r.items_json) j WHERE j.key='canonical_id')) AS v4_revisions,
 (SELECT COUNT(*) FROM runtime_provider_requests) AS all_provider_rows"""


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def read_regular(root: Path, name: str) -> bytes:
    relative = Path(name)
    if relative.is_absolute() or '..' in relative.parts:
        raise ValueError('Expected contained release input')
    current = root
    for part in relative.parts:
        current = current / part
        if current.is_symlink() or part.startswith('.env') or part == '.dev.vars':
            raise ValueError('Private or symlinked release input')
    if not current.is_file() or not current.resolve().is_relative_to(root.resolve()):
        raise ValueError('Expected contained regular release input')
    return current.read_bytes()


def release_inputs(root: Path) -> dict:
    source = read_regular(root, BUNDLE_PATH)
    report_bytes = read_regular(root, REPORT_PATH)
    if sha(source) != APPROVED_BUNDLE_SHA or sha(report_bytes) != APPROVED_REPORT_SHA:
        raise ValueError('Accepted artifact or independent observations changed')
    report = json.loads(report_bytes)
    if report.get('actual_complete') is not True or report.get('selected_configuration') is not None or report.get('real_provider_requests') != 0:
        raise ValueError('Independent full offline matrix required')
    modes = report.get('compiled_modes', [])
    if len(modes) != 5 or {m['mode'] for m in modes} != MODES:
        raise ValueError('Complete provider matrix required')
    for mode in modes:
        gates = report['gates']['per_configuration'][mode['mode']]
        if set(gates) != OFFLINE_GATES or any(v != 'PASS' for v in gates.values()):
            raise ValueError('Required offline gate failed')
        if mode['mode'] != 'federation' and mode['compiled_sha256'] != sha(source):
            raise ValueError('Tested production module mismatch')
    config = json.loads(read_regular(root, 'deploy/runtime/config.json'))
    if config['compatibility_date'] != '2026-10-18' or set(config['compatibility_flags']) != FLAGS:
        raise ValueError('Use the tested runtime compatibility configuration')
    return {'source': source.decode('utf-8'), 'sha256': sha(source), 'config': config,
            'report_sha256': sha(report_bytes), 'source_revision': report['source_revision'], 'report': report}


def metadata_for(config: dict, settings: dict) -> dict:
    bindings = settings['bindings']
    by_name = {b['name']: b for b in bindings}
    if len(by_name) != len(bindings) or any(b['type'] not in {'d1', 'kv_namespace', 'plain_text', 'secret_text'} for b in bindings):
        raise ValueError('Unexpected live binding; preserve explicitly before upload')
    if by_name.get('DB', {}).get('type') != 'd1' or by_name['DB'].get('id') != config['database_id']:
        raise ValueError('Live database binding differs')
    if by_name.get('OAUTH_KV', {}).get('namespace_id') != config['oauth_kv_id'] or by_name['OAUTH_KV'].get('type') != 'kv_namespace':
        raise ValueError('Live OAuth binding differs')
    secrets = {b['name'] for b in bindings if b['type'] == 'secret_text'}
    if not {'SESSION_SECRET', 'SERPAPI_API_KEY'} <= secrets:
        raise ValueError('Existing provider/session secret bindings required')
    plains = {b['name']: b['text'] for b in bindings if b['type'] == 'plain_text'}
    if plains != config['vars']:
        raise ValueError('Refusing to change existing variables or request allowances')
    expected_names = {'DB', 'OAUTH_KV'} | secrets | set(plains)
    if set(by_name) != expected_names:
        raise ValueError('Unexpected resource binding')
    selected = [{'type': 'd1', 'name': 'DB', 'id': config['database_id']},
                {'type': 'kv_namespace', 'name': 'OAUTH_KV', 'namespace_id': config['oauth_kv_id']}]
    selected += [{'type': 'plain_text', 'name': name, 'text': value} for name, value in plains.items()]
    return {'main_module': 'worker.mjs', 'compatibility_date': config['compatibility_date'],
            'compatibility_flags': config['compatibility_flags'], 'bindings': selected,
            'keep_bindings': ['secret_text'], 'observability': {'enabled': False}, 'logpush': False}


def validate_counts(counts: dict) -> None:
    names = {'v4_operations', 'v4_fact_workspaces', 'v4_page_cache', 'v4_revisions', 'all_provider_rows'}
    if set(counts) != names or any(type(counts[n]) is not int or counts[n] < 0 for n in names):
        raise ValueError('Missing or invalid production-state observation')
    if any(counts[n] != 0 for n in names if n != 'all_provider_rows'):
        raise ValueError('Prior v4 state found; explicit migration handling required')


def module_hash_code(script: str) -> str:
    return """async () => {
 const r=await cloudflare.request({method:'GET',path:SCRIPT});const raw=r.result;
 if(typeof raw!=='string')throw Error('Expected multipart module download');
 const nl=raw.includes('\\r\\n')?'\\r\\n':'\\n',boundary=raw.slice(0,raw.indexOf(nl));
 const start=raw.indexOf(nl+nl),end=raw.lastIndexOf(nl+boundary+'--');
 if(!boundary.startsWith('--')||start<0||end<=start||!raw.slice(0,start).includes('name="worker.mjs"'))throw Error('Unexpected module envelope');
 const parts=raw.split(nl+boundary).length-1;if(parts!==1)throw Error('Unexpected additional module');
 const bytes=new TextEncoder().encode(raw.slice(start+nl.length*2,end));
 return {module:'worker.mjs',bytes:bytes.length,parts,sha256:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('')};
} """.replace('SCRIPT', json.dumps(script))


async def remote_snapshot(plugin, config):
    account = f'/accounts/{config["account_id"]}'
    script = f'{account}/workers/scripts/{config["worker_name"]}'
    query = f'{account}/d1/database/{config["database_id"]}/query'
    code = f"""async () => {{
 const [s,q,d]=await Promise.all([
  cloudflare.request({{method:'GET',path:{json.dumps(script + '/settings')}}}),
  cloudflare.request({{method:'POST',path:{json.dumps(query)},body:{{sql:{json.dumps(STATE_SQL)}}}}}),
  cloudflare.request({{method:'GET',path:{json.dumps(script + '/deployments')}}})]);
 if(!s.success||!q.success||!d.success)throw Error('Read-only preflight failed');
 const module=await ({module_hash_code(script)})();
 const settings={{...s.result,bindings:s.result.bindings.map(b=>b.type==='secret_text'?{{type:b.type,name:b.name}}:b)}};
 return {{settings,counts:q.result[0].results[0],deployments:d.result,module}};
}}"""
    return await plugin.call('execute', {'account_id': config['account_id'], 'code': code})


def current_version(snapshot: dict) -> str:
    versions = snapshot['deployments']['deployments'][0]['versions']
    if len(versions) != 1 or versions[0].get('percentage') != 100 or not versions[0].get('version_id'):
        raise ValueError('Initial release requires one fully active version')
    return versions[0]['version_id']


def save(root, name, data):
    target = root / 'docs/v4/evidence' / name
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(data, indent=2) + '\n')


async def run(action: str, root: Path = ROOT, plugin_factory=CloudflarePlugin):
    if action not in {'verify', 'preflight', 'deploy'}:
        raise ValueError('Unknown initial release action')
    release = release_inputs(root)
    if action == 'verify':
        print(json.dumps({'action': 'verify', 'sha256': release['sha256'], 'report_sha256': release['report_sha256']}))
        return
    await asyncio.to_thread(subprocess.run, ['git', 'diff', '--exit-code', release['source_revision'], '--', 'runtime/src', 'runtime/migrations', 'dist/runtime/assets.json'], cwd=root, check=True, capture_output=True)
    config = release['config']
    receipt = {'action': action, 'bundle_sha256': release['sha256'], 'report_sha256': release['report_sha256'], 'source_revision': release['source_revision']}
    async with plugin_factory() as plugin:
        await plugin.call('search', {'code': "async () => Object.keys(spec.paths).filter(p => /workers\\/scripts\\/\\{script_name\\}$|d1\\/database\\/\\{database_id\\}\\/query/.test(p))"})
        before = await remote_snapshot(plugin, config)
        validate_counts(before['counts'])
        metadata = metadata_for(config, before['settings'])
        legacy_sha = sha((root / 'dist/runtime/worker.mjs').read_bytes())
        if before['module']['sha256'] != legacy_sha:
            raise ValueError('Current production module differs from retained rollback artifact')
        receipt['before_version'] = current_version(before)
        receipt['before'] = before
        save(root, 'T13-preflight.json', receipt)
        if action == 'preflight':
            print(json.dumps({'action': action, 'counts': before['counts'], 'module': before['module']}))
            return
        release_archive = checkpoint(root, BUNDLE_PATH)
        receipt['checkpoint'] = release_archive
        script = f'/accounts/{config["account_id"]}/workers/scripts/{config["worker_name"]}'
        query = f'/accounts/{config["account_id"]}/d1/database/{config["database_id"]}/query'
        migration = (root / 'runtime/migrations/0005_catalog_click_metrics.sql').read_text()
        migration_sha = sha(migration.encode())
        if any(m['migration_hashes']['0005_catalog_click_metrics.sql'] != migration_sha for m in release['report']['compiled_modes']):
            raise ValueError('Additive migration differs from tested bytes')
        receipt['migration_sha256'] = migration_sha
        try:
            migrate_code = f"async () => {{const r=await cloudflare.request({{method:'POST',path:{json.dumps(query)},body:{{sql:{json.dumps(migration)}}}}});return {{success:r.success,status:r.status}};}}"
            migrated = await plugin.call('execute', {'account_id': config['account_id'], 'code': migrate_code})
            if migrated.get('success') is not True:
                raise RuntimeError('Additive metric migration failed')
            receipt['migration'] = migrated
            boundary = 'AMV4_' + release['sha256']
            if boundary in release['source']:
                raise ValueError('Unexpected multipart boundary collision')
            body = '\r\n'.join([f'--{boundary}', 'Content-Disposition: form-data; name="metadata"', 'Content-Type: application/json', '', json.dumps(metadata), f'--{boundary}', 'Content-Disposition: form-data; name="worker.mjs"; filename="worker.mjs"', 'Content-Type: application/javascript+module', '', release['source'], f'--{boundary}--', ''])
            upload_code = f"async () => {{const r=await cloudflare.request({{method:'PUT',path:{json.dumps(script)},contentType:{json.dumps('multipart/form-data; boundary=' + boundary)},rawBody:true,body:{json.dumps(body)}}});return {{success:r.success,status:r.status,id:r.result?.id,etag:r.result?.etag,deployment_id:r.result?.deployment_id}};}}"
            result = await plugin.call('execute', {'account_id': config['account_id'], 'code': upload_code})
            receipt['upload'] = result
            if result.get('success') is not True:
                raise RuntimeError('Worker upload did not report success')
            for attempt in range(3):
                after = await remote_snapshot(plugin, config)
                if after['module']['sha256'] == release['sha256']:
                    break
                if attempt < 2:
                    await asyncio.sleep(1)
            receipt['after'] = after
            receipt['after_version'] = current_version(after)
            if receipt['after_version'] == receipt['before_version']:
                raise RuntimeError('New version is not fully active')
            if after['module']['sha256'] != release['sha256']:
                raise RuntimeError('Downloaded deployment differs from tested module')
            metadata_for(config, after['settings'])
            if after['settings']['compatibility_date'] != config['compatibility_date'] or set(after['settings']['compatibility_flags']) != FLAGS:
                raise RuntimeError('Deployed runtime compatibility differs')
            if after['counts']['all_provider_rows'] < before['counts']['all_provider_rows']:
                raise RuntimeError('Provider ledger decreased')
            receipt['phase'] = 'uploaded_and_download_hash_verified'
            save(root, 'T13-deployment.json', receipt)
            print(json.dumps({'phase': receipt['phase'], 'sha256': release['sha256'], 'before_provider_rows': before['counts']['all_provider_rows'], 'after_provider_rows': after['counts']['all_provider_rows'], 'deployments': after['deployments']}))
        except Exception as error:
            receipt['phase'] = 'failed_or_unverified'
            receipt['error_type'] = type(error).__name__
            save(root, 'T13-deployment.json', receipt)
            raise


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['verify', 'preflight', 'deploy'])
    args = parser.parse_args()
    try:
        asyncio.run(run(args.action))
    except Exception as error:  # noqa: BLE001 - never echo credential-bearing transport payloads
        print(f'Initial v4 operation failed ({type(error).__name__}); inspect sanitized evidence.')
        raise SystemExit(1) from None
