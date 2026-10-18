# Personal-account prototype

Use [AisleMarker Runtime](https://chatgpt.com/plugins/plugin_asdk_app_6ad3b4ef3b4481919f78fa1ff04e5aef) and select **Try in chat**. The connection is private to the owner account and includes the shopping skill. Public submission is deferred.

The [actual test conversation](https://chatgpt.com/c/6ad3b573-463c-83e8-a2bb-0c005eee180e) proves ZIP collection, one bounded live search, ordered selection of two of three candidates, explicit publication, and another-turn recovery of that list without retrieval. [The test publication](https://aislemarker.xyz/amzn/5hQstV9mVLtk) expires at 2026-10-17T18:52:00.442Z; it is a time-bounded proof, not permanently fresh inventory. Production D1 independently confirms the request count, persisted ASIN order and host-session binding.

Saved App-backed source: `deploy/personal-plugin/`. Exact account-bound package: `dist/aislemarker-personal-account.zip`. The App ID inside is an account connection reference, not an API credential. Preserve it for owner-account updates; do not treat this archive as public-submission material.

The portable source package can be rebuilt with `uv run python scripts/package_plugin.py --development`. That package keeps the existing remote MCP endpoint and skill; the App-backed package above is the version tested directly in ChatGPT. Server credentials remain in private server configuration and are absent from both packages.

Evidence is in `personal-account-acceptance.json`, `personal-account-ledger-evidence.json`, and `private-plugin-evidence.json`. Test allowance: six of ten attempts consumed, four remaining. Further host validation should use cache-only calls where possible and must not reset the ledger or increase caps.
