import { describe, expect, it, vi } from 'vitest';
import { ProviderRegistry } from '../src/providers/registry.ts';
import type { CatalogProvider, CatalogQuery, ProviderRegistration } from '../src/providers/types.ts';

const urlPolicy = (hosts: string[], pathPrefixes: string[], queryKeys: string[] = []) => ({ hosts, pathPrefixes, queryKeys });
const merchant = (overrides: Record<string, unknown> = {}) => ({
  id: 'merchant-a', label: 'Merchant A', countries: ['US'], currencies: ['USD'],
  destinationPolicy: urlPolicy(['shop.example.test'], ['/product/']),
  imagePolicy: urlPolicy([], []), affiliateRequired: false, ...overrides,
});
const descriptor = (overrides: Record<string, unknown> = {}) => ({
  id: 'provider-a', version: '1.0.0', merchants: [merchant()],
  apiPolicy: urlPolicy(['api.example.test'], ['/v1/']), constraints: { price: ['gte', 'lte'] },
  nativeSorts: ['relevance', 'price_asc'], maxPageSize: 20, ttlMs: 60_000, ...overrides,
});
const adapter = (overrides: Record<string, unknown> = {}) => ({
  descriptor: descriptor(), searchPage: vi.fn(async () => ({ items: [], nextCursor: null, exhausted: true })),
  buildDestination: vi.fn(() => ({ url: 'https://shop.example.test/product/1', affiliate: false, disclosure: null })),
  ...overrides,
}) as CatalogProvider;
const registration = (id = 'provider-a', overrides: Record<string, unknown> = {}) => ({
  adapter: adapter({ descriptor: descriptor({ id }) }), enabled: true, secrets: ['private-token'], ...overrides,
}) as ProviderRegistration;
const query = (overrides: Record<string, unknown> = {}) => ({
  query_id: 'query_00000001', query: 'coffee', country: 'US', currency: 'USD', merchant_filter: [],
  sort: 'relevance', constraints: [], pages: 1, max_results: 10, ...overrides,
}) as unknown as CatalogQuery;

