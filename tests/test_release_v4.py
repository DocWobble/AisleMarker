import hashlib
import json
import subprocess
import sys
import types
from pathlib import Path

import pytest

from scripts.release_v4 import (
    ReleaseError,
    allowed_generated_paths,
    build_commands,
    main,
    run_pipeline,
    validate_pipeline_config,
    validate_release_state,
)


def sha(text):
    return hashlib.sha256(text if isinstance(text, bytes) else text.encode()).hexdigest()


def config():
    return {
        'schema_version': 1,
        'targets': ['worker', 'client'],
        'migration_sha256': {'0001_base.sql': sha('migration')},
    }


def test_pipeline_config_accepts_only_worker_client_and_matching_migrations():
    value = config()
    validate_pipeline_config(value, {'0001_base.sql': sha('migration')})


@pytest.mark.parametrize('change', [
    lambda value: value.update(extra='command'),
    lambda value: value.update(targets=['worker', 'client', 'shell']),
    lambda value: value.update(targets=['client', 'worker']),
    lambda value: value.update(schema_version=True),
    lambda value: value.update(migration_sha256={'../outside.sql': sha('migration')}),
    lambda value: value.update(migration_sha256={'0001_base.sql': 'not-a-hash'}),
])
def test_pipeline_config_rejects_untrusted_or_wrong_schema(change):
    value = config()
    change(value)
    with pytest.raises(ReleaseError):
        validate_pipeline_config(value, {'0001_base.sql': sha('migration')})


def test_pipeline_config_rejects_missing_or_changed_migrations():
    with pytest.raises(ReleaseError, match='migration'):
        validate_pipeline_config(config(), {})
    with pytest.raises(ReleaseError, match='migration'):
        validate_pipeline_config(config(), {'0001_base.sql': sha('changed')})


def test_release_state_accepts_the_current_live_module_hash():
    validate_release_state({
        'schema_version': 1,
        'module_sha256': 'b90a4fd6e1848214787f1f7cafa20fb1d7d8b161d71faa0f2a3f8055ecdb6ab8',
    })


@pytest.mark.parametrize('value', [
    {'schema_version': 2, 'module_sha256': 'b90a4fd6e1848214787f1f7cafa20fb1d7d8b161d71faa0f2a3f8055ecdb6ab8'},
    {'schema_version': True, 'module_sha256': 'b90a4fd6e1848214787f1f7cafa20fb1d7d8b161d71faa0f2a3f8055ecdb6ab8'},
    {'schema_version': 1, 'module_sha256': '../outside'},
    {'schema_version': 1, 'module_sha256': 'b90a4fd6e1848214787f1f7cafa20fb1d7d8b161d71faa0f2a3f8055ecdb6ab8', 'extra': 'field'},
])
def test_release_state_rejects_wrong_schema_or_hash(value):
    with pytest.raises(ReleaseError):
        validate_release_state(value)


def test_generated_paths_are_scoped_to_the_exact_full_revision():
    head = 'a' * 40
    paths = allowed_generated_paths(head)
    assert f'dist/runtime/pipeline/{head}/worker.mjs' in paths
    assert f'dist/runtime/pipeline/{head}/client-development.zip' in paths
    assert f'docs/v4/evidence/pipeline-{head}.json' in paths
    assert 'runtime/src/worker/privacy.generated.json' in paths
    assert 'dist/runtime/assets.json' in paths
    assert all('config.json' not in path for path in paths)


def test_command_plan_uses_one_frozen_target_build_and_required_local_gates():
    head = 'a' * 40
    commands = build_commands(head)
    names = [stage for stage, _ in commands]
    assert names.count('core-tests') == 1
    assert names.count('worker-tests') == 1
    assert names.count('core-types') == 1
    assert names.count('worker-types') == 1
    assert names.count('frozen-client') == 1
    assert names.count('compiled-oracle') == 1
    assert names.count('client-package') == 1
    assert f'--outfile=../dist/runtime/pipeline/{head}/worker.mjs' in commands[2][1]
    assert f'docs/v4/evidence/pipeline-{head}-compiled.json' in commands[8][1]
    assert commands[-1][1][-1] == f'dist/runtime/pipeline/{head}/client-development.zip'
    assert all('shell' not in argv and 'eval' not in argv for _, argv in commands)


def prepare_root(root):
    migration = root / 'runtime/migrations/0001_base.sql'
    migration.parent.mkdir(parents=True)
    migration.write_text('migration')
    config_path = root / 'deploy/runtime/release-pipeline.json'
    config_path.parent.mkdir(parents=True)
    config_path.write_text(json.dumps({
        'schema_version': 1, 'targets': ['worker', 'client'],
        'migration_sha256': {'0001_base.sql': sha('migration')},
    }))
    state_path = root / 'deploy/runtime/release-state.json'
    state_path.write_text(json.dumps({
        'schema_version': 1,
        'module_sha256': 'b90a4fd6e1848214787f1f7cafa20fb1d7d8b161d71faa0f2a3f8055ecdb6ab8',
    }))
    generic = root / 'dist/runtime/v4/worker.mjs'
    generic.parent.mkdir(parents=True)
    generic.write_bytes(b'previous-generic-bundle')
    return generic


