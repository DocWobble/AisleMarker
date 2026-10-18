"""Verify private GitHub mirroring across this repository's branches/worktrees."""

import json
import subprocess
from pathlib import Path


def run(*args: str, cwd: Path) -> str:
    return subprocess.check_output(args, cwd=cwd, text=True).strip()


def main() -> int:
    root = Path(__file__).resolve().parents[1]
    errors = []
    metadata = json.loads(run("gh", "repo", "view", "DocWobble/AisleMarker", "--json", "isPrivate", cwd=root))
    if metadata.get("isPrivate") is not True:
        errors.append("DocWobble/AisleMarker is not verified private")
    remote = run("git", "remote", "get-url", "origin", cwd=root)
    if remote not in {"https://github.com/DocWobble/AisleMarker.git", "https://github.com/DocWobble/AisleMarker", "git@github.com:DocWobble/AisleMarker.git"}:
        errors.append("origin does not match the authorized repository")
    # Query the exact authorized destination, even if origin was misconfigured.
    heads = run("git", "ls-remote", "https://github.com/DocWobble/AisleMarker.git", "refs/heads/*", cwd=root)
    remote_tips = [line.split()[0] for line in heads.splitlines()]
    worktrees = run("git", "worktree", "list", "--porcelain", cwd=root)
    for block in worktrees.split("\n\n"):
        lines = block.splitlines()
        path = Path(lines[0].removeprefix("worktree "))
        if not path.is_dir():
            errors.append(f"Worktree unavailable for inspection: {path}")
            continue
        if run("git", "status", "--porcelain", "--untracked-files=all", cwd=path):
            errors.append(f"Uncommitted project files in {path}")
        if not any(line.startswith("branch ") for line in lines):
            tip = next(line.removeprefix("HEAD ") for line in lines if line.startswith("HEAD "))
            if not mirrored(tip, remote_tips, root):
                errors.append(f"Detached worktree HEAD is not mirrored: {path}")
    branches = run("git", "for-each-ref", "--format=%(refname:short) %(objectname)", "refs/heads", cwd=root)
    for line in branches.splitlines():
        name, tip = line.split()
        if not mirrored(tip, remote_tips, root):
            errors.append(f"Local branch tip is not mirrored: {name} {tip}")
    for error in errors:
        print(f"UNSYNCED: {error}")
    if not errors:
        print("Verified private GitHub mirror: all inspected worktrees clean and local branch tips reachable online.")
    return int(bool(errors))


def mirrored(tip: str, remote_tips: list[str], root: Path) -> bool:
    return any(tip == head or subprocess.run(
        ["git", "merge-base", "--is-ancestor", tip, head], cwd=root,
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False,
    ).returncode == 0 for head in remote_tips)


if __name__ == "__main__":
    raise SystemExit(main())
