"""Upload one exact reviewed Worker artifact through the authenticated Cloudflare plugin.

The caller supplies a clean pre-build source revision and the expected currently
live module hash. This helper permits only generated-artifact dirt in the caller's
pipeline, uses existing authenticated app-server/plugin authority, and never
extracts a Cloudflare token. It makes no build, migration, SQL write, or provider
request. Before upload it records sanitized live state and a checkpoint; after
upload it requires exact module, active-version, binding, provider-ledger, and
saved-publication readback. A failed postcondition is recorded and raised without
rollback. If the desired artifact is already active, it verifies state and returns
without a second PUT.
"""
import asyncio
import hashlib
import json
import subprocess
from pathlib import Path

from .cloudflare_runtime import CloudflarePlugin
from .deploy_initial_v4 import current_version, metadata_for, read_regular, remote_snapshot
from .release_checkpoint import checkpoint


def _contained_relative(root: Path, path: Path) -> Path:
    root = root.resolve()
    raw = path if path.is_absolute() else root / path
    try:
        relative = raw.relative_to(root)
    except ValueError as error:
        raise ValueError('Expected root-contained path') from error
    if not relative.parts or '..' in relative.parts:
        raise ValueError('Expected root-contained path')
    current = root
    for part in relative.parts:
        current = current / part
        if current.is_symlink():
            raise ValueError('Symlink paths are not release inputs')
    resolved = raw.resolve(strict=True)
    if not resolved.is_relative_to(root) or not resolved.is_file():
        raise ValueError('Expected root-contained regular file')
    return relative


def _receipt_target(root: Path, path: Path) -> Path:
    root = root.resolve()
    raw = path if path.is_absolute() else root / path
    try:
        relative = raw.relative_to(root)
    except ValueError as error:
        raise ValueError('Receipt path must be inside repository root') from error
    if not relative.parts or '..' in relative.parts:
        raise ValueError('Receipt path must be inside repository root')
    current = root
    for part in relative.parts[:-1]:
        current = current / part
        if current.is_symlink():
            raise ValueError('Receipt path contains a symlink')
    leaf = root / relative
    if leaf.is_symlink():
        raise ValueError('Receipt path contains a symlink')
    if leaf.exists() and not leaf.is_file():
        raise ValueError('Receipt path must be a regular file')
    return leaf


def _save_receipt(path: Path, receipt: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(receipt, indent=2) + '\n')


def _publication_summary_code(query_path: str) -> str:
    sql = ('SELECT r.id,r.name,r.items_json,r.published_at,r.expires_at '
           'FROM runtime_revisions r ORDER BY r.id')
    return (
        "async () => {const r=await cloudflare.request({method:'POST',path:"
        + json.dumps(query_path)
        + ',body:{sql:' + json.dumps(sql) + "}});"
        + "if(!r.success||!r.result?.[0]?.results)throw Error('Saved publication read failed');"
        + "const rows=r.result[0].results,bytes=new TextEncoder().encode(JSON.stringify(rows));"
        + "return {count:rows.length,sha256:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('')};}"
    )


def _snapshot_summary(snapshot: dict) -> dict:
    settings = snapshot['settings']
    bindings = settings['bindings']
    return {
        'module_sha256': snapshot['module']['sha256'],
        'version': current_version(snapshot),
        'provider_rows': snapshot['counts']['all_provider_rows'],
        'counts': snapshot['counts'],
        'compatibility_date': settings['compatibility_date'],
        'compatibility_flags': sorted(settings['compatibility_flags']),
        'binding_names': sorted(binding['name'] for binding in bindings),
        'secret_names': sorted(binding['name'] for binding in bindings if binding['type'] == 'secret_text'),
    }


