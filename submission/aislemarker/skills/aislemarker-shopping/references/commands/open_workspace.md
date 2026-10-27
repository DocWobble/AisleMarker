# `open_workspace`

Creates a temporary workspace or rotates its private capability. Makes zero provider calls; no shopper profile is collected.

## Annotations

```json
{
  "readOnlyHint": false,
  "destructiveHint": false,
  "idempotentHint": true,
  "openWorldHint": false
}
```

## OAuth security schemes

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

## Complete input JSON Schema

Defaults, supported values, and numeric or text bounds are copied from the executable v4 input contract.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "oneOf": [
    {
      "type": "object",
      "properties": {
        "contract_version": {
          "type": "string",
          "const": "4.0.0"
        },
        "workspace_id": {
          "not": {}
        },
        "client_request_id": {
          "type": "string",
          "pattern": "^[A-Za-z0-9_-]{12,80}$"
        },
        "action": {
          "type": "string",
          "const": "create"
        }
      },
      "required": [
        "contract_version",
        "client_request_id",
        "action"
      ],
      "additionalProperties": false
    },
    {
      "type": "object",
      "properties": {
        "contract_version": {
          "type": "string",
          "const": "4.0.0"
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
          "const": "rotate_capability"
        }
      },
      "required": [
        "contract_version",
        "workspace_id",
        "client_request_id",
        "action"
      ],
      "additionalProperties": false
    }
  ],
  "x-aislemarker-runtime-rules": [
    "v4.open-workspace.action-selector"
  ],
  "description": "Runtime Zod permits no workspace_id for create and requires workspace_id for rotate_capability."
}
```

## Validated synthetic example input

TEST FIXTURES — all examples are synthetic illustrations only. They represent no actual provider calls or products, contain no usable merchant links, and show no host acceptance or production behavior.

```json
{
  "contract_version": "4.0.0",
  "client_request_id": "request_fixture_open_0001",
  "action": "create"
}
```

## Validated synthetic example output

This is the first successful source example for this tool and passes v4 `validateExchange`.

```json
{
  "contract_version": "4.0.0",
  "request_id": "request_fixture_open_0001",
  "data_mode": "fixture",
  "accounting": {
    "reserved_calls": 0,
    "dispatched_calls": 0,
    "confirmed_consumed_calls": 0,
    "possibly_consumed_calls": 0,
    "confirmed_free_calls": 0,
    "cache_hits": 0,
    "coalesced_calls": 0,
    "quota_remaining": {
      "workspace_remaining": 5,
      "global_remaining": 50,
      "resets_at": "2026-10-25T12:00:00Z"
    }
  },
  "status": "success",
  "workspace": {
    "workspace_id": "workspace_fixture_0001",
    "created_at": "2026-10-24T12:00:00Z",
    "expires_at": "2026-10-25T12:00:00Z",
    "draft_version": 0,
    "draft_product_refs": [],
    "label": null,
    "latest_search_batch_id": null,
    "active_list_id": null,
    "replacement_warning": null
  },
  "access_delivery": "session_metadata"
}
```

## Output JSON Schema

Open the complete [open_workspace output schema](open_workspace.output.schema.json) when decoding a response.