class FakeRunner:
    def __init__(self, root):
        self.root = root
        self.calls = []
        self.generated = set()
        self.staged = set()
        self.head = 'a' * 40
        self.branch = 'feature/release-test'

    def _result(self, args, stdout='', returncode=0):
        return subprocess.CompletedProcess(args, returncode, stdout=stdout, stderr='')

    def __call__(self, args, *, cwd, text, capture_output, check, env=None):
        args = list(args)
        self.calls.append(args)
        output = ''
        if args[0] == 'git':
            if args[1:3] == ['rev-parse', 'HEAD'] or args[1:2] == ['rev-parse']:
                output = self.head
            elif args[1:3] == ['branch', '--show-current']:
                output = self.branch
            elif args[1:3] == ['status', '--porcelain=v1']:
                if '-z' in args:
                    output = ''.join(f'?? {path}\0' for path in sorted(self.generated))
            elif args[1:3] == ['remote', 'get-url']:
                output = 'https://github.com/DocWobble/AisleMarker.git'
            elif args[1:2] == ['diff'] and '--cached' in args:
                output = ''.join(path + '\0' for path in sorted(self.staged))
            elif args[1:2] == ['add']:
                self.staged = set(args[4:])
            elif args[1:2] == ['merge-base']:
                return self._result(args)
        elif args[0] == 'gh':
            output = 'true'
        elif any('build_worker_assets.py' in arg for arg in args):
            assert env['PYTHONPATH'].split(':')[0] == str(self.root / 'src')
            assert env['npm_config_offline'] == 'true'
            if '--privacy-output' in args:
                path = self.root / args[-1]
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text('{}')
                self.generated.add(args[-1])
            else:
                path = self.root / 'dist/runtime/assets.json'
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text('{}')
                self.generated.add('dist/runtime/assets.json')
        elif any('package_plugin.py' in arg for arg in args):
            path = self.root / args[args.index('--output') + 1]
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b'client-package')
            self.generated.add(path.relative_to(self.root).as_posix())
        elif args[0] == 'sh' and 'esbuild' in args:
            output_arg = next(arg for arg in args if arg.startswith('--outfile='))
            relative = output_arg.removeprefix('--outfile=')
            assert cwd == self.root / 'runtime'
            path = (cwd / relative).resolve()
            relative = path.relative_to(self.root).as_posix()
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b'worker-bundle')
            self.generated.add(relative)
        elif args[0] == 'sh' and 'v4:compiled:check' in args:
            generic = self.root / 'dist/runtime/v4/worker.mjs'
            generic.write_bytes(b'oracle-temporary-bundle')
            report_relative = args[args.index('--report') + 1]
            report_path = self.root / report_relative
            report_path.parent.mkdir(parents=True, exist_ok=True)
            worker_path = self.root / 'dist/runtime/pipeline' / self.head / 'worker.mjs'
            report_path.write_text(json.dumps({
                'passed': True, 'source_revision': self.head,
                'bundle_path': 'dist/runtime/v4/worker.mjs',
                'bundle_sha256': hashlib.sha256(worker_path.read_bytes()).hexdigest(),
                'real_provider_requests': 0,
            }))
            self.generated.add(report_relative)
        return self._result(args, output)


def test_default_check_runs_local_pipeline_without_deploy_or_github(tmp_path):
    generic = prepare_root(tmp_path)
    runner = FakeRunner(tmp_path)
    deploy_calls = []

    async def deployer(*args):
        deploy_calls.append(args)
        raise AssertionError('check mode must not deploy')

    result = run_pipeline(tmp_path, runner=runner, deployer=deployer)
    assert result['status'] == 'checked'
    assert result['compiled_report'] == f'docs/v4/evidence/pipeline-{runner.head}-compiled.json'
    assert generic.read_bytes() == b'previous-generic-bundle'
    assert not deploy_calls
    assert not any(args[0] == 'gh' or (args[0] == 'git' and args[1] in {'fetch', 'push', 'commit'})
                   for args in runner.calls)


