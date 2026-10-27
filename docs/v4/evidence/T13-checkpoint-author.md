# T13 checkpoint helper author evidence

Extended `scripts/release_checkpoint.py` with the backward-compatible signature `checkpoint(root: Path, bundle_path: str = "dist/runtime/worker.mjs")`. The selected bundle is validated as a relative, contained regular file, checked against the existing symlink and private-configuration rules, and replaces the fixed legacy bundle input. Added `runtime/node-tests` to the source allowlist. Other source roots, fixed inputs, exclusions, manifest generation, and ZIP metadata were left as they were.

Added `tests/test_release_checkpoint_v4.py`, using a small temporary release tree. The selected bundle case reads the existing `dist/runtime/v4/worker-t12.mjs` artifact and asserts its SHA-256 (`ef54bfc866618b2b2eff06fd440e7abe0b8904a9257c55e472cd1249f658a621`), exact archived bytes, manifest hash, inclusion of the Node fixture, exclusion of the legacy bundle, and exclusion of a private file. Other cases cover default legacy behavior, repeatable archive bytes, selected private paths, path escapes, direct symlinks, and parent-directory symlinks into private directories.

Verification command:

```text
PYTHONPATH=. /home/director/aislemarker/.venv/bin/python -m pytest -q tests/test_release_checkpoint_v4.py
```

Observed result after the parent-symlink repair: 7 passed, exit 0. `git diff --check` also exited 0. The original helper at `7df3b8f:scripts/release_checkpoint.py` was loaded from Git and called with the new positional argument; it raised `TypeError: checkpoint() takes 1 positional argument but 2 were given`. The new parent-symlink regression first failed because the helper accepted `linked/worker.mjs` through a symlink into `.env.private`; after rejecting symlinks in every selected-path component, the full focused suite passed. An earlier run before correcting the fixture placement reported 2 failed and 4 passed because a `.dev.vars` fixture inside the allowlisted Node-test directory triggered the existing private-configuration rejection; the fixture was moved outside the allowlisted directory and the rerun passed.
