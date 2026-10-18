# Private build mirror

Owner instruction: mirror the complete AisleMarker build to private GitHub repository
`DocWobble/AisleMarker` and push each completed implementation or verification step.
The repository was created private and its `main` branch was independently read back
after the initial push. Local `origin` is `https://github.com/DocWobble/AisleMarker.git`.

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
