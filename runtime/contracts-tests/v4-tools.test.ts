import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { errorMessages as legacyErrorMessages } from '../src/contracts/tools.ts';
import { CONTRACT_VERSION, accounting, errorCode } from '../src/contracts/v4/common.ts';
import { contracts, type ToolName } from '../src/contracts/v4/operations.ts';
import {
  descriptions, errorMessages, instructions, makeError, modelResult, parseInput, toolDefinitions,
} from '../src/contracts/v4/tools.ts';

const requestId = 'request_test_0001';
const workspaceId = 'workspace_test_01';
const queryId = 'query_test_0001';
const batchId = 'batch_test_00001';
const productRef = 'product_test_001';
const offerRef = 'offer_test_0001';
const retrieved = '2026-01-01T00:00:00Z';
const expires = '2026-01-02T00:00:00Z';
const fault = { code: 'provider_unavailable', message: 'TEST private transport detail', retry: 'new_request_after_review' };
const localLedger: Accounting = {
  reserved_calls: 0, dispatched_calls: 0, confirmed_consumed_calls: 0, possibly_consumed_calls: 0,
  confirmed_free_calls: 0, cache_hits: 0, coalesced_calls: 0,
  quota_remaining: { workspace_remaining: 5, global_remaining: 50, resets_at: expires },
};
const cachedLedger: Accounting = { ...localLedger, cache_hits: 1 };
const liveLedger: Accounting = { ...localLedger, reserved_calls: 1, dispatched_calls: 1,
  possibly_consumed_calls: 1 };
