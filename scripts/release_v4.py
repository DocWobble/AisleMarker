"""Build offline artifacts or run the reviewed Worker/client release pipeline.

``python scripts/release_v4.py --check`` (default) builds, tests and packages
offline. ``--apply`` additionally deploys the Worker through
``deploy_v4_artifact.deploy_artifact``, records its rich sanitized receipt and
checkpoint, then commits and pushes allowlisted generated artifacts only.
Commit source changes before starting. A failed or interrupted apply preserves
generated files and a sanitized receipt for inspection; it never resets, cleans,
or commits source edits. Inspect deployment receipt/checkpoint and generated
dirt before retrying. Public HTTPS verification remains a separate zero-budget
acceptance step.

Backend adapters register through the existing provider registry and runtime
contracts; the web frontend continues to consume the existing generated asset
map. Tool schemas remain frozen. Migration changes require an explicitly
reviewed update to the configured SQL hash baseline. Unknown targets and fields
fail closed. Adding a new target requires updating validate_pipeline_config,
build_commands and allowed_generated_paths together, with failure-path tests.
Existing adapters/assets use current targets without changing this schema.
After source changes are committed, use ``--apply`` for release.
"""

import argparse
import asyncio
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
from collections.abc import Callable
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))
CONFIG_PATH = 'deploy/runtime/release-pipeline.json'
STATE_PATH = 'deploy/runtime/release-state.json'
LIVE_MODULE_SHA256 = 'b90a4fd6e1848214787f1f7cafa20fb1d7d8b161d71faa0f2a3f8055ecdb6ab8'
SHA256_RE = re.compile(r'^[0-9a-f]{64}$')
REVISION_RE = re.compile(r'^[0-9a-f]{40}$')
BRANCH_RE = re.compile(r'^[A-Za-z0-9._/-]+$')
CommandRunner = Callable[..., subprocess.CompletedProcess]


class ReleaseError(Exception):
    """Sanitized release failure with a stable stage label."""

    def __init__(self, stage: str, message: str):
        super().__init__(message)
        self.stage = stage


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def validate_pipeline_config(value: object, current_migrations: dict[str, str]) -> dict:
    if not isinstance(value, dict) or set(value) != {'schema_version', 'targets', 'migration_sha256'}:
        raise ReleaseError('config', 'Pipeline configuration fields differ')
    if type(value.get('schema_version')) is not int or value['schema_version'] != 1:
        raise ReleaseError('config', 'Unsupported pipeline configuration version')
    if value.get('targets') != ['worker', 'client']:
        raise ReleaseError('config', 'Pipeline targets must be exactly worker, client in that order')
    migrations = value.get('migration_sha256')
    if not isinstance(migrations, dict):
        raise ReleaseError('config', 'Migration hash map is invalid')
    for name, digest in migrations.items():
        if (not isinstance(name, str) or not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.-]*\.sql', name)
                or '..' in name or not isinstance(digest, str) or not SHA256_RE.fullmatch(digest)):
            raise ReleaseError('config', 'Migration hash map contains an invalid entry')
    if migrations != current_migrations:
        raise ReleaseError('migrations', 'Current SQL migrations differ from the reviewed hash baseline')
    return value


def validate_release_state(value: object) -> dict:
    if not isinstance(value, dict) or set(value) != {'schema_version', 'module_sha256'}:
        raise ReleaseError('state', 'Release state fields differ')
    if type(value.get('schema_version')) is not int or value['schema_version'] != 1:
        raise ReleaseError('state', 'Unsupported release state version')
    digest = value.get('module_sha256')
    if not isinstance(digest, str) or not SHA256_RE.fullmatch(digest):
        raise ReleaseError('state', 'Release module hash is invalid')
    return value


def contained_regular_file(root: Path, relative: str, stage: str) -> Path:
    rel = Path(relative)
    if rel.is_absolute() or not rel.parts or '..' in rel.parts or '\\' in relative:
        raise ReleaseError(stage, 'Release path is not contained')
    current = root
    for part in rel.parts:
        current = current / part
        if current.is_symlink():
            raise ReleaseError(stage, 'Symlinked release input is forbidden')
    try:
        resolved_root = root.resolve(strict=True)
        resolved = current.resolve(strict=True)
    except OSError:
        raise ReleaseError(stage, 'Release input is unavailable') from None
    if not current.is_file() or not resolved.is_relative_to(resolved_root):
        raise ReleaseError(stage, 'Release input must be a contained regular file')
    return current


