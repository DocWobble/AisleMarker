import { env } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogEngine } from '../../src/core/catalog-engine.ts';
import { CoreStore } from '../../src/core/store.ts';
import { DAY, id, settings, type Json } from '../../src/core/model.ts';
import type { StoredCatalogProduct } from '../../src/core/catalog.ts';
import { normalizeObservation } from '../../src/providers/observation.ts';
import { ProviderRegistry } from '../../src/providers/registry.ts';
import type { CatalogQuery, ProviderContext } from '../../src/providers/types.ts';
import { query as querySchema, searchInput } from '../../src/contracts/v4/operations.ts';
import { normalizeSearch } from '../../src/core/serpapi.ts';
import { serpapiAmazonProvider } from '../../src/providers/serpapi-amazon.ts';

const db = Reflect.get(env, 'DB') as D1Database;
const store = new CoreStore<StoredCatalogProduct>(db);
const tables = ['runtime_revisions', 'runtime_lists', 'runtime_operations', 'runtime_snapshots', 'runtime_cache',
  'runtime_leases', 'runtime_provider_requests', 'runtime_workspaces'];
const now = Date.UTC(2026, 9, 26, 12);
const apiKey = 'TEST_FIXTURE_SERPAPI_PRIVATE_KEY';
const tag = 'aislemarker-20';

