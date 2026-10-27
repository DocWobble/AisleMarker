import { expect, it, vi } from 'vitest';
import { query as querySchema } from '../src/contracts/v4/operations.ts';
import { normalizeObservation } from '../src/providers/observation.ts';
import { retailerFixtureProvider } from '../src/providers/retailer-fixture.ts';
import { approvedUrl } from '../src/providers/urls.ts';
import type { ProviderContext } from '../src/providers/types.ts';

const query = (patch: Record<string, unknown> = {}) => querySchema.parse({ query_id: 'query_retailer_01', query: 'TEST FIXTURE tea', ...patch });
const baseRow = (patch: Record<string, unknown> = {}) => ({ sku: 'SKU-42', label: 'TEST FIXTURE tea', amount_minor: 0,
  currency: 'USD', barcode: '036000291452', stock_state: 'available', sponsored: false,
  image_url: 'https://images-retailer.example.test/images/tea.jpg', attributes: { size: '500 g', count: 2, ignored: true }, ...patch });
const ctx = (payload: unknown, status = 200) => {
  const request = vi.fn(async () => ({ status, headers: {}, payload }));
  const context: ProviderContext = { request: request as ProviderContext['request'], now: () => 1234, merchants: [] };
  return { context, request };
};
const page = (records: unknown[], patch: Record<string, unknown> = {}) => ({ inventory: { records, next_page: null, total: records.length, ...patch } });

it('issues one exact catalog GET and maps zero price, checksum GTIN, safe attributes, thumbnail and availability', async () => {
  const h = ctx(page([baseRow(), baseRow({ sku: 'https://evil.test/item' })]));
  const registration = retailerFixtureProvider('TEST_FIXTURE_KEY');
  const result = await registration.adapter.searchPage(query({ category: 'tools' }), 1, null, h.context);
  expect(h.request).toHaveBeenCalledTimes(1);
  const sent = h.request.mock.calls[0][0];
  expect(sent).toEqual({ operation: 'catalog', method: 'GET',
    url: 'https://catalog-retailer.example.test/v1/catalog?term=TEST+FIXTURE+tea+tools&country=US&currency=USD&page=1',
    headers: { Authorization: 'Bearer TEST_FIXTURE_KEY' } });
  expect(approvedUrl(sent.url, registration.adapter.descriptor.apiPolicy)).toBe(sent.url);
  expect(result.items).toHaveLength(1);
  expect(result.items[0].record).toMatchObject({ nativeId: 'SKU-42', price: 0, currency: 'USD', available: true,
    sponsored: false, rating: null, reviewCount: null, identity: { gtin: '00036000291452' },
    destination: 'https://shop-retailer.example.test/products/SKU-42', attributes: { size: '500 g', count: 2 },
    thumbnail: 'https://images-retailer.example.test/images/tea.jpg', retrievedAt: 1234, expiresAt: 3_601_234 });
});

it('supports EUR with missing or invalid money as unknown while retaining requested currency', async () => {
  const registration = retailerFixtureProvider('K');
  const h = ctx(page([baseRow({ sku: 'EUR-1', currency: undefined, amount_minor: 250 }),
    baseRow({ sku: 'EUR-2', currency: 'EUR', amount_minor: Number.MAX_SAFE_INTEGER + 1 })]));
  const result = await registration.adapter.searchPage(query({ country: 'DE', currency: 'EUR' }), 1, null, h.context);
  expect(result.items.map(item => [item.record.price, item.record.currency])).toEqual([[null, 'EUR'], [null, 'EUR']]);
});

it('uses page cursors, preserves unknown continuation as null and requires valid supplied cursors', async () => {
  const registration = retailerFixtureProvider('K');
  const first = ctx(page([], { total: 50, next_page: 2 }));
  expect(await registration.adapter.searchPage(query(), 1, null, first.context)).toMatchObject({ nextCursor: '2', exhausted: false });
  const second = ctx(page([], { total: 50, next_page: 3 }));
  expect(await registration.adapter.searchPage(query(), 2, '2', second.context)).toMatchObject({ nextCursor: '3', exhausted: false });
  const malformed = ctx(page([], { total: 50, next_page: 4 }));
  await expect(registration.adapter.searchPage(query(), 3, '3', malformed.context)).rejects.toThrow('PROVIDER_UNAVAILABLE');
  const unknownEnd = ctx({ inventory: { records: [], total: 50 } });
  expect(await registration.adapter.searchPage(query(), 1, null, unknownEnd.context)).toMatchObject({ nextCursor: null, exhausted: false });
  const provenEnd = ctx({ inventory: { records: [], total: 10 } });
  expect(await registration.adapter.searchPage(query(), 1, null, provenEnd.context)).toMatchObject({ nextCursor: null, exhausted: true });
});

