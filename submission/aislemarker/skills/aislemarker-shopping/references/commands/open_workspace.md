# `open_workspace`

Create a temporary shopping workspace within the authenticated connection, or rotate its private access capability. Makes zero catalog requests and collects no shopper profile. The first search can also create a workspace.

Annotations:

```json
{
  "readOnlyHint": false,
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
    "client_request_id": {
      "type": "string",
      "pattern": "^[A-Za-z0-9_-]{12,80}$"
    },
    "action": {
      "type": "string",
      "enum": [
        "create",
        "rotate_capability"
      ]
    }
  },
  "required": [
    "contract_version",
    "client_request_id",
    "action"
  ],
  "additionalProperties": false
}
```

## Validated example input

This example is parsed by the executable `parseInput` contract during generation.

```json
{
  "contract_version": "3.0.0",
  "client_request_id": "fixture_request_01",
  "action": "create"
}
```

## Output JSON Schema

Open the complete [open_workspace output schema](open_workspace.output.schema.json) when decoding this tool's response.