beforeAll(async () => {
  await applyD1Migrations(db, Reflect.get(env, 'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1]);
});
beforeEach(async () => { await db.batch(tables.map(table => db.prepare(`DELETE FROM ${table}`))); });

function query(patch: Record<string, unknown> = {}): CatalogQuery {
  return querySchema.parse({ query_id: 'query_fixture_0001', query: 'TEST fixture coffee', ...patch });
}

function responseRecord(asin = 'B000000001', patch: Record<string, unknown> = {}) {
  return { asin, title: 'TEST fixture kettle', description: 'TEST fixture stainless steel', extracted_price: 0,
    rating: 4.4, reviews: 12, prime: true, sponsored: false, position: 1,
    thumbnail: 'https://m.media-amazon.com/images/I/test-fixture.jpg',
    link: `https://www.amazon.com/dp/${asin}`, link_clean: `https://www.amazon.com/dp/${asin}`,
    amazon_fresh: true, snap_ebt_eligible: false, specs: { capacity: '1.7 L' }, ...patch };
}

function context(payload: unknown, onRequest: (url: URL) => void = () => {}, clock = now): ProviderContext {
  return {
    now: () => clock,
    merchants: serpapiAmazonProvider(apiKey).adapter.descriptor.merchants,
    request: vi.fn(async request => {
      onRequest(new URL(request.url));
      return { status: 200, headers: {}, payload };
    }),
  };
}

function params(payload: unknown, q: CatalogQuery, page = 1) {
  const registration = serpapiAmazonProvider(apiKey);
  const sent: URL[] = [];
  const ctx = context(payload, url => sent.push(url));
  return registration.adapter.searchPage(q, page, null, ctx).then(result => ({ registration, result, sent, ctx }));
}

describe('SerpApi Amazon provider adapter (local fixtures only)', () => {
  it('keeps credentials private and maps every shopper sort, category, department, Prime, ZIP and page exactly', async () => {
    const q = query({ category: 'Tea', sort: 'rating_desc', delivery_zip: '90210', constraints: [
      { key: 'department_id', operator: 'eq', value: '12345', required: true },
      { key: 'prime', operator: 'eq', value: true, required: true },
    ] });
    const { registration, result, sent } = await params({ organic_results: [responseRecord()] }, q, 2);
    expect(registration.adapter.descriptor.id).toBe('serpapi');
    expect(registration.adapter.descriptor.version).toBe('1.0.0');
    expect(registration.adapter.descriptor.maxPageSize).toBe(100);
    expect(registration.adapter.descriptor.ttlMs).toBe(DAY);
    expect(registration.enabled).toBe(true);
    expect(registration.secrets).toEqual([apiKey]);
    expect(JSON.stringify(registration.adapter.descriptor)).not.toContain(apiKey);
    expect(registration.adapter.descriptor.nativeSorts).toEqual(['relevance', 'price_asc', 'price_desc', 'rating_desc', 'newest']);
    expect(registration.adapter.descriptor.merchants[0]).toMatchObject({ id: 'amazon_us', countries: ['US'],
      currencies: ['USD'], affiliateRequired: false,
      destinationPolicy: { hosts: ['www.amazon.com'], pathPrefixes: ['/dp/'], queryKeys: ['tag'] } });
    expect(serpapiAmazonProvider('   ').enabled).toBe(false);
    expect(serpapiAmazonProvider('   ').secrets).toEqual([]);
    expect(sent).toHaveLength(1);
    expect(Object.fromEntries(sent[0]!.searchParams)).toEqual({
      engine: 'amazon', amazon_domain: 'amazon.com', language: 'en_US', shipping_location: 'US',
      k: 'TEST fixture coffee Tea', page: '2', delivery_zip: '90210', s: 'review-rank',
      rh: 'n:12345,p_85:2470955011', api_key: apiKey,
    });
    expect(result.items).toHaveLength(1);
    expect(result.exhausted).toBe(false);
    expect(result.items[0]!.record.signals).not.toHaveProperty('department_id');

    const sorts: Array<[CatalogQuery['sort'], string | undefined]> = [
      ['relevance', undefined], ['price_asc', 'price-asc-rank'], ['price_desc', 'price-desc-rank'],
      ['rating_desc', 'review-rank'], ['newest', 'date-desc-rank'],
    ];
    for (const [sort, expected] of sorts) {
      const mapped = await params({ organic_results: [] }, query({ sort }));
      expect(mapped.sent[0]!.searchParams.get('s') ?? undefined).toBe(expected);
      expect(mapped.sent[0]!.searchParams.has('delivery_zip')).toBe(false);
      expect(mapped.sent[0]!.searchParams.get('k')).toBe('TEST fixture coffee');
    }
  });

  it('preserves the old pure parser’s ASIN, sponsored-wrapper, limit, dedupe, price and signal semantics', async () => {
    const asin = 'B000000002';
    const payload = { organic_results: [
      responseRecord(asin, { sponsored: false, extracted_price: 0 }),
      responseRecord(asin, { sponsored: true, link: `https://www.amazon.com/sspa/click?url=${encodeURIComponent(`https://www.amazon.com/dp/${asin}`)}` }),
      responseRecord('invalid-ASIN'),
      ...Array.from({ length: 105 }, (_, index) => responseRecord(`B${String(index + 10).padStart(9, '0')}`)),
    ] };
    const old = normalizeSearch(payload as Json, now, DAY);
    const { result } = await params(payload, query());
    expect(old).toHaveLength(98);
    expect(result.items).toHaveLength(98);
    const oldFirst = old[0]!;
    const converted = result.items.find(item => item.record.nativeId === asin)!.record;
    expect(converted).toMatchObject({ nativeId: oldFirst.asin, title: oldFirst.title, description: oldFirst.description,
      price: 0, currency: 'USD', rating: oldFirst.rating, reviewCount: oldFirst.reviewCount, sponsored: true,
      destination: `https://www.amazon.com/dp/${asin}`, retrievedAt: now, expiresAt: now + DAY });
    expect(converted.thumbnail).toBe(oldFirst.imageUrl);
    expect(converted.signals).toMatchObject({ amazon_fresh: true, snap_ebt_eligible: false, prime: true });
    expect(JSON.stringify(converted)).not.toMatch(/link_clean|api_key|position|sourceData|TEST_FIXTURE_SERPAPI_PRIVATE_KEY/);
    const limited = await params({ organic_results: Array.from({ length: 110 }, (_, index) =>
      responseRecord(`B${String(index + 100).padStart(9, '0')}`)) }, query());
    expect(limited.result.items).toHaveLength(100);
  });

  it('retains unknown grocery/department evidence and uses only the exact Prime delivery phrase', async () => {
    const payload = { organic_results: [
    responseRecord('B000000011', { prime: null, delivery: ['Join Prime to get FREE delivery by Friday'], department_id: '12345',
      whole_foods_market: true, amazon_brand: true, top_rated: true, no_featured_offers_available: false,
      climate_pledge_friendly: true, small_business: true, works_with_alexa: true, available: true }),
      responseRecord('B000000012', { prime: null, delivery: ['FREE delivery available'], title: 'TEST Prime kettle' }),
      responseRecord('B000000013', { prime: null, title: 'TEST Prime free delivery' }),
    ] };
    const { result } = await params(payload, query());
    const byId = new Map(result.items.map(item => [item.record.nativeId, item.record]));
    expect(byId.get('B000000011')!.signals).toMatchObject({ prime: true, amazon_fresh: true, whole_foods_market: true,
      snap_ebt_eligible: false, amazon_brand: true, top_rated: true, no_featured_offers_available: false,
      climate_pledge_friendly: true, small_business: true, works_with_alexa: true, department_id: '12345' });
    expect(byId.get('B000000011')!.available).toBe(true);
    expect(byId.get('B000000011')!.attributes).toMatchObject({ 'Prime eligibility evidence': 'Inferred from explicit product delivery offer; membership required.' });
    expect(byId.get('B000000012')!.signals).not.toHaveProperty('prime');
    expect(byId.get('B000000012')!.attributes).not.toHaveProperty('Prime eligibility evidence');
    expect(byId.get('B000000013')!.signals).not.toHaveProperty('prime');
    expect(byId.get('B000000013')!.attributes).not.toHaveProperty('Prime eligibility evidence');

    const unknown = await params({ organic_results: [responseRecord('B000000014', { amazon_fresh: 'yes', snap_ebt_eligible: null })] }, query());
    expect(unknown.result.items[0]!.record.signals).not.toHaveProperty('amazon_fresh');
    expect(unknown.result.items[0]!.record.signals).not.toHaveProperty('snap_ebt_eligible');
  });

  it('fails invalid required semantic values before dispatch and leaves optional invalid values unmapped', async () => {
    const requiredPrime = query({ constraints: [{ key: 'prime', operator: 'eq', value: 'true', required: true }] });
    const noRequest = context({ organic_results: [] });
    await expect(serpapiAmazonProvider(apiKey).adapter.searchPage(requiredPrime, 1, null, noRequest))
      .rejects.toMatchObject({ code: 'INVALID_INPUT' });
    expect(noRequest.request).not.toHaveBeenCalled();

    const requiredDepartment = query({ constraints: [{ key: 'department_id', operator: 'eq', value: 'n:12345', required: true }] });
    await expect(serpapiAmazonProvider(apiKey).adapter.searchPage(requiredDepartment, 1, null, noRequest))
      .rejects.toMatchObject({ code: 'INVALID_INPUT' });
    expect(noRequest.request).not.toHaveBeenCalled();

    const optional = query({ constraints: [{ key: 'prime', operator: 'eq', value: 'true', required: false }] });
    const { sent } = await params({ organic_results: [] }, optional);
    expect(sent[0]!.searchParams.has('rh')).toBe(false);
    const optionalContains = query({ constraints: [{ key: 'department_id', operator: 'contains', value: '123', required: false }] });
    const containsRequest = await params({ organic_results: [] }, optionalContains);
    expect(containsRequest.sent[0]!.searchParams.has('rh')).toBe(false);
  });

  it('rejects foreign domain/currency and provider errors without retry; pagination never copies endpoint URLs', async () => {
    for (const payload of [
      { search_parameters: { amazon_domain: 'amazon.co.uk' }, organic_results: [] },
      { search_parameters: { currency: 'EUR' }, organic_results: [] },
      { organic_results: [responseRecord('B000000021', { currency: 'CAD' })] },
      { search_parameters: { currency: 'USD' }, currency: 'EUR', organic_results: [] },
      { search_parameters: { amazon_domain: 'amazon.com' }, amazon_domain: 'amazon.co.uk', organic_results: [] },
      { organic_results: [responseRecord('B000000022', { currency: 'USD', currency_code: 'CAD' })] },
      { error: 'TEST provider failure' },
    ]) {
      const registration = serpapiAmazonProvider(apiKey);
      const request = vi.fn(async () => ({ status: 200, headers: {}, payload }));
      await expect(registration.adapter.searchPage(query(), 1, null, { now: () => now,
        merchants: registration.adapter.descriptor.merchants, request })).rejects.toThrow('PROVIDER_UNAVAILABLE');
      expect(request).toHaveBeenCalledTimes(1);
    }

    const nextUrl = `https://serpapi.com/search.json?engine=amazon&amazon_domain=amazon.com&page=2&api_key=${apiKey}`;
    const next = await params({ organic_results: [], serpapi_pagination: { next: nextUrl } }, query());
    expect(next.result.nextCursor).toBe('2');
    expect(next.result.nextCursor).not.toContain(apiKey);
    expect(next.result.exhausted).toBe(false);
    const end = await params({ organic_results: [], serpapi_pagination: { next: null } }, query());
    expect(end.result).toMatchObject({ nextCursor: null, exhausted: true });
    const absent = await params({ organic_results: [] }, query());
    expect(absent.result).toMatchObject({ nextCursor: null, exhausted: false });
    const secondPage = serpapiAmazonProvider(apiKey);
    const secondContext = context({ organic_results: [] });
    await secondPage.adapter.searchPage(query(), 2, '2', secondContext);
    expect(secondContext.request).toHaveBeenCalledTimes(1);
    expect(new URL(vi.mocked(secondContext.request).mock.calls[0]![0].url).searchParams.get('page')).toBe('2');
  });

  it('builds affiliate destinations only through the pure selected-item hook', async () => {
    const registration = serpapiAmazonProvider(apiKey, tag);
    const merchant = registration.adapter.descriptor.merchants[0]!;
    const observation = await normalizeObservation({ nativeId: 'B000000031', title: 'TEST item', currency: 'USD',
      destination: 'https://www.amazon.com/dp/B000000031', retrievedAt: now, expiresAt: now + DAY }, {
      providerId: 'serpapi', merchantId: 'amazon_us', currency: 'USD', now, ttlMs: DAY,
      imagePolicy: merchant.imagePolicy, destinationPolicy: merchant.destinationPolicy,
    });
    expect(observation).not.toBeNull();
    const request = vi.fn();
    expect(registration.adapter.buildDestination!(merchant, observation!)).toEqual({
      url: 'https://www.amazon.com/dp/B000000031?tag=aislemarker-20', affiliate: true, disclosure: 'Amazon affiliate link',
    });
    expect(() => registration.adapter.buildDestination!(merchant, { ...observation!, destination: 'https://www.amazon.com/dp/B000000099' }))
      .toThrow('PROVIDER_UNAVAILABLE');
    expect(request).not.toHaveBeenCalled();
    const untagged = serpapiAmazonProvider(apiKey).adapter.buildDestination!(merchant, observation!);
    expect(untagged).toEqual({ url: observation!.destination, affiliate: false, disclosure: null });
  });

  it('passes the real registry/engine boundary without leaking credentials or raw provider fields', async () => {
    const registration = serpapiAmazonProvider(apiKey, tag);
    const registry = new ProviderRegistry([registration]);
    const engineCalls: URL[] = [];
    const engine = new CatalogEngine(store, registry, settings({ liveRequests: true, dailyCap: 10, monthlyCap: 20,
      lifetimeCap: 20, workspaceCap: 10, ttlMs: DAY }), () => now, async url => {
      const parsed = new URL(url); engineCalls.push(parsed);
      return Response.json({ search_metadata: { status: 'Success' }, search_parameters: { amazon_domain: 'amazon.com' },
      organic_results: [responseRecord('B000000041', { private_payload: 'TEST should never be projected',
        specs: { material: 'stainless steel' }, link_clean: 'https://www.amazon.com/dp/B000000041' })] });
    });
    const workspace = await engine.createWorkspace();
    const input = searchInput.parse({ contract_version: '4.0.0', client_request_id: id(), expected_draft_version: 0,
      max_upstream_calls: 1, queries: [{ query_id: 'query_fixture_0002', query: 'TEST fixture kettle',
        required_features: ['stainless'] }] });
    const result = await engine.search(workspace.id, input, now + DAY, 'TEST_budget_owner');
    expect(result.status).toBe('success');
    expect(result.usage.attempted).toBe(1);
    expect(engineCalls).toHaveLength(1);
    expect(engineCalls[0]!.searchParams.get('api_key')).toBe(apiKey);
    expect(JSON.stringify(result)).not.toContain(apiKey);
    expect(JSON.stringify(result)).not.toContain('api_key');
    expect(JSON.stringify(result)).not.toContain('private_payload');
    expect(JSON.stringify(result)).not.toContain('TEST should never be projected');
    expect(JSON.stringify(result)).not.toContain('www.amazon.com/dp/');

    const unsupportedWorkspace = await engine.createWorkspace();
    const unsupportedInput = searchInput.parse({ contract_version: '4.0.0', client_request_id: id(), expected_draft_version: 0,
      max_upstream_calls: 1, queries: [{ query_id: 'query_fixture_0003', query: 'TEST fixture kettle',
        constraints: [{ key: 'unknown.capability', operator: 'eq', value: true, required: true }] }] });
    const unsupportedResult = await engine.search(unsupportedWorkspace.id, unsupportedInput, now + DAY, 'TEST_budget_owner');
    expect(unsupportedResult.results[0]!.sources[0]!.status).toBe('not_dispatched');
    expect(engineCalls).toHaveLength(1);

    const unsupportedRegistry = new ProviderRegistry([registration]);
    const unsupported = unsupportedRegistry.select(query({ constraints: [{ key: 'unknown.capability', operator: 'eq', value: true, required: true }] }));
    expect(unsupported).toHaveLength(1);
    expect(unsupported[0]!.unsupportedConstraints).toEqual(['unknown.capability']);
  });
});
