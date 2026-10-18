// DEVELOPMENT ONLY: synthetic contract examples; no providers, credentials or public resources.
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { readFileSync } from 'node:fs';
import { McpServer, InMemoryTransport } from '@modelcontextprotocol/server';
import { Client } from '@modelcontextprotocol/client';
import { CONTRACT_VERSION, accounting, privateResultMeta, product, publication, requestMeta } from '../src/contracts/common.ts';
import { contracts, searchInput, publishInput, detailInput, editInput } from '../src/contracts/operations.ts';
import { modelResult, makeError, toolDefinitions, descriptions, errorMessages } from '../src/contracts/tools.ts';
import { examples } from '../src/contracts/examples.ts';
import { validateExchange } from '../src/contracts/exchange.ts';

const requestId = 'request_test_0001';
const wid = 'workspace_test_01';
const pid = 'product_test_001';
const date = '2026-10-17T00:00:00Z';
const expires = '2026-10-18T00:00:00Z';
export const ledger = { reserved_calls: 1, dispatched_calls: 1, confirmed_consumed_calls: 0,
  possibly_consumed_calls: 1, confirmed_free_calls: 0, cache_hits: 0, coalesced_calls: 0,
  quota_remaining: { workspace_remaining: 9, global_remaining: 99, resets_at: expires } };
const localLedger = { ...ledger, reserved_calls: 0, dispatched_calls: 0, possibly_consumed_calls: 0 };
const ws = { workspace_id: wid, created_at: date, expires_at: expires, draft_version: 1, draft_product_refs: [pid], label: null,
  latest_search_batch_id: 'batch_test_00001', active_list_id: null, replacement_warning: null };
const item = { product_ref: pid, asin: 'B000000001', marketplace: 'US', title: 'TEST FIXTURE pump',
  brand: null, description: null, attributes: [], price: 0, currency: 'USD', rating: 4.5, review_count: 12,
  reviews: [], prime: null, delivery: null, sponsored: null, thumbnail: {
    url: 'https://m.media-amazon.com/images/I/TEST-FIXTURE.jpg', alt: 'TEST FIXTURE image', expires_at: expires,
  }, source: 'fixture', retrieved_at: date, expires_at: expires,
  freshness: [{ field: 'identity', retrieved_at: date, expires_at: expires },
    { field: 'offers', retrieved_at: date, expires_at: '2026-10-17T01:00:00Z' },
    { field: 'rating', retrieved_at: date, expires_at: expires },
    { field: 'images', retrieved_at: date, expires_at: expires }],
  detail_fields: [], match_reasons: [], unverified_requirements: ['Prime status unknown'] };
const header = { contract_version: CONTRACT_VERSION, request_id: requestId, data_mode: 'fixture', accounting: ledger };
const mutation = { contract_version: CONTRACT_VERSION, workspace_id: wid, client_request_id: requestId };
const search = { ...mutation, expected_draft_version: 0, queries: [{ query_id: 'query_test_0001', query: 'sump pumps' }], max_upstream_calls: 1 };
const pub = { list_id: 'list_test_000001', revision: 1,
  results_url: 'https://aislemarker.xyz/amzn/list_test_000001', label: 'TEST FIXTURE pumps',
  item_count: 71, published_at: date, source_expires_at: expires, expires_at: expires, replaced_existing: false,
  affiliate_status: 'unmonetized', preview: [{ product_ref: pid, title: item.title, thumbnail: item.thumbnail }],
  preview_truncated: true };