def read_json_regular(root: Path, relative: str, stage: str) -> object:
    try:
        return json.loads(contained_regular_file(root, relative, stage).read_text())
    except (OSError, UnicodeError, json.JSONDecodeError):
        raise ReleaseError(stage, 'Release JSON is invalid') from None


def current_migration_hashes(root: Path) -> dict[str, str]:
    directory = root / 'runtime' / 'migrations'
    if directory.is_symlink() or not directory.is_dir():
        raise ReleaseError('migrations', 'Migration directory is unavailable or symlinked')
    result = {}
    for path in sorted(directory.iterdir()):
        if path.suffix != '.sql':
            continue
        if path.is_symlink():
            raise ReleaseError('migrations', 'Symlinked migration input is forbidden')
        if not path.is_file() or not path.resolve().is_relative_to(root.resolve()):
            raise ReleaseError('migrations', 'Migration input is not a contained regular file')
        if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.-]*\.sql', path.name) or '..' in path.name:
            raise ReleaseError('migrations', 'Migration filename is invalid')
        result[path.name] = sha256(path.read_bytes())
    if not result:
        raise ReleaseError('migrations', 'No SQL migrations were found')
    return result


def allowed_generated_paths(revision: str) -> set[str]:
    if not REVISION_RE.fullmatch(revision):
        raise ReleaseError('source', 'Git revision is invalid')
    return {
        'dist/runtime/assets.json',
        'runtime/src/worker/privacy.generated.json',
        f'dist/runtime/pipeline/{revision}/worker.mjs',
        f'dist/runtime/pipeline/{revision}/client-development.zip',
        f'dist/runtime/pipeline/{revision}/check.json',
        f'docs/v4/evidence/pipeline-{revision}-compiled.json',
        f'docs/v4/evidence/pipeline-{revision}.json',
        STATE_PATH,
    }


def build_commands(revision: str) -> list[tuple[str, list[str]]]:
    if not REVISION_RE.fullmatch(revision):
        raise ReleaseError('source', 'Git revision is invalid')
    prefix = f'dist/runtime/pipeline/{revision}'
    npm = ['sh', 'scripts/runtime-npm.sh', '--offline', '--yes=false']
    return [
        ('worker-assets', [sys.executable, 'scripts/build_worker_assets.py']),
        ('privacy-asset', [sys.executable, 'scripts/build_worker_assets.py', '--privacy-output',
                           'runtime/src/worker/privacy.generated.json']),
        ('worker-bundle', ['sh', '../scripts/runtime-npm.sh', '--offline', '--yes=false', 'exec', '--', 'esbuild', 'src/worker/index.ts', '--bundle',
                           '--format=esm', '--platform=browser', '--target=es2023', '--external:cloudflare:*',
                           '--external:node:*', f'--outfile=../{prefix}/worker.mjs']),
        ('core-tests', [*npm, 'run', 'test:core']),
        ('worker-tests', [*npm, 'run', 'test:worker']),
        ('core-types', [*npm, 'run', 'typecheck:core']),
        ('worker-types', [*npm, 'run', 'typecheck:worker']),
        ('frozen-client', [*npm, 'run', 'v4:freeze:check']),
        ('compiled-oracle', compiled_oracle_command(revision)),
        ('client-package', [sys.executable, 'scripts/package_plugin.py', '--development', '--offline',
                            '--output', f'{prefix}/client-development.zip']),
    ]


def compiled_oracle_command(revision: str) -> list[str]:
    if not REVISION_RE.fullmatch(revision):
        raise ReleaseError('source', 'Git revision is invalid')
    return ['sh', 'scripts/runtime-npm.sh', '--offline', '--yes=false', 'run', 'v4:compiled:check', '--', '--report',
            f'docs/v4/evidence/pipeline-{revision}-compiled.json']