async def deploy_artifact(root: Path, bundle_path: Path, expected_live_sha: str,
                          source_revision: str, receipt_path: Path) -> dict:
    """Verify current state, upload exact bytes once, and require safe readback.

    `source_revision` must equal the repository HEAD, but the worktree may contain
    generated assets produced by the caller. The caller owns its clean pre-build
    source check. `receipt_path` is repository-contained and incrementally records
    hashes, counts, version IDs, binding names, and the upload receipt only.
    """
    root = root.resolve()
    relative_bundle = _contained_relative(root, bundle_path)
    receipt_file = _receipt_target(root, receipt_path)
    actual_revision = (await asyncio.to_thread(subprocess.check_output,
        ['git', 'rev-parse', 'HEAD'], cwd=root, text=True, stderr=subprocess.DEVNULL,
    )).strip()
    if actual_revision != source_revision:
        raise ValueError('Source revision differs from exact HEAD')
    bundle_bytes = read_regular(root, relative_bundle.as_posix())
    desired_sha = hashlib.sha256(bundle_bytes).hexdigest()
    previous = json.loads(receipt_file.read_text()) if receipt_file.exists() else None
    if previous is not None and (not isinstance(previous, dict) or previous.get('status') == 'failed_verification'):
        raise ValueError('Failed or invalid upload receipt requires recovery reconciliation')
    config = json.loads(read_regular(root, 'deploy/runtime/config.json'))
    account = f'/accounts/{config["account_id"]}'
    script_path = f'{account}/workers/scripts/{config["worker_name"]}'
    query_path = f'{account}/d1/database/{config["database_id"]}/query'
    receipt = {
        'scope': 'exact Worker artifact deployment; no migration or provider calls',
        'source_revision': source_revision,
        'artifact_path': relative_bundle.as_posix(),
        'module_sha256': desired_sha,
        'status': 'preflight',
    }

    async with CloudflarePlugin() as plugin:
        await plugin.call('search', {'code': "async () => Object.keys(spec.paths).filter(p => p.includes('/workers/scripts/{script_name}') || p.endsWith('/d1/database/{database_id}/query'))"})
        before = await remote_snapshot(plugin, config)
        before_summary = _snapshot_summary(before)
        expected_metadata = metadata_for(config, before['settings'])
        if (before['settings']['compatibility_date'] != config['compatibility_date']
                or set(before['settings']['compatibility_flags']) != set(config['compatibility_flags'])):
            raise ValueError('Live compatibility settings differ from release configuration')
        metadata_sha = hashlib.sha256(json.dumps(expected_metadata, sort_keys=True).encode()).hexdigest()
        publication_code = _publication_summary_code(query_path)
        publication_before = await plugin.call('execute', {'account_id': config['account_id'], 'code': publication_code})
        if not isinstance(publication_before, dict) or set(publication_before) != {'count', 'sha256'}:
            raise ValueError('Invalid saved-publication summary')
        receipt.update({
            'before': before_summary,
            'publication_before': publication_before,
            'binding_metadata_sha256': metadata_sha,
        })

        if before_summary['module_sha256'] == desired_sha:
            if expected_live_sha != desired_sha:
                if (not isinstance(previous, dict)
                        or previous.get('status') == 'failed_verification'
                        or previous.get('source_revision') != source_revision
                        or previous.get('module_sha256') != desired_sha
                        or not isinstance(previous.get('before'), dict)
                        or previous['before'].get('module_sha256') != expected_live_sha
                        or previous['before'].get('provider_rows') != before_summary['provider_rows']
                        or previous['before'].get('version') == before_summary['version']
                        or previous['before'].get('secret_names') != before_summary['secret_names']
                        or previous.get('publication_before') != publication_before
                        or previous.get('binding_metadata_sha256') != metadata_sha
                        or not isinstance(previous.get('checkpoint'), dict)):
                    raise ValueError('Uncertain-upload recovery does not match preserved pre-upload state')
                receipt = dict(previous)
            receipt['after'] = before_summary
            receipt['status'] = 'already_deployed'
            receipt['publication_after'] = publication_before
            _save_receipt(receipt_file, receipt)
            return {
                'status': 'already_deployed',
                'after_version': before_summary['version'],
                'module_sha256': desired_sha,
                'provider_rows': before_summary['provider_rows'],
            }
        if previous is not None:
            raise ValueError('Existing upload receipt requires explicit reconciliation before another PUT')
        if before_summary['module_sha256'] != expected_live_sha:
            raise ValueError('Live module differs from both expected current and desired artifact hashes')

        receipt['checkpoint'] = checkpoint(root, relative_bundle.as_posix())
        receipt['status'] = 'upload_pending'
        _save_receipt(receipt_file, receipt)

        if hashlib.sha256(read_regular(root, relative_bundle.as_posix())).hexdigest() != desired_sha:
            raise ValueError('Artifact changed after preflight')
        boundary = 'AMV4_' + desired_sha
        source = bundle_bytes.decode('utf-8')
        if boundary in source:
            raise ValueError('Unexpected multipart boundary collision')
        metadata = expected_metadata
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
        upload = await plugin.call('execute', {'account_id': config['account_id'], 'code': upload_code})
        safe_upload = {key: upload.get(key) for key in ('success', 'status', 'id', 'deployment_id') if key in upload}
        receipt['upload'] = safe_upload
        if safe_upload.get('success') is not True:
            receipt['status'] = 'upload_failed_or_uncertain'
            _save_receipt(receipt_file, receipt)
            raise RuntimeError('Worker upload did not report success')
        receipt['status'] = 'uploaded_readback_pending'
        _save_receipt(receipt_file, receipt)

        after = await remote_snapshot(plugin, config)
        after_summary = _snapshot_summary(after)
        receipt['after'] = after_summary
        receipt['status'] = 'publication_readback_pending'
        _save_receipt(receipt_file, receipt)
        publication_after = await plugin.call('execute', {'account_id': config['account_id'], 'code': publication_code})
        receipt['publication_after'] = publication_after
        receipt['status'] = 'validating_readback'
        _save_receipt(receipt_file, receipt)

        try:
            if after_summary['module_sha256'] != desired_sha:
                raise ValueError('Downloaded Worker module hash differs from artifact')
            if after_summary['version'] == before_summary['version']:
                raise ValueError('New Worker version is not active')
            if after_summary['provider_rows'] != before_summary['provider_rows']:
                raise ValueError('Provider ledger row count changed')
            after_metadata = metadata_for(config, after['settings'])
            if after_metadata != expected_metadata or after_summary['secret_names'] != before_summary['secret_names']:
                raise ValueError('Worker bindings differ from preserved settings')
            if publication_after != publication_before:
                raise ValueError('Saved publication rows changed during deployment')
            if after_summary['compatibility_date'] != before_summary['compatibility_date'] or after_summary['compatibility_flags'] != before_summary['compatibility_flags']:
                raise ValueError('Worker compatibility settings changed')
        except Exception:
            receipt['status'] = 'failed_verification'
            _save_receipt(receipt_file, receipt)
            raise

        receipt['status'] = 'deployed'
        _save_receipt(receipt_file, receipt)
        return {
            'status': 'deployed',
            'after_version': after_summary['version'],
            'module_sha256': desired_sha,
            'provider_rows': after_summary['provider_rows'],
        }
