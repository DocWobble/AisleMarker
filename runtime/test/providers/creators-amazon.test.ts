import { describe, expect, it, vi } from 'vitest';
import { DAY, RuntimeFault } from '../../src/core/model.ts';
import { normalizeObservation } from '../../src/providers/observation.ts';
import { ProviderRegistry } from '../../src/providers/registry.ts';
import { creatorsAmazonProvider } from '../../src/providers/creators-amazon.ts';
import { query as querySchema } from '../../src/contracts/v4/operations.ts';
import type { CatalogQuery, ProviderContext, ProviderReply, ProviderRequest } from '../../src/providers/types.ts';

const clientId = 'TEST_FIXTURE_CREATORS_CLIENT_ID';
const clientSecret = 'TEST_FIXTURE_CREATORS_CLIENT_SECRET';
const partnerTag = 'test-creators-20';
const now = Date.UTC(2026, 9, 27, 12);
const imageUrl = 'https://m.media-amazon.com/images/I/test-fixture-medium.jpg';

function query(patch: Record<string, unknown> = {}): CatalogQuery {
  return querySchema.parse({ query_id: 'query_fixture_creators_01', query: 'TEST fixture water pump', ...patch });
}

function item(asin = 'B000000001', patch: Record<string, unknown> = {}) {
  return {
    asin,
    images: { primary: { medium: { url: imageUrl } } },
    itemInfo: {
      title: { displayValue: 'TEST fixture utility pump' },
      features: { displayValues: ['TEST fixture 1200 W', 'TEST fixture submersible'] },
      byLineInfo: { manufacturer: { displayValue: 'TEST Fixture Works' } },
      manufactureInfo: { model: { displayValue: 'TEST-PUMP-1' } },
      externalIds: { eans: { displayValues: ['036000291452'] }, upcs: { displayValues: [] } },
      productInfo: { color: { displayValue: 'TEST blue' }, size: { displayValue: 'TEST medium' } },
    },
    offersV2: { listings: [{
      isBuyBoxWinner: true,
      price: { money: { amount: 0, currency: 'USD' } },
      availability: { type: 'IN_STOCK' },
      merchantInfo: { id: 'TEST_MERCHANT_ID', name: 'TEST merchant' },
    }] },
    private_native_parameter: 'TEST_FIXTURE_RAW_SECRET_SHOULD_NOT_RETURN',
    ...patch,
  };
}

function payload(items: unknown[] = [item()], extra: Record<string, unknown> = {}) {
  return { searchResult: { items, totalResultCount: items.length }, ...extra };
}

function context(catalogPayload: unknown = payload(), authPatch: Record<string, unknown> = {}) {
  const requests: ProviderRequest[] = [];
  const request = vi.fn(async (value: ProviderRequest): Promise<ProviderReply> => {
    requests.push(value);
    if (value.operation === 'auth') return { status: 200, headers: {}, payload: {
      access_token: 'TEST_FIXTURE_ACCESS_TOKEN', token_type: 'bearer', expires_in: 3600, ...authPatch,
    } };
    return { status: 200, headers: {}, payload: catalogPayload };
  });
  const value: ProviderContext = { request, now: () => now, merchants: [] };
  return { context: value, request, requests };
}

function configured(tag = partnerTag) {
  return creatorsAmazonProvider({ clientId, clientSecret, partnerTag: tag });
}

