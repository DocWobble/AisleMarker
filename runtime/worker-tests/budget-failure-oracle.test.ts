import { env } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, expect, it } from 'vitest';
import { CatalogCore } from '../src/core/service';
import { CoreStore } from '../src/core/store';
import { DAY, id, RuntimeFault } from '../src/core/model';

const db = Reflect.get(env, 'DB') as D1Database;
const store = new CoreStore(db);
const tables = ['runtime_revisions', 'runtime_lists', 'runtime_operations', 'runtime_snapshots', 'runtime_cache', 'runtime_leases', 'runtime_provider_requests', 'runtime_access', 'runtime_admission', 'runtime_maintenance', 'runtime_workspaces'];
const now = Date.UTC(2026, 9, 17);
beforeAll(async () => { await applyD1Migrations(db, Reflect.get(env, 'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1]); });
beforeEach(async () => { await db.batch(tables.map(t => db.prepare(`DELETE FROM ${t}`))); });

type Failure = 'ok' | '429' | '500' | 'malformed' | 'throw' | 'timeout';
function fixture(options: { workspaceCap?: number; dailyCap?: number; failure?: Failure } = {}) {
  let failure = options.failure ?? 'ok';
  let calls = 0;
  const core = new CatalogCore(store, { apiKey: 'TEST_FIXTURE_SECRET', liveRequests: true,
    workspaceCap: options.workspaceCap ?? 10, dailyCap: options.dailyCap ?? 20, monthlyCap: 250,
    timeoutMs: 20, ttlMs: DAY }, () => now, async (_url, init) => {
      calls++;
      if (failure === 'throw') throw new Error('TEST FIXTURE transport error');
      if (failure === 'timeout') return await new Promise<Response>((_resolve, reject) => {
        const signal = init.signal!;
        if (signal.aborted) reject(signal.reason);
        else signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      });
      if (failure === '429') return Response.json({ error: 'TEST FIXTURE throttled' }, { status: 429 });
      if (failure === '500') return Response.json({ error: 'TEST FIXTURE unavailable' }, { status: 500 });
      if (failure === 'malformed') return new Response('{broken-json', { status: 200 });
      const u = new URL(_url);
      const asin = 'B000000001';
      return Response.json({ organic_results: [{ asin, title: `TEST FIXTURE ${u.searchParams.get('q')}`,
        sponsored: false, extracted_price: 10, rating: 4.5, reviews: 10, prime: true,
        thumbnail: 'https://m.media-amazon.com/images/I/test-fixture.jpg', link: `https://www.amazon.com/dp/${asin}` }] });
    });
  return { core, calls: () => calls, failAs: (next: Failure) => { failure = next; } };
}
const q = (name: string) => [{ query: `TEST FIXTURE ${name}` }];
const count = async (table: string): Promise<number> => Number(await db.prepare(`SELECT count(*) AS n FROM ${table}`).first('n'));

it('admits exactly the workspace cap from twelve concurrent reservations and records no rejected attempts', async () => {
  const work = await store.createWorkspace(now);
  const outcomes = await Promise.allSettled(Array.from({ length: 12 }, (_, i) => store.reserve(`fixture-${i}`, now, 20, 250, work.id, 2)));
  expect(outcomes.filter(o => o.status === 'fulfilled')).toHaveLength(2);
  expect(outcomes.filter(o => o.status === 'rejected' && o.reason instanceof RuntimeFault && o.reason.code === 'QUOTA_EXCEEDED')).toHaveLength(10);
  expect(await count('runtime_provider_requests')).toBe(2);
  expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests WHERE workspace_id=?').bind(work.id).first('n')).toBe(2);
});

it('enforces workspace caps and the global cap atomically across two workspaces', async () => {
  const [a, b] = await Promise.all([store.createWorkspace(now), store.createWorkspace(now)]);
  const attempts = await Promise.allSettled([...Array.from({ length: 3 }, (_, i) => store.reserve(`a-${i}`, now, 3, 250, a.id, 2)),
    ...Array.from({ length: 3 }, (_, i) => store.reserve(`b-${i}`, now, 3, 250, b.id, 2))]);
  expect(attempts.filter(o => o.status === 'fulfilled')).toHaveLength(3);
  expect(await count('runtime_provider_requests')).toBe(3);
  const byWorkspace = await db.prepare('SELECT workspace_id,count(*) AS n FROM runtime_provider_requests GROUP BY workspace_id').all<{workspace_id:string;n:number}>();
  expect(byWorkspace.results.every(row => row.n <= 2)).toBe(true);
  expect(byWorkspace.results.reduce((sum, row) => sum + row.n, 0)).toBe(3);
});

it('keeps the hard lifetime cap across day and month rollover, including concurrent cross-month reservations', async () => {
  const lifetimeCap = 2;
  const october31 = Date.UTC(2026, 9, 31, 23, 59, 59, 999);
  const november1 = Date.UTC(2026, 10, 1, 0, 0, 0, 0);
  const work = await store.createWorkspace(october31);
  let now = october31;
  const reserve = (operation: string) => store.reserve(operation, now, 20, 20, work.id, 20, lifetimeCap);

  await reserve('lifetime-october-first');
  await reserve('lifetime-october-second');
  expect(await count('runtime_provider_requests')).toBe(lifetimeCap);

  now = november1;
  await expect(reserve('lifetime-november-third')).rejects.toMatchObject({ code: 'QUOTA_EXCEEDED' });
  expect(await count('runtime_provider_requests')).toBe(lifetimeCap);

  // Reset only this test's ledger between independent serial and concurrent cases.
  await db.prepare('DELETE FROM runtime_provider_requests').run();
  const octoberWorkspace = await store.createWorkspace(october31);
  const novemberWorkspace = await store.createWorkspace(november1);
  const requests = Array.from({ length: 8 }, (_, index) => {
    const october = index % 2 === 0;
    return store.reserve(
      `lifetime-concurrent-${index}`,
      october ? october31 : november1,
      20,
      20,
      october ? octoberWorkspace.id : novemberWorkspace.id,
      20,
      lifetimeCap,
    );
  });
  const concurrent = await Promise.allSettled(requests);
  expect(concurrent.filter(result => result.status === 'fulfilled')).toHaveLength(lifetimeCap);
  expect(concurrent.filter(result => result.status === 'rejected' && result.reason instanceof RuntimeFault && result.reason.code === 'QUOTA_EXCEEDED')).toHaveLength(8 - lifetimeCap);
  expect(await count('runtime_provider_requests')).toBe(lifetimeCap);
});

it('rejects a third distinct search at the workspace cap without dispatching or adding a ledger row', async () => {
  const h = fixture({ workspaceCap: 2 });
  const work = await h.core.createWorkspace();
  const results = [await h.core.search(work.id, q('one'), 1), await h.core.search(work.id, q('two'), 1),
    await h.core.search(work.id, q('three'), 1)];
  expect(h.calls()).toBe(2);
  expect(await count('runtime_provider_requests')).toBe(2);
  expect(results[2]?.coverage[0]?.error).toBe('QUOTA_EXCEEDED');
});

it('serves cached results after the workspace cap is exhausted with zero new dispatches', async () => {
  const h = fixture({ workspaceCap: 1 });
  const work = await h.core.createWorkspace();
  await h.core.search(work.id, q('cached'), 1, 'budget_cache_first_01');
  await h.core.search(work.id, q('fill-cap'), 1, 'budget_cache_fill_01');
  const cached = await h.core.search(work.id, q('cached'), 0, 'budget_cache_replay_01');
  expect(cached.products).toHaveLength(1);
  expect(cached.usage).toMatchObject({ attempted: 0, cacheHits: 1 });
  expect(h.calls()).toBe(1);
  expect(await count('runtime_provider_requests')).toBe(1);
});

it.each(['429', '500', 'malformed', 'throw', 'timeout'] as const)('%s failure stays counted, is never retried, and preserves the prior published page', async failure => {
  const h = fixture();
  const work = await h.core.createWorkspace();
  await h.core.search(work.id, q('valid'), 1);
  const published = await h.core.publish(work.id);
  const slug = published.url.split('/').at(-1)!;
  const before = await h.core.publicList(slug);
  h.failAs(failure);
  const result = await h.core.search(work.id, q(`failure-${failure}`), 1);
  expect(result.coverage[0]?.status).toBe('error');
  expect(result.coverage[0]?.error).toBe(failure === '429' ? 'QUOTA_EXCEEDED' : 'PROVIDER_UNAVAILABLE');
  expect(h.calls()).toBe(2);
  expect(await count('runtime_provider_requests')).toBe(2);
  expect(await db.prepare("SELECT count(*) AS n FROM runtime_provider_requests WHERE state='possibly_consumed'").first('n')).toBe(1);
  expect(await h.core.publicList(slug)).toEqual(before);
});

it('reports publish finish failure after commit and makes same-request retry nonduplicating', async () => {
  const h = fixture();
  const work = await h.core.createWorkspace();
  await h.core.search(work.id, q('publish'), 1);
  const original = await h.core.publish(work.id);
  const originalSlug = original.url.split('/').at(-1)!;
  const originalPage = await h.core.publicList(originalSlug);
  const requestId = 'budget_publish_finish_01';
  const finish = store.finish.bind(store);
  let injected = false;
  store.finish = async (workspace, operation, request, result, expiresAt, failed = false) => {
    if (!injected && operation === 'publish' && request === requestId && !failed) {
      injected = true;
      throw new Error('TEST FIXTURE injected finish failure');
    }
    return finish(workspace, operation, request, result, expiresAt, failed);
  };
  try {
    await expect(h.core.publish(work.id, { requestId })).rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' });
    expect(await h.core.publicList(originalSlug)).toEqual(originalPage);
    expect(await count('runtime_revisions')).toBe(2);
    await expect(h.core.publish(work.id, { requestId })).rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' });
    expect(await count('runtime_revisions')).toBe(2);
    expect(await count('runtime_lists')).toBe(2);
    expect(await h.core.publicList(originalSlug)).toEqual(originalPage);
  } finally { store.finish = finish; }
});
