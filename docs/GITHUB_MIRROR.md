# Private build mirror

Owner instruction: mirror the complete AisleMarker build to private GitHub repository
`DocWobble/AisleMarker` and push each completed implementation or verification step.
The repository was created private and its `main` branch was independently read back
after the initial push. Local `origin` is `https://github.com/DocWobble/AisleMarker.git`.

## Required workflow for every Codex instance

This owner instruction applies to all present and future Codex instances working
on this project, including subagents, separate conversations and Git worktrees.
Read this document before changing the project. Synchronization is part of task
completion, including documentation, tests, generated deliverables and evidence.

At the start of work, inspect `git status`, `git worktree list`, the current branch
and remote configuration; fetch `origin` and reconcile newer remote work without
discarding local changes. Reuse the existing private repository. New clones and
worktrees must retain the tracked AGENTS.md reference to this document.

After every completed step, commit and push the reviewed project changes. Use
`main` for coordinated work in the primary checkout. An isolated worktree may
push its own named branch to this same private repository before integration;
never leave its only copy local. Push the integrated result after merge. Never
force-push, reset away another instance's work, or commit another active writer's
unfinished files merely to obtain a clean status. Coordinate with that writer.

Before reporting completion, run `python3 scripts/verify_github_sync.py`. It checks
private visibility, every local worktree for uncommitted nonignored changes, and
every local branch tip for reachability from GitHub's branch heads. Resolve any
failure before claiming synchronization. If credentials, connectivity, conflicts
or another active writer prevent synchronization, report the exact unsynced work
and blocker; never describe a local commit or attempted push as backed up online.
This is an explicit completion requirement, not an unattended auto-commit service.

Ignored build outputs require explicit review and `git add -f` when first added.
Keep necessary project deliverables in tracked paths; do not use `.gitignore` to
hide unfinished project work. Continue excluding the private runtime data below.

Include source, lockfiles, migrations, project guidance, submission assets, release
evidence, generated Worker/assets, development archives, deployment checkpoint ZIPs,
and review recording artifacts. `dist/` is normally ignored; these selected build
outputs are intentionally tracked in this private repository. Existing historical
artifacts retain their original names and dates; they are not all current releases.

Exclude credentials, environment files, dependency installations, live databases,
OAuth storage, browser profiles and private account session exports. GitHub is a
source/build mirror, not a production data backup. No credential recovery claim is
made. Production secrets remain in Cloudflare's secret bindings.

For each completed step: inspect the diff, run checks appropriate to that change,
scan newly staged material including archives for credentials, commit the step,
push `main`, and compare `git rev-parse HEAD` with `git ls-remote origin refs/heads/main`.
Verify `gh repo view DocWobble/AisleMarker --json isPrivate` remains true. Do not force
push. Preserve changes from other instances and keep their audit records read-only.

The initial scan covered 2,412 staged/archive/historical blob payloads for private-key
and GitHub credential signatures with no matches. No configured credential value
was available in the repository's `.env`/`.dev.vars` paths for exact-value comparison;
that part of the scanner compared zero values. This bounded scan is not a claim
that arbitrary secrets can be detected by pattern matching.

Runtime deployment identity is distinct from documentation/package commits. The
current deployed bundle maps to runtime source commit `1eeb7e7`; later commits add
evidence, package declarations and verification without changing deployed bytes.