describe('exact inputs and operator defaults', () => {
  it.each(examples.calls)('validates illustrative $tool wire exchange', example => {
    const name = example.tool as keyof typeof contracts;
    expect(contracts[name].input.safeParse(example.input).success).toBe(true);
    expect(() => validateExchange(name, example.input, example.output)).not.toThrow();
  });
  it('opens automatically from session metadata without a login or capability argument', () => {
    const { workspace_id: _removed, ...firstSearch } = search;
    expect(searchInput.parse(firstSearch).workspace_id).toBeUndefined();
    expect(requestMeta.parse({ 'openai/session': 'opaque-host-session' })).toBeTruthy();
  });
  it('sets sponsored exclusion and prevents implicit detail calls through search arguments', () => {
    const parsed = searchInput.parse(search);
    expect(parsed.queries[0]).toMatchObject({ exclude_sponsored: true, pages: 1, prime_only: false, sort: 'relevance' });
    expect(searchInput.safeParse({ ...search, fetch_details: true }).success).toBe(false);
  });
  it.each([
    { queries: [] }, { queries: Array(6).fill(search.queries[0]) },
    { queries: [search.queries[0], search.queries[0]] }, { max_upstream_calls: 11 },
    { queries: [{ ...search.queries[0], marketplace: 'UK' }] },
    { queries: [{ ...search.queries[0], budget_min: 100, budget_max: 10 }] },
    { queries: [{ ...search.queries[0], prime_only: 'yes' }] },
    { queries: [{ ...search.queries[0], pages: 4 }] },
    { queries: [{ ...search.queries[0], query: 'https://amazon.com/dp/B000000001' }] },
    { queries: [{ ...search.queries[0], query: 'amzn.to/secret' }] },
    { queries: [{ ...search.queries[0], min_rating: Number.NaN }] },
    { queries: [{ ...search.queries[0], raw_provider_parameters: { api_key: 'test' } }] },
  ])('rejects unsafe or unbounded input %#', patch => expect(searchInput.safeParse({ ...search, ...patch }).success).toBe(false));
  it('allows cache-only requests and strict above-four rating semantics', () => {
    expect(searchInput.parse({ ...search, max_upstream_calls: 0,
      queries: [{ ...search.queries[0], min_rating: 4, rating_comparison: 'gt' }] }).queries[0].rating_comparison).toBe('gt');
  });
  it('requires explicit selected details, not raw ASINs or provider options', () => {
    expect(detailInput.parse({ ...mutation, product_refs: [pid], max_upstream_calls: 1 }).fields).toEqual(['description', 'attributes']);
    expect(detailInput.safeParse({ ...mutation, product_refs: [pid, pid], max_upstream_calls: 2 }).success).toBe(false);
    expect(detailInput.safeParse({ ...mutation, asins: ['B000000001'], max_upstream_calls: 1 }).success).toBe(false);
  });
  it('supports exact reordering, clearing and resetting a label', () => {
    expect(editInput.parse({ ...mutation, expected_draft_version: 1, product_refs: [], label: null }).product_refs).toEqual([]);
    expect(editInput.safeParse({ ...mutation, expected_draft_version: 1, product_refs: [pid, pid] }).success).toBe(false);
  });
  it('makes publication selectors exclusive and version checks mandatory while retaining create_new compatibility', () => {
    const input = { ...mutation, expected_draft_version: 1, expected_revision: 0 };
    expect(publishInput.parse(input).selection).toEqual({ kind: 'draft' });
    expect(publishInput.parse(input).affiliate_mode).toBe('required');
    expect(publishInput.safeParse({ ...input, selection: { kind: 'products', product_refs: [pid], search_batch_ids: ['batch_test_00001'] } }).success).toBe(false);
    expect(publishInput.safeParse({ ...input, create_new: true, list_id: pub.list_id }).success).toBe(false);
    expect(publishInput.parse({ ...input, create_new: true, expected_revision: 1 }).create_new).toBe(true);
    expect(publishInput.safeParse(mutation).success).toBe(false);
  });
});

