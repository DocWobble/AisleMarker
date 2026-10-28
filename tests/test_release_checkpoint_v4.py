import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

import pytest

from scripts.release_checkpoint import checkpoint

FIXED_FILES = {
    "pyproject.toml": b"[project]\n",
    "uv.lock": b"version = 1\n",
    "deploy/runtime/config.json": b"{}\n",
    "dist/runtime/assets.json": b"{}\n",
    "dist/runtime/worker.mjs": b"legacy worker bytes\n",
}


def fixture_tree(root: Path) -> None:
    for relative, body in FIXED_FILES.items():
        path = root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(body)
    node_fixture = root / "runtime/node-tests/fixture.test.mjs"
    node_fixture.parent.mkdir(parents=True)
    node_fixture.write_bytes(b"node fixture\n")
    (root / ".env.local").write_text("PRIVATE=should-not-archive\n")


def archive_contents(root: Path, result: dict) -> tuple[dict, set[str]]:
    with ZipFile(root / result["archive"]) as archive:
        return json.loads(archive.read("RELEASE_INPUTS.json")), set(archive.namelist())


def test_selected_v4_bundle_is_archived_with_exact_bytes_and_manifest_hash(tmp_path: Path):
    fixture_tree(tmp_path)
    bundle = (Path(__file__).resolve().parents[1] / "dist/runtime/v4/worker-t12.mjs").read_bytes()
    expected_bundle_hash = "ef54bfc866618b2b2eff06fd440e7abe0b8904a9257c55e472cd1249f658a621"
    assert hashlib.sha256(bundle).hexdigest() == expected_bundle_hash
    selected = tmp_path / "dist/runtime/v4/worker-t12.mjs"
    selected.parent.mkdir(parents=True)
    selected.write_bytes(bundle)

    result = checkpoint(tmp_path, "dist/runtime/v4/worker-t12.mjs")
    manifest, names = archive_contents(tmp_path, result)

    assert (tmp_path / result["archive"]).is_file()
    with ZipFile(tmp_path / result["archive"]) as archive:
        assert archive.read("dist/runtime/v4/worker-t12.mjs") == bundle
    assert manifest["dist/runtime/v4/worker-t12.mjs"] == expected_bundle_hash
    assert manifest["runtime/node-tests/fixture.test.mjs"] == hashlib.sha256(b"node fixture\n").hexdigest()
    assert ".env.local" not in names
    assert ".dev.vars" not in names
    assert "dist/runtime/worker.mjs" not in names


def test_default_archive_keeps_legacy_bundle_and_repeats_deterministically(tmp_path: Path):
    fixture_tree(tmp_path)
    first = checkpoint(tmp_path)
    first_bytes = (tmp_path / first["archive"]).read_bytes()
    second = checkpoint(tmp_path)

    assert second == first
    assert (tmp_path / second["archive"]).read_bytes() == first_bytes
    manifest, names = archive_contents(tmp_path, first)
    assert manifest["dist/runtime/worker.mjs"] == hashlib.sha256(FIXED_FILES["dist/runtime/worker.mjs"]).hexdigest()
    assert "dist/runtime/worker.mjs" in names


@pytest.mark.parametrize("bundle_path", [".env", ".dev.vars", "nested/.env.private"])
def test_selected_private_bundle_is_rejected(tmp_path: Path, bundle_path: str):
    fixture_tree(tmp_path)
    selected = tmp_path / bundle_path
    selected.parent.mkdir(parents=True, exist_ok=True)
    selected.write_text("PRIVATE=value\n")
    with pytest.raises(ValueError, match="Private configuration"):
        checkpoint(tmp_path, bundle_path)


def test_selected_bundle_escape_and_symlink_are_rejected(tmp_path: Path):
    fixture_tree(tmp_path)
    outside = tmp_path.parent / "outside-worker.mjs"
    outside.write_bytes(b"outside")
    try:
        with pytest.raises(ValueError, match="contained regular file"):
            checkpoint(tmp_path, "../outside-worker.mjs")
        with pytest.raises(ValueError, match="contained regular file"):
            checkpoint(tmp_path, str(outside))
        link = tmp_path / "dist/runtime/v4/worker-t12.mjs"
        link.parent.mkdir(parents=True)
        link.symlink_to(outside)
        with pytest.raises(ValueError, match="contained regular file"):
            checkpoint(tmp_path, "dist/runtime/v4/worker-t12.mjs")
    finally:
        outside.unlink(missing_ok=True)


def test_selected_bundle_parent_symlink_into_private_directory_is_rejected(tmp_path: Path):
    fixture_tree(tmp_path)
    private_dir = tmp_path / ".env.private"
    private_dir.mkdir()
    (private_dir / "worker.mjs").write_bytes(b"TEST_PRIVATE fakebytes")
    (tmp_path / "linked").symlink_to(private_dir, target_is_directory=True)

    with pytest.raises(ValueError, match="contained regular file"):
        checkpoint(tmp_path, "linked/worker.mjs")


def test_checkpoint_output_directory_symlink_is_rejected_before_write(tmp_path: Path):
    fixture_tree(tmp_path)
    outside = tmp_path / 'outside-output'
    outside.mkdir()
    (outside / 'sentinel').write_bytes(b'unchanged')
    (tmp_path / 'dist/runtime/releases').symlink_to(outside, target_is_directory=True)
    with pytest.raises(ValueError, match='[Ss]ymlink'):
        checkpoint(tmp_path)
    assert list(outside.iterdir()) == [outside / 'sentinel']
    assert (outside / 'sentinel').read_bytes() == b'unchanged'
