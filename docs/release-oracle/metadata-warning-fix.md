# Factual tool-description metadata correction

The actual ChatGPT host flagged imperative and metering-oriented wording in tool descriptions (including wording about reserving potentially consumed calls and respecting limits) as classifier steering. The pending search request was denied, not approved. Tool descriptions in `runtime/src/contracts/tools.ts` were rewritten as factual behavior descriptions; backend limits were unchanged, and generated schemas and command references were refreshed. After deployment, the development connection was refreshed and a fresh ChatGPT conversation completed a two-query cached search without the prior Suspicious Instruction warning. This is an observed development-host result, not a public-portal scan clearance.

## Local checks

- Contract tests: 67/67 passed — [log](validation-current/metadata-warning-fix/contracts.log).
- Worker integration and OAuth tests: 33/33 passed — [log](validation-current/metadata-warning-fix/worker-integration-oauth.log).
- `contracts:check`: passed — [log](validation-current/metadata-warning-fix/contracts-check.log).
- Node 24 command-reference `--check`: passed — [log](validation-current/metadata-warning-fix/command-reference-check.log).

## Actual host follow-up

[Fresh acceptance conversation](https://chatgpt.com/c/6ad4edb1-66e8-83e8-a4c1-178c2b6297b6) first failed closed when no private workspace existed for that conversation. After explicit creation of an isolated workspace, the final deployed bundle returned 48 tongs and 46 spatula candidates using two cache hits and zero upstream dispatch. Four cached state pages (30/30/30/4) enumerated all 94 unique ASINs. A later explicit publication requested ordinary one-time approval, without the previous suspicious-instruction finding. Production bundle: `cf1f97b536a680e238749fbf03d0ea0c9b0d51e249c19524183b5bd937e1eff9`, source commit `1eeb7e7`.