def _invoke(root: Path, argv: list[str], stage: str, runner: CommandRunner) -> subprocess.CompletedProcess:
    try:
        environment = os.environ.copy()
        environment['PYTHONPATH'] = str(root / 'src') + os.pathsep + environment.get('PYTHONPATH', '')
        environment['npm_config_offline'] = 'true'
        environment['npm_config_yes'] = 'false'
        command_root = root / 'runtime' if stage == 'worker-bundle' else root
        result = runner(argv, cwd=command_root, text=True, capture_output=True, check=False, env=environment)
    except (OSError, subprocess.SubprocessError):
        raise ReleaseError(stage, 'Command could not be started') from None
    if result.returncode != 0:
        with tempfile.NamedTemporaryFile(mode='w', prefix='aislemarker-release-', suffix='.log', delete=False) as diagnostic:
            diagnostic.write((result.stdout or '') + (result.stderr or ''))
        raise ReleaseError(stage, f'Command failed; private diagnostic: {diagnostic.name}')
    return result


def _git_output(root: Path, runner: CommandRunner, *args: str) -> str:
    return _invoke(root, ['git', *args], 'source', runner).stdout.strip()


def source_snapshot(root: Path, runner: CommandRunner) -> tuple[str, str]:
    revision = _git_output(root, runner, 'rev-parse', 'HEAD')
    branch = _git_output(root, runner, 'branch', '--show-current')
    if not REVISION_RE.fullmatch(revision) or not branch or not BRANCH_RE.fullmatch(branch):
        raise ReleaseError('source', 'A named branch and full source revision are required')
    if '..' in branch or branch.startswith(('/', '-')) or branch.endswith('/'):
        raise ReleaseError('source', 'Current branch name is invalid')
    if _git_output(root, runner, 'status', '--porcelain=v1', '--untracked-files=all'):
        raise ReleaseError('source', 'Source worktree must be clean before release')
    return revision, branch


def _status_paths(root: Path, runner: CommandRunner) -> set[str]:
    output = _invoke(root, ['git', 'status', '--porcelain=v1', '--untracked-files=all', '-z'],
                      'generated', runner).stdout
    if isinstance(output, bytes):
        try:
            output = output.decode('utf-8')
        except UnicodeDecodeError:
            raise ReleaseError('generated', 'Git reported an invalid path') from None
    paths = set()
    for record in output.split('\0'):
        if not record:
            continue
        if len(record) < 4 or record[2] != ' ':
            raise ReleaseError('generated', 'Git status output was malformed')
        if 'R' in record[:2] or 'C' in record[:2]:
            raise ReleaseError('generated', 'Renamed release paths are forbidden')
        paths.add(record[3:])
    return paths


def require_only_generated_changes(root: Path, runner: CommandRunner, allowed: set[str]) -> set[str]:
    changed = _status_paths(root, runner)
    if not changed <= allowed:
        raise ReleaseError('generated', 'Unexpected source changes appeared during the pipeline')
    return changed


def _verify_head_unchanged(root: Path, runner: CommandRunner, revision: str) -> None:
    if _git_output(root, runner, 'rev-parse', 'HEAD') != revision:
        raise ReleaseError('source', 'HEAD changed while release artifacts were building')


def _compiled_oracle(root: Path, runner: CommandRunner, revision: str, worker_sha: str,
                     argv: list[str]) -> str:
    generic = root / 'dist/runtime/v4/worker.mjs'
    report_relative = f'docs/v4/evidence/pipeline-{revision}-compiled.json'
    component = root
    for part in Path('dist/runtime/v4/worker.mjs').parts:
        component = component / part
        if component.is_symlink():
            raise ReleaseError('compiled-oracle', 'Generic Worker artifact path is symlinked')
    if generic.is_symlink():
        raise ReleaseError('compiled-oracle', 'Generic Worker artifact is symlinked')
    existed = generic.exists()
    if existed and not generic.is_file():
        raise ReleaseError('compiled-oracle', 'Generic Worker artifact is not a regular file')
    previous = generic.read_bytes() if existed else None
    try:
        _invoke(root, argv, 'compiled-oracle', runner)
        report_path = _contained_output(root, report_relative, 'compiled-oracle')
        try:
            report = json.loads(report_path.read_text())
        except (OSError, UnicodeError, json.JSONDecodeError):
            raise ReleaseError('compiled-oracle', 'Compiled Worker report is invalid') from None
        if (not isinstance(report, dict) or report.get('passed') is not True
                or type(report.get('real_provider_requests')) is not int
                or report['real_provider_requests'] != 0 or report.get('bundle_sha256') != worker_sha
                or report.get('source_revision') != revision
                or report.get('bundle_path') != 'dist/runtime/v4/worker.mjs'):
            raise ReleaseError('compiled-oracle', 'Compiled Worker oracle did not prove the candidate artifact')
    finally:
        if previous is None:
            if generic.exists() and not generic.is_symlink() and generic.is_file():
                generic.unlink()
        else:
            generic.parent.mkdir(parents=True, exist_ok=True)
            generic.write_bytes(previous)
    return report_relative


