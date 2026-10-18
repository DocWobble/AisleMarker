# `get_list_state`

Uses cached workspace state and makes zero provider requests. Expired source data is unavailable. Returns paginated products, search batches, draft and public-list state. A non-null next_cursor identifies the next page.

Annotations:

```json
{
  "readOnlyHint": true,
  "destructiveHint": false,
  "idempotentHint": true,
  "openWorldHint": false
}
```

OAuth security schemes:

```json
[
  {
    "type": "oauth2",
    "scopes": [
      "aislemarker:workspace"
    ]
  }
]
```

## Input JSON Schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "contract_version": {
      "type": "string",
      "const": "3.0.0"
    },
    "workspace_id": {
      "type": "string",
      "pattern": "^[A-Za-z0-9_-]{12,80}$"
    },
    "cursor": {
      "type": "string",
      "pattern": "^[A-Za-z0-9_-]{12,80}$"
    },
    "page_size": {
      "default": 30,
      "type": "integer",
      "minimum": 1,
      "maximum": 30
    }
  },
  "required": [
    "contract_version"
  ],
  "additionalProperties": false
}
```

## Validated example input

This example is parsed by the executable `parseInput` contract during generation.

```json
{
  "contract_version": "3.0.0",
  "workspace_id": "fixture_workspace_01",
  "page_size": 30
}
```

## Output JSON Schema

Open the complete [get_list_state output schema](get_list_state.output.schema.json) when decoding this tool's response.
