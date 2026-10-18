import { env } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, expect, it } from 'vitest';
import { CatalogCore } from '../src/core/service';
import { CoreStore } from '../src/core/store';
import { DAY, RuntimeFault, type JsonObject } from '../src/core/model';

const db = Reflect.get(env, 'DB') as D1Database;
const store = new CoreStore(db);
const tables = ['runtime_revisions', 'runtime_lists', 'runtime_operations', 'runtime_snapshots', 'runtime_cache', 'runtime_leases', 'runtime_provider_requests', 'runtime_access', 'runtime_admission', 'runtime_maintenance', 'runtime_workspaces'];
const now = Date.UTC(2026, 9, 17);
beforeAll(async () => { await applyD1Migrations(db, Reflect.get(env, 'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1]); });
beforeEach(async () => { await db.batch(tables.map(table => db.prepare(`DELETE FROM ${table}`))); });

function fixture() {
  let calls = 0;
  const records: JsonObject[] = [1, 2].map(n => {
    const asin = `B${String(n).padStart(9, '0')}`;
    return { asin, title: `TEST FIXTURE mixed race product ${n}`, position: n, sponsored: false,
      extracted_price: n * 10, rating: 4.5, reviews: n, prime: true,
      thumbnail: `https://m.media-amazon.com/images/I/mixed-race-${n}.jpg`,
      link: `https://www.amazon.com/dp/${asin}` };
  });
  const core = new CatalogCore(store, { apiKey: 'TEST_FIXTURE_SECRET', liveRequests: true,
    dailyCap: 20, monthlyCap: 250, ttlMs: DAY, associatesTag: 'testfixture-20' }, () => now,
  async (url, init) => {
    calls++;
    expect(init.redirect).toBe('manual');
    expect(new URL(url).origin).toBe('https://serpapi.com');
    return Response.json({ organic_results: records });
  });
  return { core, calls: () => calls };
}

const count = async (table: string): Promise<number> => Number(await db.prepare(`SELECT count(*) AS n FROM ${table}`).first('n'));

it('keeps reads and publication consistent while one concurrent edit or publish wins the workspace CAS', async () => {
  const h = fixture();
  const workspace = await h.core.createWorkspace();
  const search = await h.core.search(workspace.id, [{ query: 'TEST FIXTURE mixed race' }], 1);
  const firstRef = String(search.products[0]?.ref);
  const secondRef = String(search.products[1]?.ref);
  expect(firstRef).not.toBe('undefined');
  expect(secondRef).not.toBe('undefined');
  await h.core.edit(workspace.id, [firstRef], 'TEST FIXTURE original snapshot');
  const initial = await h.core.publish(workspace.id, { expectedRevision: 0 });
  const oldSlug = initial.url.split('/').at(-1)!;
  const oldPage = await h.core.publicList(oldSlug);
  const before = await h.core.state(workspace.id);
  const providerRows = await count('runtime_provider_requests');
  expect(providerRows).toBe(1);
  expect(h.calls()).toBe(1);

  // Both writes carry the same workspace and publication CAS values; reads may
  // observe either complete side of the race, but never affect provider budget.
  const results = await Promise.allSettled([
    h.core.state(workspace.id),
    h.core.publicList(oldSlug),
    h.core.edit(workspace.id, [secondRef], 'TEST FIXTURE raced edit', before.draftVersion),
    h.core.publish(workspace.id, { expectedVersion: before.draftVersion, expectedRevision: 1 }),
  ] as const);
  expect(results[0]?.status).toBe('fulfilled');
  expect(results[1]?.status).toBe('fulfilled');
  expect(results[1]?.status === 'fulfilled' ? results[1].value : null).toEqual(oldPage);
  const edit = results[2]!;
  const publish = results[3]!;
  expect([edit.status, publish.status].filter(status => status === 'fulfilled')).toHaveLength(1);
  for (const outcome of [edit, publish]) {
    if (outcome.status === 'rejected') {
      expect(outcome.reason).toBeInstanceOf(RuntimeFault);
      expect(outcome.reason.code).toBe('CONFLICT');
    }
  }

  const finalState = await h.core.state(workspace.id);
  expect(finalState.draftVersion).toBe(before.draftVersion + 1);
  expect(finalState.products.map(product => product.asin)).toEqual([edit.status === 'fulfilled' ? 'B000000002' : 'B000000001']);
  const stateTuple = (state: typeof before) => ({
    draftVersion: state.draftVersion,
    products: state.products.map(product => product.asin),
    label: state.label,
    activeList: state.activeList,
  });
  const racedState = results[0]!.status === 'fulfilled' ? results[0]!.value : undefined;
  expect(racedState).toBeDefined();
  expect([stateTuple(before), stateTuple(finalState)]).toContainEqual(stateTuple(racedState!));
  const expectedLists = publish.status === 'fulfilled' ? 2 : 1;
  expect(await count('runtime_lists')).toBe(expectedLists);
  expect(await count('runtime_revisions')).toBe(expectedLists);
  const orphans = Number(await db.prepare('SELECT count(*) AS n FROM runtime_revisions r LEFT JOIN runtime_lists l ON l.id=r.list_id WHERE l.id IS NULL').first('n'));
  expect(orphans).toBe(0);
  expect(h.calls()).toBe(1);
  expect(await count('runtime_provider_requests')).toBe(providerRows);

  if (publish.status === 'fulfilled') {
    expect(publish.value.url).not.toBe(initial.url);
    expect(finalState.activeList).toBe(publish.value.listId);
    expect(finalState.label).toBe('TEST FIXTURE original snapshot');
    expect(await h.core.publicList(oldSlug)).toEqual(oldPage);
    const newPage = await h.core.publicList(publish.value.url.split('/').at(-1)!);
    expect(newPage).toMatchObject({ status: 'active', revision: 1, label: 'TEST FIXTURE original snapshot', items: oldPage.items });
  } else {
    expect(finalState.activeList).toBe(before.activeList);
    expect(finalState.label).toBe('TEST FIXTURE raced edit');
    expect(await h.core.publicList(oldSlug)).toEqual(oldPage);
  }
});

it('contains a 48-operation mixed race across eight independent workspaces', async () => {
  const h = fixture();
  const sessions = [] as {
    workspaceId: string;
    secondRef: string;
    before: Awaited<ReturnType<typeof h.core.state>>;
    slug: string;
    page: Awaited<ReturnType<typeof h.core.publicList>>;
  }[];
  for (let i = 0; i < 8; i++) {
    const workspace = await h.core.createWorkspace();
    const search = await h.core.search(workspace.id, [{ query: `TEST FIXTURE mixed race session ${i}` }], 1);
    const firstRef = String(search.products[0]?.ref);
    const secondRef = String(search.products[1]?.ref);
    expect(firstRef).not.toBe('undefined');
    expect(secondRef).not.toBe('undefined');
    await h.core.edit(workspace.id, [firstRef], `TEST FIXTURE original session ${i}`);
    const publication = await h.core.publish(workspace.id, { expectedRevision: 0 });
    const slug = publication.url.split('/').at(-1)!;
    sessions.push({ workspaceId: workspace.id, secondRef, before: await h.core.state(workspace.id),
      slug, page: await h.core.publicList(slug) });
  }
  const baselineCalls = h.calls();
  const baselineLedger = await count('runtime_provider_requests');
  expect(baselineCalls).toBe(8);
  expect(baselineLedger).toBe(8);

  const raced = await Promise.all(sessions.map(async (session, index) => {
    const version = session.before.draftVersion;
    const outcomes = await Promise.allSettled([
      h.core.state(session.workspaceId),
      h.core.publicList(session.slug),
      h.core.edit(session.workspaceId, [session.secondRef], `TEST FIXTURE race edit A ${index}`, version),
      h.core.edit(session.workspaceId, [session.secondRef], `TEST FIXTURE race edit B ${index}`, version),
      h.core.publish(session.workspaceId, { expectedVersion: version, expectedRevision: 1 }),
      h.core.publish(session.workspaceId, { expectedVersion: version, expectedRevision: 1 }),
    ] as const);
    return { session, outcomes };
  }));

  let publicationWinners = 0;
  for (const { session, outcomes } of raced) {
    const [stateRead, pageRead, editA, editB, publishA, publishB] = outcomes;
    expect(stateRead.status).toBe('fulfilled');
    expect(pageRead.status).toBe('fulfilled');
    expect(pageRead.status === 'fulfilled' ? pageRead.value : null).toEqual(session.page);
    const writes = [editA, editB, publishA, publishB];
    expect(writes.filter(write => write.status === 'fulfilled')).toHaveLength(1);
    for (const write of writes) {
      if (write.status === 'rejected') {
        expect(write.reason).toBeInstanceOf(RuntimeFault);
        expect(write.reason.code).toBe('CONFLICT');
      }
    }

    const final = await h.core.state(session.workspaceId);
    expect(final.draftVersion).toBe(session.before.draftVersion + 1);
    const stateTuple = (state: typeof session.before) => ({
      draftVersion: state.draftVersion,
      products: state.products.map(product => product.asin),
      label: state.label,
      activeList: state.activeList,
    });
    const observedState = stateRead.status === 'fulfilled' ? stateRead.value : undefined;
    expect(observedState).toBeDefined();
    if (observedState) expect([stateTuple(session.before), stateTuple(final)]).toContainEqual(stateTuple(observedState));

    const publication = publishA.status === 'fulfilled' ? publishA : publishB.status === 'fulfilled' ? publishB : null;
    if (publication) {
      publicationWinners++;
      expect(publication.value.url.split('/').at(-1)).not.toBe(session.slug);
      expect(final.activeList).toBe(publication.value.listId);
      expect(final.products.map(product => product.asin)).toEqual(['B000000001']);
      expect(final.label).toMatch(/^TEST FIXTURE original session /);
      const newPage = await h.core.publicList(publication.value.url.split('/').at(-1)!);
      expect(newPage).toMatchObject({ status: 'active', revision: 1, items: session.page.items });
    } else {
      expect(final.activeList).toBe(session.before.activeList);
      expect(final.products.map(product => product.asin)).toEqual(['B000000002']);
      expect(final.label).toMatch(/^TEST FIXTURE race edit [AB] /);
    }
    expect(await h.core.publicList(session.slug)).toEqual(session.page);
  }

  const expectedSnapshots = 8 + publicationWinners;
  expect(await count('runtime_lists')).toBe(expectedSnapshots);
  expect(await count('runtime_revisions')).toBe(expectedSnapshots);
  expect(Number(await db.prepare('SELECT count(*) AS n FROM runtime_revisions r LEFT JOIN runtime_lists l ON l.id=r.list_id WHERE l.id IS NULL').first('n'))).toBe(0);
  expect(h.calls()).toBe(baselineCalls);
  expect(await count('runtime_provider_requests')).toBe(baselineLedger);
});
