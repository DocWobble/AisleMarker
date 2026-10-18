# Generated agent command reference

The Node TypeScript exporter creates one compact index, five per-tool command pages, and five exact output JSON Schemas from the current `toolDefinitions()` export. It asserts exactly these tools: `open_workspace`, `search_products`, `get_list_state`, `edit_list`, and `publish_list`. Each command page contains that tool's description, annotations, full input schema, and an input example checked by `parseInput`; it links to the corresponding output schema.

The index carries shared operating rules, sponsored/unknown-sponsorship defaults, OAuth 2.1 anonymous Connect flow and `aislemarker:workspace` scope, bearer-token host handling, grant-subject/session correlation semantics, host-acceptance uncertainty, freshness/cursor rules, and executable error/message/retry mappings. Each command page includes its exact declared OAuth security scheme. Seven invalid-input rejection checks remain executable, plus one acceptance check for nonzero `expected_revision` with deprecated `create_new=true`.

Validation: Node 24 generation and `--check` passed. The checker compares every generated file byte for byte and verifies the command directory contains exactly five pages and five output schemas. No network/provider calls or deployment.
