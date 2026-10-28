import { env } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ProviderBroker, type BrokerBudget } from '../src/core/broker';
import type { StoredCatalogProduct } from '../src/core/catalog';
import { RuntimeFault, settings } from '../src/core/model';
import { CoreStore } from '../src/core/store';
import type { ProviderRegistration, ProviderRequest } from '../src/providers/types';
import { ProviderRegistry } from '../src/providers/registry';
import { catalogDirectory } from '../src/providers/catalog-directory';
import { creatorsAmazonProvider } from '../src/providers/creators-amazon';
import { serpapiAmazonProvider } from '../src/providers/serpapi-amazon';
import { exampleInventoryProvider, exampleOrganicProvider } from './provider-sdk-example';

const db = Reflect.get(env, 'DB') as D1Database;
const store = new CoreStore<StoredCatalogProduct>(db);
const tables = ['runtime_revisions', 'runtime_lists', 'runtime_operations', 'runtime_snapshots',
  'runtime_cache', 'runtime_leases', 'runtime_provider_requests', 'runtime_workspaces'];

beforeAll(async () => {
  const migrations = Reflect.get(env, 'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1];
  await applyD1Migrations(db, migrations);
});
beforeEach(async () => { await db.batch(tables.map(table => db.prepare(`DELETE FROM ${table}`))); });

const ORGANIC_SECRET = 'TEST_FIXTURE_ORGANIC_API_SECRET';
const HEADER_SECRET = 'TEST_FIXTURE_DYNAMIC_HEADER_SECRET';
const BEARER_SECRET = 'TEST_FIXTURE_DYNAMIC_BEARER_SECRET';
const organic = () => exampleOrganicProvider(ORGANIC_SECRET);
const inventory = () => exampleInventoryProvider('TEST_FIXTURE_INVENTORY_API_SECRET');

function budget(maximum = 10, owner = 'TEST_FIXTURE_OWNER'): BrokerBudget {
  return { maximum, owner, usage: { attempted: 0, cacheHits: 0, replayed: false, confirmed: 0, possible: 0 } };
}

function request(patch: Partial<ProviderRequest> = {}): ProviderRequest {
  return {
    operation: 'catalog', method: 'GET',
    url: 'https://catalog-a.example.test/search?q=TEST%20FIXTURE%20query',
    headers: { Accept: 'application/json' }, ...patch,
  };
}

function createHarness(options: {
  liveRequests?: boolean;
  dailyCap?: number;
  ttlMs?: number;
  timeoutMs?: number;
  configuredSecrets?: readonly string[];
  fetcher?: (url: string, init: RequestInit) => Promise<Response>;
} = {}) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetcher = options.fetcher ?? (async () => Response.json({ result: 'TEST FIXTURE response' }));
  const countedFetcher = async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return fetcher(url, init);
  };
  const clock = () => Date.UTC(2026, 9, 25, 12);
  const config = settings({
    apiKey: 'TEST_FIXTURE_CONFIG_SECRET', liveRequests: options.liveRequests ?? true,
    dailyCap: options.dailyCap ?? 20, monthlyCap: 100, lifetimeCap: 100, workspaceCap: 20,
    ttlMs: options.ttlMs ?? 60_000, timeoutMs: options.timeoutMs ?? 15_000,
    baseUrl: 'https://aislemarker.example.test',
  });
  return {
    broker: new ProviderBroker(store, config, clock, countedFetcher, options.configuredSecrets),
    calls, clock,
  };
}

async function requestRows() {
  return db.prepare(`SELECT provider,operation,state,created_at FROM runtime_provider_requests
    ORDER BY created_at,rowid`).all<{ provider: string; operation: string; state: string; created_at: number }>();
}

