"""Frozen client drift fails; disjoint provider changes leave client bytes intact."""
import os
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NODE = Path(os.environ.get(
    'AISLEMARKER_NODE_BIN',
    '/home/director/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node',
))


def test_frozen_client_and_archive_drift_with_backend_change_control(tmp_path):
    for folder in ['submission/aislemarker', 'deploy/personal-plugin', 'docs/v4/contracts',
                   'runtime/src']:
        shutil.copytree(ROOT / folder, tmp_path / folder)
    for file in ['runtime/scripts/freeze-v4-client.ts', 'runtime/package.json',
                 'docs/v4/evidence/T08-compiled-worker.json', 'docs/v4/freeze/manifest.json',
                 'dist/aislemarker-v4-development.zip']:
        target = tmp_path / file
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / file, target)
    (tmp_path / 'runtime/node_modules').symlink_to((ROOT / 'runtime/node_modules').resolve(), target_is_directory=True)

    def check(mode='--check'):
        return subprocess.run([str(NODE), str(tmp_path / 'runtime/scripts/freeze-v4-client.ts'), mode],
                              cwd=tmp_path, capture_output=True, text=True, check=False)

    assert check().returncode == 0
    skill = tmp_path / 'submission/aislemarker/skills/aislemarker-shopping/SKILL.md'
    original = skill.read_bytes()
    skill.write_bytes(original + b'\nTEST client drift\n')
    assert check().returncode != 0
    skill.write_bytes(original)
    extra = tmp_path / 'submission/aislemarker/extra.txt'
    extra.write_text('TEST unexpected client file')
    assert check().returncode != 0
    extra.unlink()
    archive = tmp_path / 'dist/aislemarker-v4-development.zip'
    original_archive = archive.read_bytes()
    archive.write_bytes(original_archive + b'TEST corrupt archive')
    assert check().returncode != 0
    archive.write_bytes(original_archive)
    provider = tmp_path / 'runtime/src/providers/new-provider.ts'
    provider.parent.mkdir(parents=True, exist_ok=True)
    provider.write_text('// TEST provider-only change\n')
    assert check().returncode == 0
    assert check('--create').returncode != 0
    assert check().returncode == 0
