# `get_list_state`

Reads workspace products, search batches, draft and publications without provider calls. Saved query criteria and matches are original dated evidence; evidence_current=false means they no longer establish present eligibility, so make a fresh explicit search before asserting stale eligibility. Returns a page_size of up to 30 and a cursor for the next page.

## Annotations

```json
{
  "readOnlyHint": true,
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

## Validated synthetic example input

TEST FIXTURES — all examples are synthetic illustrations only. They represent no actual provider calls or products, contain no usable merchant links, and show no host acceptance or production behavior.

```json
{
  "contract_version": "4.0.0",
  "workspace_id": "workspace_fixture_0001",
  "page_size": 30
}
```

## Validated synthetic example output

This is the first successful source example for this tool and passes v4 `validateExchange`.

```json
{
  "contract_version": "4.0.0",
  "request_id": "request_fixture_state_0001",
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
    "draft_version": 1,
    "draft_product_refs": [
      "product_fixture_0001",
      "product_fixture_0002"
    ],
    "label": null,
    "latest_search_batch_id": "batch_fixture_0001",
    "active_list_id": null,
    "replacement_warning": null
  },
  "products": [
    {
      "product_ref": "product_fixture_0001",
      "identity": {
        "canonical_id": "fixture_catalog.fixture-sku-001",
        "manufacturer": null,
        "model": null,
        "variant": null,
        "gtin": null,
        "basis": "provider_scoped"
      },
      "title": "TEST fixture neutral pump, item one",
      "description": null,
      "attributes": [
        {
          "name": "TEST fixture wattage",
          "value": "1200 W"
        }
      ],
      "rating": null,
      "review_count": null,
      "reviews": [],
      "thumbnail": null,
      "signals": [
        {
          "key": "compatibility.example",
          "value": "fixture fact"
        }
      ],
      "offers": [
        {
          "offer_ref": "offer_fixture_fixture-sku-001",
          "merchant_id": "fixture_market",
          "native_id": "fixture-sku-001",
          "price": 120,
          "currency": "USD",
          "available": true,
          "sponsored": false,
          "signals": [],
          "source": {
            "source_id": "fixture_catalog",
            "retrieved_at": "2026-10-24T12:00:00Z",
            "expires_at": "2026-10-25T12:00:00Z"
          },
          "facts": {
            "title": "TEST fixture neutral pump, item one",
            "description": null,
            "attributes": [
              {
                "name": "TEST fixture wattage",
                "value": "1200 W"
              }
            ],
            "rating": null,
            "review_count": null,
            "reviews": [],
            "thumbnail": null
          }
        }
      ],
      "retrieved_at": "2026-10-24T12:00:00Z",
      "expires_at": "2026-10-25T12:00:00Z",
      "freshness": [
        {
          "field": "identity",
          "source_id": "fixture_catalog",
          "retrieved_at": "2026-10-24T12:00:00Z",
          "expires_at": "2026-10-25T12:00:00Z"
        },
        {
          "field": "title",
          "source_id": "fixture_catalog",
          "retrieved_at": "2026-10-24T12:00:00Z",
          "expires_at": "2026-10-25T12:00:00Z"
        },
        {
          "field": "attributes",
          "source_id": "fixture_catalog",
          "retrieved_at": "2026-10-24T12:00:00Z",
          "expires_at": "2026-10-25T12:00:00Z"
        },
        {
          "field": "signals",
          "source_id": "fixture_catalog",
          "retrieved_at": "2026-10-24T12:00:00Z",
          "expires_at": "2026-10-25T12:00:00Z"
        }
      ],
      "match_reasons": [
        "TEST fixture category match"
      ],
      "unverified_requirements": []
    },
    {
      "product_ref": "product_fixture_0002",
      "identity": {
        "canonical_id": "fixture_catalog.fixture-sku-002",
        "manufacturer": null,
        "model": null,
        "variant": null,
        "gtin": null,
        "basis": "provider_scoped"
      },
      "title": "TEST fixture neutral pump, item two",
      "description": null,
      "attributes": [
        {
          "name": "TEST fixture wattage",
          "value": "1200 W"
        }
      ],
      "rating": null,
      "review_count": null,
      "reviews": [],
      "thumbnail": null,
      "signals": [
        {
          "key": "compatibility.example",
          "value": "fixture fact"
        }
      ],
      "offers": [
        {
          "offer_ref": "offer_fixture_fixture-sku-002",
          "merchant_id": "fixture_market",
          "native_id": "fixture-sku-002",
          "price": 120,
          "currency": "USD",
          "available": true,
          "sponsored": false,
          "signals": [],
          "source": {
            "source_id": "fixture_catalog",
            "retrieved_at": "2026-10-24T12:00:00Z",
            "expires_at": "2026-10-25T12:00:00Z"
          },
          "facts": {
            "title": "TEST fixture neutral pump, item two",
            "description": null,
            "attributes": [
              {
                "name": "TEST fixture wattage",
                "value": "1200 W"
              }
            ],
            "rating": null,
            "review_count": null,
            "reviews": [],
            "thumbnail": null
          }
        }
      ],
      "retrieved_at": "2026-10-24T12:00:00Z",
      "expires_at": "2026-10-25T12:00:00Z",
      "freshness": [
        {
          "field": "identity",
          "source_id": "fixture_catalog",
          "retrieved_at": "2026-10-24T12:00:00Z",
          "expires_at": "2026-10-25T12:00:00Z"
        },
        {
          "field": "title",
          "source_id": "fixture_catalog",
          "retrieved_at": "2026-10-24T12:00:00Z",
          "expires_at": "2026-10-25T12:00:00Z"
        },
        {
          "field": "attributes",
          "source_id": "fixture_catalog",
          "retrieved_at": "2026-10-24T12:00:00Z",
          "expires_at": "2026-10-25T12:00:00Z"
        },
        {
          "field": "signals",
          "source_id": "fixture_catalog",
          "retrieved_at": "2026-10-24T12:00:00Z",
          "expires_at": "2026-10-25T12:00:00Z"
        }
      ],
      "match_reasons": [
        "TEST fixture category match"
      ],
      "unverified_requirements": []
    }
  ],
  "next_cursor": null,
  "search_batches": [
    {
      "search_batch_id": "batch_fixture_0001",
      "query_labels": [
        "TEST fixture neutral pump, item one",
        "TEST fixture neutral pump"
      ],
      "product_refs": [
        "product_fixture_0001",
        "product_fixture_0002"
      ],
      "expires_at": "2026-10-25T12:00:00Z",
      "query_matches": [
        {
          "query": {
            "query_id": "query_fixture_strict_0001",
            "query": "TEST fixture neutral pump, item one",
            "country": "US",
            "currency": "USD",
            "merchant_filter": [],
            "rating_comparison": "gte",
            "sort": "relevance",
            "exclude_sponsored": true,
            "unknown_sponsorship": "include_flagged",
            "required_features": [],
            "preferred_features": [],
            "excluded_terms": [],
            "constraints": [],
            "pages": 1,
            "max_results": 20
          },
          "matches": [
            {
              "product_ref": "product_fixture_0001",
              "offer_refs": [
                "offer_fixture_fixture-sku-001"
              ]
            }
          ],
          "evidence_current": true
        },
        {
          "query": {
            "query_id": "query_fixture_0001",
            "query": "TEST fixture neutral pump",
            "country": "US",
            "currency": "USD",
            "merchant_filter": [],
            "rating_comparison": "gte",
            "sort": "relevance",
            "exclude_sponsored": true,
            "unknown_sponsorship": "include_flagged",
            "required_features": [],
            "preferred_features": [],
            "excluded_terms": [],
            "constraints": [],
            "pages": 1,
            "max_results": 20
          },
          "matches": [
            {
              "product_ref": "product_fixture_0001",
              "offer_refs": [
                "offer_fixture_fixture-sku-001"
              ]
            },
            {
              "product_ref": "product_fixture_0002",
              "offer_refs": [
                "offer_fixture_fixture-sku-002"
              ]
            }
          ],
          "evidence_current": true
        }
      ]
    }
  ],
  "publications": []
}
```

## Output JSON Schema

Open the complete [get_list_state output schema](get_list_state.output.schema.json) when decoding a response.