it('rejects malformed outer payloads, foreign currencies and malformed page structures', async () => {
  const registration = retailerFixtureProvider('K');
  for (const payload of [{}, { inventory: { records: 'bad', total: 0, next_page: null } },
    page([baseRow({ currency: 'EUR' })])]) {
    const h = ctx(payload);
    await expect(registration.adapter.searchPage(query(), 1, null, h.context)).rejects.toThrow('PROVIDER_UNAVAILABLE');
  }
});

it('drops URL-scheme and scheme-relative SKUs before creating destination URLs', async () => {
  const h = ctx(page([baseRow({ sku: 'ftp://localhost/item' }), baseRow({ sku: 'custom://localhost/item' }),
    baseRow({ sku: '//shop-retailer.example.test/item' }), baseRow({ sku: 'SAFE-SKU' })]));
  const result = await retailerFixtureProvider('K').adapter.searchPage(query(), 1, null, h.context);
  expect(result.items.map(item => item.record.nativeId)).toEqual(['SAFE-SKU']);
});

it('preflights missing key, delivery ZIP, unsupported country, required constraints, sort, page, and cursor without effects', async () => {
  const empty = retailerFixtureProvider('');
  expect(empty.enabled).toBe(false);
  const valid = retailerFixtureProvider('K');
  const cases = [
    [empty, query(), 1, null], [valid, query({ delivery_zip: '90042' }), 1, null],
    [valid, query({ country: 'CA', currency: 'CAD' }), 1, null],
    [valid, query({ constraints: [{ key: 'organic', operator: 'eq', value: true, required: true }] }), 1, null],
    [valid, query({ sort: 'price_asc' }), 1, null], [valid, query(), 4, null], [valid, query(), 2, null],
  ] as const;
  for (const [registration, q, p, cursor] of cases) {
    const h = ctx(page([]));
    await expect(registration.adapter.searchPage(q, p, cursor, h.context)).rejects.toThrow('PROVIDER_UNAVAILABLE');
    expect(h.request).not.toHaveBeenCalled();
  }
});

it('normalizes to an observation with approved unmonetized link and only known projected facts', async () => {
  const registration = retailerFixtureProvider('K');
  const h = ctx(page([baseRow({ label: 'TEST FIXTURE tea https://evil.test', unknown_private: 'SECRET' })]));
  const result = await registration.adapter.searchPage(query(), 1, null, h.context);
  const observation = await normalizeObservation(result.items[0].record, { providerId: 'fixture_retailer',
    merchantId: 'fixture_retailer_shop', currency: 'USD', now: 1234, ttlMs: 3_600_000,
    imagePolicy: registration.adapter.descriptor.merchants[0].imagePolicy,
    destinationPolicy: registration.adapter.descriptor.merchants[0].destinationPolicy });
  expect(observation).not.toBeNull();
  expect(observation?.destination).toBe('https://shop-retailer.example.test/products/SKU-42');
  expect(observation?.title).toBe('TEST FIXTURE tea [link omitted]');
  expect(observation?.price).toBe(0);
  expect(JSON.stringify(observation)).not.toContain('SECRET');
  expect(registration.adapter.buildDestination).toBeUndefined();
});

it('never uses global fetch', async () => {
  const oldFetch = globalThis.fetch;
  const fetch = vi.fn();
  globalThis.fetch = fetch;
  try {
    const h = ctx(page([]));
    await retailerFixtureProvider('K').adapter.searchPage(query(), 1, null, h.context);
    expect(fetch).not.toHaveBeenCalled();
  } finally { globalThis.fetch = oldFetch; }
});