describe('Creators API provider adapter (local fixtures only)', () => {
  it('keeps credentials private, enables only valid configuration, and registers its exact descriptor', async () => {
    const registration = configured();
    expect(registration.enabled).toBe(true);
    expect(registration.secrets).toEqual([clientId, clientSecret]);
    expect(registration.adapter.descriptor).toMatchObject({
      id: 'creators_amazon', version: '1.0.0', maxPageSize: 10, ttlMs: DAY,
      constraints: {}, nativeSorts: ['relevance', 'price_asc', 'price_desc'],
      merchants: [{ id: 'amazon_us', label: 'Amazon US', countries: ['US'], currencies: ['USD'],
        affiliateRequired: false,
        destinationPolicy: { hosts: ['www.amazon.com'], pathPrefixes: ['/dp/'], queryKeys: ['tag'] },
        imagePolicy: { hosts: ['m.media-amazon.com'], pathPrefixes: ['/images/I/'], queryKeys: [] } }],
      apiPolicy: { hosts: ['creatorsapi.amazon', 'api.amazon.com'],
        pathPrefixes: ['/catalog/v1/searchItems', '/auth/o2/token'], queryKeys: [] },
    });
    expect(() => new ProviderRegistry([registration])).not.toThrow();
    expect(JSON.stringify(registration.adapter.descriptor)).not.toContain(clientSecret);
    expect(creatorsAmazonProvider({ clientId, clientSecret, partnerTag: 'bad-tag' }).enabled).toBe(false);
    expect(creatorsAmazonProvider({ clientId, clientSecret }).enabled).toBe(false);

    const missing = creatorsAmazonProvider({ clientId: '', clientSecret, partnerTag });
    const ctx = context();
    await expect(missing.adapter.searchPage(query(), 1, null, ctx.context))
      .rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' });
    expect(ctx.request).not.toHaveBeenCalled();
  });

  it('uses exact auth and SearchItems requests and normalizes rich, zero-price, and unknown facts', async () => {
    const registration = configured();
    const ctx = context(payload([item()]));
    const result = await registration.adapter.searchPage(query({ category: 'TEST category', max_results: 25,
      sort: 'price_asc' }), 1, null, ctx.context);

    expect(ctx.request).toHaveBeenCalledTimes(2);
    expect(ctx.requests[0]).toMatchObject({ operation: 'auth', method: 'POST',
      url: 'https://api.amazon.com/auth/o2/token', headers: { 'Content-Type': 'application/json' } });
    expect(JSON.parse(ctx.requests[0]!.body!)).toEqual({ grant_type: 'client_credentials', client_id: clientId,
      client_secret: clientSecret, scope: 'creatorsapi::default' });
    expect(ctx.requests[1]).toMatchObject({ operation: 'catalog', method: 'POST',
      url: 'https://creatorsapi.amazon/catalog/v1/searchItems', headers: {
        Authorization: 'Bearer TEST_FIXTURE_ACCESS_TOKEN', 'Content-Type': 'application/json',
        'x-marketplace': 'www.amazon.com',
      } });
    expect(JSON.parse(ctx.requests[1]!.body!)).toEqual({
      keywords: 'TEST fixture water pump TEST category', marketplace: 'www.amazon.com', partnerTag,
      itemCount: 10, itemPage: 1, currencyOfPreference: 'USD', sortBy: 'Price:LowToHigh',
      availability: 'IncludeOutOfStock',
      resources: [
        'images.primary.medium', 'itemInfo.title', 'itemInfo.features', 'itemInfo.byLineInfo',
        'itemInfo.manufactureInfo', 'itemInfo.externalIds', 'itemInfo.productInfo',
        'offersV2.listings.price', 'offersV2.listings.availability',
        'offersV2.listings.isBuyBoxWinner', 'offersV2.listings.merchantInfo',
      ],
    });
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({ merchantId: 'amazon_us', record: {
      nativeId: 'B000000001', identity: { gtin: '00036000291452' },
      title: 'TEST fixture utility pump', description: 'TEST fixture 1200 W; TEST fixture submersible',
      attributes: { Manufacturer: 'TEST Fixture Works', Model: 'TEST-PUMP-1', Color: 'TEST blue', Size: 'TEST medium',
        'Feature 1': 'TEST fixture 1200 W', 'Availability type': 'IN_STOCK' },
      price: 0, currency: 'USD', available: true, sponsored: null, rating: null, reviewCount: null, reviews: [],
      signals: { prime: null, snap_ebt_eligible: null, amazon_fresh: null, whole_foods_market: null },
      thumbnail: imageUrl, destination: 'https://www.amazon.com/dp/B000000001', retrievedAt: now, expiresAt: now + DAY,
    } });
    expect(JSON.stringify(result)).not.toContain('TEST_FIXTURE_RAW_SECRET_SHOULD_NOT_RETURN');
    expect(JSON.stringify(result)).not.toContain('TEST_FIXTURE_ACCESS_TOKEN');
    expect(JSON.stringify(result)).not.toContain(clientSecret);
    expect(JSON.stringify(result)).not.toContain('partnerTag');
    expect(result).toMatchObject({ nextCursor: null, exhausted: true });
  });

  it('maps every documented native sort and validates numeric page cursors', async () => {
    const expected: Array<[CatalogQuery['sort'], string]> = [
      ['relevance', 'Relevance'], ['price_asc', 'Price:LowToHigh'], ['price_desc', 'Price:HighToLow'],
    ];
    for (const [sort, sortBy] of expected) {
      const ctx = context(payload([item()], { searchResult: { items: [item()], totalResultCount: 30 } }));
      const result = await configured().adapter.searchPage(query({ sort, max_results: 4 }), 2, '2', ctx.context);
      expect(JSON.parse(ctx.requests[1]!.body!).sortBy).toBe(sortBy);
      expect(JSON.parse(ctx.requests[1]!.body!)).toMatchObject({ itemCount: 4, itemPage: 2 });
      expect(result).toMatchObject({ nextCursor: '3', exhausted: false });
    }
    const final = context(payload([item()], { searchResult: { items: [item()], totalResultCount: 30 } }));
    await expect(configured().adapter.searchPage(query({ max_results: 4 }), 3, '3', final.context))
      .resolves.toMatchObject({ nextCursor: null, exhausted: false });
    const complete = context(payload([item()], { searchResult: { items: [item()], totalResultCount: 8 } }));
    await expect(configured().adapter.searchPage(query({ max_results: 4 }), 2, '2', complete.context))
      .resolves.toMatchObject({ nextCursor: null, exhausted: true });
    const emptyUnknown = context(payload([], { searchResult: { items: [], totalResultCount: 'unknown' } }));
    await expect(configured().adapter.searchPage(query(), 1, null, emptyUnknown.context))
      .resolves.toMatchObject({ nextCursor: null, exhausted: false });
  });

  it('rejects unsupported location, currency, ZIP, required constraints, sorts, pages, and cursors before calls', async () => {
    const inputs: Array<[CatalogQuery, number, string | null]> = [
      [query({ country: 'CA' }), 1, null], [query({ currency: 'EUR' }), 1, null],
      [query({ delivery_zip: '90210' }), 1, null],
      [query({ constraints: [{ key: 'prime', operator: 'eq', value: true }] }), 1, null],
      [query({ sort: 'rating_desc' }), 1, null], [query(), 0, null], [query(), 4, '4'],
      [query(), 1, '1'], [query(), 2, null], [query(), 2, '3'],
    ];
    for (const [q, page, cursor] of inputs) {
      const ctx = context();
      await expect(configured().adapter.searchPage(q, page, cursor, ctx.context))
        .rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' });
      expect(ctx.request).not.toHaveBeenCalled();
    }
  });

  it('stops before catalog calls on auth failure or invalid token envelopes', async () => {
    const invalidAuth = [
      { status: 401, payload: { access_token: 'TEST', token_type: 'bearer', expires_in: 5 } },
      { status: 200, payload: { access_token: 'TEST', token_type: 'Basic', expires_in: 5 } },
      { status: 200, payload: { access_token: '', token_type: 'bearer', expires_in: 5 } },
      { status: 200, payload: { access_token: 'TEST\nFIXTURE', token_type: 'bearer', expires_in: 5 } },
      { status: 200, payload: { access_token: 'TEST', token_type: 'bearer', expires_in: 0 } },
    ];
    for (const auth of invalidAuth) {
      const requests: ProviderRequest[] = [];
      const request = vi.fn(async (value: ProviderRequest): Promise<ProviderReply> => {
        requests.push(value);
        return { status: auth.status!, headers: {}, payload: auth.payload };
      });
      const ctx: ProviderContext = { request, now: () => now, merchants: [] };
      await expect(configured().adapter.searchPage(query(), 1, null, ctx))
        .rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' });
      expect(request).toHaveBeenCalledTimes(1);
      expect(requests[0]!.operation).toBe('auth');
    }
  });

  it('fails malformed, partial-error, oversized, foreign-currency, and failed catalog responses without retries', async () => {
    const failures: Array<[unknown, number?]> = [
      [null], [{}], [{ searchResult: { items: [], totalResultCount: 0 }, errors: [{ code: 'partial' }] }],
      [{ searchResult: { items: Array.from({ length: 11 }, () => item()), totalResultCount: 11 } }],
      [payload([item('B000000001', { offersV2: { listings: [
        { price: { money: { amount: 1, currency: 'USD' } } },
        { price: { money: { amount: 2, currency: 'EUR' } } },
      ] } })])],
    ];
    for (const catalog of failures) {
      const requests: ProviderRequest[] = [];
      const request = vi.fn(async (value: ProviderRequest): Promise<ProviderReply> => {
        requests.push(value);
        return value.operation === 'auth'
          ? { status: 200, headers: {}, payload: { access_token: 'TEST_TOKEN', token_type: 'Bearer', expires_in: 300 } }
          : { status: 200, headers: {}, payload: catalog[0] };
      });
      await expect(configured().adapter.searchPage(query(), 1, null,
        { request, now: () => now, merchants: [] })).rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' });
      expect(request).toHaveBeenCalledTimes(2);
      expect(requests.map(value => value.operation)).toEqual(['auth', 'catalog']);
    }
    const failedCatalog = context();
    vi.mocked(failedCatalog.context.request).mockImplementation(async value => {
      failedCatalog.requests.push(value);
      return value.operation === 'auth'
        ? { status: 200, headers: {}, payload: { access_token: 'TEST_TOKEN', token_type: 'Bearer', expires_in: 300 } }
        : { status: 503, headers: {}, payload: {} };
    });
    await expect(configured().adapter.searchPage(query(), 1, null, failedCatalog.context))
      .rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' });
    expect(failedCatalog.context.request).toHaveBeenCalledTimes(2);

    const blockedAfterAuth = context();
    vi.mocked(blockedAfterAuth.context.request).mockImplementation(async value => {
      blockedAfterAuth.requests.push(value);
      if (value.operation === 'auth') return { status: 200, headers: {}, payload: {
        access_token: 'TEST_TOKEN', token_type: 'Bearer', expires_in: 300,
      } };
      throw new RuntimeFault('CALL_LIMIT_REACHED');
    });
    await expect(configured().adapter.searchPage(query(), 1, null, blockedAfterAuth.context))
      .rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' });
    expect(blockedAfterAuth.context.request).toHaveBeenCalledTimes(2);
  });

  it('uses only a unique BuyBox winner, the sole listing, or no listing facts when ambiguous', async () => {
    const winner = item('B000000002', { offersV2: { listings: [
      { isBuyBoxWinner: false, price: { money: { amount: 5, currency: 'USD' } }, availability: { type: 'IN_STOCK' } },
      { isBuyBoxWinner: true, price: { money: { amount: 9, currency: 'USD' } }, availability: { type: 'OUTOFSTOCK' } },
    ] } });
    const winningResult = await configured().adapter.searchPage(query(), 1, null, context(payload([winner])).context);
    expect(winningResult.items[0]!.record).toMatchObject({ price: 9, available: false });
    expect(winningResult.items[0]!.record.attributes).toMatchObject({ 'Availability type': 'OUTOFSTOCK' });

    const ambiguous = item('B000000003', { offersV2: { listings: [
      { isBuyBoxWinner: false, price: { money: { amount: 5, currency: 'USD' } }, availability: { type: 'IN_STOCK' } },
      { isBuyBoxWinner: false, price: { money: { amount: 9, currency: 'USD' } }, availability: { type: 'OUTOFSTOCK' } },
    ] } });
    const ambiguousResult = await configured().adapter.searchPage(query(), 1, null, context(payload([ambiguous])).context);
    expect(ambiguousResult.items[0]!.record).toMatchObject({ price: null, available: null });
    expect(ambiguousResult.items[0]!.record.attributes).not.toHaveProperty('Availability type');

    const soleListing = item('B000000009', { offersV2: { listings: [
      { isBuyBoxWinner: false, price: { money: { amount: '0', currency: 'USD' } }, availability: { type: 'UNAVAILABLE' } },
    ] } });
    const soleResult = await configured().adapter.searchPage(query(), 1, null, context(payload([soleListing])).context);
    expect(soleResult.items[0]!.record).toMatchObject({ price: null, available: false });

    const multipleWinners = item('B000000010', { offersV2: { listings: [
      { isBuyBoxWinner: true, price: { money: { amount: 5, currency: 'USD' } } },
      { isBuyBoxWinner: true, price: { money: { amount: 9, currency: 'USD' } } },
    ] } });
    const multipleWinnerResult = await configured().adapter.searchPage(query(), 1, null,
      context(payload([multipleWinners])).context);
    expect(multipleWinnerResult.items[0]!.record.price).toBeNull();

    const unknownAvailability = item('B000000004', { offersV2: { listings: [
      { price: { money: { amount: 4, currency: 'USD' } }, availability: { type: 'TEST_UNKNOWN_STOCK_STATE' } },
    ] } });
    const unknownResult = await configured().adapter.searchPage(query(), 1, null, context(payload([unknownAvailability])).context);
    expect(unknownResult.items[0]!.record).toMatchObject({ available: null, price: 4 });
    expect(unknownResult.items[0]!.record.attributes).toMatchObject({ 'Availability type': 'TEST_UNKNOWN_STOCK_STATE' });

    const availabilityCases: Array<[string, boolean | null]> = [
      ['IN_STOCK', true], ['INSTOCK', true], ['INSTOCKSCARCE', true],
      ['OUTOFSTOCK', false], ['UNAVAILABLE', false], ['OUT_OF_STOCK', null],
    ];
    for (const [type, available] of availabilityCases) {
      const source = item('B000000011', { offersV2: { listings: [{ availability: { type } }] } });
      const mapped = await configured().adapter.searchPage(query(), 1, null, context(payload([source])).context);
      expect(mapped.items[0]!.record.available).toBe(available);
      expect(mapped.items[0]!.record.attributes).toMatchObject({ 'Availability type': type });
    }
  });

  it('uses only one agreeing valid canonical GTIN and drops malformed ASIN records', async () => {
    const agreeing = item('B000000005', { itemInfo: { externalIds: {
      eans: { displayValues: ['036000291452', 'bad'] }, upcs: { displayValues: ['00036000291452'] },
    } } });
    const conflicting = item('B000000006', { itemInfo: { externalIds: {
      eans: { displayValues: ['036000291452'] }, upcs: { displayValues: ['4006381333931'] },
    } } });
    const invalid = item('B000000007', { itemInfo: { externalIds: {
      eans: { displayValues: ['00000000000000'] }, upcs: { displayValues: ['bad'] },
    } } });
    const malformed = item('bad-ASIN');
    const result = await configured().adapter.searchPage(query(), 1, null,
      context(payload([agreeing, conflicting, invalid, malformed], { searchResult: {
        items: [agreeing, conflicting, invalid, malformed], totalResultCount: 4,
      } })).context);
    expect(result.items.map(entry => entry.record.nativeId)).toEqual(['B000000005', 'B000000006', 'B000000007']);
    expect(result.items[0]!.record.identity).toEqual({ gtin: '00036000291452' });
    expect(result.items[1]!.record.identity).toBeUndefined();
    expect(result.items[2]!.record.identity).toBeUndefined();
    const normalized = await normalizeObservation(result.items[1]!.record, {
      providerId: 'creators_amazon', merchantId: 'amazon_us', currency: 'USD', now, ttlMs: DAY,
      imagePolicy: configured().adapter.descriptor.merchants[0]!.imagePolicy,
      destinationPolicy: configured().adapter.descriptor.merchants[0]!.destinationPolicy,
    });
    expect(normalized?.identity.basis).toBe('provider_scoped');
  });

  it('builds only a selected affiliate link with the configured tag and makes no request', async () => {
    const registration = configured();
    const merchant = registration.adapter.descriptor.merchants[0]!;
    const observation = await normalizeObservation({ nativeId: 'B000000008', title: 'TEST fixture item', currency: 'USD',
      destination: 'https://www.amazon.com/dp/B000000008', retrievedAt: now, expiresAt: now + DAY }, {
      providerId: 'creators_amazon', merchantId: 'amazon_us', currency: 'USD', now, ttlMs: DAY,
      imagePolicy: merchant.imagePolicy, destinationPolicy: merchant.destinationPolicy,
    });
    expect(observation).not.toBeNull();
    const ctx = context();
    expect(registration.adapter.buildDestination!(merchant, observation!)).toEqual({
      url: 'https://www.amazon.com/dp/B000000008?tag=test-creators-20', affiliate: true,
      disclosure: 'Amazon affiliate link',
    });
    expect(ctx.request).not.toHaveBeenCalled();
    await expect(Promise.resolve().then(() => registration.adapter.buildDestination!(merchant,
      { ...observation!, destination: 'https://www.amazon.com/dp/B000000009' }))).rejects.toMatchObject({
      code: 'PROVIDER_UNAVAILABLE',
    });
  });
});
