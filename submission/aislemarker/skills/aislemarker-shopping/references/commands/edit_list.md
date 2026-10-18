# `edit_list`

Uses cached workspace state and makes zero provider requests. Expired source data is unavailable. Replaces the private draft with the complete ordered selection of previously retrieved products. An empty selection clears it. Previously retrieved products remain available for restoration or recombination. An omitted label preserves it; null resets the automatic label. Public snapshots are unchanged.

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
    "expected_draft_version": {
      "type": "integer",
      "minimum": 0,
      "maximum": 9007199254740991
    },
    "product_refs": {
      "maxItems": 100,
      "type": "array",
      "items": {
        "type": "string",
        "pattern": "^[A-Za-z0-9_-]{12,80}$"
      }
    },
    "label": {
      "anyOf": [
        {
          "type": "string",
          "minLength": 1,
          "maxLength": 120,
          "allOf": [
            {
              "pattern": "\\S"
            },
            {
              "pattern": "^(?!.*(?:https?:|www\\.|amazon\\.[a-z.]+\\/|amzn\\.(?:to|eu)\\/|[\\u0000-\\u001f])).*$"
            }
          ]
        },
        {
          "type": "null"
        }
      ]
    }
  },
  "required": [
    "contract_version",
    "client_request_id",
    "expected_draft_version",
    "product_refs"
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
  "client_request_id": "fixture_request_01",
  "expected_draft_version": 1,
  "product_refs": [
    "fixture_product_01"
  ],
  "label": "TEST FIXTURE pump shortlist"
}
```

## Output JSON Schema

Open the complete [edit_list output schema](edit_list.output.schema.json) when decoding this tool's response.