describe('ProviderBroker — synthetic transport fixtures only', () => {
  it('meters auth and catalog attempts against the same actual provider using one budget', async () => {
    const h = createHarness();
    const use = budget(4);
    const registration = organic();
    const auth = await h.broker.request(registration, request({ operation: 'auth', method: 'POST' }), use);
    const catalog = await h.broker.request(registration, request(), use);

    expect(auth.status).toBe(200);
    expect(catalog.status).toBe(200);
    expect(h.calls).toHaveLength(2);
    expect(h.calls.every(call => call.init.redirect === 'manual')).toBe(true);
    expect(use.usage).toMatchObject({ attempted: 2, confirmed: 2, possible: 0 });
    expect((await requestRows()).results.map(row => [row.provider, row.state])).toEqual([
      ['example_organic', 'completed'], ['example_organic', 'completed'],
    ]);
  });

  it('enforces the exact shared global cap across concurrent provider IDs', async () => {
    let dispatches = 0;
    const h = createHarness({ dailyCap: 2, fetcher: async () => {
      dispatches++;
      await Promise.resolve();
      return Response.json({ result: 'TEST FIXTURE concurrent response' });
    } });
    const calls = [
      [organic(), request()], [inventory(), request({ url: 'https://catalog-b.example.test/search?q=TEST%20FIXTURE' })],
      [organic(), request()], [inventory(), request({ url: 'https://catalog-b.example.test/search?q=TEST%20FIXTURE' })],
    ] as const;
    const outcomes = await Promise.all(calls.map(([registration, providerRequest]) =>
      h.broker.request(registration, providerRequest, budget(10)).then(() => 'reserved', error => {
        if (error instanceof RuntimeFault && error.code === 'QUOTA_EXCEEDED') return 'denied';
        throw error;
      })));

    expect(outcomes.filter(value => value === 'reserved')).toHaveLength(2);
    expect(outcomes.filter(value => value === 'denied')).toHaveLength(2);
    expect(dispatches).toBe(2);
    expect((await requestRows()).results).toHaveLength(2);
  });

  it('applies a shared request-local ceiling before concurrent D1 reservations', async () => {
    let dispatches = 0;
    const h = createHarness({ fetcher: async () => {
      dispatches++;
      return Response.json({ result: 'TEST FIXTURE local cap response' });
    } });
    const use = budget(1);
    const attempts = await Promise.all([
      h.broker.request(organic(), request(), use).then(() => 'reserved', error => {
        if (error instanceof RuntimeFault && error.code === 'CALL_LIMIT_REACHED') return 'limited';
        throw error;
      }),
      h.broker.request(inventory(), request({ url: 'https://catalog-b.example.test/search?q=TEST%20FIXTURE' }), use).then(() => 'reserved', error => {
        if (error instanceof RuntimeFault && error.code === 'CALL_LIMIT_REACHED') return 'limited';
        throw error;
      }),
    ]);

    expect(attempts.filter(value => value === 'reserved')).toHaveLength(1);
    expect(attempts.filter(value => value === 'limited')).toHaveLength(1);
    expect(use.usage.attempted).toBe(1);
    expect(dispatches).toBe(1);
    expect((await requestRows()).results).toHaveLength(1);
  });

  it('rejects zero budget, disabled registrations, disabled live requests, and invalid envelopes before reservation', async () => {
    const h = createHarness();
    const registration = organic();
    const denied = [
      [registration, request(), budget(0)],
      [{ ...registration, enabled: false }, request(), budget()],
      [registration, request({ url: 'https://elsewhere.example.test/search?q=x' }), budget()],
      [registration, request({ method: 'DELETE' as ProviderRequest['method'] }), budget()],
      [registration, request({ headers: { Host: 'elsewhere.example.test' } }), budget()],
      [registration, request({ headers: { Cookie: 'TEST_FIXTURE_COOKIE' } }), budget()],
    ] as const;
    for (const [candidate, providerRequest, use] of denied) {
      await expect(h.broker.request(candidate, providerRequest, use)).rejects.toBeInstanceOf(RuntimeFault);
      expect(use.usage.attempted).toBe(0);
    }
    const offline = createHarness({ liveRequests: false });
    await expect(offline.broker.request(registration, request(), budget())).rejects.toBeInstanceOf(RuntimeFault);

    expect(h.calls).toHaveLength(0);
    expect(offline.calls).toHaveLength(0);
    expect((await requestRows()).results).toHaveLength(0);
  });

  it('charges HTTP errors, malformed JSON, oversized replies, and thrown fetches without retries', async () => {
    const cases: Array<{ label: string; fetcher: (url: string, init: RequestInit) => Promise<Response>; expected?: number }> = [
      { label: 'http error', fetcher: async () => Response.json({ error: 'TEST FIXTURE http failure' }, { status: 500 }), expected: 500 },
      { label: 'malformed JSON', fetcher: async () => new Response('{not-json', { status: 200 }) },
      { label: 'oversized response', fetcher: async () => new Response('x'.repeat(2_000_001), { status: 200 }) },
      { label: 'ambiguous throw', fetcher: async () => { throw new Error(`TEST_FIXTURE_SECRET https://catalog-a.example.test/search?q=${ORGANIC_SECRET}`); } },
    ];
    let dispatches = 0;
    const outcomes: string[] = [];
    for (const testCase of cases) {
      const h = createHarness({ fetcher: async (url, init) => {
        dispatches++;
        return testCase.fetcher(url, init);
      } });
      const use = budget();
      try {
        const reply = await h.broker.request(organic(), request(), use);
        outcomes.push(`status:${reply.status}`);
        if (testCase.expected !== undefined) expect(reply.status).toBe(testCase.expected);
        else throw new Error(`Expected ${testCase.label} to fail closed`);
      } catch (error) {
        if (testCase.expected !== undefined) throw error;
        expect(error).toBeInstanceOf(RuntimeFault);
        expect((error as RuntimeFault).code).toBe('PROVIDER_UNAVAILABLE');
        expect(String(error)).not.toContain(ORGANIC_SECRET);
        outcomes.push('provider_unavailable');
      }
      expect(use.usage.attempted).toBe(1);
      expect(use.usage.possible).toBe(1);
      expect((await requestRows()).results).toHaveLength(outcomes.length);
    }
    expect(dispatches).toBe(4);
    expect(outcomes).toEqual(['status:500', 'provider_unavailable', 'provider_unavailable', 'provider_unavailable']);
    expect((await requestRows()).results.every(row => row.state === 'possibly_consumed')).toBe(true);
  });

  it('does not follow redirects and marks the attempt possibly consumed', async () => {
    let dispatches = 0;
    const h = createHarness({ fetcher: async (_url, init) => {
      dispatches++;
      expect(init.redirect).toBe('manual');
      return new Response(null, { status: 302, headers: { Location: 'https://elsewhere.example.test/' } });
    } });
    const use = budget();
    const reply = await h.broker.request(organic(), request(), use);
    expect(reply.status).toBe(302);
    expect(dispatches).toBe(1);
    expect(use.usage).toMatchObject({ attempted: 1, confirmed: 0, possible: 1 });
    expect((await requestRows()).results.map(row => row.state)).toEqual(['possibly_consumed']);
  });

  it('bounds the fetch by the configured timeout without a long fixture delay', async () => {
    let dispatches = 0;
    const h = createHarness({ timeoutMs: 20, fetcher: async (_url, init) => {
      dispatches++;
      const signal = init.signal as AbortSignal;
      await new Promise<never>((_resolve, reject) => {
        if (signal.aborted) reject(new Error('TEST FIXTURE aborted'));
        else signal.addEventListener('abort', () => reject(new Error('TEST FIXTURE aborted')), { once: true });
      });
      throw new Error('unreachable');
    } });
    const use = budget();
    await expect(h.broker.request(organic(), request(), use)).rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' });
    expect(dispatches).toBe(1);
    expect(use.usage).toMatchObject({ attempted: 1, possible: 1 });
  });

  it('redacts secrets from reversible URI and JSON string encodings while preserving safe URI text', () => {
    const secret = 's"ecret/+é';
    const spacedSecret = 'token with spaces';
    const h = createHarness({ configuredSecrets: [secret, spacedSecret] });
    const fullyPercentEncoded = [...new TextEncoder().encode(secret)]
      .map(byte => `%${byte.toString(16).padStart(2, '0')}`).join('');
    const jsonEscaped = 's\\"ecret\\/+\\u00e9';
    const values = [
      `https://shop-a.example.test/item/x?tag=${encodeURIComponent(secret)}`,
      `https://shop-a.example.test/item/x?tag=${fullyPercentEncoded}`,
      `https://shop-a.example.test/item/x?tag=${encodeURIComponent(encodeURIComponent(secret))}`,
      `https://shop-a.example.test/item/x?tag=${jsonEscaped}`,
      `broken%prefix https://shop-a.example.test/item/x?tag=${encodeURIComponent(secret)}`,
      'https://shop-a.example.test/item/x?tag=token+with+spaces',
    ];
    for (const value of values) expect(h.broker.clean(value)).toBe('[redacted]');
    const safeUri = 'https://shop-a.example.test/item/x?tag=safe-value';
    expect(h.broker.clean(safeUri)).toBe(safeUri);
    expect(h.broker.clean('https://shop-a.example.test/item/x?tag=safe%value'))
      .toBe('https://shop-a.example.test/item/x?tag=safe%value');
  });

  it('keeps raw catalog transport private while redacting an echoed destination from D1 snapshot', async () => {
    const secret = 's"ecret/+é';
    const nativeDestination = `https://shop-a.example.test/item/x?tag=${encodeURIComponent(secret)}`;
    const h = createHarness({ fetcher: async () => Response.json({ destination: nativeDestination }) });
    const base = organic();
    const registration = { ...base, secrets: [...base.secrets, secret] };
    const reply = await h.broker.request(registration, request(), budget());
    expect(reply.payload).toEqual({ destination: nativeDestination });
    const snapshots = await db.prepare('SELECT parameters_json,payload_json FROM runtime_snapshots')
      .all<{ parameters_json: string; payload_json: string }>();
    expect(snapshots.results).toHaveLength(1);
    expect(JSON.parse(snapshots.results[0]!.payload_json)).toEqual({ destination: '[redacted]' });
    expect(JSON.stringify(snapshots.results)).not.toContain(secret);
    expect(JSON.stringify(snapshots.results)).not.toContain(encodeURIComponent(secret));
  });

  it('returns bounded response headers and raw payload privately, and supports text protocol replies', async () => {
    const body = '<page>TEST_FIXTURE_CONFIG_SECRET opaque-page-two</page>';
    const h = createHarness({ fetcher: async () => new Response(body, { headers: {
      'Content-Type': 'application/xml', Link: '</search?page=2>; rel="next"', 'Set-Cookie': 'private=ignored',
    } }) });
    const reply = await h.broker.request(organic(), request({ responseFormat: 'text' }), budget());
    expect(reply.payload).toBe(body);
    expect(reply.headers).toEqual({ 'content-type': 'application/xml', link: '</search?page=2>; rel="next"' });
    expect(JSON.stringify(reply.headers)).not.toContain('private=ignored');
    const snapshot = await db.prepare('SELECT payload_json,parameters_json FROM runtime_snapshots').first<{payload_json:string;parameters_json:string}>();
    expect(snapshot?.payload_json).toBe('"[redacted]"');
    expect(snapshot?.parameters_json).not.toContain('link');
  });

  it('rejects invalid response format before reservation and charges oversized response headers once', async () => {
    const h = createHarness({ fetcher: async () => new Response('ok', { headers: { 'x-large': 'x'.repeat(16_400) } }) });
    const invalid = budget();
    await expect(h.broker.request(organic(), request({ responseFormat: 'xml' as 'json' }), invalid))
      .rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' });
    expect(invalid.usage.attempted).toBe(0);
    const charged = budget();
    await expect(h.broker.request(organic(), request({ responseFormat: 'text' }), charged))
      .rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' });
    expect(charged.usage).toMatchObject({ attempted: 1, possible: 1 });
    expect(h.calls).toHaveLength(1);
    expect((await requestRows()).results).toHaveLength(1);
  });

  it('does not persist URL-encoded or JSON-escaped dynamic credentials', async () => {
    const secret = 's"ecret/+é';
    const h = createHarness({ fetcher: async () => Response.json({ title: `TEST fixture ${secret}` }) });
    const registration = organic();
    registration.adapter.descriptor = { ...registration.adapter.descriptor,
      apiPolicy: { ...registration.adapter.descriptor.apiPolicy, queryKeys: ['q', 'token'] } };
    const reply = await h.broker.request(registration, request({ method: 'POST',
      url: `https://catalog-a.example.test/search?q=TEST&token=${encodeURIComponent(secret)}`,
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: secret }),
    }), budget());
    expect(JSON.stringify(reply.payload)).not.toContain(secret);
    const rows = await db.prepare('SELECT parameters_json,payload_json FROM runtime_snapshots')
      .all<{ parameters_json: string; payload_json: string }>();
    expect(rows.results).toHaveLength(1);
    for (const row of rows.results) {
      expect(decodeURIComponent(row.parameters_json)).not.toContain(secret);
      const parameters = JSON.parse(row.parameters_json) as Record<string, unknown>;
      if (typeof parameters.url === 'string') expect(new URL(parameters.url).searchParams.get('token')).not.toBe(secret);
      if (typeof parameters.body === 'string') expect(JSON.parse(parameters.body).token).not.toBe(secret);
    }
  });

  it('keeps raw auth payload private but redacts dynamic request secrets from catalog, snapshots, and clean output', async () => {
    const authResponseToken = 'TEST_FIXTURE_AUTH_RESPONSE_TOKEN';
    const echoed = {
      title: `TEST FIXTURE ordinary text ${BEARER_SECRET} ${HEADER_SECRET} ${ORGANIC_SECRET}`,
      access_token: authResponseToken,
      echoedAuthorization: `Bearer ${BEARER_SECRET}`,
      echoedHeader: HEADER_SECRET,
    };
    const h = createHarness({ fetcher: async () => Response.json(echoed, { headers: { 'X-Access-Token': authResponseToken } }) });
    const registration = organic();
    const authenticated = request({
      operation: 'auth', method: 'POST',
      headers: { Authorization: `Bearer ${BEARER_SECRET}`, 'X-Client-Secret': HEADER_SECRET },
    });
    const rawAuth = await h.broker.request(registration, authenticated, budget());
    expect(rawAuth.payload).toEqual(echoed);
    expect(rawAuth.headers['x-access-token']).toBe(authResponseToken);

    const catalogReply = await h.broker.request(registration, request({
      headers: { Authorization: `Bearer ${BEARER_SECRET}`, 'X-Client-Secret': HEADER_SECRET },
    }), budget());
    expect(catalogReply.payload).toEqual(echoed);
    expect(JSON.stringify(h.broker.clean(catalogReply.payload))).not.toContain(BEARER_SECRET);
    expect(JSON.stringify(h.broker.clean(catalogReply.payload))).not.toContain(HEADER_SECRET);
    expect(JSON.stringify(h.broker.clean(catalogReply.payload))).not.toContain(ORGANIC_SECRET);
    expect(JSON.stringify(h.broker.clean(catalogReply.payload))).not.toContain(authResponseToken);
    const cleaned = h.broker.clean(echoed);
    expect(JSON.stringify(cleaned)).not.toContain(BEARER_SECRET);
    expect(JSON.stringify(cleaned)).not.toContain(HEADER_SECRET);
    expect(JSON.stringify(cleaned)).not.toContain(ORGANIC_SECRET);

    const snapshots = await db.prepare('SELECT parameters_json,payload_json,expires_at FROM runtime_snapshots ORDER BY rowid')
      .all<{ parameters_json: string; payload_json: string; expires_at: number }>();
    expect(snapshots.results).toHaveLength(2);
    for (const snapshot of snapshots.results) {
      const serialized = JSON.stringify(snapshot);
      expect(serialized).not.toContain(BEARER_SECRET);
      expect(serialized).not.toContain(HEADER_SECRET);
      expect(serialized).not.toContain(ORGANIC_SECRET);
      expect(serialized).not.toContain(authResponseToken);
    }
    const rows = await requestRows();
    expect(rows.results).toHaveLength(2);
    expect(snapshots.results[0]?.expires_at).toBe(h.clock() + 60_000);
    const persisted = await db.prepare('SELECT parameters_json,payload_json FROM runtime_snapshots').all();
    expect(JSON.stringify(persisted.results)).not.toContain('TEST_FIXTURE_CONFIG_SECRET');
  });
});

