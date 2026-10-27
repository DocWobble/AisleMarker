import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { query as querySchema } from '../src/contracts/v4/operations.ts';
import { ProviderRegistry } from '../src/providers/registry.ts';
import { normalizeObservation } from '../src/providers/observation.ts';
import type { ProviderContext, ProviderRequest, ProviderReply } from '../src/providers/types.ts';
import { tidalFolioProvider } from '../src/providers/challenge/tidal-folio.ts';
import { configuredProviders } from '../src/providers/configured.ts';

const now = Date.parse('2026-10-27T12:00:00Z');
const key = 'tidal-secret-private-key';
const query = querySchema.parse({ query_id: 'query_tidal_0001', query: 'refill bottle', sort: 'rating_desc', constraints: [
  { key: 'refillable', operator: 'eq', value: true, required: true },
] });
const fixture = (name: string) => JSON.parse(readFileSync(fileURLToPath(new URL(`../scripts/fixtures/t11/${name}`, import.meta.url).href), 'utf8')) as unknown;
const authPayload = fixture('auth.json');
const pageOne = fixture('page-1.json');
const pageTwo = fixture('page-2.json');
const errors = fixture('errors.json') as Record<string, { status: number; payload: unknown }>;

function contextFor(registration: ReturnType<typeof tidalFolioProvider>, request: ProviderContext['request'],
  merchantIds?: string[]): ProviderContext {
  const all = registration.adapter.descriptor.merchants;
  return { request, now: () => now, merchants: merchantIds
    ? merchantIds.map(id => all.find(merchant => merchant.id === id)!) : all };
}

function catalogReply(payload: unknown = pageOne): ProviderReply { return { status: 200, headers: {}, payload }; }