def _github_preflight(root: Path, runner: CommandRunner, revision: str, branch: str) -> None:
    private = _invoke(root, ['gh', 'repo', 'view', 'DocWobble/AisleMarker', '--json', 'isPrivate', '--jq', '.isPrivate'],
                      'github-preflight', runner).stdout.strip()
    if private != 'true':
        raise ReleaseError('github-preflight', 'Expected private DocWobble/AisleMarker repository')
    remote = _git_output(root, runner, 'remote', 'get-url', 'origin')
    if remote not in {
        'https://github.com/DocWobble/AisleMarker.git', 'https://github.com/DocWobble/AisleMarker',
        'git@github.com:DocWobble/AisleMarker.git',
    }:
        raise ReleaseError('github-preflight', 'Origin is not the authorized private repository')
    _invoke(root, ['git', 'fetch', '--no-tags', 'origin', branch], 'github-preflight', runner)
    remote_tip = _git_output(root, runner, 'rev-parse', f'refs/remotes/origin/{branch}')
    if not REVISION_RE.fullmatch(remote_tip):
        raise ReleaseError('github-preflight', 'Remote branch tip is invalid')
    ancestry = runner(['git', 'merge-base', '--is-ancestor', remote_tip, revision], cwd=root,
                      text=True, capture_output=True, check=False)
    if ancestry.returncode != 0:
        raise ReleaseError('github-preflight', 'Remote branch contains commits absent from source')


def _contained_output(root: Path, relative: str, stage: str) -> Path:
    return contained_regular_file(root, relative, stage)


def _checkpoint_archive(root: Path, result: dict) -> str:
    checkpoint = result.get('checkpoint')
    if not isinstance(checkpoint, dict):
        raise ReleaseError('deployment', 'Deployment checkpoint receipt is missing')
    archive = checkpoint.get('archive')
    if (not isinstance(archive, str) or not archive.startswith('dist/runtime/releases/')
            or not archive.endswith('.zip')):
        raise ReleaseError('deployment', 'Deployment checkpoint path is invalid')
    path = _contained_output(root, archive, 'deployment')
    archive_hash = checkpoint.get('archive_sha256')
    if (not isinstance(archive_hash, str) or not SHA256_RE.fullmatch(archive_hash)
            or sha256(path.read_bytes()) != archive_hash):
        raise ReleaseError('deployment', 'Deployment checkpoint hash differs')
    files = checkpoint.get('files')
    if not isinstance(files, dict) or any(
        not isinstance(name, str) or not name or not isinstance(value, str) or not SHA256_RE.fullmatch(value)
        for name, value in files.items()
    ):
        raise ReleaseError('deployment', 'Deployment checkpoint manifest is invalid')
    return archive


def _receipt(root: Path, relative: str, result: dict) -> dict:
    path = root / relative
    if path.exists():
        if path.is_symlink() or not path.resolve().is_relative_to(root.resolve()):
            raise ReleaseError('deployment', 'Deployment receipt path is unsafe')
        try:
            value = json.loads(path.read_text())
        except (OSError, UnicodeError, json.JSONDecodeError):
            raise ReleaseError('deployment', 'Deployment receipt is invalid') from None
        if not isinstance(value, dict):
            raise ReleaseError('deployment', 'Deployment receipt is invalid')
        return {**result, **value}
    return dict(result)


