import hashlib
import json
import subprocess

import pytest

from scripts import deploy_initial_v4 as deploy


def release_tree(root, monkeypatch):
    source = b"export default {};\n// data: \n"
    digest = hashlib.sha256(source).hexdigest()
    modes = ['baseline_serpapi', 'replacement_creators', 'federation', 'newcomer_serpapi_tidal', 'failed_removed']
    report = {'actual_complete': True, 'selected_configuration': None, 'real_provider_requests': 0,
              'source_revision': 'a' * 40, 'compiled_modes': [
                  {'mode': mode, 'compiled_sha256': digest if mode != 'federation' else 'f' * 64} for mode in modes],
              'gates': {'per_configuration': {mode: {gate: 'PASS' for gate in deploy.OFFLINE_GATES} for mode in modes}}}
    config = {'account_id': 'account', 'worker_name': 'worker', 'database_id': 'db', 'oauth_kv_id': 'kv',
              'compatibility_date': '2026-10-18', 'compatibility_flags': ['nodejs_compat', 'global_fetch_strictly_public'],
              'vars': {'LIVE_REQUESTS': 'true', 'DAILY_CAP': '20', 'MONTHLY_CAP': '20', 'LIFETIME_CAP': '20', 'WORKSPACE_CAP': '10'}}
    paths = {deploy.BUNDLE_PATH: source, deploy.REPORT_PATH: json.dumps(report).encode(),
             'deploy/runtime/config.json': json.dumps(config).encode()}
    for name, content in paths.items():
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
    monkeypatch.setattr(deploy, 'APPROVED_BUNDLE_SHA', digest)
    monkeypatch.setattr(deploy, 'APPROVED_REPORT_SHA', hashlib.sha256(paths[deploy.REPORT_PATH]).hexdigest())
    return config, report


def test_verified_exact_bytes_only_and_incomplete_report_fails(tmp_path, monkeypatch):
    _, report = release_tree(tmp_path, monkeypatch)
    result = deploy.release_inputs(tmp_path)
    assert result['sha256'] == deploy.APPROVED_BUNDLE_SHA
    assert result['source'].endswith('// data: \n')
    bundle = tmp_path / deploy.BUNDLE_PATH
    bundle.write_bytes(bundle.read_bytes() + b'changed')
    with pytest.raises(ValueError):
        deploy.release_inputs(tmp_path)
    release_tree(tmp_path, monkeypatch)
    report['actual_complete'] = False
    raw = json.dumps(report).encode()
    (tmp_path / deploy.REPORT_PATH).write_bytes(raw)
    monkeypatch.setattr(deploy, 'APPROVED_REPORT_SHA', hashlib.sha256(raw).hexdigest())
    with pytest.raises(ValueError):
        deploy.release_inputs(tmp_path)


def test_release_refuses_untested_compatibility_and_symlink(tmp_path, monkeypatch):
    config, _ = release_tree(tmp_path, monkeypatch)
    config['compatibility_date'] = '2026-10-16'
    (tmp_path / 'deploy/runtime/config.json').write_text(json.dumps(config))
    with pytest.raises(ValueError):
        deploy.release_inputs(tmp_path)
    release_tree(tmp_path, monkeypatch)
    bundle = tmp_path / deploy.BUNDLE_PATH
    moved = tmp_path / 'alias.mjs'
    bundle.rename(moved)
    bundle.symlink_to(moved)
    with pytest.raises(ValueError):
        deploy.release_inputs(tmp_path)