describe('Tidal Folio provider challenge', () => {
  it('maps both explicitly requested pages, shuffled columns, all truth values and normalizer facts', async () => {
    const registration = tidalFolioProvider(key);
    const p1 = pageOne as { columns: string[]; vectors: unknown[][]; continuation: string };
    const shuffled = { ...p1, columns: [...p1.columns].reverse(), vectors: p1.vectors.map(row => [...row].reverse()) };
    const replyByOperation = vi.fn<ProviderContext['request']>(async request => request.operation === 'auth'
      ? { status: 200, headers: {}, payload: authPayload }
      : catalogReply(shuffled));
    const page = await registration.adapter.searchPage(query, 1, null, contextFor(registration, replyByOperation));
    expect(replyByOperation).toHaveBeenCalledTimes(2);
    expect(replyByOperation).toHaveBeenNthCalledWith(1, { operation: 'auth', method: 'POST',
      url: 'https://api.tidal-folio.example/v1/seal', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ seal: key }) });
    expect(replyByOperation).toHaveBeenNthCalledWith(2, { operation: 'catalog', method: 'POST',
      url: 'https://api.tidal-folio.example/v1/folios', headers: { 'Content-Type': 'application/json', Authorization: 'Folio tidal-issued-ticket-11' },
      body: JSON.stringify({ words: query.query, territory: 'US', money: 'USD', order: 'folio', take: 2,
        after: null, stalls: ['quay', 'cove'], refill: true }) });
    expect(page.nextCursor).toBe('folio:second/β');
    expect(page.exhausted).toBe(false);
    expect(page.items.map(item => item.record.nativeId)).toEqual([
      '75726e3a746964616c3a666f6c696f2fceb12d3137', '75726e3a746964616c3a666f6c696f2f622d3138',
    ]);
    expect(page.items.map(item => [item.record.signals, item.record.available, item.record.sponsored])).toEqual([
      [{ refillable: true }, null, null], [{ refillable: false }, true, true],
    ]);
    const normalized = await Promise.all(page.items.map(({ merchantId, record }) => {
      const merchant = registration.adapter.descriptor.merchants.find(item => item.id === merchantId)!;
      return normalizeObservation(record, { providerId: 'tidal-folio', merchantId, currency: 'USD', now,
        ttlMs: 420_000, imagePolicy: merchant.imagePolicy, destinationPolicy: merchant.destinationPolicy });
    }));
    expect(normalized.map(item => item && [item.title, item.price, item.rating, item.reviewCount, item.expiresAt])).toEqual([
      ['Tidal refill bottle', 12.99, 4.5, 12, now + 420_000], ['Tidal steel flask', 18.99, null, null, now + 420_000],
    ]);
    expect(normalized.map(item => item?.destination)).toEqual([
      'https://quay.tidal-shop.example/leaf/A?folio=alpha', 'https://cove.tidal-shop.example/leaf/B?folio=beta',
    ]);

    const laterRequest = vi.fn<ProviderContext['request']>(async request => request.operation === 'auth'
      ? { status: 200, headers: {}, payload: authPayload } : catalogReply(pageTwo));
    const later = await registration.adapter.searchPage(query, 2, page.nextCursor, contextFor(registration, laterRequest));
    expect(laterRequest).toHaveBeenCalledTimes(2);
    expect(laterRequest.mock.calls).toHaveLength(2);
    expect(JSON.parse((laterRequest.mock.calls[1]![0] as ProviderRequest).body!)).toMatchObject({ after: page.nextCursor });
    expect(later.nextCursor).toBeNull();
    expect(later.exhausted).toBe(true);
    expect(later.items).toHaveLength(1);
    expect(later.items[0]!.record.signals).toEqual({ refillable: true });
    expect(later.items[0]!.record.available).toBe(false);
    expect(later.items[0]!.record.sponsored).toBe(false);
  });

  it('uses selected merchant order and keeps the destination publication policy pure and unmonetized', async () => {
    const registration = tidalFolioProvider(key);
    const request = vi.fn<ProviderContext['request']>(async req => req.operation === 'auth'
      ? { status: 200, headers: {}, payload: authPayload } : catalogReply(pageOne));
    const context = contextFor(registration, request, ['tidal-cove', 'tidal-quay']);
    await registration.adapter.searchPage(query, 1, null, context);
    expect(request.mock.calls).toHaveLength(2);
    expect(JSON.parse((request.mock.calls[1]![0] as ProviderRequest).body!)).toMatchObject({ stalls: ['cove', 'quay'] });
    const preference = querySchema.parse({ ...query, constraints: [
      { key: 'refillable', operator: 'eq', value: true, required: false },
    ] });
    const preferenceRequest = vi.fn<ProviderContext['request']>(async req => req.operation === 'auth'
      ? { status: 200, headers: {}, payload: authPayload } : catalogReply(pageOne));
    await registration.adapter.searchPage(preference, 1, null, contextFor(registration, preferenceRequest));
    expect(preferenceRequest.mock.calls).toHaveLength(2);
    expect(JSON.parse((preferenceRequest.mock.calls[1]![0] as ProviderRequest).body!)).toMatchObject({ refill: null });
    expect(registration.adapter.descriptor).toMatchObject({ id: 'tidal-folio', version: '1', ttlMs: 420_000, maxPageSize: 2,
      nativeSorts: ['relevance'], constraints: { refillable: ['eq'] } });
    expect(registration.adapter.descriptor.merchants.map(merchant => merchant.id)).toEqual(['tidal-quay', 'tidal-cove']);
    expect(registration.adapter.descriptor.merchants.every(merchant => !merchant.affiliateRequired &&
      merchant.imagePolicy.hosts.length === 0 && merchant.imagePolicy.pathPrefixes.length === 0)).toBe(true);
    expect(registration.adapter.descriptor.apiPolicy).toMatchObject({ hosts: ['api.tidal-folio.example'],
      pathPrefixes: ['/v1/seal', '/v1/folios'], queryKeys: [] });
    expect(registration.secrets).toEqual([key]);
    expect(JSON.stringify(registration.adapter.descriptor)).not.toContain(key);
    expect(registration.adapter.buildDestination).toBeUndefined();
    const onlyTidal = configuredProviders({ CATALOG_BACKEND: 'tidal-folio', TIDAL_FOLIO_KEY: key });
    expect(onlyTidal.registrations.map(item => item.adapter.descriptor.id)).toEqual(['tidal-folio']);
    expect(onlyTidal.registrations).toHaveLength(1);
    expect(onlyTidal.registrations[0]!.secrets).toEqual([key]);
    const paired = configuredProviders({ CATALOG_BACKEND: 'serpapi-tidal', SERPAPI_API_KEY: 'serp-secret', TIDAL_FOLIO_KEY: key });
    expect(paired.registrations.map(item => item.adapter.descriptor.id)).toEqual(['serpapi', 'tidal-folio']);
    expect(paired.registrations).toHaveLength(2);
    expect(paired.registrations[1]!.secrets).toEqual([key]);
  });

  it('fails closed before or after exactly the necessary dispatches for auth, catalog, cursor, scope and malformed data', async () => {
    const registration = tidalFolioProvider(key);
    const noKey = tidalFolioProvider('');
    const untouched = vi.fn<ProviderContext['request']>(async () => catalogReply());
    await expect(noKey.adapter.searchPage(query, 1, null, contextFor(noKey, untouched))).rejects.toThrow();
    expect(untouched).not.toHaveBeenCalled();
    for (const [page, cursor] of [[1, 'bad'], [2, null], [2, ''], [2, 'x'.repeat(121)]] as Array<[number, string | null]>) {
      await expect(registration.adapter.searchPage(query, page, cursor, contextFor(registration, untouched))).rejects.toThrow();
    }
    expect(untouched).not.toHaveBeenCalled();
    for (const [country, currency] of [['CA', 'USD'], ['US', 'CAD']]) {
      const unsupported = querySchema.parse({ ...query, country, currency });
      await expect(registration.adapter.searchPage(unsupported, 1, null, contextFor(registration, untouched))).rejects.toThrow();
    }
    const badSort = querySchema.parse({ ...query, sort: 'newest' });
    const localSortReq = vi.fn<ProviderContext['request']>(async req => req.operation === 'auth'
      ? { status: 200, headers: {}, payload: authPayload } : catalogReply());
    await registration.adapter.searchPage(badSort, 1, null, contextFor(registration, localSortReq));
    expect(localSortReq).toHaveBeenCalledTimes(2);

    const authDenied = vi.fn<ProviderContext['request']>(async () => ({ status: errors.auth_denied!.status, headers: {}, payload: errors.auth_denied!.payload }));
    await expect(registration.adapter.searchPage(query, 1, null, contextFor(registration, authDenied))).rejects.toThrow();
    expect(authDenied).toHaveBeenCalledTimes(1);
    const catalogUnavailable = vi.fn<ProviderContext['request']>(async req => req.operation === 'auth'
      ? { status: 200, headers: {}, payload: authPayload }
      : { status: errors.catalog_unavailable!.status, headers: {}, payload: errors.catalog_unavailable!.payload });
    await expect(registration.adapter.searchPage(query, 1, null, contextFor(registration, catalogUnavailable))).rejects.toThrow();
    expect(catalogUnavailable).toHaveBeenCalledTimes(2);

    const malformedRow = errors.malformed!.payload;
    const malformed = vi.fn<ProviderContext['request']>(async req => req.operation === 'auth'
      ? { status: 200, headers: {}, payload: authPayload } : catalogReply(malformedRow));
    await expect(registration.adapter.searchPage(query, 1, null, contextFor(registration, malformed))).rejects.toThrow();
    expect(malformed).toHaveBeenCalledTimes(2);
  });
});
