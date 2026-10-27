# `edit_list`

Replaces the complete ordered private draft using saved product references and makes zero provider calls. An empty selection clears the draft; expected_draft_version is required.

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
    "expected_draft_version": {
      "type": "integer",
      "minimum": 0,
      "maximum": 9007199254740991
    },
    "product_refs": {
      "minItems": 0,
      "maxItems": 100,
      "type": "array",
      "items": {
        "type": "string",
        "pattern": "^[A-Za-z0-9_-]{12,80}$"
      },
      "uniqueItems": true,
      "x-aislemarker-runtime-rules": [
        "v4.edit.unique-product-refs"
      ],
      "description": "Runtime Zod requires distinct product_refs; an empty array clears draft membership."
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
              "pattern": "^[^\\u0000-\\u001f\\u007f-\\u009f]*$"
            },
            {
              "pattern": "^(?![\\s\\S]*(?:[Hh][Tt][Tt][Pp][Ss]?:\\/\\/|[Ww][Ww][Ww]\\.|\\.(?:[A-Za-z]{2,}|[Xx][Nn]--[A-Za-z0-9-]{2,})(?![A-Za-z0-9-])))[\\s\\S]*$"
            }
          ],
          "x-aislemarker-runtime-rules": [
            "v4.text.nonblank-no-control-no-url"
          ],
          "description": "Safe scalar text: nonblank, bounded, control-free, and excludes HTTP(S), WWW, and bare-domain URL text."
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

## Validated synthetic example input

TEST FIXTURES — all examples are synthetic illustrations only. They represent no actual provider calls or products, contain no usable merchant links, and show no host acceptance or production behavior.

```json
{
  "contract_version": "4.0.0",
  "workspace_id": "workspace_fixture_0001",
  "client_request_id": "request_fixture_edit_0001",
  "expected_draft_version": 1,
  "product_refs": [
    "product_fixture_0002",
    "product_fixture_0001"
  ],
  "label": "TEST fixture combined list"
}
```

## Validated synthetic example output

This is the first successful source example for this tool and passes v4 `validateExchange`.

```json
{
  "contract_version": "4.0.0",
  "request_id": "request_fixture_edit_0001",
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
    "draft_version": 2,
    "draft_product_refs": [
      "product_fixture_0002",
      "product_fixture_0001"
    ],
    "label": "TEST fixture combined list",
    "latest_search_batch_id": "batch_fixture_0001",
    "active_list_id": null,
    "replacement_warning": null
  }
}
```

## Output JSON Schema

Open the complete [edit_list output schema](edit_list.output.schema.json) when decoding a response.