def test_preserves_bindings_limits_and_secrets_without_reading_values(tmp_path, monkeypatch):
    config, _ = release_tree(tmp_path, monkeypatch)
    bindings = [{'type': 'd1', 'name': 'DB', 'id': 'db'}, {'type': 'kv_namespace', 'name': 'OAUTH_KV', 'namespace_id': 'kv'}]
    bindings += [{'type': 'plain_text', 'name': k, 'text': v} for k, v in config['vars'].items()]
    bindings += [{'type': 'secret_text', 'name': name, 'text': 'DO_NOT_COPY_SECRET'} for name in ['SESSION_SECRET', 'SERPAPI_API_KEY']]
    settings = {'bindings': bindings}
    metadata = deploy.metadata_for(config, settings)
    assert metadata['keep_bindings'] == ['secret_text']
    assert metadata['compatibility_date'] == '2026-10-18'
    assert 'DO_NOT_COPY_SECRET' not in json.dumps(metadata)
    assert not any(b['type'] == 'secret_text' for b in metadata['bindings'])
    plains = {b['name']: b['text'] for b in metadata['bindings'] if b['type'] == 'plain_text'}
    assert plains == config['vars']
    config['vars']['DAILY_CAP'] = '21'
    with pytest.raises(ValueError):
        deploy.metadata_for(config, settings)


def test_initial_state_requires_every_zero_and_preserves_accounting():
    counts = {'v4_operations': 0, 'v4_fact_workspaces': 0, 'v4_page_cache': 0, 'v4_revisions': 0, 'all_provider_rows': 10}
    deploy.validate_counts(counts)
    for key in list(counts):
        missing = counts.copy()
        del missing[key]
        with pytest.raises(ValueError):
            deploy.validate_counts(missing)
    for key in counts:
        if key.startswith('v4_'):
            with pytest.raises(ValueError):
                deploy.validate_counts({**counts, key: 1})
    with pytest.raises(ValueError):
        deploy.validate_counts({**counts, 'all_provider_rows': -1})


@pytest.mark.parametrize('newline', ['\r\n', '\n'])
def test_remote_module_hash_preserves_source_exactly(newline):
    source = "export default {};\n// data: \n"
    envelope = newline.join(['--FIXTURE', 'Content-Disposition: form-data; name="worker.mjs"; filename="worker.mjs"',
                             'Content-Type: application/javascript+module', '', source, '--FIXTURE--', ''])
    code = deploy.module_hash_code('/accounts/account/workers/scripts/worker')
    program = f"const cloudflare={{request:async()=>({{success:true,status:200,result:{json.dumps(envelope)}}})}}; console.log(JSON.stringify(await ({code})()));"
    node = '/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node'
    result = subprocess.run([node, '--input-type=module', '-e', program], check=True, capture_output=True, text=True)
    data = json.loads(result.stdout)
    assert data['sha256'] == hashlib.sha256(source.encode()).hexdigest()
    assert data['bytes'] == len(source.encode())
    assert data['parts'] == 1


def test_release_rejects_symlinked_parent_before_reading_bundle(tmp_path, monkeypatch):
    release_tree(tmp_path, monkeypatch)
    folder = tmp_path / 'dist/runtime/v4'
    private = tmp_path / '.env.private'
    folder.rename(private)
    folder.symlink_to(private, target_is_directory=True)
    with pytest.raises(ValueError):
        deploy.release_inputs(tmp_path)


def test_nonzero_initial_v4_state_stops_before_any_write(tmp_path, monkeypatch):
    import asyncio

    config, _ = release_tree(tmp_path, monkeypatch)
    monkeypatch.setattr(deploy.subprocess, 'run', lambda *args, **kwargs: None)
    calls = []

    class FakePlugin:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *_):
            return None

        async def call(self, tool, arguments):
            calls.append((tool, arguments))
            if tool == 'search':
                return []
            return {'counts': {'v4_operations': 1, 'v4_fact_workspaces': 0, 'v4_page_cache': 0,
                               'v4_revisions': 0, 'all_provider_rows': 10}, 'settings': {'bindings': []}}

    with pytest.raises(ValueError, match='Prior v4 state'):
        asyncio.run(deploy.run('deploy', tmp_path, FakePlugin))
    assert len(calls) == 2
    assert all("method:'PUT'" not in args.get('code', '') for _, args in calls)
    assert not (tmp_path / 'docs/v4/evidence/T13-deployment.json').exists()
    assert config['vars']['LIFETIME_CAP'] == '20'


