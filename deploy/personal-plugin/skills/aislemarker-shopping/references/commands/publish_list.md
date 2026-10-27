# `publish_list`

Creates a new immutable public snapshot independent from earlier publications, from the draft or an explicit selection, and makes zero provider calls. Publication selects physical products and currently admitted offer facts; one strict query match does not guarantee every offer or the whole list meets SNAP eligibility. Returns the new AisleMarker URL; no purchase or checkout occurs. Source deadlines are preserved.

## Annotations

```json
{
  "readOnlyHint": false,
  "destructiveHint": false,
  "idempotentHint": true,
  "openWorldHint": true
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
              },
              "uniqueItems": true,
              "x-aislemarker-runtime-rules": [
                "v4.selection.unique-product-refs"
              ],
              "description": "Runtime Zod requires distinct product references in a products selection."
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
              },
              "uniqueItems": true,
              "x-aislemarker-runtime-rules": [
                "v4.selection.unique-search-batch-ids"
              ],
              "description": "Runtime Zod requires distinct search batch references in a batches selection."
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
    "affiliate_mode": {
      "default": "allow_unmonetized",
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
    "expected_draft_version"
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
  "client_request_id": "request_fixture_publish_0001",
  "expected_draft_version": 2,
  "selection": {
    "kind": "products",
    "product_refs": [
      "product_fixture_0002",
      "product_fixture_0001"
    ]
  },
  "label": "TEST fixture combined list",
  "affiliate_mode": "allow_unmonetized"
}
```

## Validated synthetic example output

This is the first successful source example for this tool and passes v4 `validateExchange`.

```json
{
  "contract_version": "4.0.0",
  "request_id": "request_fixture_publish_0001",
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
    "draft_version": 3,
    "draft_product_refs": [
      "product_fixture_0002",
      "product_fixture_0001"
    ],
    "label": "TEST fixture combined list",
    "latest_search_batch_id": "batch_fixture_0001",
    "active_list_id": "list_fixture_0001",
    "replacement_warning": null
  },
  "publication": {
    "list_id": "list_fixture_0001",
    "revision": 1,
    "results_url": "https://aislemarker.xyz/list/fixture-publication-0001",
    "label": "TEST fixture combined list",
    "item_count": 2,
    "published_at": "2026-10-24T12:00:00Z",
    "source_expires_at": "2026-10-25T12:00:00Z",
    "expires_at": "2026-10-25T12:00:00Z",
    "replaced_existing": false,
    "affiliate_status": "unmonetized",
    "preview": [
      {
        "product_ref": "product_fixture_0002",
        "title": "TEST fixture neutral pump, item two",
        "thumbnail": null
      },
      {
        "product_ref": "product_fixture_0001",
        "title": "TEST fixture neutral pump, item one",
        "thumbnail": null
      }
    ],
    "preview_truncated": false
  }
}
```

## Output JSON Schema

Open the complete [publish_list output schema](publish_list.output.schema.json) when decoding a response.
