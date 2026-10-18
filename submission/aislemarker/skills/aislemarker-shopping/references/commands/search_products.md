# `search_products`

Provider attempts, including ambiguous failures, are counted against the server budget. max_upstream_calls bounds new attempts; pagination, per-product detail lookups and retries are not automatic. Retrieves one to five explicit Amazon US searches sequentially using the required delivery ZIP. Returns deduplicated catalog facts without Amazon destination links. max_results defaults to 20 per query, with a combined maximum of 100. Known sponsored listings are excluded by default and unknown sponsorship is flagged. Prime, price, rating and feature predicates use returned evidence. draft_mode controls replacement, append or preservation of the private draft. Existing public snapshots are unchanged. No publication is created by this tool.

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
    "queries": {
      "minItems": 1,
      "maxItems": 5,
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "query_id": {
            "type": "string",
            "pattern": "^[A-Za-z0-9_-]{12,80}$"
          },
          "query": {
            "type": "string",
            "minLength": 2,
            "maxLength": 160,
            "allOf": [
              {
                "pattern": "\\S"
              },
              {
                "pattern": "^(?!.*(?:https?:|www\\.|amazon\\.[a-z.]+\\/|amzn\\.(?:to|eu)\\/|[\\u0000-\\u001f])).*$"
              }
            ]
          },
          "marketplace": {
            "default": "US",
            "type": "string",
            "const": "US"
          },
          "store": {
            "default": "any",
            "description": "Strict returned store-signal filter within the retrieved subset; independent of Prime. Unknown store evidence is excluded.",
            "type": "string",
            "enum": [
              "any",
              "fresh",
              "whole_foods"
            ]
          },
          "department_id": {
            "description": "Verified US department ID from provider/documented category evidence. Applied as a department refinement with keywords. Never invent an ID.",
            "type": "string",
            "pattern": "^[0-9]{1,20}$"
          },
          "snap_ebt_only": {
            "default": false,
            "type": "boolean"
          },
          "amazon_brand_only": {
            "default": false,
            "type": "boolean"
          },
          "top_rated_only": {
            "default": false,
            "type": "boolean"
          },
          "featured_offer_only": {
            "default": false,
            "type": "boolean"
          },
          "climate_pledge_friendly_only": {
            "default": false,
            "type": "boolean"
          },
          "small_business_only": {
            "default": false,
            "type": "boolean"
          },
          "works_with_alexa_only": {
            "default": false,
            "type": "boolean"
          },
          "category": {
            "type": "string",
            "minLength": 1,
            "maxLength": 60,
            "allOf": [
              {
                "pattern": "\\S"
              },
              {
                "pattern": "^(?!.*(?:https?:|www\\.|amazon\\.[a-z.]+\\/|amzn\\.(?:to|eu)\\/|[\\u0000-\\u001f])).*$"
              }
            ],
            "description": "Additional category keywords; does not enforce department membership. Use a verified department_id for a department restriction."
          },
          "budget_min": {
            "type": "number",
            "minimum": 0,
            "maximum": 100000
          },
          "budget_max": {
            "type": "number",
            "exclusiveMinimum": 0,
            "maximum": 100000
          },
          "min_rating": {
            "type": "number",
            "minimum": 0,
            "maximum": 5
          },
          "rating_comparison": {
            "default": "gte",
            "type": "string",
            "enum": [
              "gte",
              "gt"
            ]
          },
          "min_review_count": {
            "type": "integer",
            "minimum": 0,
            "maximum": 9007199254740991
          },
          "prime_only": {
            "default": false,
            "type": "boolean"
          },
          "delivery_zip": {
            "type": "string",
            "pattern": "^[0-9]{5}$",
            "description": "Optional user-supplied US delivery ZIP. Ask only when delivery eligibility or local availability matters; never infer it."
          },
          "sort": {
            "default": "relevance",
            "type": "string",
            "enum": [
              "relevance",
              "price_asc",
              "price_desc",
              "rating_desc",
              "newest"
            ]
          },
          "exclude_sponsored": {
            "default": true,
            "type": "boolean"
          },
          "unknown_sponsorship": {
            "default": "include_flagged",
            "type": "string",
            "enum": [
              "include_flagged",
              "exclude"
            ]
          },
          "required_features": {
            "default": [],
            "maxItems": 12,
            "type": "array",
            "items": {
              "type": "string",
              "minLength": 1,
              "maxLength": 80,
              "allOf": [
                {
                  "pattern": "\\S"
                },
                {
                  "pattern": "^(?!.*(?:https?:|www\\.|amazon\\.[a-z.]+\\/|amzn\\.(?:to|eu)\\/|[\\u0000-\\u001f])).*$"
                }
              ]
            }
          },
          "preferred_features": {
            "default": [],
            "maxItems": 12,
            "type": "array",
            "items": {
              "type": "string",
              "minLength": 1,
              "maxLength": 80,
              "allOf": [
                {
                  "pattern": "\\S"
                },
                {
                  "pattern": "^(?!.*(?:https?:|www\\.|amazon\\.[a-z.]+\\/|amzn\\.(?:to|eu)\\/|[\\u0000-\\u001f])).*$"
                }
              ]
            }
          },
          "excluded_terms": {
            "default": [],
            "maxItems": 12,
            "type": "array",
            "items": {
              "type": "string",
              "minLength": 1,
              "maxLength": 80,
              "allOf": [
                {
                  "pattern": "\\S"
                },
                {
                  "pattern": "^(?!.*(?:https?:|www\\.|amazon\\.[a-z.]+\\/|amzn\\.(?:to|eu)\\/|[\\u0000-\\u001f])).*$"
                }
              ]
            }
          },
          "pages": {
            "default": 1,
            "type": "integer",
            "minimum": 1,
            "maximum": 3
          },
          "max_results": {
            "default": 20,
            "type": "integer",
            "minimum": 1,
            "maximum": 100
          }
        },
        "required": [
          "query_id",
          "query"
        ],
        "additionalProperties": false
      }
    },
    "max_upstream_calls": {
      "type": "integer",
      "minimum": 0,
      "maximum": 10
    },
    "draft_mode": {
      "default": "replace",
      "type": "string",
      "enum": [
        "replace",
        "append",
        "keep"
      ]
    }
  },
  "required": [
    "contract_version",
    "client_request_id",
    "expected_draft_version",
    "queries",
    "max_upstream_calls"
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
  "expected_draft_version": 0,
  "queries": [
    {
      "query_id": "fixture_query_01",
      "query": "sump pumps",
      "marketplace": "US",
      "store": "any",
      "snap_ebt_only": false,
      "amazon_brand_only": false,
      "top_rated_only": false,
      "featured_offer_only": false,
      "climate_pledge_friendly_only": false,
      "small_business_only": false,
      "works_with_alexa_only": false,
      "min_rating": 4,
      "rating_comparison": "gt",
      "prime_only": false,
      "sort": "price_asc",
      "exclude_sponsored": true,
      "unknown_sponsorship": "include_flagged",
      "required_features": [],
      "preferred_features": [],
      "excluded_terms": [],
      "pages": 1,
      "max_results": 20
    }
  ],
  "max_upstream_calls": 1,
  "draft_mode": "replace"
}
```

## Output JSON Schema

Open the complete [search_products output schema](search_products.output.schema.json) when decoding this tool's response.
