# `publish_list`

Uses cached workspace state and makes zero provider requests. Expired source data is unavailable. Creates a public immutable snapshot from the edited draft or explicit products/batches. Returns a fresh AisleMarker URL and bounded thumbnail preview. Later edits or publications leave earlier URLs unchanged. create_new is accepted for compatibility. Repeating the same request ID and body returns the same URL, with the original source expiry. Affiliate destinations appear only on the website; missing affiliate configuration fails by default.

Annotations:

```json
{
  "readOnlyHint": false,
  "destructiveHint": false,
  "idempotentHint": true,
  "openWorldHint": true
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
    "expected_revision": {
      "type": "integer",
      "minimum": 0,
      "maximum": 9007199254740991
    },
    "selection": {
      "default": {
        "kind": "draft"
      },
      "oneOf": [
        {
          "type": "object",
          "properties": {
            "kind": {
              "type": "string",
              "const": "draft"
            }
          },
          "required": [
            "kind"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "kind": {
              "type": "string",
              "const": "products"
            },
            "product_refs": {
              "minItems": 1,
              "maxItems": 100,
              "type": "array",
              "items": {
                "type": "string",
                "pattern": "^[A-Za-z0-9_-]{12,80}$"
              }
            }
          },
          "required": [
            "kind",
            "product_refs"
          ],
          "additionalProperties": false
        },
        {
          "type": "object",
          "properties": {
            "kind": {
              "type": "string",
              "const": "batches"
            },
            "search_batch_ids": {
              "minItems": 1,
              "maxItems": 100,
              "type": "array",
              "items": {
                "type": "string",
                "pattern": "^[A-Za-z0-9_-]{12,80}$"
              }
            }
          },
          "required": [
            "kind",
            "search_batch_ids"
          ],
          "additionalProperties": false
        }
      ]
    },
    "label": {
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
    "create_new": {
      "default": false,
      "description": "Deprecated compatibility flag; every explicit publish creates a fresh immutable URL.",
      "type": "boolean"
    },
    "list_id": {
      "type": "string",
      "pattern": "^[A-Za-z0-9_-]{12,80}$"
    },
    "affiliate_mode": {
      "default": "required",
      "type": "string",
      "enum": [
        "required",
        "allow_unmonetized"
      ]
    }
  },
  "required": [
    "contract_version",
    "client_request_id",
    "expected_draft_version",
    "expected_revision"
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
  "expected_draft_version": 2,
  "expected_revision": 0,
  "selection": {
    "kind": "draft"
  },
  "create_new": false,
  "affiliate_mode": "allow_unmonetized"
}
```

## Output JSON Schema

Open the complete [publish_list output schema](publish_list.output.schema.json) when decoding this tool's response.
