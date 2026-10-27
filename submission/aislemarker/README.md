# AisleMarker v4 client candidate

Version0.4.0 migrates once to the five provider-neutral commands at `/mcp/v4`. Read the generated [command index](skills/aislemarker-shopping/references/commands.md). Backend source additions must preserve the frozen schemas, instructions and package bytes. Regions/currencies/eligibility depend on actual returned source capabilities; no retailer purchase destinations are returned through MCP.

This repository package and its deterministic offline development ZIP are local candidates. They do not establish production v4 availability, installed-host migration, publisher verification, hosted demo, portal scans, submission or approval. Historical installed-app bindings remain separate provenance. The intended initial client freeze is recorded under `docs/v4/freeze/`; genuine host acceptance is T14.
