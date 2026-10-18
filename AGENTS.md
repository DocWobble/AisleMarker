# AGENTS.md

**READ FIRST: `/home/director/AUDIT_LOG.md`**
Before doing anything else, read that file. It records the last three completed whole-turn tasks for each Codex instance, organized by worktree.
Read every session's entries for the current repository/worktree, including other Codex instances' entries, not only your own. Also inspect entries under other worktrees when they concern the same project. Each entry is a historical record of what that instance actually accomplished at that time. Before treating work described earlier as still pending, check whether a later entry documents that it was handled. Use this chronology to understand current project status and avoid repeating completed work. Other instances' and other worktrees' log entries are strictly read-only: never edit, rewrite, or delete them under any circumstance. Add or update entries and apply three-entry retention only for your own session in your current worktree.

Audit entries are binary factual records: either this instance actually performed the named action and observed the stated result, or the claim must not be written. No interpretation is permitted when filling out the log. Do not record intentions, proposed steps, inferred progress, expected outcomes, or another instance's work as your accomplishments. An attempt is not its intended outcome: "Ran deployment; it failed with X" records an observed action and result; "Deployed" requires an actual successful deployment. If the task was to produce an analysis or plan, record producing that analysis or plan, not its conclusions or proposed work as established project facts. There are no exceptions to this rule, including for completion checks or performance-review considerations.

The audit log provides factual orientation, not shared project orchestration. Record only actions actually completed and results actually observed. Creating or updating a plan document is an accomplishment; the work proposed in that plan is not accomplished by writing it. Cite relevant existing plan documents in the entry's separate optional `per` field, rendered as `(per [WIDGET.md](/absolute/path/WIDGET.md)) Accomplishment.` Use the audit writer's repeatable `--per PATH` option for these references; omit it when no plan document applies. Keep proposed steps in the cited documents rather than presenting them as accomplishments or a project task list in the log. A plan citation does not authorize its proposed stack, features, or scope as implementation requirements.

<!--
**THEN CHECK PROTON MAIL.** Call the `protonMail` MCP tools `proton_account`
and `proton_inbox` before unrelated work. If the MCP server is unavailable in
the current session, use `proton-mail account` and `proton-mail inbox`. Read
the actual message content, surface time-sensitive developments to the owner,
and keep read/unread and folder state in Proton itself. The harness contract is
at `/home/director/proton-agent-mail/PRODUCT.md`.
-->

## AGENTS.md policy

`/home/director/AGENTS.md` is the canonical system-wide operating policy. Read its current contents before relying on any repository or worktree copy. Only explicit owner instructions authorize changes to this canonical policy; do not promote project-specific decisions into system-wide rules.

Do not create an `AGENTS.md` merely because a new directory, repository, or worktree was created. If a task requires creating or updating one, including through initialization, scaffolding, a skill, or a template, copy the canonical policy text verbatim. The sole permitted difference is one final `## Project guidance references` section containing only a list of links to relevant existing project-management and guidance documents. Do not put project requirements, architecture, workflow steps, commands, status, plans, handoff instructions, or additional directives in that section or elsewhere in a local `AGENTS.md`.

Keep project-specific guidance in dedicated documents such as `WIDGET.md`, `README.md`, or the project's existing planning and operating documents, and reference those files. Their existence or inclusion in a reference list does not authorize unrequested implementation scope. Adapt skill/template instructions that would add project directives to `AGENTS.md` by placing that material in dedicated project documents instead.

A local copy must not override, summarize, paraphrase, or extend the canonical policy. When updating a copy, refresh its policy text from the current canonical file and preserve its relevant reference list. Do not create `AGENTS.override.md` or another automatically loaded instruction file to bypass this rule. Keep the canonical file itself policy-only; service inventories and project details belong in referenced documents.

## Project guidance references

- [GitHub synchronization requirements for every instance](docs/GITHUB_MIRROR.md)
- [Local services and project references](/home/director/SYSTEM_SERVICES.md)
- [Project overview](/home/director/aislemarker/README.md)
- [Release evidence](/home/director/aislemarker/docs/RELEASE_READINESS.md)
- [Runtime deployment](/home/director/aislemarker/docs/DEPLOYMENT.md)
- [Runtime interfaces](/home/director/aislemarker/docs/runtime-contracts/README.md)
- [Product-data and output boundaries](/home/director/aislemarker/docs/CONTENT_PERMISSIONS.md)
- [Visual contracts](/home/director/aislemarker/docs/FRONTEND_ALPHA.md)