def test_apply_deploys_path_objects_and_commits_only_generated_receipts(tmp_path):
    generic = prepare_root(tmp_path)
    runner = FakeRunner(tmp_path)
    deployment_calls = []
    archive = f'dist/runtime/releases/{'c' * 64}.zip'

    async def deployer(root, worker_path, expected_sha, revision, receipt_path):
        deployment_calls.append((root, worker_path, expected_sha, revision, receipt_path))
        assert isinstance(worker_path, Path) and isinstance(receipt_path, Path)
        archive_path = root / archive
        archive_path.parent.mkdir(parents=True, exist_ok=True)
        archive_path.write_bytes(b'checkpoint')
        result = {
            'status': 'deployed', 'after_version': 'version-test',
            'module_sha256': hashlib.sha256(
                (root / 'dist/runtime/pipeline' / revision / 'worker.mjs').read_bytes()).hexdigest(),
            'provider_rows': 12,
            'checkpoint': {'archive': archive, 'archive_sha256': sha(b'checkpoint'),
                           'files': {'runtime/source.ts': sha('source')}},
        }
        receipt_path.parent.mkdir(parents=True, exist_ok=True)
        receipt_path.write_text(json.dumps({'deployment_evidence': {'before': 'safe', 'after': 'safe'}}))
        runner.generated.update({archive, str(receipt_path.relative_to(root)),
                                 'deploy/runtime/release-state.json'})
        return result

    result = run_pipeline(tmp_path, apply=True, runner=runner, deployer=deployer)
    assert result['status'] == 'pushed_pending_live_verification'
    assert result['provider_rows'] == 12
    assert deployment_calls and deployment_calls[0][2] == 'b90a4fd6e1848214787f1f7cafa20fb1d7d8b161d71faa0f2a3f8055ecdb6ab8'
    assert generic.read_bytes() == b'previous-generic-bundle'
    assert any(args[:2] == ['git', 'push'] for args in runner.calls)
    assert any(args[1:2] == ['add'] for args in runner.calls)
    staged_add = next(args for args in runner.calls if args[:2] == ['git', 'add'])
    assert set(staged_add[4:]) <= runner.generated | {
        'dist/runtime/assets.json', 'runtime/src/worker/privacy.generated.json',
        f'dist/runtime/pipeline/{runner.head}/worker.mjs',
        f'dist/runtime/pipeline/{runner.head}/client-development.zip',
        f'docs/v4/evidence/pipeline-{runner.head}-compiled.json',
        f'docs/v4/evidence/pipeline-{runner.head}.json',
        'deploy/runtime/release-state.json',
    }
    receipt = json.loads((tmp_path / f'docs/v4/evidence/pipeline-{runner.head}.json').read_text())
    assert receipt['deployment_evidence']['before'] == 'safe'
    assert receipt['pipeline']['status'] == 'deployed_pending_live_verification'
    assert json.loads((tmp_path / 'deploy/runtime/release-state.json').read_text())['module_sha256'] == result['worker_sha256']


def test_real_cli_help_and_mocked_apply_import_path(monkeypatch, capsys):
    cli = subprocess.run([sys.executable, str(Path(__file__).parents[1] / 'scripts/release_v4.py'), '--help'],
                         text=True, capture_output=True, check=False)
    assert cli.returncode == 0 and '--apply' in cli.stdout

    fake_module = types.ModuleType('scripts.deploy_v4_artifact')
    fake_module.deploy_artifact = object()
    monkeypatch.setitem(sys.modules, 'scripts.deploy_v4_artifact', fake_module)
    called = []

    def mocked_apply(*, apply=False):
        called.append(apply)
        assert main_deployer_import()
        return {'status': 'mocked-apply'}

    from scripts import release_v4

    monkeypatch.setattr(release_v4, 'run_pipeline', mocked_apply)
    assert main(['--apply']) == 0
    assert called == [True]
    assert 'mocked-apply' in capsys.readouterr().out


def main_deployer_import():
    from scripts.release_v4 import _default_deployer

    return _default_deployer() is not None


def test_symlinked_migration_is_rejected(tmp_path):
    migrations = tmp_path / 'runtime' / 'migrations'
    migrations.mkdir(parents=True)
    outside = tmp_path / 'outside.sql'
    outside.write_text('migration')
    (migrations / '0001_base.sql').symlink_to(outside)
    from scripts.release_v4 import current_migration_hashes

    with pytest.raises(ReleaseError, match='Symlinked'):
        current_migration_hashes(tmp_path)


@pytest.mark.parametrize('relative', ['dist/runtime/assets.json', 'runtime/src/worker/privacy.generated.json'])
def test_output_symlink_is_rejected_before_any_builder_runs(tmp_path, relative):
    prepare_root(tmp_path)
    sentinel = tmp_path.parent / (tmp_path.name + '-sentinel')
    sentinel.write_text('preserve outside data')
    output = tmp_path / relative
    output.parent.mkdir(parents=True, exist_ok=True)
    output.symlink_to(sentinel)
    runner = FakeRunner(tmp_path)
    with pytest.raises(ReleaseError, match='[Ss]ymlink'):
        run_pipeline(tmp_path, runner=runner)
    assert sentinel.read_text() == 'preserve outside data'
    assert not any('build_worker_assets.py' in ' '.join(args) for args in runner.calls)
