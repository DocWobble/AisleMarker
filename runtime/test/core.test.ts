import { env } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DAY, fingerprint, id, parseQuery, RuntimeFault, type JsonObject } from '../src/core/model';
import { searchParameters } from '../src/core/serpapi';
import { CatalogCore } from '../src/core/service';
import { CoreStore } from '../src/core/store';
import { directAffiliateLink } from '../src/core/affiliate';

const db = Reflect.get(env, 'DB') as D1Database;
const store = new CoreStore(db);
const tables = ['runtime_revisions', 'runtime_lists', 'runtime_operations', 'runtime_snapshots', 'runtime_cache', 'runtime_leases', 'runtime_provider_requests', 'runtime_workspaces'];
beforeAll(async () => {
  const migrations = Reflect.get(env, 'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1];
  await applyD1Migrations(db, migrations);
});
beforeEach(async () => { await db.batch(tables.map(t => db.prepare(`DELETE FROM ${t}`))); });

function record(n = 1, fields: JsonObject = {}): JsonObject {
  const asin = `B${String(n).padStart(9, '0')}`;
  return { asin, title: `TEST FIXTURE product ${n}`, position: n, sponsored: false,
    extracted_price: n * 10, rating: 4.5, reviews: n, prime: true,
    thumbnail: `https://m.media-amazon.com/images/I/test-fixture-${n}.jpg`,
    link: `https://www.amazon.com/dp/${asin}`, ...fields };
}
function harness(options: { records?: JsonObject[]; delay?: number; dailyCap?: number; monthlyCap?: number; failure?: boolean; tag?: string; ttlMs?: number; status?: number; oversized?: boolean } = {}) {
  let now = Date.UTC(2026, 9, 17);
  let active = 0;
  let maximumActive = 0;
  const calls: URL[] = [];
  const core = new CatalogCore(store, {
    apiKey: 'TEST_FIXTURE_SECRET', liveRequests: true, dailyCap: options.dailyCap ?? 50,
    monthlyCap: options.monthlyCap ?? 250, associatesTag: options.tag,
    ttlMs: options.ttlMs ?? DAY,
  }, () => now, async (url, init) => {
    expect(init.redirect).toBe('manual');
    const u = new URL(url);
    expect(u.origin).toBe('https://serpapi.com');
    calls.push(u); active++; maximumActive = Math.max(maximumActive, active);
    try {
      if (options.delay) await new Promise(resolve => setTimeout(resolve, options.delay));
      if (options.failure) throw new Error(`TEST FIXTURE ambiguous network failure ${url}`);
      if (options.status) return Response.json({ error: 'TEST FIXTURE rejection', api_key: 'TEST_FIXTURE_SECRET' }, { status: options.status });
      if (options.oversized) return new Response('x'.repeat(2_000_001));
      const params = Object.fromEntries(u.searchParams);
      const metadata = { id: 'TEST_FIXTURE_PROVIDER_ID', status: 'Success' };
      if (params.engine === 'amazon_product') return Response.json({ search_metadata: metadata, search_parameters: params,
        product_results: { ...record(1), asin: params.asin, title: 'TEST FIXTURE detailed product', extracted_price: 9, rating: 4.4 },
        about_item: ['TEST FIXTURE HDMI port'], product_details: { rating: 4.5 },
      });
      return Response.json({ search_metadata: metadata, search_parameters: params, organic_results: options.records ?? [record()] });
    } finally { active--; }
  });
  return { core, calls, advance: (ms: number) => { now += ms; }, maxActive: () => maximumActive };
}

async function seedProviderRequest(provider: string, state: 'reserved' | 'possibly_consumed', now: number, workspaceId: string | null = null) {
  const stamp = new Date(now).toISOString();
  await db.prepare(`INSERT INTO runtime_provider_requests(id,provider,operation,created_at,day,month,state,workspace_id)
    VALUES (?,?, 'fixture', ?, ?, ?, ?, ?)`)
    .bind(id(), provider, now, stamp.slice(0, 10), stamp.slice(0, 7), state, workspaceId).run();
}

function reserveForProvider(provider: string, operation: string, now: number, dailyCap: number, monthlyCap: number,
  workspaceId: string | null, workspaceCap: number, lifetimeCap: number): Promise<string> {
  return store.reserve(operation, now, dailyCap, monthlyCap, workspaceId, workspaceCap, lifetimeCap, provider);
}

interface NeutralStoredProduct extends JsonObject { ref: string; expiresAt: number; title: string; }

describe('Anonymous runtime core — local test fixtures only', () => {
  it('shares the daily cap across concurrent legacy and mixed-provider reservations', async () => {
    const now = Date.UTC(2026, 9, 17);
    await seedProviderRequest('serpapi', 'reserved', now, 'owner-a');
    await seedProviderRequest('fixture_inventory', 'possibly_consumed', now, 'owner-b');
    const providers = ['fixture_organic', 'fixture_inventory', 'serpapi', 'fixture_organic'];
    const attempts = await Promise.all(providers.map(provider => reserveForProvider(provider, 'catalog', now, 3, 3, null, 10, 3)
      .then(() => 'reserved', error => error instanceof RuntimeFault && error.code === 'QUOTA_EXCEEDED' ? 'denied' : Promise.reject(error))));
    expect(attempts.filter(value => value === 'reserved')).toHaveLength(1);
    expect(attempts.filter(value => value === 'denied')).toHaveLength(3);
    expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first('n')).toBe(3);
    expect(await db.prepare(`SELECT count(*) AS n FROM runtime_provider_requests
      WHERE provider='fixture_inventory' AND state='possibly_consumed'`).first('n')).toBe(1);
  });

  it('applies the monthly ceiling to mixed-provider rows', async () => {
    const now = Date.UTC(2026, 9, 17);
    await seedProviderRequest('serpapi', 'reserved', now - 10 * DAY);
    await seedProviderRequest('fixture_inventory', 'possibly_consumed', now - 2 * DAY);
    await expect(reserveForProvider('fixture_organic', 'catalog', now, 10, 2, null, 10, 10))
      .rejects.toMatchObject({ code: 'QUOTA_EXCEEDED' });

  });

  it('applies the lifetime ceiling to mixed-provider rows', async () => {
    const now = Date.UTC(2026, 9, 17);
    await seedProviderRequest('serpapi', 'reserved', now - 40 * DAY);
    await seedProviderRequest('fixture_inventory', 'possibly_consumed', now - 2 * DAY);
    await expect(reserveForProvider('fixture_organic', 'catalog', now, 10, 10, null, 10, 2))
      .rejects.toMatchObject({ code: 'QUOTA_EXCEEDED' });
  });

  it('applies workspace caps to mixed-provider rows for that owner', async () => {
    const now = Date.UTC(2026, 9, 17);
    await seedProviderRequest('serpapi', 'reserved', now, 'owner-a');
    await seedProviderRequest('fixture_inventory', 'possibly_consumed', now, 'owner-a');
    await expect(reserveForProvider('fixture_organic', 'catalog', now, 10, 10, 'owner-a', 2, 10))
      .rejects.toMatchObject({ code: 'QUOTA_EXCEEDED' });
  });

  it('keeps workspace budgets distinct across provider owners', async () => {
    const now = Date.UTC(2026, 9, 17);
    await seedProviderRequest('serpapi', 'reserved', now, 'owner-a');
    await seedProviderRequest('fixture_inventory', 'possibly_consumed', now, 'owner-a');
    await expect(reserveForProvider('fixture_organic', 'catalog', now, 10, 10, 'owner-b', 2, 10)).resolves.toEqual(expect.any(String));
  });

  it('stores the supplied bounded provider ID and preserves the legacy SerpApi default', async () => {
    const now = Date.UTC(2026, 9, 17);
    const legacy = await store.reserve('catalog', now, 10, 10);
    const fixture = await reserveForProvider('fixture.name:one', 'catalog', now, 10, 10, null, 10, 10);
    const rows = await db.prepare('SELECT id,provider FROM runtime_provider_requests ORDER BY id').all<{ id: string; provider: string }>();
    expect(Object.fromEntries(rows.results.map(row => [row.id, row.provider]))).toMatchObject({
      [legacy]: 'serpapi', [fixture]: 'fixture.name:one',
    });
    await expect(reserveForProvider('Fixture-UPPER', 'catalog', now, 10, 10, null, 10, 10))
      .rejects.toMatchObject({ code: 'INVALID_INPUT' });
    await expect(reserveForProvider(`provider-${'x'.repeat(80)}`, 'catalog', now, 10, 10, null, 10, 10))
      .rejects.toMatchObject({ code: 'INVALID_INPUT' });
    expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first('n')).toBe(2);
  });

  it('retains mixed-provider reservations through sweep without refunding caps', async () => {
    const now = Date.UTC(2026, 9, 17);
    await seedProviderRequest('serpapi', 'reserved', now, 'owner-a');
    await seedProviderRequest('fixture_inventory', 'possibly_consumed', now, 'owner-a');
    await store.sweep(now + DAY);
    expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first('n')).toBe(2);
    expect(await db.prepare(`SELECT count(*) AS n FROM runtime_provider_requests
      WHERE state IN ('reserved','possibly_consumed')`).first('n')).toBe(2);
    await expect(reserveForProvider('fixture_inventory', 'catalog', now, 10, 10, 'owner-a', 2, 10))
      .rejects.toMatchObject({ code: 'QUOTA_EXCEEDED' });
  });

  it('persists a generic ref/expiry product shape through workspace, cache, publication and sweep', async () => {
    const now = Date.UTC(2026, 9, 17);
    const genericStore = new CoreStore<NeutralStoredProduct>(db);
    const row = await genericStore.createWorkspace(now);
    const products: Record<string, NeutralStoredProduct> = {
      neutral_a: { ref: 'neutral_a', expiresAt: now + 1_000, title: 'TEST fixture neutral A' },
      neutral_b: { ref: 'neutral_b', expiresAt: now + 60_000, title: 'TEST fixture neutral B' },
    };
    row.state.products = products;
    row.state.batches = [{ id: 'batch-neutral', label: 'TEST fixture batch', refs: ['neutral_a', 'neutral_b'], createdAt: now }];
    row.state.draft = ['neutral_b', 'neutral_a'];
    row.state.label = 'TEST fixture neutral workspace';
    row.state.activeList = 'neutral-list-0001';
    await genericStore.saveWorkspace(row, now);
    const readBack = await genericStore.workspace(row.id);
    expect(readBack.state.products).toEqual(products);
    expect(readBack.state.draft).toEqual(['neutral_b', 'neutral_a']);
    expect(JSON.stringify(readBack.state)).not.toContain('asin');

    const retrieval = { products: [products.neutral_b!, products.neutral_a!] };
    await genericStore.saveCache('neutral-cache-key', retrieval, now + DAY);
    expect(await genericStore.cache('neutral-cache-key', now)).toEqual(retrieval);

    const listItems = [products.neutral_b!, products.neutral_a!];
    await genericStore.publish(row, 'neutral-list-0001', 'neutral-slug-0001', 0,
      'TEST fixture neutral publication', listItems, now, now + DAY);
    const published = await genericStore.list('neutral-slug-0001');
    expect(JSON.parse(published!.items_json)).toEqual(listItems);
    expect(published?.expires_at).toBe(now + DAY);
    expect(published?.revision).toBe(1);
    expect(published?.items_json).not.toContain('asin');

    await genericStore.sweep(now + 2_000);
    const swept = await genericStore.workspace(row.id);
    expect(swept.state.products).toEqual({ neutral_b: products.neutral_b });
    expect(swept.state.draft).toEqual(['neutral_b']);
    expect(swept.state.batches[0]?.refs).toEqual(['neutral_b']);
    expect(swept.state.products.neutral_b?.expiresAt).toBe(now + 60_000);
  });

  it('uses explicit product Prime delivery evidence on cache replay but never generic shipping or banners', async () => {
    const h=harness({records:[
      record(1,{prime:null,delivery:['Join Prime to get FREE delivery Sun, Oct 18']}),
      record(2,{prime:null,delivery:['FREE delivery Sun, Oct 18']}),
      record(3,{prime:false,delivery:['Join Prime to get FREE delivery Sun, Oct 18']}),
      record(4,{prime:null,delivery:['Try Prime','Prime Video included']}),
    ]});
    const w=await h.core.createWorkspace();
    const first=await h.core.search(w.id,[{query:'TEST FIXTURE sump',primeOnly:true}],1);
    expect(first.products.map(p=>p.asin)).toEqual(['B000000001']);
    expect(first.products[0]?.warnings).toContain('Prime eligibility inferred from explicit product delivery offer; membership required');
    const second=await h.core.search(w.id,[{query:'TEST FIXTURE sump',primeOnly:true}],0);
    expect(second.products.map(p=>p.asin)).toEqual(['B000000001']);
    expect(h.calls).toHaveLength(1);expect(second.usage.cacheHits).toBe(1);
  });

  it('serializes SerpApi modifiers once and isolates Prime retrieval cache keys', async () => {
    const ordinary=searchParameters(parseQuery({query:'TEST FIXTURE sump pumps',deliveryZip:'90210',sort:'rating'}));
    const prime=searchParameters(parseQuery({query:'TEST FIXTURE sump pumps',deliveryZip:'90210',sort:'rating',primeOnly:true}));
    expect(ordinary).not.toHaveProperty('rh');
    expect(prime).toMatchObject({engine:'amazon',amazon_domain:'amazon.com',language:'en_US',shipping_location:'US',delivery_zip:'90210',s:'review-rank',rh:'p_85:2470955011'});
    const encoded=new URLSearchParams(Object.fromEntries(Object.entries(prime).map(([k,v])=>[k,String(v)])));
    expect(encoded.get('rh')).toBe('p_85:2470955011');
    expect(encoded.toString()).toContain('rh=p_85%3A2470955011');
    expect(encoded.toString()).not.toContain('%253A');
    expect(await fingerprint({provider:'serpapi',parameters:ordinary})).not.toBe(await fingerprint({provider:'serpapi',parameters:prime}));
  });

  it('pins US delivery localization and numerically orders only explicit Prime matches', async () => {
    const h = harness({ records: [record(1, {rating:4.7}), record(2, {rating:4.9}),
      record(3, {rating:5, prime:false}), record(4, {rating:5, prime:null}), record(5, {rating:null})] });
    const w = await h.core.createWorkspace();
    const result = await h.core.search(w.id, [{query:'TEST FIXTURE sump pumps',sort:'rating',primeOnly:true}], 1);
    expect(h.calls).toHaveLength(1);
    expect(h.calls[0]!.searchParams.get('shipping_location')).toBe('US');
    expect(h.calls[0]!.searchParams.get('language')).toBe('en_US');
    expect(h.calls[0]!.searchParams.get('s')).toBe('review-rank');
    expect(h.calls[0]!.searchParams.get('rh')).toBe('p_85:2470955011');
    expect(h.calls[0]!.searchParams.has('prime_only')).toBe(false);
    expect(h.calls[0]!.searchParams.has('DeliveryFlags')).toBe(false);
    expect(result.products.map(p=>p.rating)).toEqual([4.9,4.7,null]);
    expect(result.products.every(p=>p.prime===true)).toBe(true);
  });

  it('constructs US links with the operator tag and rejects injected identities or attribution', () => {
    // Synthetic ASINs only; these URLs are never fetched.
    expect(directAffiliateLink('B000000001', 'aislemarker-20')).toBe('https://www.amazon.com/dp/B000000001?tag=aislemarker-20');
    expect(directAffiliateLink('0747591059', 'aislemarker-20')).toBe('https://www.amazon.com/dp/0747591059?tag=aislemarker-20');
    expect(directAffiliateLink('B000000001')).toBeNull();
    for (const asin of ['bad', 'b000000001', 'B000000001?tag=other-20', '../B000000001', 'B000000001\n']) {
      expect(() => directAffiliateLink(asin, 'aislemarker-20')).toThrow('INVALID_INPUT');
    }
    for (const tag of ['other-21', 'aislemarker-20&tag=other-20', 'https://example.com', 'aislemarker-20\n']) {
      expect(() => directAffiliateLink('B000000001', tag)).toThrow('INVALID_INPUT');
    }
  });

  it('persists only selected affiliate links, preserves order, and keeps the operator tag off plugin projections', async () => {
    const h = harness({ tag: 'aislemarker-20', records: [record(1, { link: 'https://www.amazon.com/dp/B000000001?tag=someoneelse-20' }), record(2), record(3)] });
    const w = await h.core.createWorkspace();
    const search = await h.core.search(w.id, [{ query: 'TEST FIXTURE accessories' }], 1);
    const selected = [String(search.products[2]!.ref), String(search.products[0]!.ref)];
    await h.core.edit(w.id, selected, 'TEST FIXTURE affiliate selection');
    const published = await h.core.publish(w.id, { requestId: 'affiliate_test_publish_01' });
    const slug = published.url.split('/').at(-1)!;
    // A fresh service with no tag or fetch access must still read persisted links.
    const restarted = new CatalogCore(new CoreStore(db), {}, h.core.clock, async () => { throw new Error('Unexpected network request'); });
    const page = await restarted.publicList(slug);
    expect(page.items.map(item => (item as JsonObject).amazonUrl)).toEqual([
      'https://www.amazon.com/dp/B000000003?tag=aislemarker-20',
      'https://www.amazon.com/dp/B000000001?tag=aislemarker-20',
    ]);
    // Raw provider provenance is retained as data; only amazonUrl is a purchase destination.
    expect(page.items.map(item => String((item as JsonObject).amazonUrl)).join(' ')).not.toContain('someoneelse-20');
    expect(page.items).toHaveLength(2);
    for (const projection of [search, published, await h.core.state(w.id)]) {
      expect(JSON.stringify(projection)).not.toContain('amazon.com/dp');
      expect(JSON.stringify(projection)).not.toContain('aislemarker-20');
    }
    const replayed = await h.core.publish(w.id, { requestId: 'affiliate_test_publish_01' });
    expect(replayed.revision).toBe(1);
    expect(replayed.usage.attempted).toBe(0);
    expect(h.calls).toHaveLength(1);
    h.advance(DAY);
    expect(await restarted.publicList(slug)).toMatchObject({ status: 'expired', items: [] });
    expect(h.calls).toHaveLength(1);
  });

  it('keeps unmonetized snapshots unchanged until an explicit publication with the configured tag', async () => {
    const h = harness(); const w = await h.core.createWorkspace();
    await h.core.search(w.id, [{ query: 'TEST FIXTURE accessories' }], 1);
    const first = await h.core.publish(w.id);
    const slug = first.url.split('/').at(-1)!;
    const configured = new CatalogCore(store, { associatesTag: 'aislemarker-20' }, h.core.clock, async () => { throw new Error('Unexpected network request'); });
    expect((await configured.publicList(slug)).items[0]).toMatchObject({ amazonUrl: null });
    const second = await configured.publish(w.id);
    expect(second.url).not.toBe(first.url);
    expect(second.revision).toBe(1);
    expect((await configured.publicList(slug)).items[0]).toMatchObject({ amazonUrl: null });
    expect((await configured.publicList(second.url.split('/').at(-1)!)).items[0]).toMatchObject({ amazonUrl: 'https://www.amazon.com/dp/B000000001?tag=aislemarker-20' });
    expect(second.expiresAt).toBe(first.expiresAt);
    expect(h.calls).toHaveLength(1);
  });

  it('rejects a corrupted selected ASIN before persisting any affiliate publication', async () => {
    const h = harness({ tag: 'aislemarker-20' }); const w = await h.core.createWorkspace();
    const search = await h.core.search(w.id, [{ query: 'TEST FIXTURE accessories' }], 1);
    const row = await store.workspace(w.id);
    row.state.products[String(search.products[0]!.ref)]!.asin = 'B000000001?tag=other-20';
    await store.saveWorkspace(row, h.core.clock());
    await expect(h.core.publish(w.id)).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    expect(await db.prepare('SELECT count(*) AS n FROM runtime_revisions').first('n')).toBe(0);
    expect(h.calls).toHaveLength(1);
  });

  it('creates an anonymous workspace and executes sequential distinct queries, coalescing duplicates', async () => {
    const h = harness({ delay: 10 });
    const w = await h.core.createWorkspace();
    const r = await h.core.search(w.id, [{ query: 'dock' }, { query: 'dock' }, { query: 'keyboard' }], 2);
    expect(h.calls).toHaveLength(2);
    expect(h.maxActive()).toBe(1);
    expect(r.usage).toMatchObject({ attempted: 2, cacheHits: 1 });
    expect(r.products).toHaveLength(1);
    expect(r.coverage).toHaveLength(3);
    expect(h.calls.every(u => u.searchParams.get('engine') === 'amazon')).toBe(true);
  });

  it('enforces the request-local ceiling and reports partial coverage', async () => {
    const h = harness(); const w = await h.core.createWorkspace();
    const r = await h.core.search(w.id, [{ query: 'dock' }, { query: 'keyboard' }], 1);
    expect(h.calls).toHaveLength(1);
    expect(r.coverage[1]?.error).toBe('CALL_LIMIT_REACHED');
  });

  it('reserves global quota atomically across concurrent independent requests', async () => {
    const h = harness({ dailyCap: 2, delay: 20 });
    const workspaces = await Promise.all(Array.from({ length: 8 }, () => h.core.createWorkspace()));
    const results = await Promise.all(workspaces.map((w, i) => h.core.search(w.id, [{ query: `query ${i}` }], 1)));
    expect(h.calls).toHaveLength(2);
    expect(results.filter(r => r.coverage[0]?.error === 'QUOTA_EXCEEDED')).toHaveLength(6);
    expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first('n')).toBe(2);
  });

  it('coalesces in-flight retrieval across workspaces', async () => {
    const h = harness({ delay: 50 });
    const workspaces = await Promise.all([h.core.createWorkspace(), h.core.createWorkspace()]);
    const results = await Promise.all(workspaces.map(w => h.core.search(w.id, [{ query: 'dock' }], 1)));
    expect(h.calls).toHaveLength(1);
    expect(results.reduce((n, r) => n + r.usage.attempted, 0)).toBe(1);
    expect(results.every(r => r.products.length === 1)).toBe(true);
  });

  it('keeps ambiguous attempts counted and never retries or exposes the credential URL', async () => {
    const h = harness({ failure: true }); const w = await h.core.createWorkspace();
    const r = await h.core.search(w.id, [{ query: 'dock' }], 1);
    expect(r.coverage[0]?.error).toBe('PROVIDER_UNAVAILABLE');
    expect(JSON.stringify(r)).not.toContain('TEST_FIXTURE_SECRET');
    const repeated = await h.core.search(w.id, [{ query: 'dock' }], 1);
    expect(h.calls).toHaveLength(1);
    expect(repeated.usage.attempted).toBe(0);
    expect(await db.prepare('SELECT state FROM runtime_provider_requests').first('state')).toBe('possibly_consumed');
  });

  it('replays the same idempotency request without spend and rejects changed input', async () => {
    const h = harness(); const w = await h.core.createWorkspace(); const request = id();
    const first = await h.core.search(w.id, [{ query: 'dock' }], 1, request);
    const repeated = await h.core.search(w.id, [{ query: 'dock' }], 1, request);
    expect(repeated.batchId).toBe(first.batchId);
    expect(repeated.usage).toMatchObject({ attempted: 0, replayed: true, originalAttempted: 1 });
    await expect(h.core.search(w.id, [{ query: 'other' }], 1, request)).rejects.toMatchObject({ code: 'IDEMPOTENCY_MISMATCH' });
    expect(h.calls).toHaveLength(1);
  });

  it('does not enable retrieval just because a credential is present', async () => {
    const core = new CatalogCore(store, { apiKey: 'TEST_FIXTURE_SECRET' });
    const w = await core.createWorkspace();
    const r = await core.search(w.id, [{ query: 'dock' }], 1);
    expect(r.coverage[0]?.error).toBe('PROVIDER_UNAVAILABLE');
    expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first('n')).toBe(0);
  });

  it('removes ads, malformed identities, duplicates and wrong-market links; flags unknown sponsorship', async () => {
    const unknown = record(3); delete unknown.sponsored;
    const h = harness({ records: [record(), record(), record(2, { sponsored: true }), unknown,
      record(4, { asin: 'bad' }), record(5, { link: 'https://www.amazon.co.uk/dp/B000000005' }), record(6, { sponsored: null })] });
    const w = await h.core.createWorkspace(); const r = await h.core.search(w.id, [{ query: 'dock' }], 1);
    expect(r.products.map(p => p.asin)).toEqual(['B000000001', 'B000000003', 'B000000006']);
    expect(r.products[1]?.warnings).toContain('Sponsorship status unverified');
  });

  it('reuses retrieval for different local filters and requires evidence for hard constraints', async () => {
    const h = harness({ records: [record(1, { extracted_price: 0 }), record(2, { prime: false }), record(3, { prime: null, extracted_price: null })] });
    const w = await h.core.createWorkspace();
    const r = await h.core.search(w.id, [{ query: 'dock', primeOnly: true, maxPrice: 1 }], 1);
    expect(r.products.map(p => p.price)).toEqual([0]);
    const repeated = await h.core.search(w.id, [{ query: 'dock', primeOnly: true, maxPrice: 30 }], 0);
    expect(repeated.products).toHaveLength(1);
    const differentScope = await h.core.search(w.id, [{query:'dock',maxPrice:30}],0);
    expect(differentScope.products).toHaveLength(0);
    expect(differentScope.coverage[0]?.error).toBe('CALL_LIMIT_REACHED');
    expect(h.calls).toHaveLength(1);
  });

  it('retains useful product facts and thumbnails while stripping destination links and secrets', async () => {
    const h = harness({ records: [record(1, { description: 'TEST FIXTURE TEST_FIXTURE_SECRET https://amazon.com/dp/B000000001',
      extra: { nested: 'https://www.amazon.com/dp/B000000001', api_key: 'TEST_FIXTURE_SECRET' } })] });
    const w = await h.core.createWorkspace(); const r = await h.core.search(w.id, [{ query: 'dock' }], 1);
    expect(r.products[0]).toMatchObject({ price: 10, rating: 4.5, reviewCount: 1,
      imageUrl: 'https://m.media-amazon.com/images/I/test-fixture-1.jpg' });
    expect(JSON.stringify(r)).not.toMatch(/TEST_FIXTURE_SECRET|amazon\.com\/dp/);
    const snapshots = await db.prepare('SELECT payload_json,parameters_json FROM runtime_snapshots').all();
    expect(JSON.stringify(snapshots.results)).not.toContain('TEST_FIXTURE_SECRET');
    expect(snapshots.results[0]?.payload_json).toContain('[redacted]');
  });

  it('fetches details only for requested known refs, enriches locally and caches the result', async () => {
    const h = harness({ records: [record(), record(2)] }); const w = await h.core.createWorkspace();
    const search = await h.core.search(w.id, [{ query: 'dock' }], 1);
    expect(h.calls).toHaveLength(1);
    const refs = search.products.map(p => String(p.ref));
    const detail = await h.core.details(w.id, [refs[0]!], 1);
    expect(h.calls).toHaveLength(2);
    expect(h.calls[1]?.searchParams.get('asin')).toBe('B000000001');
    expect(detail.products[0]?.details).toMatchObject({ about_item: ['TEST FIXTURE HDMI port'] });
    expect(detail.products[0]?.warnings).toContain('Search and detail ratings conflict');
    expect(JSON.stringify(detail)).not.toContain('amazon.com/dp');
    expect((await h.core.details(w.id, [refs[0]!], 0)).usage.attempted).toBe(0);
    await expect(h.core.details(w.id, [id()], 1)).rejects.toMatchObject({ code: 'PRODUCT_NOT_IN_WORKSPACE' });
    expect(h.calls).toHaveLength(2);
  });

  it('creates immutable publication URLs and replays only the same publish request', async () => {
    const h = harness({ records: [record(), record(2)], tag: 'testfixture-20' }); const w = await h.core.createWorkspace();
    const search = await h.core.search(w.id, [{ query: 'dock' }], 1);
    await h.core.edit(w.id, [String(search.products[1]!.ref)], 'TEST FIXTURE wishlist');
    const firstRequest = 'immutable_publish_request_01';
    const published = await h.core.publish(w.id, { requestId: firstRequest, expectedRevision: 0 });
    const slug = published.url.split('/').at(-1)!;
    expect(published.count).toBe(1);
    expect(published.revision).toBe(1);
    expect(published.replacedExisting).toBe(false);
    expect(published.url).toMatch(/\/amzn\/[A-Za-z0-9_-]{12}$/);
    const page = await h.core.publicList(slug); // No login, workspace or token supplied.
    expect(page.items[0]).toMatchObject({ asin: 'B000000002', amazonUrl: 'https://www.amazon.com/dp/B000000002?tag=testfixture-20' });
    const replay = await h.core.publish(w.id, { requestId: firstRequest, expectedRevision: 0 });
    expect(replay.url).toBe(published.url);
    expect(replay.usage.replayed).toBe(true);
    expect(await db.prepare('SELECT count(*) AS n FROM runtime_revisions').first('n')).toBe(1);
    await h.core.search(w.id, [{ query: 'dock' }], 0);
    expect((await h.core.publicList(slug)).items).toHaveLength(1);
    const edited = await h.core.state(w.id);
    await h.core.edit(w.id, edited.products.map(p => String(p.ref)));
    const second = await h.core.publish(w.id, { expectedRevision: 1 });
    expect(second.url).not.toBe(published.url);
    expect(second.listId).not.toBe(published.listId);
    expect(second.revision).toBe(1);
    expect(second.replacedExisting).toBe(false);
    expect((await h.core.publicList(slug)).items.map(item => (item as JsonObject).asin)).toEqual(['B000000002']);
    const secondSlug = second.url.split('/').at(-1)!;
    expect((await h.core.publicList(secondSlug)).items.map(item => (item as JsonObject).asin)).toEqual(['B000000001', 'B000000002']);
    expect((await h.core.publicList(slug)).expiresAt).toBe(published.expiresAt);
    expect(second.expiresAt).toBe(published.expiresAt);
    const third = await h.core.publish(w.id, { expectedRevision: 1 });
    expect(third.url).not.toBe(second.url);
    expect((await h.core.publicList(slug)).items.map(item => (item as JsonObject).asin)).toEqual(['B000000002']);
    expect((await h.core.publicList(secondSlug)).items.map(item => (item as JsonObject).asin)).toEqual(['B000000001', 'B000000002']);
    expect(await db.prepare('SELECT count(*) AS n FROM runtime_revisions').first('n')).toBe(3);
    h.advance(DAY);
    expect(await h.core.publicList(slug)).toMatchObject({ status: 'expired', items: [] });
    expect(await h.core.publicList(secondSlug)).toMatchObject({ status: 'expired', items: [] });
    expect(h.calls).toHaveLength(1);
    expect(JSON.stringify(published)).not.toContain('amazon.com/dp');
  });

  it('keeps complete 71-item compilations independent of the six-image preview', async () => {
    const h = harness({ records: Array.from({ length: 71 }, (_, i) => record(i + 1)) }); const w = await h.core.createWorkspace();
    await h.core.search(w.id, [{ query: 'wishlist' }], 1);
    const published = await h.core.publish(w.id);
    expect(published.count).toBe(71);
    expect(published.thumbnails).toHaveLength(6);
    expect((await h.core.publicList(published.url.split('/').at(-1)!)).items).toHaveLength(71);
    expect(h.calls).toHaveLength(1);
  });

  it('supports independent additional lists without changing previously published URLs', async () => {
    const h = harness(); const w = await h.core.createWorkspace();
    await h.core.search(w.id, [{ query: 'dock' }], 1);
    const first = await h.core.publish(w.id);
    const second = await h.core.publish(w.id, { createNew: true });
    expect(second.url).not.toBe(first.url);
    expect((await h.core.publicList(first.url.split('/').at(-1)!)).status).toBe('active');
    expect((await h.core.state(w.id)).activeList).toBe(second.listId);
  });

  it('does not extend source freshness on publish, hides expired data and purges active payloads', async () => {
    const h = harness(); const w = await h.core.createWorkspace();
    const search = await h.core.search(w.id, [{ query: 'dock' }], 1);
    h.advance(DAY - 1_000);
    const published = await h.core.publish(w.id);
    expect(published.expiresAt).toBe(search.expiresAt);
    h.advance(1_000);
    expect(await h.core.publicList(published.url.split('/').at(-1)!)).toMatchObject({ status: 'expired', items: [] });
    await expect(h.core.publish(w.id)).rejects.toMatchObject({ code: 'CATALOG_DATA_EXPIRED' });
    await store.sweep(search.expiresAt);
    expect((await store.workspace(w.id)).state.products).toEqual({});
    expect(await db.prepare('SELECT count(*) AS n FROM runtime_snapshots').first('n')).toBe(0);
    expect(await db.prepare('SELECT count(*) AS n FROM runtime_cache').first('n')).toBe(0);
    expect(await db.prepare("SELECT count(*) AS n FROM runtime_operations WHERE result_json LIKE '%TEST FIXTURE%'").first('n')).toBe(0);
    expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first('n')).toBe(1);
    expect(h.calls).toHaveLength(1);
  });

  it('preserves anonymous workspace separation without adding login and rejects unknown selections', async () => {
    const h = harness(); const a = await h.core.createWorkspace(); const b = await h.core.createWorkspace();
    const search = await h.core.search(a.id, [{ query: 'dock' }], 1);
    await expect(h.core.edit(b.id, [String(search.products[0]!.ref)])).rejects.toMatchObject({ code: 'PRODUCT_NOT_IN_WORKSPACE' });
    expect((await h.core.state(b.id)).products).toEqual([]);
  });

  it('rejects stale edits rather than overwriting newer workspace state', async () => {
    const h = harness(); const w = await h.core.createWorkspace();
    await h.core.search(w.id, [{ query: 'dock' }], 1);
    await expect(h.core.edit(w.id, [], undefined, 0)).rejects.toMatchObject({ code: 'CONFLICT' });
    expect((await h.core.state(w.id)).products).toHaveLength(1);
  });

  it('replays publication without generating a second revision', async () => {
    const h = harness(); const w = await h.core.createWorkspace();
    await h.core.search(w.id, [{ query: 'dock' }], 1);
    const requestId = id();
    const first = await h.core.publish(w.id, { requestId });
    const repeated = await h.core.publish(w.id, { requestId });
    expect(repeated.revision).toBe(first.revision);
    expect(repeated.usage.replayed).toBe(true);
    expect(await db.prepare('SELECT count(*) AS n FROM runtime_revisions').first('n')).toBe(1);
  });

  it('checks expected revision against the active publication and leaves it unchanged on conflict', async () => {
    const h = harness({ records: [record(), record(2)] }); const w = await h.core.createWorkspace();
    const search = await h.core.search(w.id, [{ query: 'dock' }], 1);
    await h.core.edit(w.id, [String(search.products[0]!.ref)]);
    const first = await h.core.publish(w.id, { expectedRevision: 0 });
    const oldSlug = first.url.split('/').at(-1)!;
    await h.core.edit(w.id, [String(search.products[1]!.ref)]);
    await expect(h.core.publish(w.id, { expectedRevision: 0 })).rejects.toMatchObject({ code: 'CONFLICT' });
    expect((await h.core.publicList(oldSlug)).items.map(item => (item as JsonObject).asin)).toEqual(['B000000001']);
    expect(await db.prepare('SELECT count(*) AS n FROM runtime_revisions').first('n')).toBe(1);
    expect((await h.core.state(w.id)).activeList).toBe(first.listId);
  });

  it('validates input before spending or installing provider links', async () => {
    const h = harness(); const w = await h.core.createWorkspace();
    await expect(h.core.search(w.id, [{ query: 'https://amazon.com/dp/B000000001' }], 1)).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    await expect(h.core.search(w.id, [{ query: 'dock' }], -1)).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    expect(h.calls).toHaveLength(0);
    expect(() => new CatalogCore(store, { associatesTag: 'invented-invalid-tag' })).toThrow('INVALID_INPUT');
  });

  it('allows explicit cross-search compilation from prior batches without more provider calls', async () => {
    const h = harness({ records: [record(), record(2)] }); const w = await h.core.createWorkspace();
    const first = await h.core.search(w.id, [{ query: 'dock', maxPrice: 10 }], 1);
    const second = await h.core.search(w.id, [{ query: 'dock', minPrice: 20 }], 0);
    const refs = [...first.products, ...second.products].map(p => String(p.ref));
    const compiled = await h.core.publish(w.id, { refs, label: 'TEST FIXTURE combined' });
    expect(compiled.count).toBe(2);
    expect(compiled.label).toBe('TEST FIXTURE combined');
    expect(h.calls).toHaveLength(1);
  });

  it('keeps global monthly quota across day boundaries and permits the next month', async () => {
    const h = harness({ monthlyCap: 1 }); const w = await h.core.createWorkspace();
    await h.core.search(w.id, [{ query: 'dock' }], 1);
    h.advance(DAY);
    const nextDay = await h.core.search(w.id, [{ query: 'keyboard' }], 1);
    expect(nextDay.coverage[0]?.error).toBe('QUOTA_EXCEEDED');
    h.advance(32 * DAY);
    expect((await h.core.search(w.id, [{ query: 'keyboard' }], 1)).usage.attempted).toBe(1);
    expect(h.calls).toHaveLength(2);
  });

  it('does not erase a working draft when every new query fails', async () => {
    const h = harness(); const w = await h.core.createWorkspace();
    const first = await h.core.search(w.id, [{ query: 'dock' }], 1);
    const failed = harness({ failure: true });
    await failed.core.search(w.id, [{ query: 'keyboard' }], 1);
    expect((await h.core.state(w.id)).products[0]?.ref).toBe(first.products[0]?.ref);
  });

  it('serves a stored public list through a new service instance without credentials or login', async () => {
    const h = harness(); const w = await h.core.createWorkspace();
    await h.core.search(w.id, [{ query: 'dock' }], 1);
    const p = await h.core.publish(w.id);
    const restarted = new CatalogCore(new CoreStore(db), {}, h.core.clock);
    const page = await restarted.publicList(p.url.split('/').at(-1)!);
    expect(page.status).toBe('active');
    expect(page.items[0]).toMatchObject({ asin: 'B000000001', amazonUrl: null });
    expect(h.calls).toHaveLength(1);
  });

  it('atomically rejects simultaneous publication without orphaned or half-published revisions', async () => {
    const h = harness(); const w = await h.core.createWorkspace();
    await h.core.search(w.id, [{ query: 'dock' }], 1);
    const outcomes = await Promise.allSettled([h.core.publish(w.id), h.core.publish(w.id)]);
    expect(outcomes.filter(o => o.status === 'fulfilled')).toHaveLength(1);
    expect(outcomes.filter(o => o.status === 'rejected')).toHaveLength(1);
    expect(await db.prepare('SELECT count(*) AS n FROM runtime_lists').first('n')).toBe(1);
    expect(await db.prepare('SELECT count(*) AS n FROM runtime_revisions').first('n')).toBe(1);
  });

  it('does not replay expired catalog data or automatically re-spend an old request ID', async () => {
    const h = harness(); const w = await h.core.createWorkspace(); const requestId = id();
    await h.core.search(w.id, [{ query: 'dock' }], 1, requestId);
    h.advance(DAY);
    await expect(h.core.search(w.id, [{ query: 'dock' }], 1, requestId)).rejects.toMatchObject({ code: 'REQUEST_RESULT_EXPIRED' });
    expect(h.calls).toHaveLength(1);
  });

  it('never steals an abandoned retrieval lease and reissues a possibly consumed request', async () => {
    const h = harness(); const w = await h.core.createWorkspace();
    const params = searchParameters(parseQuery({ query: 'dock' }));
    const key = await fingerprint({ provider: 'serpapi', parameters: params });
    const now = Date.UTC(2026, 9, 17);
    await store.claim(key, id(), now, 1);
    await store.reserve('amazon', now, 50, 250);
    h.advance(2);
    const result = await h.core.search(w.id, [{ query: 'dock' }], 1);
    expect(result.coverage[0]?.error).toBe('PROVIDER_UNAVAILABLE');
    expect(result.usage.attempted).toBe(0);
    expect(h.calls).toHaveLength(0);
    expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first('n')).toBe(1);
  });

  it('counts provider HTTP rejection and preserves its redacted snapshot', async () => {
    const h = harness({ status: 429 }); const w = await h.core.createWorkspace();
    const result = await h.core.search(w.id, [{ query: 'dock' }], 1);
    expect(result.coverage[0]?.error).toBe('QUOTA_EXCEEDED');
    expect(result.usage.attempted).toBe(1);
    expect(await db.prepare('SELECT http_status FROM runtime_snapshots').first('http_status')).toBe(429);
    expect(await db.prepare('SELECT state FROM runtime_provider_requests').first('state')).toBe('possibly_consumed');
  });

  it('bounds provider response memory and retains the request charge on oversized responses', async () => {
    const h = harness({ oversized: true }); const w = await h.core.createWorkspace();
    const result = await h.core.search(w.id, [{ query: 'dock' }], 1);
    expect(result.coverage[0]?.error).toBe('PROVIDER_UNAVAILABLE');
    expect(result.usage.attempted).toBe(1);
    expect(await db.prepare('SELECT state FROM runtime_provider_requests').first('state')).toBe('possibly_consumed');
  });

  it('rejects prototype property names as unknown product references', async () => {
    const h = harness(); const w = await h.core.createWorkspace();
    await expect(h.core.edit(w.id, ['__proto__'])).rejects.toMatchObject({ code: 'PRODUCT_NOT_IN_WORKSPACE' });
    await expect(h.core.edit(w.id, ['constructor'])).rejects.toMatchObject({ code: 'PRODUCT_NOT_IN_WORKSPACE' });
    expect(h.calls).toHaveLength(0);
  });

  it('uses specification evidence and flags unknown features without buying enrichment', async () => {
    const h = harness({ records: [record(1, { specs: { ports: 'HDMI Ethernet' } }), record(2), record(3, { specs: { ports: 'no HDMI' } })] });
    const w = await h.core.createWorkspace();
    const result = await h.core.search(w.id, [{ query: 'dock', requiredFeatures: ['HDMI'], preferredFeatures: ['Ethernet'] }], 1);
    expect(result.products.map(p => p.asin)).toEqual(['B000000001', 'B000000002']);
    expect(result.products[1]?.warnings).toContain('Required feature unverified: HDMI');
    expect(h.calls).toHaveLength(1);
  });

  it('checks caller versions before retrieval or publication without requiring a login', async () => {
    const h = harness(); const w = await h.core.createWorkspace();
    await h.core.search(w.id, [{ query: 'dock' }], 1, id(), 'replace', 0);
    await expect(h.core.search(w.id, [{ query: 'keyboard' }], 1, id(), 'replace', 0)).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(h.core.publish(w.id, { expectedVersion: 0 })).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(h.core.publish(w.id, { expectedRevision: 5 })).rejects.toMatchObject({ code: 'CONFLICT' });
    expect(h.calls).toHaveLength(1);
    expect(await db.prepare('SELECT count(*) AS n FROM runtime_revisions').first('n')).toBe(0);
  });
});