def test_complete_deploy_preserves_secrets_ledger_and_verifies_active_hash(tmp_path, monkeypatch):
    import asyncio

    config, report = release_tree(tmp_path, monkeypatch)
    monkeypatch.setattr(deploy.subprocess, 'run', lambda *args, **kwargs: None)
    monkeypatch.setattr(deploy, 'checkpoint', lambda root, bundle: {'archive': 'TEST-checkpoint.zip', 'selected': bundle})
    legacy = tmp_path / 'dist/runtime/worker.mjs'
    legacy.write_bytes(b'TEST legacy bytes')
    migration = tmp_path / 'runtime/migrations/0005_catalog_click_metrics.sql'
    migration.parent.mkdir(parents=True)
    migration.write_text('CREATE TABLE IF NOT EXISTS runtime_catalog_clicks(day TEXT PRIMARY KEY,count INTEGER);')
    for mode in report['compiled_modes']:
        mode['migration_hashes'] = {'0005_catalog_click_metrics.sql': hashlib.sha256(migration.read_bytes()).hexdigest()}
    report_bytes = json.dumps(report).encode()
    (tmp_path / deploy.REPORT_PATH).write_bytes(report_bytes)
    monkeypatch.setattr(deploy, 'APPROVED_REPORT_SHA', hashlib.sha256(report_bytes).hexdigest())
    bindings = [{'type': 'd1', 'name': 'DB', 'id': 'db'}, {'type': 'kv_namespace', 'name': 'OAUTH_KV', 'namespace_id': 'kv'}]
    bindings += [{'type': 'plain_text', 'name': k, 'text': v} for k, v in config['vars'].items()]
    bindings += [{'type': 'secret_text', 'name': n} for n in ['SESSION_SECRET', 'SERPAPI_API_KEY']]
    counts = {'v4_operations': 0, 'v4_fact_workspaces': 0, 'v4_page_cache': 0, 'v4_revisions': 0, 'all_provider_rows': 10}
    settings = {'bindings': bindings, 'compatibility_date': '2026-10-18', 'compatibility_flags': config['compatibility_flags']}
    before = {'settings': settings, 'counts': counts.copy(), 'module': {'sha256': hashlib.sha256(legacy.read_bytes()).hexdigest()},
              'deployments': {'deployments': [{'versions': [{'version_id': 'previous', 'percentage': 100}]}]}}
    after = {'settings': settings, 'counts': counts.copy(), 'module': {'sha256': deploy.APPROVED_BUNDLE_SHA},
             'deployments': {'deployments': [{'versions': [{'version_id': 'new-version', 'percentage': 100}]}]}}
    answers = iter([[], before, {'success': True, 'status': 200}, {'success': True, 'status': 200}, after])
    calls = []

    class FakePlugin:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *_):
            return None

        async def call(self, tool, arguments):
            calls.append((tool, arguments))
            return next(answers)

    asyncio.run(deploy.run('deploy', tmp_path, FakePlugin))
    receipt = json.loads((tmp_path / 'docs/v4/evidence/T13-deployment.json').read_text())
    assert receipt['phase'] == 'uploaded_and_download_hash_verified'
    assert receipt['after_version'] == 'new-version'
    assert receipt['before']['counts']['all_provider_rows'] == receipt['after']['counts']['all_provider_rows'] == 10
    writes = [args['code'] for tool, args in calls if tool == 'execute' and "method:'PUT'" in args['code']]
    assert len(writes) == 1
    assert 'secret_text' in writes[0]
    assert 'DO_NOT_COPY_SECRET' not in writes[0]
    assert receipt['checkpoint']['selected'] == deploy.BUNDLE_PATH
    assert legacy.read_bytes() == b'TEST legacy bytes'


def test_current_version_rejects_partial_traffic():
    with pytest.raises(ValueError):
        deploy.current_version({'deployments': {'deployments': [{'versions': [
            {'version_id': 'old', 'percentage': 50}, {'version_id': 'new', 'percentage': 50}]}]}})
