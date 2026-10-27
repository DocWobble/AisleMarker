# `search_products`

Runs one to five explicit searches in a single request. max_upstream_calls is required and sets one shared ceiling of 0 to 10 attempts across every source and page. Each query defaults to 20 results; combined maximum of 100 results. Each query outcome maps matching products to the specific qualifying offer references; use those offers facts for merchant-specific evidence. Country defaults to US; delivery ZIP is optional and only applies to US delivery-sensitive searches. draft_mode defaults to replace and can append or keep the draft.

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
          "country": {
            "default": "US",
            "type": "string",
            "pattern": "^[A-Z]{2}$"
          },
          "currency": {
            "default": "USD",
            "type": "string",
            "pattern": "^[A-Z]{3}$"
          },
          "merchant_filter": {
            "default": [],
            "x-aislemarker-runtime-rules": [
              "v4.query.unique-merchant-filter"
            ],
            "description": "Runtime Zod requires distinct merchant keys in each query merchant_filter.",
            "maxItems": 8,
            "type": "array",
            "items": {
              "type": "string",
              "pattern": "^[a-z][a-z0-9_.:-]{0,79}$"
            },
            "uniqueItems": true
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
          "delivery_zip": {
            "type": "string",
            "pattern": "^\\d{5}$"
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
            }
          },
          "constraints": {
            "default": [],
            "maxItems": 20,
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "key": {
                  "type": "string",
                  "pattern": "^[a-z][a-z0-9_.:-]{0,79}$"
                },
                "operator": {
                  "type": "string",
                  "enum": [
                    "eq",
                    "gte",
                    "gt",
                    "lte",
                    "lt",
                    "contains"
                  ]
                },
                "value": {
                  "anyOf": [
                    {
                      "type": "boolean"
                    },
                    {
                      "type": "number"
                    },
                    {
                      "type": "string",
                      "minLength": 1,
                      "maxLength": 200,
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
                    }
                  ]
                },
                "required": {
                  "default": true,
                  "type": "boolean"
                }
              },
              "required": [
                "key",
                "operator",
                "value"
              ],
              "additionalProperties": false,
              "x-aislemarker-runtime-rules": [
                "v4.constraint.unique-key-operator-pairs"
              ],
              "description": "When multiple constraints occur in one query, Runtime Zod requires each (key, operator) pair to be unique."
            },
            "x-aislemarker-runtime-rules": [
              "v4.constraint.unique-key-operator-pairs"
            ],
            "description": "Runtime Zod requires unique (key, operator) pairs within each query constraints array."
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
        "additionalProperties": false,
        "allOf": [
          {
            "if": {
              "properties": {
                "country": {
                  "not": {
                    "const": "US"
                  }
                }
              },
              "required": [
                "country"
              ]
            },
            "then": {
              "not": {
                "required": [
                  "delivery_zip"
                ]
              }
            }
          }
        ],
        "x-aislemarker-runtime-rules": [
          "v4.query.budget-zip-and-constraints",
          "v4.query.unique-merchant-filter"
        ],
        "description": "Runtime Zod requires budget_min <= budget_max when both are present, delivery_zip only with country US, unique merchant_filter keys, and unique constraint (key, operator) pairs."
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
  "additionalProperties": false,
  "x-aislemarker-runtime-rules": [
    "v4.search-input.unique-query-ids-and-total-results"
  ],
  "description": "Runtime Zod requires distinct query_id values and the sum of all query max_results values <= 100."
}
```

## Validated synthetic example input

TEST FIXTURES — all examples are synthetic illustrations only. They represent no actual provider calls or products, contain no usable merchant links, and show no host acceptance or production behavior.

```json
{
  "contract_version": "4.0.0",
  "workspace_id": "workspace_fixture_0001",
  "client_request_id": "request_fixture_search_0001",
  "expected_draft_version": 0,
  "queries": [
    {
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
    {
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
    }
  ],
  "max_upstream_calls": 1,
  "draft_mode": "replace"
}
```

## Validated synthetic example output

This is the first successful source example for this tool and passes v4 `validateExchange`.

```json
{
  "contract_version": "4.0.0",
  "request_id": "request_fixture_search_0001",
  "data_mode": "fixture",
  "accounting": {
    "reserved_calls": 1,
    "dispatched_calls": 1,
    "confirmed_consumed_calls": 1,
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
  "search_batch_id": "batch_fixture_0001",
  "results": [
    {
      "query_id": "query_fixture_strict_0001",
      "product_refs": [
        "product_fixture_0001"
      ],
      "matches": [
        {
          "product_ref": "product_fixture_0001",
          "offer_refs": [
            "offer_fixture_fixture-sku-001"
          ]
        }
      ],
      "pages_requested": 1,
      "pages_completed": 1,
      "sources": [
        {
          "source_id": "fixture_catalog",
          "merchant_ids": [
            "fixture_market"
          ],
          "exhausted": true,
          "coverage": [],
          "status": "success",
          "pages_completed": 1,
          "error": null
        }
      ],
      "error": null,
      "status": "success"
    },
    {
      "query_id": "query_fixture_0001",
      "product_refs": [
        "product_fixture_0001",
        "product_fixture_0002"
      ],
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
      "pages_requested": 1,
      "pages_completed": 1,
      "sources": [
        {
          "source_id": "fixture_catalog",
          "merchant_ids": [
            "fixture_market"
          ],
          "exhausted": true,
          "coverage": [],
          "status": "success",
          "pages_completed": 1,
          "error": null
        }
      ],
      "error": null,
      "status": "success"
    }
  ],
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
  "expires_at": "2026-10-25T12:00:00Z"
}
```

## Output JSON Schema

Open the complete [search_products output schema](search_products.output.schema.json) when decoding a response.
