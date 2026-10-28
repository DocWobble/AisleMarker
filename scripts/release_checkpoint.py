"""Deterministic, allowlisted source and bundle checkpoint for a Worker deployment."""
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


def checkpoint(root: Path, bundle_path: str = "dist/runtime/worker.mjs") -> dict:
    # Explicit inputs only: never traverse .env/.dev.vars, node_modules, provider
    # evidence, database files, or the operator's credentials.
    files = set()
    for directory in ["src", "runtime/src", "runtime/migrations", "runtime/scripts", "runtime/test", "runtime/worker-tests", "runtime/contracts-tests", "runtime/node-tests", "submission/aislemarker"]:
        files.update(path for path in (root / directory).rglob("*") if path.is_file())
    for pattern in ["scripts/*.py", "scripts/*.sh", "runtime/*.json", "runtime/*.ts",
                    "docs/runtime-contracts/*.json"]:
        files.update(root.glob(pattern))
    files.update(root / name for name in ["pyproject.toml", "uv.lock", "deploy/runtime/config.json",
                                         "dist/runtime/assets.json"])
    selected = Path(bundle_path)
    if selected.is_absolute() or not selected.parts or ".." in selected.parts:
        raise ValueError("Release input must be a contained regular file")
    selected_path = root / selected
    component = root
    has_symlink_component = False
    for part in selected.parts:
        component = component / part
        has_symlink_component = has_symlink_component or component.is_symlink()
    resolved_selected = selected_path.resolve()
    if (has_symlink_component or not selected_path.is_file()
            or not resolved_selected.is_relative_to(root.resolve())):
        raise ValueError("Release input must be a contained regular file")
    if (any(part.startswith(".env") or part == ".dev.vars" for part in selected.parts)
            or any(part.startswith(".env") or part == ".dev.vars" for part in resolved_selected.relative_to(root.resolve()).parts)):
        raise ValueError("Private configuration is not a release input")
    files.add(selected_path)
    entries = []
    for path in sorted(files):
        relative = path.relative_to(root)
        if "__pycache__" in relative.parts or path.suffix == ".pyc":
            continue
        if path.is_symlink() or not path.resolve().is_relative_to(root.resolve()):
            raise ValueError("Release input must be a contained regular file")
        if any(part.startswith(".env") or part == ".dev.vars" for part in relative.parts):
            raise ValueError("Private configuration is not a release input")
        entries.append((relative.as_posix(), path.read_bytes()))
    hashes = {name: hashlib.sha256(body).hexdigest() for name, body in entries}
    manifest = json.dumps(hashes, sort_keys=True, separators=(",", ":")).encode()
    digest = hashlib.sha256(manifest).hexdigest()
    target = root / "dist/runtime/releases" / (digest + ".zip")
    component = root
    for part in target.relative_to(root).parts:
        component = component / part
        if component.is_symlink():
            raise ValueError("Symlink checkpoint output is forbidden")
    if target.exists() and not target.is_file():
        raise ValueError("Checkpoint output must be a regular file")
    target.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(target, "w", compression=ZIP_DEFLATED) as archive:
        for name, body in [*entries, ("RELEASE_INPUTS.json", manifest)]:
            info = ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            info.compress_type = ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            archive.writestr(info, body)
    return {"inputs_sha256": digest, "archive": target.relative_to(root).as_posix(),
            "archive_sha256": hashlib.sha256(target.read_bytes()).hexdigest(), "files": hashes}