describe('outputs, accounting and separation', () => {
  it('retains rich facts, unknown flags and image-CDN thumbnails', () => {
    expect(product.parse(item)).toMatchObject({ price: 0, rating: 4.5, sponsored: null, thumbnail: item.thumbnail });
    expect(product.parse({ ...item, title: 'Sold by Amazon.com' }).title).toBe('Sold by Amazon.com');
    expect(product.safeParse({ ...item, freshness: [{ field: 'identity', retrieved_at: date, expires_at: expires }] }).success).toBe(false);
  });
  it.each([
    { title: 'See https://amazon.com/dp/B000000001?tag=secret' },
    { attributes: [{ name: 'url', value: 'amzn.to/buy' }] },
    { source_data: { secret: 'test' } }, { detail_url: 'https://amazon.com/dp/B000000001' },
    { thumbnail: { ...item.thumbnail, url: 'https://amazon.com/dp/B000000001' } },
    { thumbnail: { ...item.thumbnail, url: 'https://m.media-amazon.com.evil.test/images/I/a.jpg' } },
    { thumbnail: { ...item.thumbnail, url: 'https://user:pass@m.media-amazon.com/images/I/a.jpg' } },
    { thumbnail: { ...item.thumbnail, url: 'https://m.media-amazon.com/images/I/a.jpg?tag=private' } },
  ])('rejects links, raw envelopes and unsafe thumbnail destinations %#', patch => {
    expect(product.safeParse({ ...item, ...patch }).success).toBe(false);
  });
  it('counts ambiguous outcomes separately without refunding their reservations', () => {
    expect(accounting.parse(ledger).possibly_consumed_calls).toBe(1);
    expect(accounting.safeParse({ ...ledger, reserved_calls: 0 }).success).toBe(false);
    expect(accounting.safeParse({ ...ledger, possibly_consumed_calls: 0 }).success).toBe(false);
  });
  it('publishes full count independently of thumbnail preview and labels fixtures', () => {
    const result = modelResult('publish_list', { ...header, accounting: localLedger, status: 'success', workspace: ws, publication: pub });
    expect(result.content[0].text).toContain('(71 items)');
    expect(result.content[0].text).toContain('TEST FIXTURES');
    expect(publication.safeParse({ ...pub, preview_truncated: false }).success).toBe(false);
    expect(publication.safeParse({ ...pub, preview: Array(13).fill(pub.preview[0]) }).success).toBe(false);
  });
  it('keeps capabilities in client-only metadata; rejects them in public schemas', () => {
    const capability = 'a'.repeat(43);
    expect(privateResultMeta.parse({ 'aislemarker/access': { workspace_id: wid, capability, expires_at: expires } })).toBeTruthy();
    expect(searchInput.safeParse({ ...search, workspace_capability: capability }).success).toBe(false);
    expect(contracts.edit_list.output.safeParse({ ...header, status: 'success', workspace: ws, capability }).success).toBe(false);
  });
  it.each(Object.keys(errorMessages) as (keyof typeof errorMessages)[])('has a typed, static, safe %s error', code => {
    const error = makeError(code, requestId, ledger, 'fixture');
    const output = modelResult('search_products', error);
    expect(output.isError).toBe(true);
    expect(output.structuredContent.accounting.reserved_calls).toBe(1);
    expect(output.content[0].text).not.toMatch(/https?:|api_key|stack/i);
  });
  it('rejects provider consumption on local operation outputs', () => {
    expect(() => modelResult('publish_list', { ...header, status: 'success', workspace: ws, publication: pub })).toThrow();
  });
  it('rejects publication or field TTL extension and relabeled fixture data', () => {
    expect(publication.safeParse({ ...pub, expires_at: '2026-10-19T00:00:00Z' }).success).toBe(false);
    expect(product.safeParse({ ...item, freshness: [{ field: 'offers', retrieved_at: date, expires_at: expires }] }).success).toBe(false);
    expect(() => modelResult('get_list_state', { ...header, accounting: localLedger,
      data_mode: 'live', status: 'success', workspace: ws, products: [item], next_cursor: null,
      search_batches: [], publications: [] })).toThrow();
  });
  it('rejects dynamic upstream prose even in structured error results', () => {
    const error = makeError('provider_unavailable', requestId, ledger);
    error.error.message = 'private-provider-debug-payload';
    expect(() => modelResult('search_products', error)).toThrow();
  });
  it('generates every public JSON schema and marks immutable publication as non-destructive', () => {
    const definitions = toolDefinitions();
    expect(definitions).toHaveLength(5);
    expect(definitions.some(t => t.name === 'get_product_details')).toBe(false);
    expect(definitions.find(t => t.name === 'publish_list')?.annotations.destructiveHint).toBe(false);
    for (const [name, schema] of Object.entries(contracts)) {
      const saved = JSON.parse(readFileSync(new URL(`../../docs/runtime-contracts/${name}.input.schema.json`, import.meta.url), 'utf8'));
      expect(saved).toEqual(z.toJSONSchema(schema.input, { io: 'input' }));
    }
  });
  it('is accepted by real SDK discovery with object-rooted input schemas', async () => {
    const server = new McpServer({ name: 'TEST-FIXTURE-contracts', version: CONTRACT_VERSION });
    for (const { name } of toolDefinitions()) {
      const schemas=contracts[name as keyof typeof contracts];
      server.registerTool(name, { description: descriptions[name as keyof typeof contracts],
        inputSchema: schemas.input, outputSchema: schemas.output }, async () => makeSDKError());
    }
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: 'TEST-FIXTURE-client', version: '1.0.0' });
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    try {
      const listed = await client.listTools();
      expect(listed.tools.map(t => t.name).sort()).toEqual(toolDefinitions().map(t=>t.name).sort());
    } finally { await client.close(); await server.close(); }
  });
  it('rejects mismatched query coverage, duplicate ASINs and ceiling overruns', () => {
    const example = examples.calls[1];
    const output = JSON.parse(JSON.stringify(example.output));
    expect(() => validateExchange('search_products', example.input, {
      ...output, results: [{ ...output.results[0], query_id: 'foreign_query_01' }],
    })).toThrow();
    expect(() => validateExchange('search_products', example.input, {
      ...output, products: [...output.products, output.products[0]],
    })).toThrow();
    expect(() => validateExchange('search_products', { ...example.input, max_upstream_calls: 0 }, output)).toThrow();
    expect(() => validateExchange('search_products', example.input, {
      ...output, results: [{ ...output.results[0], pages_completed: 2 }],
    })).toThrow();
  });
  it('keeps a partial-query failure with its already-retrieved results', () => {
    const example = examples.calls[1];
    const output = JSON.parse(JSON.stringify(example.output));
    const error = makeError('provider_unavailable', requestId, ledger).error;
    const partial = { ...output, status: 'partial', results: [{ ...output.results[0], status: 'partial', error }] };
    expect(validateExchange('search_products', example.input, partial).isError).toBe(false);
    expect(() => validateExchange('search_products', example.input, { ...partial, status: 'success' })).toThrow();
  });
});
function makeSDKError() { return modelResult('get_list_state', makeError('internal_error', requestId, localLedger)); }


it('allows a full retrieval-based day for offers and rejects anything beyond it',()=>{
 const fullDay={...item,freshness:item.freshness.map(f=>({...f,expires_at:expires}))};
 expect(product.safeParse(fullDay).success).toBe(true);
 expect(product.safeParse({...fullDay,freshness:fullDay.freshness.map(f=>({...f,expires_at:'2026-10-18T00:00:00.001Z'}))}).success).toBe(false);
});
