import asyncio
import hashlib
import json

import pytest

from scripts import deploy_v4_artifact as deploy


def setup_artifact(root, monkeypatch):
    config = {
        'account_id': 'account', 'worker_name': 'worker', 'database_id': 'db', 'oauth_kv_id': 'kv',
        'compatibility_date': '2026-10-18',
        'compatibility_flags': ['nodejs_compat', 'global_fetch_strictly_public'],
        'vars': {'LIVE_REQUESTS': 'true', 'DAILY_CAP': '20', 'MONTHLY_CAP': '20', 'LIFETIME_CAP': '20', 'WORKSPACE_CAP': '10'},
    }
    config_path = root / 'deploy/runtime/config.json'
    config_path.parent.mkdir(parents=True)
    config_path.write_text(json.dumps(config))
    artifact = root / 'dist/runtime/v4/worker.mjs'
    artifact.parent.mkdir(parents=True)
    artifact.write_bytes(b'export default { fetch() {} };\n')
    monkeypatch.setattr(deploy.subprocess, 'check_output', lambda *a, **k: 'a' * 40 + '\n')
    return config, artifact, hashlib.sha256(artifact.read_bytes()).hexdigest()


def live_snapshot(config, module_sha='b' * 64, version='old'):
    bindings = [
        {'type': 'd1', 'name': 'DB', 'id': config['database_id']},
        {'type': 'kv_namespace', 'name': 'OAUTH_KV', 'namespace_id': config['oauth_kv_id']},
    ]
    bindings += [{'type': 'plain_text', 'name': key, 'text': value} for key, value in config['vars'].items()]
    bindings += [{'type': 'secret_text', 'name': name} for name in ['SESSION_SECRET', 'SERPAPI_API_KEY']]
    return {
        'settings': {'bindings': bindings, 'compatibility_date': config['compatibility_date'],
                     'compatibility_flags': config['compatibility_flags']},
        'counts': {'all_provider_rows': 12},
        'module': {'sha256': module_sha},
        'deployments': {'deployments': [{'versions': [{'version_id': version, 'percentage': 100}]}]},
    }


class FakePlugin:
    def __init__(self, publication_summaries=()):
        self.calls = []
        self.publication_summaries = iter(publication_summaries)

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_):
        return None

    async def call(self, tool, arguments):
        self.calls.append((tool, arguments))
        if tool == 'search':
            return []
        if 'method:"PUT"' in arguments.get('code', ''):
            return {'success': True, 'status': 200, 'id': 'upload-id'}
        return next(self.publication_summaries)


def snapshots(*values):
    items = iter(values)

    async def get_snapshot(*_):
        return next(items)

    return get_snapshot


def test_stale_live_hash_is_refused_before_put(tmp_path, monkeypatch):
    config, artifact, _digest = setup_artifact(tmp_path, monkeypatch)
    plugin = FakePlugin([{'sha256': 'd' * 64, 'count': 2}])
    monkeypatch.setattr(deploy, 'remote_snapshot', snapshots(live_snapshot(config, module_sha='c' * 64)))
    monkeypatch.setattr(deploy, 'CloudflarePlugin', lambda: plugin)
    monkeypatch.setattr(deploy, 'checkpoint', lambda *_: pytest.fail('checkpoint before stale-live guard'))

    with pytest.raises(ValueError, match='Live module'):
        asyncio.run(deploy.deploy_artifact(tmp_path, artifact, 'b' * 64, 'a' * 40, tmp_path / 'receipt.json'))
    assert not any('method:"PUT"' in args.get('code', '') for _, args in plugin.calls)
    assert not (tmp_path / 'receipt.json').exists()


def test_success_uploads_exact_bytes_and_writes_redacted_receipt(tmp_path, monkeypatch):
    config, artifact, digest = setup_artifact(tmp_path, monkeypatch)
    before = live_snapshot(config)
    after = live_snapshot(config, module_sha=digest, version='new')
    after['counts'] = before['counts'].copy()
    publication = {'sha256': 'd' * 64, 'count': 2}
    plugin = FakePlugin([publication, publication])
    monkeypatch.setattr(deploy, 'remote_snapshot', snapshots(before, after))
    monkeypatch.setattr(deploy, 'CloudflarePlugin', lambda: plugin)
    monkeypatch.setattr(deploy, 'checkpoint', lambda _, path: {'archive': 'checkpoint.zip', 'archive_sha256': 'e' * 64})

    result = asyncio.run(deploy.deploy_artifact(tmp_path, artifact, 'b' * 64, 'a' * 40, tmp_path / 'receipt.json'))

    receipt = json.loads((tmp_path / 'receipt.json').read_text())
    assert result['status'] == 'deployed'
    assert result['after_version'] == 'new'
    assert result['module_sha256'] == digest
    assert receipt['checkpoint']['archive'] == 'checkpoint.zip'
    assert receipt['publication_before'] == receipt['publication_after'] == publication
    upload = next(args['code'] for tool, args in plugin.calls if tool == 'execute' and 'method:"PUT"' in args['code'])
    assert 'export default { fetch() {} };' in upload
    assert 'secret_text' in upload
    assert 'SESSION_SECRET' not in upload
    assert receipt['before']['secret_names'] == ['SERPAPI_API_KEY', 'SESSION_SECRET']
    assert 'DO_NOT_COPY_SECRET' not in json.dumps(receipt)


