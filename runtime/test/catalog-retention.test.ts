import { env } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { consolidateProduct, type StoredCatalogProduct } from '../src/core/catalog';
import { pruneCatalogEvidence } from '../src/core/catalog-retention';
import { CoreStore } from '../src/core/store';
import { DAY } from '../src/core/model';
import { normalizeObservation, type NormalizedObservation } from '../src/providers/observation';

const db = Reflect.get(env, 'DB') as D1Database;
const store = new CoreStore<StoredCatalogProduct>(db);
const tables = ['runtime_revisions', 'runtime_lists', 'runtime_operations', 'runtime_snapshots',
  'runtime_cache', 'runtime_leases', 'runtime_provider_requests', 'runtime_workspaces'];
const destinationPolicy = { hosts: ['shop.example.test'], pathPrefixes: ['/item/'], queryKeys: [] };
const imagePolicy = { hosts: [], pathPrefixes: [], queryKeys: [] };

beforeAll(async () => {
  const migrations = Reflect.get(env, 'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1];
  await applyD1Migrations(db, migrations);
});
beforeEach(async () => { await db.batch(tables.map(table => db.prepare(`DELETE FROM ${table}`))); });

async function fixtureProduct(now: number): Promise<StoredCatalogProduct> {
  const observation = async (sourceId: string, nativeId: string, retrievedAt: number, expiresAt: number) => {
    const value = await normalizeObservation({ nativeId, identity: { gtin: '036000291452' },
      title: `TEST fixture ${sourceId} ${nativeId}`, price: 10, currency: 'USD',
      destination: `https://shop.example.test/item/${nativeId}`, retrievedAt, expiresAt }, {
      providerId: sourceId, merchantId: 'shared_shop', currency: 'USD', now, ttlMs: DAY,
      imagePolicy, destinationPolicy,
    });
    if (!value) throw new Error('invalid retention fixture observation');
    return value;
  };
  const observations = await Promise.all([
    observation('source_old', 'native-a', now - 100, now + 500),
    observation('source_new', 'native-a', now - 5, now + 30_000),
    observation('source_b', 'native-b', now - 1, now + 30_000),
  ]);
  const product = await consolidateProduct('product_retention', observations, now, now + DAY);
  if (!product) throw new Error('invalid retention fixture product');
  return product;
}

async function seedWorkspace(now: number, product: StoredCatalogProduct) {
  const row = await store.createWorkspace(now);
  row.state.products[product.ref] = product;
  row.state.draft = [product.ref];
  row.state.batches = [{ id: 'batch_retention', label: 'TEST fixture batch', refs: [product.ref], createdAt: now }];
  await store.saveWorkspace(row, now);
  return row;
}

describe('private catalog evidence retention with actual local D1', () => {
  it('prunes only expired nested evidence and CAS-saves a live product without changing public data', async () => {
    const base = Date.UTC(2026, 9, 25), original = await fixtureProduct(base);
    expect(original.observations).toHaveLength(3);
    expect(original.data.offers).toHaveLength(2);
    const old = original.observations.find(value => value.sourceId === 'source_old')!;
    expect(old.expiresAt).toBe(base + 500);
    expect(original.expiresAt).toBeGreaterThan(base + 1_000);
    const originalInput = structuredClone(original), publicData = structuredClone(original.data);
    const row = await seedWorkspace(base, original);
    await store.reserve('catalog', base, 10, 10, 'TEST_FIXTURE_OTHER_PROVIDER', 10, 10, 'other_provider');
    await store.claim('ambiguous-retention-lease', 'TEST_FIXTURE_LEASE_TOKEN', base - 1_000, 1);
    expect(await store.claim('ambiguous-retention-lease', 'TEST_FIXTURE_OTHER_TOKEN', base, 10)).toBe('ambiguous');

    await store.sweep(base + 1_000, pruneCatalogEvidence);

    const saved = await store.workspace(row.id), savedProduct = saved.state.products[original.ref]!;
    expect(saved.version).toBe(row.version + 1);
    expect(savedProduct).not.toBe(original);
    expect(savedProduct.ref).toBe(original.ref);
    expect(savedProduct.observations.map(value => value.sourceId)).toEqual(['source_b', 'source_new']);
    expect(savedProduct.data.offers).toHaveLength(2);
    expect(savedProduct.data).toEqual(publicData);
    expect(savedProduct.expiresAt).toBe(original.expiresAt);
    expect(saved.state.draft).toEqual([original.ref]);
    expect(saved.state.batches[0]!.refs).toEqual([original.ref]);
    expect(original).toEqual(originalInput);
    expect(await db.prepare('SELECT provider,state FROM runtime_provider_requests').first())
      .toEqual({ provider: 'other_provider', state: 'reserved' });
    expect(await db.prepare('SELECT token,expires_at FROM runtime_leases WHERE key=?')
      .bind('ambiguous-retention-lease').first()).toEqual({ token: 'TEST_FIXTURE_LEASE_TOKEN', expires_at: base - 999 });
  });

  it('uses strict original observation expiry and preserves no-callback generic sweep behavior', async () => {
    const base = Date.UTC(2026, 9, 25), original = await fixtureProduct(base);
    const atExactExpiry = pruneCatalogEvidence(original, base + 500)!;
    expect(atExactExpiry.observations.map(value => value.sourceId)).toEqual(['source_b', 'source_new']);
    const row = await seedWorkspace(base, original);
    await store.sweep(base + 1_000);
    expect((await store.workspace(row.id)).state.products[original.ref]!.observations).toEqual(original.observations);
  });

  it('lets callback null removal prune workspace references', async () => {
    const base = Date.UTC(2026, 9, 25), original = await fixtureProduct(base), row = await seedWorkspace(base, original);
    await store.sweep(base + 100, () => null);
    const saved = await store.workspace(row.id);
    expect(saved.state.products).toEqual({});
    expect(saved.state.draft).toEqual([]);
    expect(saved.state.batches[0]!.refs).toEqual([]);
  });

  it('propagates callback exceptions without writing the affected workspace', async () => {
    const base = Date.UTC(2026, 9, 25), original = await fixtureProduct(base), row = await seedWorkspace(base, original);
    const before = await store.workspace(row.id);
    await expect(store.sweep(base + 100, () => { throw new Error('TEST fixture callback failure'); }))
      .rejects.toThrow('TEST fixture callback failure');
    expect(await store.workspace(row.id)).toEqual(before);
  });

  it('returns same reference for no-op cleanup and null for an expired parent', async () => {
    const base = Date.UTC(2026, 9, 25), original = await fixtureProduct(base);
    expect(pruneCatalogEvidence(original, base)).toBe(original);
    expect(pruneCatalogEvidence(original, original.expiresAt)).toBeNull();
  });
});