const localHeader = { contract_version: CONTRACT_VERSION, request_id: requestId, data_mode: 'fixture' as const, accounting: localLedger };
const cachedHeader = { ...localHeader, accounting: cachedLedger };
const inputBase = { contract_version: CONTRACT_VERSION, client_request_id: requestId, workspace_id: workspaceId };
const workspace = {
  workspace_id: workspaceId, created_at: retrieved, expires_at: expires, draft_version: 2,
  draft_product_refs: [productRef], label: 'TEST weekly list', latest_search_batch_id: batchId,
  active_list_id: null, replacement_warning: null,
};
const product = {
  product_ref: productRef,
  identity: { canonical_id: 'provider.model-1', manufacturer: null, model: null, variant: null, gtin: null, basis: 'provider_scoped' },
  title: 'TEST neutral item', description: null, attributes: [], rating: null, review_count: null,
  reviews: [], thumbnail: null, signals: [],
  offers: [{ offer_ref: offerRef, merchant_id: 'market_eu', native_id: 'listing 42', price: 12.5,
    currency: 'EUR', available: false, sponsored: false, signals: [],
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
const publication = {
  list_id: 'list_test_0001', revision: 1, results_url: 'https://aislemarker.xyz/list/list_test_0001',
  label: 'TEST weekly list', item_count: 1, published_at: retrieved, source_expires_at: expires,
  expires_at: expires, replaced_existing: false, affiliate_status: 'unmonetized',
  preview: [{ product_ref: productRef, title: product.title, thumbnail: null }], preview_truncated: false,
};
const query = { query_id: queryId, query: 'neutral pump' };
const successfulQueryOutcome = {
  query_id: queryId, status: 'success', product_refs: [productRef], pages_requested: 1,
  matches: [{ product_ref: productRef, offer_refs: [offerRef] }],
  pages_completed: 1, sources: [{ source_id: 'provider_eu', merchant_ids: ['market_eu'], status: 'success',
    pages_completed: 1, exhausted: false, coverage: [], error: null }], error: null,
};
const errorOutcome = { query_id: queryId, status: 'error', product_refs: [], pages_requested: 1,
  matches: [], pages_completed: 0, sources: [], error: fault };
const searchSuccess = {
  ...cachedHeader, status: 'success', workspace, search_batch_id: batchId,
  results: [successfulQueryOutcome], products: [product], expires_at: expires,
};
const partialSearch = {
  ...searchSuccess, status: 'partial', results: [{ ...successfulQueryOutcome, status: 'partial',
    pages_requested: 2, error: fault, sources: [{ source_id: 'provider_eu', merchant_ids: ['market_eu'],
      status: 'partial', pages_completed: 1, exhausted: false, coverage: [], error: fault }] }],
};
const structuredSearchError = {
  ...localHeader, status: 'error', workspace, search_batch_id: null,
  results: [errorOutcome], products: [], expires_at: null,
};
const genericError = {
  ...localHeader, status: 'error', error: { code: 'provider_unavailable', message: 'TEST supplied override', retry: 'new_request_after_review' },
};
type Accounting = z.infer<typeof accounting>;
const inputs: Record<ToolName, unknown> = {
  open_workspace: { contract_version: CONTRACT_VERSION, client_request_id: requestId, action: 'create' },
  search_products: { ...inputBase, expected_draft_version: 2, queries: [query], max_upstream_calls: 0 },
  get_list_state: { contract_version: CONTRACT_VERSION },
  edit_list: { ...inputBase, expected_draft_version: 2, product_refs: [productRef] },
  publish_list: { ...inputBase, expected_draft_version: 2 },
};
const outputs: Record<ToolName, unknown> = {
  open_workspace: { ...localHeader, status: 'success', workspace, access_delivery: 'session_metadata' },
  search_products: searchSuccess,
  get_list_state: { ...localHeader, status: 'success', workspace, products: [product], next_cursor: null,
    search_batches: [], publications: [publication] },
  edit_list: { ...localHeader, status: 'success', workspace },
  publish_list: { ...localHeader, status: 'success', workspace, publication },
};

function thrownMessage(run: () => unknown): string {
  try { run(); } catch (error) { return error instanceof Error ? error.message : String(error); }
  return 'NO ERROR';
}

function hasRule(schema: unknown, rule: string): boolean {
  if (Array.isArray(schema)) return schema.some(item => hasRule(item, rule));
  if (!schema || typeof schema !== 'object') return false;
  const record = schema as Record<string, unknown>;
  return (Array.isArray(record['x-aislemarker-runtime-rules']) && record['x-aislemarker-runtime-rules'].includes(rule)) ||
    Object.values(record).some(item => hasRule(item, rule));
}

describe('provider-neutral v4 tool definitions', () => {
  it('publishes exactly the five ordered operations with input/output schemas and MCP metadata', () => {
    const definitions = toolDefinitions();
    expect(definitions.map(item => item.name)).toEqual(Object.keys(contracts));
    for (const definition of definitions) {
      const name = definition.name as ToolName;
      expect(definition.description).toBe(descriptions[name]);
      expect(definition.inputSchema).toEqual(z.toJSONSchema(contracts[name].input, { io: 'input' }));
      expect(definition.outputSchema).toEqual({ ...z.toJSONSchema(contracts[name].output, { io: 'output' }), type: 'object' });
      expect(definition.securitySchemes).toEqual([{ type: 'oauth2', scopes: ['aislemarker:workspace'] }]);
      expect(definition.annotations).toEqual({
        readOnlyHint: name === 'get_list_state', destructiveHint: false, idempotentHint: true,
        openWorldHint: name === 'search_products' || name === 'publish_list',
      });
    }
    expect(definitions.every(definition => definition.outputSchema.type === 'object')).toBe(true);
  });

  it('exposes neutral operating instructions with no retailer/provider-specific directions or direct merchant URLs', () => {
    expect(instructions).toContain('search_products');
    expect(instructions).toContain('max_upstream_calls');
    expect(instructions).toContain('get_list_state');
    expect(instructions).toContain('edit_list');
    expect(instructions).toContain('publish_list');
    expect(instructions).toMatch(/shopper approval/i);
    expect(instructions).toMatch(/shopper-supplied/i);
    expect(instructions).toMatch(/never request/i);
    expect(instructions).toMatch(/website-only/i);
    expect(instructions).toMatch(/product summary describes the physical item generally/i);
    expect(instructions).toMatch(/matches mapping to identify qualifying offer references/i);
    expect(instructions).toMatch(/evidence_current=false means the mapping is original dated history, not current eligibility/i);
    expect(instructions).toMatch(/explicit fresh search before asserting stale eligibility/i);
    expect(instructions).toMatch(/one offer does not make other offers or the whole published list SNAP-qualified/i);
    expect(instructions).toMatch(/TEST FIXTURES/i);
    expect(instructions).not.toMatch(/amazon|serpapi|asin|creator(s)? api|affiliate tag/i);
    expect(instructions).not.toMatch(/https?:\/\/|\bwww\.|[a-z0-9-]+\.com\b/i);
  });

  it('describes accurate neutral effects and bounds for each operation', () => {
    expect(Object.keys(descriptions).sort()).toEqual(Object.keys(contracts).sort());
    for (const [name, description] of Object.entries(descriptions)) {
      expect(description.length).toBeGreaterThan(20);
      expect(description).not.toMatch(/amazon|serpapi|asin|https?:\/\/|\bwww\./i);
      expect(description).not.toMatch(/deployed|currently live/i);
      expect(contracts).toHaveProperty(name);
    }
    expect(descriptions.search_products).toMatch(/one to five|1 to 5/i);
    expect(descriptions.search_products).toContain('max_upstream_calls');
    expect(descriptions.search_products).toMatch(/combined maximum of 100/i);
    expect(descriptions.search_products).toMatch(/ZIP is optional/i);
    expect(descriptions.search_products).toMatch(/specific qualifying offer references/i);
    expect(descriptions.get_list_state).toMatch(/cursor|paginated/i);
    expect(descriptions.get_list_state).toMatch(/evidence_current=false/i);
    expect(descriptions.get_list_state).toMatch(/original dated evidence/i);
    expect(descriptions.get_list_state).toMatch(/fresh explicit search/i);
    expect(descriptions.edit_list).toMatch(/zero provider calls/i);
    expect(descriptions.publish_list).toMatch(/zero provider calls/i);
    expect(descriptions.publish_list).toMatch(/no purchase/i);
    expect(descriptions.publish_list).toMatch(/new immutable/i);
    expect(descriptions.publish_list).toMatch(/currently admitted offer facts/i);
    expect(descriptions.publish_list).toMatch(/whole list meets SNAP eligibility/i);
  });

  it('reuses only the closed shared error vocabulary and applies its exact retry mapping', () => {
    expect(errorMessages).toBe(legacyErrorMessages);
    const never = new Set(['invalid_input', 'capability_required', 'capability_invalid', 'capability_expired',
      'admission_denied', 'workspace_not_found', 'workspace_expired', 'unknown_reference', 'source_expired',
      'idempotency_mismatch', 'unsupported_filter', 'affiliate_not_configured', 'empty_selection', 'response_too_large']);
    for (const [code, message] of Object.entries(errorMessages)) {
      const value = makeError(code as keyof typeof errorMessages, requestId, localLedger, 'fixture');
      expect(value.error.message).toBe(message);
      expect(value.error.retry).toBe(never.has(code) ? 'never' :
        code === 'request_in_progress' || code === 'throttled' ? 'same_request_id' : 'new_request_after_review');
      expect(value.data_mode).toBe('fixture');
    }
    expect(() => makeError('internal_error', requestId, { ...localLedger, dispatched_calls: 2 })).toThrow();
    expect(() => (makeError as (...args: unknown[]) => unknown)(
      'provider_unavailable', requestId, localLedger, 'fixture', 'TEST untrusted override')).not.toThrow();
    expect(makeError('provider_unavailable', requestId, liveLedger).data_mode).toBe('live');
    expect(makeError('provider_unavailable', requestId, localLedger, 'fixture').error.message)
      .toBe(errorMessages.provider_unavailable);
  });

  it('parses every operation using its input schema and returns defaults', () => {
    const names = Object.keys(inputs) as ToolName[];
    for (const name of names) expect(parseInput(name, inputs[name])).toEqual(contracts[name].input.parse(inputs[name]));
    expect(parseInput('search_products', inputs.search_products)).toMatchObject({ draft_mode: 'replace' });
    expect(parseInput('search_products', inputs.search_products)).toMatchObject({ queries: [{ country: 'US', currency: 'USD', max_results: 20 }] });
    expect(parseInput('get_list_state', inputs.get_list_state)).toMatchObject({ page_size: 30 });
    expect(parseInput('publish_list', inputs.publish_list)).toMatchObject({ selection: { kind: 'draft' }, affiliate_mode: 'allow_unmonetized' });
  });

  it('closes malformed, unknown, oversized, and unserializable inputs without echoing data', () => {
    const invalid = { ...(inputs.search_products as object), api_key: 'TEST-secret-never-echo' };
    expect(thrownMessage(() => parseInput('search_products', invalid))).toBe('invalid_input');
    expect(thrownMessage(() => parseInput('missing_tool' as ToolName, {}))).toBe('invalid_input');
    expect(thrownMessage(() => parseInput('toString' as ToolName, {}))).toBe('invalid_input');
    expect(thrownMessage(() => parseInput('__proto__' as ToolName, {}))).toBe('invalid_input');
    expect(thrownMessage(() => parseInput('search_products', { ...(inputs.search_products as object), huge: 'x'.repeat(33000) })))
      .toBe('invalid_input');
    expect(thrownMessage(() => parseInput('search_products', { token: 'TEST-secret-never-echo', value: 1n })))
      .toBe('invalid_input');
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(thrownMessage(() => parseInput('search_products', circular))).toBe('invalid_input');
  });

  it('validates and summarizes all five operation outputs, preserving false and zero', () => {
    for (const name of Object.keys(outputs) as ToolName[]) {
      const valid = contracts[name].output.safeParse(outputs[name]);
      if (!valid.success) throw new Error(`${name} fixture failed its schema: ${JSON.stringify(valid.error.issues)}`);
      let result: { structuredContent: unknown; content: [{ type: 'text'; text: string }]; isError: boolean };
      try {
        result = modelResult(name, outputs[name]);
      } catch (error) {
        throw new Error(`${name}: ${error instanceof Error ? error.message : String(error)}`);
      }
      expect(result.structuredContent).toEqual(contracts[name].output.parse(outputs[name]));
      expect(result.content).toHaveLength(1);
      expect(result.content[0].type).toBe('text');
      expect(result.isError).toBe(false);
    }
    const search = modelResult('search_products', searchSuccess);
    expect(search.structuredContent.accounting.dispatched_calls).toBe(0);
    expect(search.structuredContent.accounting.cache_hits).toBe(1);
    expect('products' in search.structuredContent).toBe(true);
    if ('products' in search.structuredContent) {
      expect(search.structuredContent.products[0].offers[0].available).toBe(false);
      expect(search.structuredContent.products[0].offers[0].sponsored).toBe(false);
    }
    expect(search.content[0].text).toContain('products=1');
    expect(search.content[0].text).toContain('query outcomes');
    expect(search.content[0].text).toContain('dispatched_calls=0');
    expect(search.content[0].text).toContain('cache_hits=1');
    expect(search.content[0].text).toContain('earliest product deadline');
    expect(search.content[0].text).toContain('TEST FIXTURES');
    const partial = modelResult('search_products', partialSearch);
    expect(partial.content[0].text).toContain('incomplete source outcomes=1');
    expect(partial.content[0].text).toContain('earliest product deadline');
    expect(modelResult('open_workspace', outputs.open_workspace).content[0].text).toContain('draft_version=2');
    expect(modelResult('get_list_state', outputs.get_list_state).content[0].text).toContain('products=1');
    expect(modelResult('edit_list', outputs.edit_list).content[0].text).toContain('draft_version=2');
    const published = modelResult('publish_list', outputs.publish_list);
    expect(published.content[0].text).toContain(publication.label);
    expect(published.content[0].text).toContain(publication.results_url);
    expect(published.content[0].text).not.toContain('listing 42');
  });

  it('handles generic and structured search errors without leaking supplied fault prose', () => {
    const generic = modelResult('search_products', genericError);
    expect(generic.isError).toBe(true);
    expect(generic.content[0].text).toBe(errorMessages.provider_unavailable + ' TEST FIXTURES, not live listings.');
    expect(generic.content[0].text).not.toContain('TEST supplied override');
    const structured = modelResult('search_products', structuredSearchError);
    expect(structured.isError).toBe(true);
    expect(structured.content[0].text).toContain('query outcomes');
    expect(structured.content[0].text).toContain('products=0');
    expect(structured.content[0].text).toContain('no product deadline');
    expect(structured.content[0].text).not.toContain('TEST private transport detail');
  });

  it('converts invalid, unknown, oversized, and unserializable outputs to internal_error only', () => {
    expect(thrownMessage(() => modelResult('get_list_state', { ...outputs.get_list_state as object,
      _meta: { access_token: 'TEST-private-token' } }))).toBe('internal_error');
    expect(thrownMessage(() => modelResult('get_list_state', { payload: 'TEST raw provider payload' }))).toBe('internal_error');
    expect(thrownMessage(() => modelResult('not_a_tool' as ToolName, outputs.search_products))).toBe('internal_error');
    const oversized = { ...searchSuccess, products: Array.from({ length: 50 }, (_, index) => ({ ...product,
      product_ref: `product_test_${String(index).padStart(4, '0')}`, description: 'x'.repeat(12000),
      freshness: [...product.freshness, { field: 'description', source_id: 'provider_eu',
        retrieved_at: retrieved, expires_at: expires }],
    })) };
    expect(contracts.search_products.output.safeParse(oversized).success).toBe(true);
    expect(thrownMessage(() => modelResult('search_products', oversized))).toBe('internal_error');
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(thrownMessage(() => modelResult('search_products', circular))).toBe('internal_error');
    expect(thrownMessage(() => modelResult('__proto__' as ToolName, outputs.search_products))).toBe('internal_error');
  });

  it('retains defaulted input and output schema metadata when constructing definitions', () => {
    const definitions = toolDefinitions();
    const search = definitions.find(item => item.name === 'search_products')!;
    const inputSchema = search.inputSchema as Record<string, any>;
    const outputSchema = search.outputSchema as Record<string, any>;
    expect(inputSchema.required).not.toContain('delivery_zip');
    expect(outputSchema.anyOf[0].required).toContain('status');
    expect(inputSchema.properties.queries.items.required).not.toContain('country');
    expect(inputSchema.properties.queries.items.required).not.toContain('delivery_zip');
    expect(inputSchema.properties.queries.items.properties.merchant_filter.uniqueItems).toBe(true);
    expect(inputSchema.properties.queries.items.allOf).toBeTruthy();
    expect(hasRule(inputSchema, 'v4.query.unique-merchant-filter')).toBe(true);
    expect(hasRule(inputSchema, 'v4.query-outcome.status-source-truth')).toBe(false);
    expect(hasRule(outputSchema, 'v4.query-outcome.status-source-truth')).toBe(true);
    expect(outputSchema.anyOf).toBeTruthy();
    expect(outputSchema.anyOf[0].allOf).toBeTruthy();
    expect(z.toJSONSchema(accounting, { io: 'output' })).toBeTruthy();
    expect(errorCode.safeParse('provider_unavailable').success).toBe(true);
  });
});