describe('catalog directory projection', () => {
  const registrationWithMarkets = (source: ProviderRegistration, markets: Array<{ countries: string[]; currencies: string[]; label?: string }>) => {
    const merchants = source.adapter.descriptor.merchants.map((merchant, index) => ({ ...merchant,
      ...(markets[index] ?? markets[0]), label: markets[index]?.label ?? markets[0]?.label ?? merchant.label }));
    return { ...source, adapter: { ...source.adapter,
      descriptor: { ...source.adapter.descriptor, merchants } } } as ProviderRegistration;
  };

  it('returns only enabled descriptors with exact selector and empty registries', () => {
    const enabled = serpapiAmazonProvider('TEST_FIXTURE_SERPAPI_SECRET');
    const disabled = { ...creatorsAmazonProvider({ clientId: 'TEST_FIXTURE_CLIENT', clientSecret: 'TEST_FIXTURE_SECRET' }), enabled: false };
    expect(catalogDirectory(new ProviderRegistry([enabled, disabled]))).toEqual({ catalogs: [{
      merchant_id: 'amazon_us', label: 'Amazon US', search_selector: { merchant_filter: ['amazon_us'] },
      supported_markets: [{ country: 'US', currency: 'USD' }],
    }] });
    expect(catalogDirectory(new ProviderRegistry([]))).toEqual({ catalogs: [] });
  });

  it('discovers new merchants, unions duplicate merchant markets without cross-adapter combinations, and sorts deterministically', () => {
    const amazonA = registrationWithMarkets(serpapiAmazonProvider('TEST_FIXTURE_SERPAPI_SECRET'), [
      { countries: ['US'], currencies: ['USD'] },
    ]);
    const amazonB = registrationWithMarkets(creatorsAmazonProvider({ clientId: 'TEST_FIXTURE_CLIENT', clientSecret: 'TEST_FIXTURE_SECRET', partnerTag: 'aislemarker-20' }), [
      { countries: ['CA'], currencies: ['CAD'], label: 'Amazon Canada' },
    ]);
    const organic = exampleOrganicProvider('TEST_FIXTURE_ORGANIC_API_SECRET');
    const registry = new ProviderRegistry([organic, amazonB, amazonA]);
    const descriptorsBefore = JSON.stringify(registry.registrations.map(item => item.adapter.descriptor));
    const directory = catalogDirectory(registry);
    expect(directory.catalogs.map(catalog => catalog.merchant_id)).toEqual(['amazon_us', 'organic_shop']);
    expect(directory.catalogs[0]).toEqual({ merchant_id: 'amazon_us', label: 'Amazon Canada',
      search_selector: { merchant_filter: ['amazon_us'] }, supported_markets: [
        { country: 'CA', currency: 'CAD' }, { country: 'US', currency: 'USD' },
      ] });
    const reversed = catalogDirectory(new ProviderRegistry([amazonA, amazonB, organic]));
    expect(reversed).toEqual(directory);
    expect(JSON.stringify(registry.registrations.map(item => item.adapter.descriptor))).toBe(descriptorsBefore);
    const serialized = JSON.stringify(directory);
    for (const secret of ['TEST_FIXTURE_SERPAPI_SECRET', 'TEST_FIXTURE_CLIENT', 'TEST_FIXTURE_SECRET',
      'serpapi', 'creators_amazon', 'serpapi.com', 'creatorsapi.amazon', 'api.amazon.com']) {
      expect(serialized).not.toContain(secret);
    }
  });
});