def validate_output_path(root: Path, relative: str) -> None:
    rel = Path(relative)
    if rel.is_absolute() or not rel.parts or '..' in rel.parts:
        raise ReleaseError('output-path', 'Output path must be repository-contained')
    current = root
    for part in rel.parts:
        current = current / part
        if current.is_symlink():
            raise ReleaseError('output-path', 'Symlink output path is forbidden')
    if current.exists() and not current.is_file():
        raise ReleaseError('output-path', 'Output destination must be a regular file')


def _write_json(root: Path, relative: str, value: dict) -> None:
    validate_output_path(root, relative)
    path = root / relative
    if path.is_symlink() or not path.resolve().is_relative_to(root.resolve()):
        raise ReleaseError('receipt', 'Output path is unsafe')
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2, sort_keys=True) + '\n')


def _stage_generated(root: Path, runner: CommandRunner, paths: set[str]) -> None:
    paths = {path for path in paths if (root / path).exists()}
    for path in paths:
        contained_regular_file(root, path, 'git-stage')
    _invoke(root, ['git', 'add', '--force', '--', *sorted(paths)], 'git-stage', runner)
    output = _invoke(root, ['git', 'diff', '--cached', '--name-only', '-z'], 'git-stage', runner).stdout
    if isinstance(output, bytes):
        output = output.decode('utf-8')
    staged = {item for item in output.split('\0') if item}
    if not staged or not staged <= paths:
        raise ReleaseError('git-stage', 'Staged files exceed generated release allowlist')


def _default_deployer():
    from scripts.deploy_v4_artifact import deploy_artifact
    return deploy_artifact


async def _deploy(deployer, root: Path, worker_path: Path, expected_sha: str,
                  revision: str, receipt_path: Path) -> dict:
    result = await deployer(root, worker_path, expected_sha, revision, receipt_path)
    if not isinstance(result, dict):
        raise ReleaseError('deployment', 'Deployment adapter returned an invalid receipt')
    module_sha = result.get('module_sha256')
    version = result.get('after_version')
    rows = result.get('provider_rows')
    if (not isinstance(module_sha, str) or not SHA256_RE.fullmatch(module_sha)
            or not isinstance(version, str) or not version or type(rows) is not int or rows < 0):
        raise ReleaseError('deployment', 'Deployment adapter receipt fields are invalid')
    return result


def _save_failure_receipt(root: Path, path: str, revision: str, error: Exception) -> None:
    failure = {'schema_version': 1, 'status': 'failed', 'source_revision': revision,
               'stage': getattr(error, 'stage', 'unknown'), 'error_type': type(error).__name__}
    target = root / path
    if target.exists() and not target.is_symlink():
        try:
            previous = json.loads(target.read_text())
            if isinstance(previous, dict):
                previous['pipeline_failure'] = failure
                _write_json(root, path, previous)
                return
        except (OSError, UnicodeError, json.JSONDecodeError, ReleaseError):
            pass
    _write_json(root, path, failure)