def test_publication_change_after_upload_fails_and_is_receipted(tmp_path, monkeypatch):
    config, artifact, digest = setup_artifact(tmp_path, monkeypatch)
    before = live_snapshot(config)
    after = live_snapshot(config, module_sha=digest, version='new')
    plugin = FakePlugin([{'sha256': 'd' * 64, 'count': 2}, {'sha256': 'f' * 64, 'count': 3}])
    monkeypatch.setattr(deploy, 'remote_snapshot', snapshots(before, after))
    monkeypatch.setattr(deploy, 'CloudflarePlugin', lambda: plugin)
    monkeypatch.setattr(deploy, 'checkpoint', lambda *_: {'archive': 'checkpoint.zip', 'archive_sha256': 'e' * 64})

    with pytest.raises(ValueError, match='publication'):
        asyncio.run(deploy.deploy_artifact(tmp_path, artifact, 'b' * 64, 'a' * 40, tmp_path / 'receipt.json'))
    receipt = json.loads((tmp_path / 'receipt.json').read_text())
    assert receipt['status'] == 'failed_verification'
    assert receipt['upload']['id'] == 'upload-id'
    assert receipt['publication_before'] != receipt['publication_after']
    assert len([1 for tool, args in plugin.calls if tool == 'execute' and 'method:"PUT"' in args['code']]) == 1


def test_binding_preservation_failure_is_receipted_without_rollback(tmp_path, monkeypatch):
    config, artifact, digest = setup_artifact(tmp_path, monkeypatch)
    before = live_snapshot(config)
    after = live_snapshot(config, module_sha=digest, version='new')
    next(binding for binding in after['settings']['bindings'] if binding['name'] == 'LIFETIME_CAP')['text'] = '21'
    plugin = FakePlugin([{'sha256': 'd' * 64, 'count': 2}, {'sha256': 'd' * 64, 'count': 2}])
    monkeypatch.setattr(deploy, 'remote_snapshot', snapshots(before, after))
    monkeypatch.setattr(deploy, 'CloudflarePlugin', lambda: plugin)
    monkeypatch.setattr(deploy, 'checkpoint', lambda *_: {'archive': 'checkpoint.zip', 'archive_sha256': 'e' * 64})

    with pytest.raises(ValueError, match='request allowances'):
        asyncio.run(deploy.deploy_artifact(tmp_path, artifact, 'b' * 64, 'a' * 40, tmp_path / 'receipt.json'))
    receipt = json.loads((tmp_path / 'receipt.json').read_text())
    assert receipt['status'] == 'failed_verification'
    assert receipt['after']['module_sha256'] == digest
    assert len([1 for tool, args in plugin.calls if tool == 'execute' and 'method:"PUT"' in args['code']]) == 1


def test_symlink_artifact_is_rejected(tmp_path, monkeypatch):
    _, artifact, _ = setup_artifact(tmp_path, monkeypatch)
    alias = tmp_path / 'dist/runtime/v4/alias.mjs'
    alias.symlink_to(artifact)
    with pytest.raises(ValueError, match='Symlink'):
        asyncio.run(deploy.deploy_artifact(tmp_path, alias, 'b' * 64, 'a' * 40, tmp_path / 'receipt.json'))


def test_already_desired_module_is_verified_without_second_put(tmp_path, monkeypatch):
    config, artifact, digest = setup_artifact(tmp_path, monkeypatch)
    active = live_snapshot(config, module_sha=digest, version='desired')
    plugin = FakePlugin([{'sha256': 'd' * 64, 'count': 2}])
    monkeypatch.setattr(deploy, 'remote_snapshot', snapshots(active))
    monkeypatch.setattr(deploy, 'CloudflarePlugin', lambda: plugin)

    result = asyncio.run(deploy.deploy_artifact(tmp_path, artifact, digest, 'a' * 40, tmp_path / 'receipt.json'))

    assert result['status'] == 'already_deployed'
    assert result['after_version'] == 'desired'
    assert not any('method:"PUT"' in args.get('code', '') for _, args in plugin.calls)


