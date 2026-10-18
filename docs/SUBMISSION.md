# Public submission status

Public submission is the active objective. The portable source package is [submission/aislemarker](../submission/aislemarker/), version 0.2.0. Its manifest carries owner-supplied contact name William O’Brien, the AisleMarker.xyz website and existing policy/support routes, and US listing country. These supplied values are not independently verified publisher or legal-entity identity. The support page is recorded as displaying `hello@aislemarker.xyz`; no phone number is exposed.

A local development archive was built at `dist/aislemarker-development.zip` with `scripts/package_plugin.py --development`; the development mode does not require public review materials. This is not a public submission-ready archive. The ChatGPT demo is still missing, and publisher identity and intended-host OAuth acceptance remain unverified.

The intended public v3 MCP interface contains five explicit tools: `open_workspace`, `search_products`, `get_list_state`, `edit_list`, and `publish_list`; the legacy implicit-search-and-publish tool is excluded from public discovery. The Worker source requires OAuth 2.1 consent with the anonymous `aislemarker:workspace` scope. It requests temporary workspace access without shopper identity, shopping profile, Amazon account, payment details or checkout. The host should send the bearer token automatically; `openai/session` is correlation only. The saved [`worker-public-evidence.json`](worker-public-evidence.json) record is timestamped 2026-10-18 and reports unauthenticated MCP `401`, server version `3.0.0`, and exactly those five tools. It also records saved homepage/policy/support/static-asset and health responses. This is saved evidence, not a current live check; acceptance of the OAuth flow by the intended ChatGPT host remains unproven.

The private App-backed personal runtime has separate historical acceptance evidence: an actual ChatGPT search, selected publication, repeated public-page reads and next-turn workspace recovery are recorded in [personal-account-acceptance.json](personal-account-acceptance.json) and [private-plugin-evidence.json](private-plugin-evidence.json). That account-bound package and App connection are not the public MCP package and do not prove public installation or review.

The package includes generated listing assets: a 512×512 logo and 64×64 composer icon, with deterministic source and local checks recorded in [listing-assets.md](release-oracle/listing-assets.md). The assets are included in the package manifest; portal acceptance and user visual approval are not established. It also includes a generated [schema-derived command reference](../submission/aislemarker/skills/aislemarker-shopping/references/commands.md) for exactly five tools. The index points to per-tool input references and separate output schemas. Five positive and three negative review cases are present; they have not all been run against the intended public v3 ChatGPT connection.

## Remaining submission gates

- Record and host the actual ChatGPT demonstration; no `review.demo_recording_url` is supplied.
- Recheck the public endpoint/discovery when preparing the final archive. The saved deployment record is historical and does not establish live current state.
- Prove OAuth 2.1 connection and host bearer-token forwarding in the intended ChatGPT host.
- Run all five positive and three negative reviewer cases against that connection and save the observed results.
- Verify the package against the current official schema and verify the public support, privacy, terms, website and MCP URLs. Existing route-status evidence is historical and does not establish current content or publisher identity.
- Complete any developer identity/domain attestations through the authorized publisher account. No portal upload, submission, approval, publication, or publisher verification is claimed.

The owner-selected publication rule is a new immutable public URL for each explicit publication, with retries of the same request returning their original URL. The skill and public description state that known sponsored results are excluded by default, unknown sponsorship is flagged, and explicit inclusion permits both sponsored and nonsponsored matches. It is not a sponsored-only filter. See [the inventory](release-oracle/submission-inventory.md) and [the generated command-reference report](release-oracle/command-reference.md).

The commerce declaration describes human-initiated clicks from the AisleMarker website to Amazon Associates links. Amazon handles purchases and payment; the MCP service does not return affiliate destinations or place orders. Do not present this as an Amazon-authorized distribution integration until the relevant access and permissions are verified.