describe('private provider registry', () => {
  it('accepts arbitrary providers and merchants and returns registrations without exposing public data', () => {
    const reg = registration('provider.new-1', { adapter: adapter({ descriptor: descriptor({ id: 'provider.new-1',
      merchants: [merchant({ id: 'retailer.new-1' })] }) }) });
    const registry = new ProviderRegistry([reg]);
    expect(registry.get('provider.new-1')?.adapter.descriptor.id).toBe('provider.new-1');
    expect(registry.select(query())).toHaveLength(1);
    expect(registry.select(query())[0].merchants.map(item => item.id)).toEqual(['retailer.new-1']);
  });

  it('filters by enabled state, country, currency and merchant selection in registration order', () => {
    const first = registration('provider-first');
    const disabled = registration('provider-disabled', { enabled: false });
    const second = registration('provider-second');
    const registry = new ProviderRegistry([first, disabled, second]);
    expect(registry.get('provider-disabled')?.enabled).toBe(false);
    expect(registry.select(query()).map(item => item.registration.adapter.descriptor.id))
      .toEqual(['provider-first', 'provider-second']);
    expect(registry.select(query({ country: 'CA' }))).toEqual([]);
    expect(registry.select(query({ currency: 'CAD' }))).toEqual([]);
    expect(registry.select(query({ merchant_filter: ['no-such-merchant'] }))).toEqual([]);
    expect(registry.select(query({ merchant_filter: ['merchant-a'] })).map(item => item.registration.adapter.descriptor.id))
      .toEqual(['provider-first', 'provider-second']);
    expect(() => registry.select({ ...query(), country: 'bad' } as never)).toThrowError(new Error('INVALID_INPUT'));
  });

  it('reports only required unsupported constraints and keeps the provider selectable', () => {
    const registry = new ProviderRegistry([registration()]);
    expect(registry.select(query({ constraints: [{ key: 'rating', operator: 'gte', value: 4 }] })))
      .toMatchObject([{ registration: { adapter: { descriptor: { id: 'provider-a' } } }, unsupportedConstraints: ['rating'] }]);
    expect(registry.select(query({ constraints: [{ key: 'rating', operator: 'gte', value: 4, required: false }] })))
      .toMatchObject([{ unsupportedConstraints: [] }]);
    expect(registry.select(query({ constraints: [{ key: 'price', operator: 'gt', value: 10 },
      { key: 'rating', operator: 'lt', value: 5 }] }))[0].unsupportedConstraints).toEqual(['price', 'rating']);
    expect(registry.select(query({ constraints: [{ key: 'constructor', operator: 'eq', value: 'x' }] }))[0]
      .unsupportedConstraints).toEqual(['constructor']);
  });

  it('allows an honest empty registry and rejects malformed selection queries closed', () => {
    expect(new ProviderRegistry([]).select(query())).toEqual([]);
    expect(() => new ProviderRegistry([]).select({ country: 'US' } as never)).toThrowError(new Error('INVALID_INPUT'));
    expect(() => new ProviderRegistry([]).select(null as never)).toThrowError(new Error('INVALID_INPUT'));
  });

  it('enforces registry, descriptor, merchant, constraint and sort bounds strictly', () => {
    expect(() => new ProviderRegistry(Array.from({ length: 9 }, (_, index) => registration(`provider-${index}`))))
      .toThrowError(new Error('INVALID_PROVIDER'));
    expect(() => new ProviderRegistry(Array.from({ length: 33 }, (_, index) => registration(`provider-${index}`, { enabled: false }))))
      .toThrowError('INVALID_PROVIDER');
    expect(() => new ProviderRegistry([registration(), registration()])).toThrowError('INVALID_PROVIDER');
    expect(() => new ProviderRegistry([registration('provider-disabled', { enabled: false }),
      registration('provider-disabled')])).toThrowError('INVALID_PROVIDER');
    expect(() => new ProviderRegistry([registration('provider-a', { enabled: 'yes' }) as never])).toThrowError('INVALID_PROVIDER');
    expect(() => new ProviderRegistry([registration('provider-a', { secrets: [''] })])).toThrowError('INVALID_PROVIDER');
    expect(() => new ProviderRegistry([registration('provider-a', { secrets: ['same', 'same'] })])).toThrowError('INVALID_PROVIDER');
    expect(() => new ProviderRegistry([registration('provider-a', { secrets: ['x'.repeat(8193)] })])).toThrowError('INVALID_PROVIDER');
    expect(() => new ProviderRegistry([registration('provider-a', { adapter: adapter({ extra: true }) })]))
      .toThrowError('INVALID_PROVIDER');
    expect(() => new ProviderRegistry([registration('provider-a', { adapter: adapter({ searchPage: null }) })]))
      .toThrowError('INVALID_PROVIDER');
    const bad = (mutate: (base: ReturnType<typeof descriptor>) => Record<string, unknown>) => {
      const d = mutate(descriptor());
      expect(() => new ProviderRegistry([registration('provider-a', { adapter: adapter({ descriptor: d }) })]))
        .toThrowError(new Error('INVALID_PROVIDER'));
    };
    bad(d => ({ ...d, extra: true }));
    bad(d => ({ ...d, id: 'bad id' }));
    bad(d => ({ ...d, version: 'v'.repeat(65) }));
    bad(d => ({ ...d, merchants: [] }));
    bad(d => ({ ...d, merchants: [merchant(), merchant()] }));
    bad(d => ({ ...d, apiPolicy: { hosts: ['*.example.test'], pathPrefixes: ['/'], queryKeys: [] } }));
    bad(d => ({ ...d, constraints: { price: ['gte', 'gte'] } }));
    bad(d => ({ ...d, constraints: { 'bad key': ['gte'] } }));
    bad(d => ({ ...d, constraints: { price: [] } }));
    bad(d => ({ ...d, nativeSorts: ['price_asc'] }));
    bad(d => ({ ...d, nativeSorts: ['relevance', 'relevance'] }));
    bad(d => ({ ...d, maxPageSize: 0 }));
    bad(d => ({ ...d, ttlMs: 86_400_001 }));
    bad(d => ({ ...d, apiPolicy: { hosts: ['api.example.test'], pathPrefixes: [], queryKeys: [] } }));
    bad(d => ({ ...d, merchants: [merchant({ imagePolicy: urlPolicy([], ['/image/']) })] }));
    bad(d => ({ ...d, merchants: [merchant({ destinationPolicy: urlPolicy(['shop.example.test'], []) })] }));
    bad(d => ({ ...d, merchants: [merchant({ countries: ['us'] })] }));
    bad(d => ({ ...d, merchants: [merchant({ currencies: ['usd'] })] }));
    bad(d => ({ ...d, nativeSorts: ['invalid'] }));
    bad(d => ({ ...d, merchants: [merchant({ extra: true })] }));
    bad(d => ({ ...d, merchants: [merchant({ affiliateRequired: 'false' })] }));
  });

  it('validates URL policy safety and allows explicit deny-all image policies', () => {
    const goodDenyAll = registration();
    expect(new ProviderRegistry([goodDenyAll]).select(query())).toHaveLength(1);
    for (const policy of [
      urlPolicy([], ['/']), urlPolicy(['api.example.test'], []),
      urlPolicy(['*.example.test'], ['/']), urlPolicy(['localhost'], ['/']),
      urlPolicy(['api.example.test'], ['/../admin']), urlPolicy(['api.example.test'], ['/v1/%2fadmin']),
      urlPolicy(['api.example.test'], ['/'], ['bad key']), urlPolicy(['api.example.test'], ['/'], ['token', 'token']),
    ]) {
      expect(() => new ProviderRegistry([registration('provider-a', { adapter: adapter({
        descriptor: descriptor({ apiPolicy: policy }),
      }) })])).toThrowError('INVALID_PROVIDER');
    }
    const apiKeyPolicy = urlPolicy(['api.example.test'], ['/v1/'], ['api_key']);
    const allowedKeyRegistration = registration('provider-a', { secrets: ['different-real-secret'], adapter: adapter({
      descriptor: descriptor({ apiPolicy: apiKeyPolicy }),
    }) });
    expect(new ProviderRegistry([allowedKeyRegistration]).select(query())).toHaveLength(1);
  });

  it('rejects configured secrets embedded in descriptor strings and snapshots caller-owned data', () => {
    const secret = 's"ecret-token';
    const leaked = registration('provider-a', { secrets: [secret], adapter: adapter({
      descriptor: descriptor({ merchants: [merchant({ label: `Store ${secret}` })] }),
    }) });
    expect(() => new ProviderRegistry([leaked])).toThrowError(new Error('INVALID_PROVIDER'));

    for (const queryKey of ['real-private-secret', 'prefix-real-private-secret-suffix']) {
      const queryKeyLeak = registration('provider-a', { secrets: ['real-private-secret'], adapter: adapter({
        descriptor: descriptor({ apiPolicy: urlPolicy(['api.example.test'], ['/v1/'], [queryKey]) }),
      }) });
      expect(() => new ProviderRegistry([queryKeyLeak])).toThrowError(new Error('INVALID_PROVIDER'));
    }
    const credentialName = registration('provider-a', { secrets: ['different-real-secret'], adapter: adapter({
      descriptor: descriptor({ apiPolicy: urlPolicy(['api.example.test'], ['/v1/'], ['api_key']) }),
    }) });
    expect(new ProviderRegistry([credentialName]).select(query())).toHaveLength(1);

    const original = registration('provider-a', { secrets: ['original-secret'] });
    const search = original.adapter.searchPage;
    const registry = new ProviderRegistry([original]);
    (original.adapter.descriptor.merchants[0].countries as string[])[0] = 'CA';
    (original.adapter.descriptor.apiPolicy.hosts as string[])[0] = 'mutated.example.test';
    (original.secrets as string[])[0] = 'mutated-secret';
    original.adapter.searchPage = vi.fn(async () => ({ items: [], nextCursor: null, exhausted: false }));
    expect(registry.select(query()).map(item => item.merchants[0].countries)).toEqual([['US']]);
    expect(registry.get('provider-a')?.secrets).toEqual(['original-secret']);
    expect(registry.get('provider-a')?.adapter.searchPage).toBe(search);
    expect(Object.isFrozen(registry.get('provider-a')?.adapter.descriptor.merchants)).toBe(true);
    expect(Object.isFrozen(registry.get('provider-a')?.adapter.descriptor.apiPolicy.hosts)).toBe(true);
  });

  it('never fetches and never exposes prototype-like IDs through object indexing', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    try {
      const registry = new ProviderRegistry([registration()]);
      expect(registry.get('toString')).toBeUndefined();
      expect(registry.get('__proto__')).toBeUndefined();
      expect(registry.select(query())).toHaveLength(1);
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
