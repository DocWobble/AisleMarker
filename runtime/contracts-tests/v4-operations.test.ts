import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  CONTRACT_VERSION, accounting, localAccounting, product, publication, text, workspace,
} from '../src/contracts/v4/common.ts';
import {
  constraint, contracts, coverage, editInput, editOutput, openWorkspaceInput, openWorkspaceOutput,
  publishInput, publishOutput, query, queryOutcome, searchInput, searchOutput, selection,
  sourceOutcome, stateInput, stateOutput, type ToolName,
} from '../src/contracts/v4/operations.ts';

const retrieved = '2026-01-01T00:00:00Z';
const halfDay = '2026-01-01T12:00:00Z';
const expires = '2026-01-02T00:00:00Z';
const workspaceId = 'workspace_test_01';
const requestId = 'request_test_0001';
const batchId = 'batch_test_00001';
const queryId = 'query_test_0001';
const queryId2 = 'query_test_0002';
const productRef = 'product_test_001';
const productRef2 = 'product_test_002';
const offerRef = 'offer_test_0001';
const faultValue = { code: 'provider_unavailable', message: 'TEST provider unavailable', retry: 'new_request_after_review' };
const localLedger = {
  reserved_calls: 0, dispatched_calls: 0, confirmed_consumed_calls: 0, possibly_consumed_calls: 0,
  confirmed_free_calls: 0, cache_hits: 0, coalesced_calls: 0,
  quota_remaining: { workspace_remaining: 5, global_remaining: 50, resets_at: expires },
};
const ledger = {
  ...localLedger, reserved_calls: 1, dispatched_calls: 1, possibly_consumed_calls: 1,
};
const header = { contract_version: CONTRACT_VERSION, request_id: requestId, data_mode: 'fixture', accounting: ledger };
const localHeader = { ...header, accounting: localLedger };
const workspaceValue = {
  workspace_id: workspaceId, created_at: retrieved, expires_at: expires, draft_version: 1,
  draft_product_refs: [productRef], label: null, latest_search_batch_id: batchId,
  active_list_id: null, replacement_warning: null,
};
const productValue = {
  product_ref: productRef,
  identity: { canonical_id: 'provider.model-1', manufacturer: null, model: null, variant: null, gtin: null, basis: 'provider_scoped' },
  title: 'TEST neutral item', description: null, attributes: [], rating: null, review_count: null,
  reviews: [], thumbnail: null, signals: [],
  offers: [{ offer_ref: offerRef, merchant_id: 'market_eu', native_id: 'listing 42', price: 12.5,
    currency: 'EUR', available: true, sponsored: false, signals: [],
    source: { source_id: 'provider_eu', retrieved_at: retrieved, expires_at: expires },
    facts: { title: 'TEST neutral item', description: null, attributes: [], rating: null,
      review_count: null, reviews: [], thumbnail: null } }],
  retrieved_at: retrieved, expires_at: expires,
  freshness: [
    { field: 'identity', source_id: 'provider_eu', retrieved_at: retrieved, expires_at: expires },
    { field: 'title', source_id: 'provider_eu', retrieved_at: retrieved, expires_at: expires },
  ],
  match_reasons: [], unverified_requirements: [],
};
const earlyProductValue = {
  ...productValue, product_ref: productRef2, expires_at: halfDay,
  offers: productValue.offers.map(offer => ({ ...offer, offer_ref: 'offer_test_0002', native_id: 'listing 43',
    source: { ...offer.source, expires_at: halfDay } })),
  freshness: productValue.freshness.map(field => ({ ...field, expires_at: halfDay })),
};
const publicationValue = {
  list_id: 'list_test_0001', revision: 1, results_url: 'https://aislemarker.xyz/list/list_test_0001',
  label: 'TEST neutral list', item_count: 1, published_at: retrieved,
  source_expires_at: expires, expires_at: expires, replaced_existing: false,
  affiliate_status: 'unmonetized',
  preview: [{ product_ref: productRef, title: productValue.title, thumbnail: null }], preview_truncated: false,
};
const queryValue = {
  query_id: queryId, query: 'neutral pump', country: 'US', currency: 'USD', merchant_filter: [],
  rating_comparison: 'gte', sort: 'relevance', exclude_sponsored: true,
  unknown_sponsorship: 'include_flagged', required_features: [], preferred_features: [], excluded_terms: [],
  constraints: [], pages: 1, max_results: 20,
};
const inputBase = { contract_version: CONTRACT_VERSION, workspace_id: workspaceId, client_request_id: requestId };
const searchInputValue = {
  ...inputBase, expected_draft_version: 1, queries: [queryValue], max_upstream_calls: 1, draft_mode: 'replace',
};
const coverageValue = {
  criterion: 'new.constraint', enforcement: 'unsupported', unknown_count: 1,
  excluded_count: 0, note: 'TEST unsupported constraint',
};
const successSource = (pagesCompleted = 1, exhausted = false) => ({
  source_id: 'provider_new', merchant_ids: ['market_new'], status: 'success',
  pages_completed: pagesCompleted, exhausted, coverage: [coverageValue], error: null,
});
const partialSource = {
  source_id: 'provider_partial', merchant_ids: ['market_new'], status: 'partial',
  pages_completed: 1, exhausted: false, coverage: [coverageValue], error: faultValue,
};
const failedSource = {
  source_id: 'provider_failed', merchant_ids: ['market_new'], status: 'error',
  pages_completed: 0, exhausted: false, coverage: [], error: faultValue,
};
const notDispatchedSource = {
  source_id: 'provider_skipped', merchant_ids: [], status: 'not_dispatched',
  pages_completed: 0, exhausted: false, coverage: [], error: faultValue,
};
const successOutcome = (sources = [successSource(1, false)]) => ({
  query_id: queryId, status: 'success', product_refs: [productRef], pages_requested: 1,
  matches: [{ product_ref: productRef, offer_refs: [offerRef] }],
  pages_completed: Math.max(...sources.map(source => source.pages_completed)), sources, error: null,
});
const partialOutcome = {
  query_id: queryId, status: 'partial', product_refs: [productRef], pages_requested: 2,
  matches: [{ product_ref: productRef, offer_refs: [offerRef] }],
  pages_completed: 1, sources: [partialSource, notDispatchedSource], error: faultValue,
};
const errorOutcome = {
  query_id: queryId, status: 'error', product_refs: [], pages_requested: 2,
  matches: [], pages_completed: 0, sources: [failedSource, notDispatchedSource], error: faultValue,
};
const noSourceErrorOutcome = { ...errorOutcome, sources: [] };
const searchSuccessOutput = {
  ...header, status: 'success', workspace: workspaceValue, search_batch_id: batchId,
  results: [successOutcome()], products: [productValue], expires_at: expires,
};
const searchPartialOutput = {
  ...header, status: 'partial', workspace: workspaceValue, search_batch_id: batchId,
  results: [partialOutcome], products: [productValue], expires_at: expires,
};
const searchErrorOutput = {
  ...header, status: 'error', workspace: workspaceValue, search_batch_id: null,
  results: [errorOutcome], products: [], expires_at: null,
};

