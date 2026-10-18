import { env } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, expect, it } from 'vitest';
import { CatalogCore } from '../src/core/service';
import { CoreStore } from '../src/core/store';
import { id } from '../src/core/model';
import { ToolAdapter } from '../src/worker/tools';

const db = Reflect.get(env, 'DB') as D1Database;
const store = new CoreStore(db);
const tables = ['runtime_revisions', 'runtime_lists', 'runtime_operations', 'runtime_snapshots', 'runtime_cache', 'runtime_leases', 'runtime_provider_requests', 'runtime_workspaces'];
beforeAll(async () => { await applyD1Migrations(db, Reflect.get(env, 'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1]); });
beforeEach(async () => { const names = await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'runtime_%'").all<{name:string}>(); await db.batch(names.results.map(t => db.prepare(`DELETE FROM ${t.name}`))); });

it('publishes immutable URLs, idempotently replays a request, and checks active revision CAS', async () => {
  let now = Date.UTC(2026, 9, 17);
  let calls = 0;
  const core = new CatalogCore(store, { apiKey: 'TEST_FIXTURE_PROVIDER_SECRET', liveRequests: true, associatesTag: 'aislemarker-20' }, () => now, async () => {
    calls++;
    return Response.json({ organic_results: [1, 2].map(n => ({ asin: `B00000000${n}`, title: `TEST FIXTURE product ${n}`, sponsored: false, extracted_price: n * 10, rating: 4.5, prime: true, thumbnail: 'https://m.media-amazon.com/images/I/test-fixture.jpg', link: `https://www.amazon.com/dp/B00000000${n}` })) });
  });
  const tool = new ToolAdapter(core, 'TEST_FIXTURE_SESSION_SECRET_32_BYTES_LONG', 'local', true); // Authenticated fixture context; production boundary tested separately.
  const meta = { 'openai/session': 'TEST_FIXTURE_PUBLICATION_ORACLE' };
  const mutation = () => ({ contract_version: '3.0.0', client_request_id: id() });
  const opened = await tool.call('open_workspace', { ...mutation(), action: 'create' }, meta) as any;
  expect(opened.structuredContent.status).toBe('success');
  const searched = await tool.call('search_products', { ...mutation(), expected_draft_version: opened.structuredContent.workspace.draft_version,
    queries: [{ query_id: id(), query: 'TEST FIXTURE products', max_results: 2 }], max_upstream_calls: 1 }, meta) as any;
  expect(searched.structuredContent.status).toBe('success');
  const refs = searched.structuredContent.products.map((p: any) => p.product_ref);
  const firstArgs = { ...mutation(), expected_draft_version: searched.structuredContent.workspace.draft_version, expected_revision: 0 };
  const first = await tool.call('publish_list', firstArgs, meta) as any;
  const replay = await tool.call('publish_list', firstArgs, meta) as any;
  expect(first.structuredContent.status).toBe('success');
  expect(replay.structuredContent.publication.results_url).toBe(first.structuredContent.publication.results_url);
  expect(replay.structuredContent.accounting.reserved_calls).toBe(0);
  const oldUrl = first.structuredContent.publication.results_url;
  const oldExpiry = first.structuredContent.publication.expires_at;
  const oldSlug = new URL(oldUrl).pathname.slice(6);
  const oldItems = (await core.publicList(oldSlug)).items;
  const edited = await tool.call('edit_list', { ...mutation(), expected_draft_version: first.structuredContent.workspace.draft_version,
    product_refs: [refs[1]], label: 'TEST FIXTURE second selection' }, meta) as any;
  const second = await tool.call('publish_list', { ...mutation(), expected_draft_version: edited.structuredContent.workspace.draft_version,
    expected_revision: 1 }, meta) as any;
  expect(second.structuredContent.status).toBe('success');
  expect(second.structuredContent.publication.results_url).not.toBe(oldUrl);
  expect(second.structuredContent.publication.expires_at).toBe(oldExpiry);
  expect((await core.publicList(oldSlug)).items).toEqual(oldItems);
  expect((await core.publicList(oldSlug)).expiresAt).toBe(Date.parse(oldExpiry));
  const beforeConflict = await db.prepare('SELECT count(*) AS n FROM runtime_revisions').first<{n:number}>();
  const conflict = await tool.call('publish_list', { ...mutation(), expected_draft_version: second.structuredContent.workspace.draft_version,
    expected_revision: 0 }, meta) as any;
  expect(conflict.structuredContent.error.code).toBe('conflict');
  expect((await db.prepare('SELECT count(*) AS n FROM runtime_revisions').first<{n:number}>())?.n).toBe(beforeConflict?.n);
  expect((await core.publicList(oldSlug)).items).toEqual(oldItems);
  now += 24 * 60 * 60 * 1000;
  expect(await core.publicList(oldSlug)).toMatchObject({ status: 'expired', items: [] });
  expect(calls).toBe(1);
});