def run_pipeline(root: Path = ROOT, *, apply: bool = False, runner: CommandRunner = subprocess.run,
                 deployer=None) -> dict:
    revision, branch = source_snapshot(root, runner)
    prefix = f'dist/runtime/pipeline/{revision}'
    worker_path = f'{prefix}/worker.mjs'
    client_path = f'{prefix}/client-development.zip'
    receipt_path = f'docs/v4/evidence/pipeline-{revision}.json'
    check_receipt_path = f'{prefix}/check.json'
    allowed = allowed_generated_paths(revision)
    stage = 'config'
    try:
        for output in allowed | {'dist/runtime/v4/worker.mjs'}:
            validate_output_path(root, output)
        validate_pipeline_config(read_json_regular(root, CONFIG_PATH, 'config'), current_migration_hashes(root))
        state = validate_release_state(read_json_regular(root, STATE_PATH, 'state'))
        worker_sha = ''
        compiled_report = None
        for stage, argv in build_commands(revision):
            if stage == 'compiled-oracle':
                if not worker_sha:
                    worker_file = _contained_output(root, worker_path, 'worker-bundle')
                    worker_sha = sha256(worker_file.read_bytes())
                compiled_report = _compiled_oracle(root, runner, revision, worker_sha, argv)
            else:
                _invoke(root, argv, stage, runner)
            print(f'[{stage}] passed', flush=True)
        worker_file = _contained_output(root, worker_path, 'worker-bundle')
        client_file = _contained_output(root, client_path, 'client-package')
        worker_sha = sha256(worker_file.read_bytes())
        client_sha = sha256(client_file.read_bytes())
        if not compiled_report:
            raise ReleaseError('compiled-oracle', 'Compiled Worker proof was not produced')
        _verify_head_unchanged(root, runner, revision)
        require_only_generated_changes(root, runner, allowed)
        if not apply:
            return {'status': 'checked', 'source_revision': revision,
                    'worker_sha256': worker_sha, 'client_sha256': client_sha,
                    'compiled_report': compiled_report}

        stage = 'github-preflight'
        _github_preflight(root, runner, revision, branch)
        _verify_head_unchanged(root, runner, revision)
        require_only_generated_changes(root, runner, allowed)
        stage = 'deployment'
        deployer = deployer or _default_deployer()
        deployment = asyncio.run(_deploy(
            deployer, root, root / worker_path, state['module_sha256'], revision, root / receipt_path))
        if deployment['module_sha256'] != worker_sha:
            raise ReleaseError('deployment', 'Deployed module differs from the built Worker bundle')
        receipt = _receipt(root, receipt_path, deployment)
        if not isinstance(receipt.get('checkpoint'), dict):
            from scripts.release_checkpoint import checkpoint as create_checkpoint
            receipt['checkpoint'] = create_checkpoint(root, worker_path)
        checkpoint = _checkpoint_archive(root, receipt)
        receipt['pipeline'] = {
            'schema_version': 1,
            'status': 'deployed_pending_live_verification',
            'source_revision': revision,
            'worker_sha256': worker_sha,
            'client_sha256': client_sha,
            'client_package': client_path,
            'checkpoint_archive': checkpoint,
        }
        _write_json(root, STATE_PATH, {'schema_version': 1, 'module_sha256': worker_sha})
        _write_json(root, receipt_path, receipt)
        generated_paths = allowed | {checkpoint}
        require_only_generated_changes(root, runner, generated_paths)
        _verify_head_unchanged(root, runner, revision)
        stage = 'git-stage'
        _stage_generated(root, runner, generated_paths)
        stage = 'git-commit'
        _invoke(root, ['git', 'commit', '-m', f'Release v4 artifacts for {revision[:12]}'], stage, runner)
        if _git_output(root, runner, 'branch', '--show-current') != branch:
            raise ReleaseError('source', 'Current branch changed during release')
        stage = 'git-push'
        _invoke(root, ['git', 'push', 'origin', branch], stage, runner)
        stage = 'github-sync'
        _invoke(root, [sys.executable, 'scripts/verify_github_sync.py'], stage, runner)
        return {'status': 'pushed_pending_live_verification', 'source_revision': revision,
                'worker_sha256': worker_sha, 'client_sha256': client_sha,
                'after_version': deployment['after_version'], 'provider_rows': deployment['provider_rows']}
    except Exception as error:
        failure_path = receipt_path if apply else check_receipt_path
        try:
            _save_failure_receipt(root, failure_path, revision, error)
        except (OSError, ValueError, ReleaseError):
            # Keep the stage failure authoritative; the filesystem may be the blocker.
            print('Release failure receipt could not be saved.', file=sys.stderr)
        if isinstance(error, ReleaseError):
            raise
        raise ReleaseError(stage, 'Release stopped; inspect the sanitized receipt and generated files') from None


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--check', action='store_true', help='Build, test, and package offline (default)')
    mode.add_argument('--apply', action='store_true', help='Build, deploy Worker, then commit and push generated artifacts')
    args = parser.parse_args(argv)
    try:
        result = run_pipeline(apply=args.apply)
    except ReleaseError as error:
        print(f'Release pipeline failed at {error.stage}: {error}')
        return 1
    print(json.dumps(result, sort_keys=True))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