function jsonRules(schema: unknown): string[] {
  if (Array.isArray(schema)) return schema.flatMap(jsonRules);
  if (typeof schema !== 'object' || schema === null) return [];
  const object = schema as Record<string, unknown>;
  const rules = object['x-aislemarker-runtime-rules'];
  return [
    ...(Array.isArray(rules) ? rules.filter((item): item is string => typeof item === 'string') : []),
    ...Object.values(object).flatMap(jsonRules),
  ];
}

describe('provider-neutral v4 operation inputs', () => {
  it('exports exactly the five v4 operations and no v3 detail operation', () => {
    expect(Object.keys(contracts).sort()).toEqual([
      'edit_list', 'get_list_state', 'open_workspace', 'publish_list', 'search_products',
    ]);
  });

  it('accepts arbitrary provider, merchant, currency, country, and constraint identifiers without ASINs', () => {
    const parsed = query.parse({ ...queryValue, country: 'DE', currency: 'EUR', merchant_filter: ['market.new:1'],
      constraints: [{ key: 'power.draw', operator: 'lte', value: 500, required: true }] });
    expect(parsed).toMatchObject({ country: 'DE', currency: 'EUR', merchant_filter: ['market.new:1'] });
    expect(parsed.constraints[0].key).toBe('power.draw');
  });

  it('applies query defaults and accepts cache-only searches with required draft version', () => {
    const parsed = query.parse({ query_id: queryId, query: 'fan', merchant_filter: undefined });
    expect(parsed).toMatchObject({ country: 'US', currency: 'USD', merchant_filter: [], pages: 1,
      max_results: 20, rating_comparison: 'gte', sort: 'relevance', exclude_sponsored: true,
      unknown_sponsorship: 'include_flagged', required_features: [], preferred_features: [],
      excluded_terms: [], constraints: [] });
    expect(parsed.constraints).toEqual([]);
    expect(constraint.parse({ key: 'watts', operator: 'lte', value: 200 }).required).toBe(true);
    expect(searchInput.parse({ ...searchInputValue, max_upstream_calls: 0 }).max_upstream_calls).toBe(0);
    expect(searchInput.safeParse({ ...searchInputValue, expected_draft_version: undefined }).success).toBe(false);
  });

  it('rejects bad versions, unknown/provider-native arguments, and strict-object extras', () => {
    expect(searchInput.safeParse({ ...searchInputValue, contract_version: '3.0.0' }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, provider_id: 'provider_new' }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, asin: 'B000000001' }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, api_key: 'never-accepted' }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, raw_provider_parameters: { keyword: 'pump' } }).success).toBe(false);
  });

  it('enforces constraint, merchant, feature, query, and batch bounds', () => {
    const duplicatePair = [{ key: 'power.draw', operator: 'lte', value: 500, required: true },
      { key: 'power.draw', operator: 'lte', value: 600, required: false }];
    expect(query.safeParse({ ...queryValue, constraints: duplicatePair }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, constraints: [duplicatePair[0], { ...duplicatePair[1], operator: 'gte' }] }).success).toBe(true);
    expect(query.safeParse({ ...queryValue, constraints: Array.from({ length: 21 }, (_, n) => ({ key: `k.${n}`, operator: 'eq', value: n, required: true })) }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, merchant_filter: Array.from({ length: 9 }, (_, n) => `market.${n}`) }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, merchant_filter: ['market.new', 'market.new'] }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, required_features: Array(13).fill('feature') }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, preferred_features: Array(13).fill('feature') }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, excluded_terms: Array(13).fill('term') }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, pages: 4 }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, max_results: 101 }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, query: 'x' }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, budget_min: 100001 }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, budget_max: 0 }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, budget_min: 20, budget_max: 10 }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, min_rating: 5.1 }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, min_rating: -0.1 }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, min_review_count: -1 }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, delivery_zip: '1234' }).success).toBe(false);
    expect(searchInput.safeParse({ ...searchInputValue, queries: [] }).success).toBe(false);
    expect(searchInput.safeParse({ ...searchInputValue, queries: Array(6).fill(queryValue).map((q, n) => ({ ...q, query_id: `query_test_000${n}` })) }).success).toBe(false);
    expect(searchInput.safeParse({ ...searchInputValue, queries: [queryValue, { ...queryValue, query_id: queryId2 }] }).success).toBe(true);
    expect(searchInput.safeParse({ ...searchInputValue, queries: [queryValue, { ...queryValue, query_id: queryId2, max_results: 81 }] }).success).toBe(false);
    expect(searchInput.safeParse({ ...searchInputValue, max_upstream_calls: 11 }).success).toBe(false);
    expect(searchInput.safeParse({ ...searchInputValue, max_upstream_calls: -1 }).success).toBe(false);
    expect(searchInput.safeParse({ ...searchInputValue, draft_mode: 'unknown' }).success).toBe(false);
  });

  it('allows delivery ZIP only for US and never creates a ZIP implicitly', () => {
    expect(query.parse({ query_id: queryId, query: 'fan' }).delivery_zip).toBeUndefined();
    expect(query.safeParse({ ...queryValue, delivery_zip: '12345' }).success).toBe(true);
    expect(query.safeParse({ ...queryValue, country: 'DE', delivery_zip: '12345' }).success).toBe(false);
    expect(query.safeParse({ ...queryValue, country: 'DE' }).success).toBe(true);
  });

  it('preserves create/rotate selector semantics and strict selection unions', () => {
    expect(openWorkspaceInput.safeParse({ contract_version: CONTRACT_VERSION, client_request_id: requestId, action: 'create' }).success).toBe(true);
    expect(openWorkspaceInput.safeParse({ ...inputBase, action: 'create', workspace_id: workspaceId }).success).toBe(false);
    expect(openWorkspaceInput.safeParse({ contract_version: CONTRACT_VERSION, client_request_id: requestId,
      action: 'rotate_capability' }).success).toBe(false);
    expect(openWorkspaceInput.safeParse({ ...inputBase, action: 'rotate_capability' }).success).toBe(true);
    expect(selection.safeParse({ kind: 'draft' }).success).toBe(true);
    expect(selection.safeParse({ kind: 'products', product_refs: [productRef] }).success).toBe(true);
    expect(selection.safeParse({ kind: 'products', product_refs: [productRef, productRef] }).success).toBe(false);
    expect(selection.safeParse({ kind: 'products', product_refs: Array.from({ length: 101 }, (_, n) => `product_${String(n).padStart(8, '0')}`) }).success).toBe(false);
    expect(selection.safeParse({ kind: 'batches', search_batch_ids: [batchId] }).success).toBe(true);
    expect(selection.safeParse({ kind: 'batches', search_batch_ids: [] }).success).toBe(false);
    expect(selection.safeParse({ kind: 'batches', search_batch_ids: Array.from({ length: 101 }, (_, n) => `batch_${String(n).padStart(8, '0')}`) }).success).toBe(false);
    expect(selection.safeParse({ kind: 'products', product_refs: [productRef], extra: true }).success).toBe(false);
  });
});

