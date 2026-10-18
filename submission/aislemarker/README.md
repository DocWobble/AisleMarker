# AisleMarker public submission package

This directory contains the public MCP package source, currently version 0.2.0. The manifest carries owner-provided contact name William O’Brien, AisleMarker.xyz, existing support/privacy/terms routes, and US listing country. These supplied values are not independently verified publisher or legal-entity identity. The support page is recorded as displaying `hello@aislemarker.xyz`; the phone number is not exposed.

The intended public v3 surface has five explicit tools: `open_workspace`, `search_products`, `get_list_state`, `edit_list`, and `publish_list`. Connect through anonymous OAuth 2.1 consent for `aislemarker:workspace`; the host automatically sends its bearer token. The flow requests temporary workspace access, not shopper identity, a profile, shopping/Amazon account, payment details or checkout. The implementation's intended-host acceptance is not established by this source package.

Read the generated [command index](skills/aislemarker-shopping/references/commands.md), then only the relevant per-tool reference and linked output schema. The package uses sponsored-result exclusion by default with the documented explicit inclusion behavior. Each explicit publication creates a new immutable URL. The endpoint URL is in [mcp.json](mcp.json); deployed five-tool discovery and host acceptance are not verified here.

The package is not portal-validated or submitted. Public listing assets and a hosted demo recording have not been supplied. See [public submission status](../../docs/SUBMISSION.md) for evidence and remaining gates. Historical private-account prototype evidence is separate from this public package.