@pytest.mark.parametrize('drift', [False, True])
def test_uncertain_upload_recovery_verifies_prior_saved_state(tmp_path, monkeypatch, drift):
    config, artifact, digest = setup_artifact(tmp_path, monkeypatch)
    before = live_snapshot(config)
    active = live_snapshot(config, module_sha=digest, version='new')
    publication = {'sha256': 'd' * 64, 'count': 2}
    plugin = FakePlugin([publication, publication])
    monkeypatch.setattr(deploy, 'remote_snapshot', snapshots(before, active))
    monkeypatch.setattr(deploy, 'CloudflarePlugin', lambda: plugin)
    monkeypatch.setattr(deploy, 'checkpoint', lambda *_: {'archive': 'checkpoint.zip', 'archive_sha256': 'e' * 64})
    receipt_path = tmp_path / 'receipt.json'
    asyncio.run(deploy.deploy_artifact(tmp_path, artifact, 'b' * 64, 'a' * 40, receipt_path))
    original = json.loads(receipt_path.read_text())
    current_publication = {'sha256': 'f' * 64, 'count': 3} if drift else publication
    recovery = FakePlugin([current_publication])
    monkeypatch.setattr(deploy, 'remote_snapshot', snapshots(active))
    monkeypatch.setattr(deploy, 'CloudflarePlugin', lambda: recovery)
    if drift:
        with pytest.raises(ValueError, match='recovery'):
            asyncio.run(deploy.deploy_artifact(tmp_path, artifact, 'b' * 64, 'a' * 40, receipt_path))
        assert json.loads(receipt_path.read_text()) == original
    else:
        result = asyncio.run(deploy.deploy_artifact(tmp_path, artifact, 'b' * 64, 'a' * 40, receipt_path))
        assert result['status'] == 'already_deployed'
        assert json.loads(receipt_path.read_text())['checkpoint'] == original['checkpoint']
    assert not any('method:"PUT"' in args.get('code', '') for _, args in recovery.calls)


def test_unrecognized_desired_artifact_is_not_accepted_as_recovery(tmp_path, monkeypatch):
    config, artifact, digest = setup_artifact(tmp_path, monkeypatch)
    plugin = FakePlugin([{'sha256': 'd' * 64, 'count': 2}])
    monkeypatch.setattr(deploy, 'remote_snapshot', snapshots(live_snapshot(config, module_sha=digest)))
    monkeypatch.setattr(deploy, 'CloudflarePlugin', lambda: plugin)
    with pytest.raises(ValueError, match='recovery'):
        asyncio.run(deploy.deploy_artifact(tmp_path, artifact, 'b' * 64, 'a' * 40, tmp_path / 'receipt.json'))


def test_compatibility_drift_is_rejected_before_upload(tmp_path, monkeypatch):
    config, artifact, _ = setup_artifact(tmp_path, monkeypatch)
    before = live_snapshot(config)
    before['settings']['compatibility_date'] = '2026-10-16'
    plugin = FakePlugin([])
    monkeypatch.setattr(deploy, 'remote_snapshot', snapshots(before))
    monkeypatch.setattr(deploy, 'CloudflarePlugin', lambda: plugin)
    with pytest.raises(ValueError, match='compatibility'):
        asyncio.run(deploy.deploy_artifact(tmp_path, artifact, 'b' * 64, 'a' * 40, tmp_path / 'receipt.json'))
    assert not any('method:"PUT"' in args.get('code', '') for _, args in plugin.calls)


def test_pending_upload_is_not_blindly_resubmitted(tmp_path, monkeypatch):
    config, artifact, digest = setup_artifact(tmp_path, monkeypatch)
    plugin = FakePlugin([{'sha256': 'd' * 64, 'count': 2}])
    monkeypatch.setattr(deploy, 'remote_snapshot', snapshots(live_snapshot(config)))
    monkeypatch.setattr(deploy, 'CloudflarePlugin', lambda: plugin)
    receipt = tmp_path / 'receipt.json'
    prior = {'status': 'upload_pending', 'source_revision': 'a' * 40, 'module_sha256': digest}
    receipt.write_text(json.dumps(prior))
    with pytest.raises(ValueError, match='reconcil'):
        asyncio.run(deploy.deploy_artifact(tmp_path, artifact, 'b' * 64, 'a' * 40, receipt))
    assert json.loads(receipt.read_text()) == prior
    assert not any('method:"PUT"' in args.get('code', '') for _, args in plugin.calls)


def test_failed_verification_is_never_replaced_by_acknowledged_noop(tmp_path, monkeypatch):
    _, artifact, digest = setup_artifact(tmp_path, monkeypatch)
    receipt = tmp_path / 'receipt.json'
    original = {'status': 'failed_verification', 'module_sha256': digest}
    receipt.write_text(json.dumps(original))
    monkeypatch.setattr(deploy, 'CloudflarePlugin', lambda: pytest.fail('must stop before authentication'))
    with pytest.raises(ValueError, match='reconcil'):
        asyncio.run(deploy.deploy_artifact(tmp_path, artifact, digest, 'a' * 40, receipt))
    assert json.loads(receipt.read_text()) == original