describe('provider-neutral v4 outcomes and results', () => {
  it('validates coverage and source outcome error/status relationships', () => {
    expect(coverage.parse(coverageValue).criterion).toBe('new.constraint');
    expect(coverage.safeParse({ ...coverageValue, credential: 'secret' }).success).toBe(false);
    expect(coverage.safeParse({ ...coverageValue, unknown_count: -1 }).success).toBe(false);
    expect(coverage.safeParse({ ...coverageValue, note: 'N'.repeat(501) }).success).toBe(false);
    expect(sourceOutcome.safeParse(successSource()).success).toBe(true);
    expect(sourceOutcome.safeParse({ ...successSource(), error: faultValue }).success).toBe(false);
    expect(sourceOutcome.safeParse({ ...partialSource, error: null }).success).toBe(false);
    expect(sourceOutcome.safeParse({ ...successSource(0), exhausted: true }).success).toBe(false);
    expect(sourceOutcome.safeParse({ ...partialSource, pages_completed: 0 }).success).toBe(false);
    expect(sourceOutcome.safeParse({ ...failedSource, pages_completed: 1 }).success).toBe(false);
    expect(sourceOutcome.safeParse({ ...notDispatchedSource, pages_completed: 1 }).success).toBe(false);
    expect(sourceOutcome.safeParse({ ...successSource(), merchant_ids: Array.from({ length: 9 }, (_, n) => `market.${n}`) }).success).toBe(false);
    expect(sourceOutcome.safeParse({ ...successSource(), merchant_ids: ['market.new', 'market.new'] }).success).toBe(false);
    expect(sourceOutcome.safeParse({ ...successSource(), pages_completed: 4 }).success).toBe(false);
    expect(sourceOutcome.safeParse({ ...successSource(), pages_completed: 0 }).success).toBe(false);
    expect(sourceOutcome.safeParse({ ...successSource(), coverage: Array(31).fill(coverageValue) }).success).toBe(false);
    expect(sourceOutcome.safeParse({ ...successSource(), request: { api_key: 'never' } }).success).toBe(false);
  });

  it('validates query outcome success, partial, error, empty source, and partial-page retention semantics', () => {
    expect(queryOutcome.safeParse(successOutcome()).success).toBe(true);
    expect(queryOutcome.safeParse({ ...successOutcome(), product_refs: [], matches: [] }).success).toBe(true); // empty matches are success
    expect(queryOutcome.safeParse(partialOutcome).success).toBe(true); // page one retained; page two failed
    expect(queryOutcome.safeParse(errorOutcome).success).toBe(true);
    expect(queryOutcome.safeParse(noSourceErrorOutcome).success).toBe(true); // no eligible/configured provider
    expect(queryOutcome.safeParse({ ...successOutcome(), error: faultValue }).success).toBe(false);
    expect(queryOutcome.safeParse({ ...partialOutcome, error: null }).success).toBe(false);
    expect(queryOutcome.safeParse({ ...errorOutcome, product_refs: [productRef], matches: [{ product_ref: productRef, offer_refs: [offerRef] }] }).success).toBe(false);
    expect(queryOutcome.safeParse({ ...errorOutcome, pages_completed: 1 }).success).toBe(false);
    expect(queryOutcome.safeParse({ ...successOutcome([successSource(1, true)]), pages_requested: 2, pages_completed: 0 }).success).toBe(false);
    expect(queryOutcome.safeParse({ ...successOutcome([successSource(1, false)]), pages_requested: 2 }).success).toBe(false);
    expect(queryOutcome.safeParse({ ...successOutcome([successSource(1, true), successSource(2, false)]), pages_requested: 2, pages_completed: 1 }).success).toBe(false);
    expect(queryOutcome.safeParse({ ...errorOutcome, sources: [failedSource, { ...failedSource, source_id: failedSource.source_id }] }).success).toBe(false);
    expect(queryOutcome.safeParse({ ...errorOutcome, sources: Array(9).fill(failedSource).map((s, n) => ({ ...s, source_id: `provider_${n}` })) }).success).toBe(false);
    const refsOverLimit = Array.from({ length: 101 }, (_, index) => `product_test_${String(index).padStart(3, '0')}`);
    expect(queryOutcome.safeParse({ ...successOutcome(), product_refs: refsOverLimit,
      matches: refsOverLimit.map(product_ref => ({ product_ref, offer_refs: [offerRef] })) }).success).toBe(false);
    expect(queryOutcome.safeParse({ ...successOutcome(), sources: Array(9).fill(successSource()) }).success).toBe(false);
    expect(queryOutcome.safeParse({ ...successOutcome(), pages_requested: 0 }).success).toBe(false);
    expect(queryOutcome.safeParse({ ...successOutcome(), pages_completed: 4 }).success).toBe(false);
  });

  it('preserves mixed query outcomes and structured all-source batch errors', () => {
    const mixed = { ...searchPartialOutput, results: [successOutcome(), { ...errorOutcome, query_id: queryId2 }],
      products: [productValue], expires_at: expires };
    expect(searchOutput.safeParse(mixed).success).toBe(true);
    expect(searchOutput.safeParse(searchErrorOutput).success).toBe(true);
    expect(searchOutput.safeParse({ ...searchErrorOutput, results: [noSourceErrorOutcome] }).success).toBe(true);
    expect(searchOutput.safeParse({ ...searchErrorOutput, products: [productValue] }).success).toBe(false);
    expect(searchOutput.safeParse({ ...searchErrorOutput, expires_at: expires }).success).toBe(false);
    expect(searchOutput.safeParse({ ...searchSuccessOutput, search_batch_id: null }).success).toBe(false);
    expect(searchOutput.safeParse({ ...searchSuccessOutput, expires_at: halfDay }).success).toBe(false);
    expect(searchOutput.safeParse({ ...searchSuccessOutput, products: [], expires_at: expires }).success).toBe(false);
    expect(searchOutput.safeParse({ ...searchSuccessOutput, results: Array(6).fill(successOutcome()).map((outcome, n) => ({ ...outcome, query_id: `query_test_${String(n).padStart(4, '0')}` })) }).success).toBe(false);
    expect(searchOutput.safeParse({ ...searchSuccessOutput, products: Array(101).fill(productValue) }).success).toBe(false);
    expect(searchOutput.safeParse({ ...searchPartialOutput, search_batch_id: null }).success).toBe(false);
    expect(searchOutput.safeParse({ ...header, status: 'error', error: faultValue }).success).toBe(true); // request-level error
    const earliest = { ...searchSuccessOutput, products: [productValue, earlyProductValue], expires_at: halfDay };
    expect(searchOutput.safeParse(earliest).success).toBe(true);
    expect(searchOutput.safeParse({ ...earliest, expires_at: expires }).success).toBe(false);
  });

  it('keeps state and edit schemas neutral and permits an empty edit to clear membership', () => {
    expect(stateInput.parse({ contract_version: CONTRACT_VERSION }).page_size).toBe(30);
    expect(stateInput.safeParse({ contract_version: CONTRACT_VERSION, page_size: 0 }).success).toBe(false);
    expect(stateInput.safeParse({ contract_version: CONTRACT_VERSION, page_size: 31 }).success).toBe(false);
    expect(stateOutput.safeParse({ ...localHeader, status: 'success', workspace: workspaceValue,
      products: [productValue], next_cursor: null, search_batches: [], publications: [publicationValue] }).success).toBe(true);
    expect(editInput.safeParse({ ...inputBase, expected_draft_version: 1, product_refs: [] }).success).toBe(true);
    expect(editInput.safeParse({ ...inputBase, expected_draft_version: 1, product_refs: [productRef, productRef] }).success).toBe(false);
    expect(editInput.safeParse({ ...inputBase, product_refs: [] }).success).toBe(false);
    expect(editOutput.safeParse({ ...localHeader, status: 'success', workspace: workspaceValue }).success).toBe(true);
  });

  it('makes publication explicit and removes obsolete list/revision/create_new inputs', () => {
    expect(publishInput.parse({ ...inputBase, expected_draft_version: 1 }).selection).toEqual({ kind: 'draft' });
    expect(publishInput.parse({ ...inputBase, expected_draft_version: 1 }).affiliate_mode).toBe('allow_unmonetized');
    expect(publishInput.safeParse({ ...inputBase, expected_draft_version: 1, list_id: 'list_test_0001' }).success).toBe(false);
    expect(publishInput.safeParse({ ...inputBase, expected_draft_version: 1, expected_revision: 1 }).success).toBe(false);
    expect(publishInput.safeParse({ ...inputBase, expected_draft_version: 1, create_new: true }).success).toBe(false);
    expect(publishOutput.safeParse({ ...localHeader, status: 'success', workspace: workspaceValue,
      publication: publicationValue }).success).toBe(true);
  });

  it('exports standard JSON Schema uniqueness and conditional constraints', () => {
    const querySchema = z.toJSONSchema(query, { io: 'input' }) as Record<string, any>;
    const sourceSchema = z.toJSONSchema(sourceOutcome) as Record<string, any>;
    const queryOutcomeSchema = z.toJSONSchema(queryOutcome) as Record<string, any>;
    const selectionSchema = z.toJSONSchema(selection) as Record<string, any>;
    const openSchema = z.toJSONSchema(openWorkspaceInput, { io: 'input' }) as Record<string, any>;
    const searchSchema = z.toJSONSchema(searchOutput) as Record<string, any>;
    const editSchema = z.toJSONSchema(editInput, { io: 'input' }) as Record<string, any>;

    expect(querySchema.properties.merchant_filter.uniqueItems).toBe(true);
    expect(sourceSchema.oneOf?.every((branch: any) => branch.properties.merchant_ids.uniqueItems)).toBe(true);
    expect(queryOutcomeSchema.oneOf?.flatMap((branch: any) => branch.properties.product_refs.uniqueItems ? [true] : [])).toHaveLength(3);
    expect(selectionSchema.oneOf?.find((branch: any) => branch.properties.kind.const === 'products')
      .properties.product_refs.uniqueItems).toBe(true);
    expect(editSchema.properties.product_refs.uniqueItems).toBe(true);

    expect(querySchema.allOf).toEqual(expect.arrayContaining([
      expect.objectContaining({ if: expect.any(Object), then: expect.any(Object) }),
    ]));
    expect(sourceSchema.oneOf).toHaveLength(4);
    expect(openSchema.oneOf).toHaveLength(2);
    expect(queryOutcomeSchema.allOf).toEqual(expect.arrayContaining([
      expect.objectContaining({ if: expect.any(Object), then: expect.any(Object) }),
    ]));
    expect(searchSchema.anyOf?.[0].allOf).toEqual(expect.arrayContaining([
      expect.objectContaining({ if: expect.any(Object), then: expect.any(Object) }),
    ]));
  });

  it('exports JSON Schema, runtime-only rule metadata, and valid/error outputs for all five operations', () => {
    const ruleCases: Array<[unknown, string, unknown]> = [
      [constraint, 'v4.constraint.unique-key-operator-pairs', [{ key: 'x', operator: 'eq', value: 1, required: true }, { key: 'x', operator: 'eq', value: 2, required: false }]],
      [query, 'v4.query.budget-zip-and-constraints', { ...queryValue, country: 'DE', delivery_zip: '12345' }],
      [searchInput, 'v4.search-input.unique-query-ids-and-total-results', { ...searchInputValue, queries: [queryValue, queryValue] }],
      [openWorkspaceInput, 'v4.open-workspace.action-selector', { ...inputBase, action: 'create', workspace_id: workspaceId }],
      [selection, 'v4.selection.unique-product-refs', { kind: 'products', product_refs: [productRef, productRef] }],
      [sourceOutcome, 'v4.source-outcome.error-status-and-bounds', { ...successSource(), error: faultValue }],
      [queryOutcome, 'v4.query-outcome.status-source-truth', { ...noSourceErrorOutcome,
        product_refs: [productRef], matches: [{ product_ref: productRef, offer_refs: [offerRef] }] }],
      [searchOutput, 'v4.search-output.products-expiry-and-batch-status', { ...searchErrorOutput, expires_at: expires }],
      [editInput, 'v4.edit.unique-product-refs', { ...inputBase, expected_draft_version: 1, product_refs: [productRef, productRef] }],
    ];
    for (const [schema, rule, invalid] of ruleCases) {
      expect(jsonRules(z.toJSONSchema(schema as z.ZodType))).toContain(rule);
      expect((schema as z.ZodType).safeParse(invalid).success).toBe(false);
    }
    expect(jsonRules(z.toJSONSchema(sourceOutcome))).toContain('v4.source-outcome.unique-merchant-ids');
    expect(jsonRules(z.toJSONSchema(queryOutcome))).toContain('v4.query-outcome.unique-product-refs');
    const schemas = [constraint, query, selection, coverage, sourceOutcome, queryOutcome,
      openWorkspaceInput, openWorkspaceOutput, searchInput, searchOutput, stateInput, stateOutput,
      editInput, editOutput, publishInput, publishOutput];
    for (const schema of schemas) expect(z.toJSONSchema(schema)).toBeTruthy();
    for (const schemaSet of Object.values(contracts)) {
      expect(z.toJSONSchema(schemaSet.input)).toBeTruthy();
      expect(z.toJSONSchema(schemaSet.output)).toBeTruthy();
    }

    const outputByName: Record<ToolName, unknown> = {
      open_workspace: { ...localHeader, status: 'success', workspace: workspaceValue, access_delivery: 'private_meta' },
      search_products: searchSuccessOutput,
      get_list_state: { ...localHeader, status: 'success', workspace: workspaceValue, products: [productValue], next_cursor: null, search_batches: [], publications: [] },
      edit_list: { ...localHeader, status: 'success', workspace: workspaceValue },
      publish_list: { ...localHeader, status: 'success', workspace: workspaceValue, publication: publicationValue },
    };
    const errorOutput = { ...localHeader, status: 'error', error: faultValue };
    for (const name of Object.keys(contracts) as ToolName[]) {
      const output = contracts[name].output;
      expect(output.safeParse(outputByName[name]).success).toBe(true);
      expect(output.safeParse(errorOutput).success).toBe(true);
    }
    expect(JSON.stringify(Object.values(outputByName))).not.toMatch(/purchase_url|destination_url|merchant_url/);
    expect(text(500).safeParse('TEST safe output').success).toBe(true);
    expect(accounting.safeParse(ledger).success).toBe(true);
    expect(localAccounting.safeParse(localLedger).success).toBe(true);
    expect(product.safeParse(productValue).success).toBe(true);
    expect(publication.safeParse(publicationValue).success).toBe(true);
    expect(workspace.safeParse(workspaceValue).success).toBe(true);
  });
});
