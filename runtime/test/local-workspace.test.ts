// Local workspace integration tests seed normalized records directly; no provider search runs.
import { env } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { contracts, query as v4Query } from '../src/contracts/v4/operations';
import { consolidateProduct, type StoredCatalogProduct } from '../src/core/catalog';
import { DAY, fingerprint, id, settings, type WorkspaceRow } from '../src/core/model';
import { CoreStore } from '../src/core/store';
import { LocalWorkspaceOperations } from '../src/core/local-workspace';
import { normalizeObservation, type NativeCatalogItem, type NormalizedObservation } from '../src/providers/observation';
import { ProviderRegistry } from '../src/providers/registry';
import type { MerchantDescriptor, ProviderRegistration, PublicationDestination } from '../src/providers/types';
import { exampleInventoryProvider, exampleOrganicProvider } from './provider-sdk-example';

const db = Reflect.get(env, 'DB') as D1Database;
const tables = ['runtime_revisions', 'runtime_lists', 'runtime_operations', 'runtime_snapshots',
  'runtime_cache', 'runtime_leases', 'runtime_provider_requests', 'runtime_workspaces'];
const windowLength = 6 * 60 * 60 * 1000;
const lifetime = 20 * 60 * 1000;
const owner = 'TEST_FIXTURE_LOCAL_WORKSPACE_OWNER';
const productRef = () => `product_${id()}`;
const offerId = () => `offer_${id()}`;

beforeAll(async () => {
  const migrations = Reflect.get(env, 'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1];
  await applyD1Migrations(db, migrations);
});
beforeEach(async () => { await db.batch(tables.map(table => db.prepare(`DELETE FROM ${table}`))); });

type AdmittedDestination = { sourceId: string; merchant: MerchantDescriptor };
type PrivateProduct = StoredCatalogProduct & { admittedDestinations: Record<string, AdmittedDestination> };
type PrivateQueryMatch = {
  query: ReturnType<typeof v4Query.parse>;
  matches: Array<{ product_ref: string; offer_refs: string[] }>;
  fingerprints: Record<string, string>;
};
type PrivateBatch = {
  id: string; label: string; refs: string[]; createdAt: number; queryLabels: string[];
  expiresAt: number; queryMatches: PrivateQueryMatch[];
};

function makeRegistry(options: {
  builder?: (merchant: MerchantDescriptor, observation: NormalizedObservation) => unknown;
  searchPageCalls: { count: number };
  affiliateOrganic?: boolean;
}): ProviderRegistry {
  const registrations = [exampleOrganicProvider('TEST_FIXTURE_LOCAL_ORGANIC_SECRET'),
    exampleInventoryProvider('TEST_FIXTURE_LOCAL_INVENTORY_SECRET')];
  for (const registration of registrations) {
    const originalSearch = registration.adapter.searchPage;
    registration.adapter.searchPage = async (...args) => {
      options.searchPageCalls.count++;
      return originalSearch(...args);
    };
    registration.adapter.buildDestination = options.builder
      ? (merchant, observation) => options.builder!(merchant, observation) as PublicationDestination
      : (_merchant, observation) => ({
        url: observation.destination,
        affiliate: options.affiliateOrganic === true,
        disclosure: options.affiliateOrganic === true ? 'TEST fixture affiliate disclosure' : null,
      });
  }
  return new ProviderRegistry(registrations);
}

function harness(options: {
  builder?: (merchant: MerchantDescriptor, observation: NormalizedObservation) => unknown;
  affiliateOrganic?: boolean;
  registry?: ProviderRegistry;
  advanceOnBuildMs?: number;
} = {}) {
  let now = Date.UTC(2026, 9, 25, 12);
  const searchPageCalls = { count: 0 };
  const builder = options.builder;
  const registry = options.registry ?? makeRegistry({ ...options, searchPageCalls,
    builder: builder || options.advanceOnBuildMs ? (merchant, observation) => {
      const result = builder ? builder(merchant, observation) : {
        url: observation.destination, affiliate: false, disclosure: null,
      };
      now += options.advanceOnBuildMs ?? 0;
      return result;
    } : undefined,
  });
  const store = new CoreStore<StoredCatalogProduct>(db);
  const config = settings({ liveRequests: false, dailyCap: 0, monthlyCap: 0,
    lifetimeCap: 0, workspaceCap: 0, ttlMs: lifetime, timeoutMs: 1000,
    baseUrl: 'https://aislemarker.example.test' });
  const operations = new LocalWorkspaceOperations(store, registry, config, () => now);
  const window: { createdAt: number; expiresAt: number; budgetOwnerScope?: string } = { createdAt: now - 1000, expiresAt: now + windowLength };
  return {
    store, registry, operations, config, window, searchPageCalls,
    clock: () => now, advance: (milliseconds: number) => { now += milliseconds; },
  };
}

function nativeItem(sourceId: 'example_organic' | 'example_inventory', nativeId: string, patch: Partial<NativeCatalogItem> = {}): NativeCatalogItem {
  const host = sourceId === 'example_organic' ? 'shop-a.example.test' : 'shop-b.example.test';
  return {
    nativeId,
    title: `TEST fixture ${nativeId}`,
    description: 'TEST fixture description',
    attributes: { wattage: '1200 W' },
    price: sourceId === 'example_organic' ? 10 : 12,
    currency: 'USD', available: true, sponsored: false,
    rating: sourceId === 'example_organic' ? 4.8 : 4.1, reviewCount: 20,
    signals: { 'eligibility.snap': true },
    destination: `https://${host}/item/${encodeURIComponent(nativeId)}`,
    ...patch,
    // Explicitly scoped to the registered fixture identities and safe destination policies.
    identity: patch.identity ?? (sourceId === 'example_organic' && nativeId === 'shared-item'
      ? { gtin: '036000291452' } : undefined),
  } as NativeCatalogItem;
}

async function normalized(h: ReturnType<typeof harness>, sourceId: 'example_organic' | 'example_inventory',
  item: NativeCatalogItem): Promise<NormalizedObservation> {
  const registration = h.registry.get(sourceId)!;
  const merchantId = sourceId === 'example_organic' ? 'organic_shop' : 'inventory_shop';
  const merchant = registration.adapter.descriptor.merchants.find(value => value.id === merchantId)!;
  const observation = await normalizeObservation(item, {
    providerId: sourceId, merchantId, currency: 'USD', now: h.clock(), ttlMs: lifetime,
    imagePolicy: merchant.imagePolicy, destinationPolicy: merchant.destinationPolicy,
  });
  if (observation === null) throw new Error(`TEST fixture observation failed normalization: ${sourceId}/${item.nativeId}`);
  return observation;
}

async function seedProduct(h: ReturnType<typeof harness>, row: WorkspaceRow<StoredCatalogProduct>,
  ref: string, items: Array<{ sourceId: 'example_organic' | 'example_inventory'; item: NativeCatalogItem }>,
  expiry = h.clock() + lifetime): Promise<PrivateProduct> {
  const observations = await Promise.all(items.map(value => normalized(h, value.sourceId, value.item)));
  const product = await consolidateProduct(ref, observations, h.clock(), h.window.expiresAt);
  if (product === null) throw new Error('TEST fixture product did not consolidate');
  product.expiresAt = Math.min(product.expiresAt, expiry);
  product.data.expires_at = new Date(product.expiresAt).toISOString();
  const admittedDestinations: Record<string, AdmittedDestination> = {};
  for (const offer of product.data.offers) {
    const observation = observations.find(value => value.sourceId === offer.source.source_id &&
      value.merchantId === offer.merchant_id && value.nativeId === offer.native_id &&
      value.retrievedAt === Date.parse(offer.source.retrieved_at));
    if (observation === undefined) throw new Error('TEST fixture offer lost its exact source observation');
    const merchant = h.registry.get(observation.sourceId)?.adapter.descriptor.merchants
      .find(value => value.id === observation.merchantId);
    if (merchant === undefined) throw new Error('TEST fixture merchant metadata missing');
    admittedDestinations[offer.offer_ref] = { sourceId: observation.sourceId, merchant };
  }
  const stored = { ...product, admittedDestinations } as PrivateProduct;
  row.state.products[ref] = stored;
  return stored;
}

async function seedWorkspace(h: ReturnType<typeof harness>, products: Array<{
  ref: string; items: Array<{ sourceId: 'example_organic' | 'example_inventory'; item: NativeCatalogItem }>;
  expiry?: number;
}>, options: { draft?: string[]; label?: string; batch?: boolean } = {}) {
  const row = await h.store.createWorkspace(h.clock());
  const stored: PrivateProduct[] = [];
  for (const entry of products) stored.push(await seedProduct(h, row, entry.ref, entry.items, entry.expiry));
  row.state.draft = options.draft ?? stored.map(value => value.ref);
  row.state.label = options.label ?? 'TEST fixture saved list';
  if (options.batch && stored.length > 0) {
    const query = v4Query.parse({ query_id: id(), query: 'TEST fixture saved query', min_rating: 4 });
    const matches = stored.map(value => ({ product_ref: value.ref, offer_refs: value.data.offers.map(offer => offer.offer_ref) }));
    const fingerprints: Record<string, string> = {};
    for (const match of matches) {
      const product = row.state.products[match.product_ref]! as PrivateProduct;
      for (const offerRef of match.offer_refs) {
        const offer = product.data.offers.find(value => value.offer_ref === offerRef)!;
        fingerprints[JSON.stringify([match.product_ref, offerRef])] = await fingerprint(offer);
      }
    }
    const batch: PrivateBatch = {
      id: `batch_${id()}`, label: query.query, refs: stored.map(value => value.ref),
      createdAt: h.clock(), queryLabels: [query.query],
      expiresAt: Math.min(h.window.expiresAt, ...stored.map(value => value.expiresAt)),
      queryMatches: [{ query, matches, fingerprints }],
    };
    row.state.batches.push(batch as unknown as (typeof row.state.batches)[number]);
  }
  await h.store.saveWorkspace(row, h.clock());
  return { row: await h.store.workspace(row.id), products: stored };
}

function stateInput(workspaceId: string, patch: Record<string, unknown> = {}) {
  return contracts.get_list_state.input.parse({ contract_version: '4.0.0', workspace_id: workspaceId, ...patch });
}
function editInput(workspaceId: string, version: number, patch: Record<string, unknown> = {}) {
  return contracts.edit_list.input.parse({ contract_version: '4.0.0', workspace_id: workspaceId,
    client_request_id: id(), expected_draft_version: version, product_refs: [], ...patch });
}
function publishInput(workspaceId: string, version: number, patch: Record<string, unknown> = {}) {
  return contracts.publish_list.input.parse({ contract_version: '4.0.0', workspace_id: workspaceId,
    client_request_id: id(), expected_draft_version: version, ...patch });
}
async function expectFault(promise: Promise<unknown>, code: string) {
  try { await promise; }
  catch (error) { expect((error as { code?: string }).code).toBe(code); return; }
  throw new Error(`Expected local operation fault: ${code}`);
}
function expectZeroUsage(value: { accounting?: Record<string, unknown> }) {
  expect(value.accounting).toMatchObject({ reserved_calls: 0, dispatched_calls: 0,
    confirmed_consumed_calls: 0, possibly_consumed_calls: 0, confirmed_free_calls: 0,
    cache_hits: 0, coalesced_calls: 0 });
}
async function expectNoProviderUse(h: ReturnType<typeof harness>) {
  expect(h.searchPageCalls.count).toBe(0);
  const rows = await db.prepare('SELECT COUNT(*) AS count FROM runtime_provider_requests')
    .first<{ count: number }>();
  expect(rows?.count).toBe(0);
}

describe('LocalWorkspaceOperations — seeded local data only', () => {
  it('reads schema-valid state and edits the complete ordered draft, labels, and expected version', async () => {
    const h = harness();
    const firstRef = productRef(), secondRef = productRef();
    const { row, products } = await seedWorkspace(h, [
      { ref: firstRef, items: [{ sourceId: 'example_organic', item: nativeItem('example_organic', 'item-one') }] },
      { ref: secondRef, items: [{ sourceId: 'example_inventory', item: nativeItem('example_inventory', 'item-two') }] },
    ], { label: 'TEST fixture original label' });
    const read = await h.operations.read(row.id, stateInput(row.id), h.window);
    expect(contracts.get_list_state.output.safeParse(read).success).toBe(true);
    expect(read.workspace.draft_product_refs).toEqual([firstRef, secondRef]);
    expect(read.products.map(value => value.product_ref)).toEqual([firstRef, secondRef].sort());
    expect(read.workspace.label).toBe('TEST fixture original label');
    expectZeroUsage(read);

    const edited = await h.operations.edit(row.id, editInput(row.id, read.workspace.draft_version, {
      product_refs: [secondRef, firstRef], label: 'TEST fixture reordered label',
    }), h.window);
    expect(contracts.edit_list.output.safeParse(edited).success).toBe(true);
    expect(edited.workspace.draft_product_refs).toEqual([secondRef, firstRef]);
    expect(edited.workspace.label).toBe('TEST fixture reordered label');
    expectZeroUsage(edited);

    const preserved = await h.operations.edit(row.id, editInput(row.id, edited.workspace.draft_version, {
      product_refs: [firstRef, secondRef],
    }), h.window);
    expect(preserved.workspace.label).toBe('TEST fixture reordered label');
    const clearedLabel = await h.operations.edit(row.id, editInput(row.id, preserved.workspace.draft_version, {
      product_refs: [secondRef], label: null,
    }), h.window);
    expect(clearedLabel.workspace.label).toBeNull();
    const clearedDraft = await h.operations.edit(row.id, editInput(row.id, clearedLabel.workspace.draft_version, {
      product_refs: [],
    }), h.window);
    expect(clearedDraft.workspace.draft_product_refs).toEqual([]);
    expect(h.searchPageCalls.count).toBe(0);
    await expectFault(h.operations.edit(row.id, editInput(row.id, 0, { product_refs: [firstRef] }), h.window), 'conflict');
    await expectFault(h.operations.edit(row.id, editInput(row.id, clearedDraft.workspace.draft_version, {
      product_refs: [productRef()],
    }), h.window), 'unknown_reference');
    expect(products).toHaveLength(2);
    await expectNoProviderUse(h);
  });

  it('filters expired facts at the exact source deadline without cleanup and refuses expired edit or publish references', async () => {
    const h = harness();
    const ref = productRef();
    const sourceExpiry = h.clock() + 5000;
    const { row } = await seedWorkspace(h, [{ ref,
      items: [{ sourceId: 'example_organic', item: nativeItem('example_organic', 'short-lived', { expiresAt: sourceExpiry }) }],
      expiry: sourceExpiry,
    }]);
    h.advance(5000);
    const read = await h.operations.read(row.id, stateInput(row.id), h.window);
    expect(read.products).toEqual([]);
    expect(read.workspace.draft_product_refs).toEqual([]);
    expect(read.workspace.replacement_warning).toBe('Expired source data was omitted from this list.');
    expectZeroUsage(read);
    await expectFault(h.operations.edit(row.id, editInput(row.id, read.workspace.draft_version, {
      product_refs: [ref],
    }), h.window), 'source_expired');
    await expectFault(h.operations.publish(row.id, publishInput(row.id, read.workspace.draft_version, {
      selection: { kind: 'products', product_refs: [ref] },
    }), h.window), 'source_expired');
    await expectNoProviderUse(h);
  });

  it('retains original query criteria and dated matches, fingerprints current offers, then stops at batch expiry', async () => {
    const h = harness();
    const ref = productRef();
    const { row } = await seedWorkspace(h, [{ ref,
      items: [{ sourceId: 'example_organic', item: nativeItem('example_organic', 'history-item') }],
    }], { batch: true });
    const initial = await h.operations.read(row.id, stateInput(row.id), h.window);
    const originalBatch = initial.search_batches[0]!;
    expect(originalBatch.query_matches).toHaveLength(1);
    expect(originalBatch.query_matches[0]!.query).toMatchObject({ query: 'TEST fixture saved query', min_rating: 4 });
    expect(originalBatch.query_matches[0]!.matches).toEqual([{
      product_ref: ref, offer_refs: [initial.products[0]!.offers[0]!.offer_ref],
    }]);
    expect(originalBatch.query_matches[0]!.evidence_current).toBe(true);

    const stored = await h.store.workspace(row.id);
    const privateProduct = stored.state.products[ref] as PrivateProduct;
    privateProduct.data.offers[0]!.facts.rating = 2.5;
    await h.store.saveWorkspace(stored, h.clock());
    const changed = await h.operations.read(row.id, stateInput(row.id), h.window);
    expect(changed.search_batches[0]!.query_matches[0]!.query.query_id).toBe(originalBatch.query_matches[0]!.query.query_id);
    expect(changed.search_batches[0]!.query_matches[0]!.evidence_current).toBe(false);

    const latest = await h.store.workspace(row.id);
    const privateBatch = latest.state.batches[0] as unknown as PrivateBatch;
    privateBatch.expiresAt = h.clock() + 1000;
    await h.store.saveWorkspace(latest, h.clock());
    h.advance(1000);
    const atDeadline = await h.operations.read(row.id, stateInput(row.id), h.window);
    expect(atDeadline.search_batches).toEqual([]);
    expect(atDeadline.products).toHaveLength(1);
    await expectNoProviderUse(h);
  });

  it('paginates mixed-case product refs without skipping a ref at the cursor boundary', async () => {
    const h = harness();
    const entries = [
      { ref: 'product_a_0001', items: [{ sourceId: 'example_organic' as const, item: nativeItem('example_organic', 'lower-ref') }] },
      { ref: 'product_B_0001', items: [{ sourceId: 'example_inventory' as const, item: nativeItem('example_inventory', 'upper-ref') }] },
    ];
    const { row } = await seedWorkspace(h, entries);
    const first = await h.operations.read(row.id, stateInput(row.id, { page_size: 1 }), h.window);
    expect(first.products).toHaveLength(1);
    expect(first.next_cursor).not.toBeNull();
    const second = await h.operations.read(row.id, stateInput(row.id, { page_size: 1, cursor: first.next_cursor }), h.window);
    expect(second.products).toHaveLength(1);
    expect(new Set([...first.products, ...second.products].map(value => value.product_ref))).toEqual(
      new Set(entries.map(value => value.ref)));
    await expectNoProviderUse(h);
  });

  it('preserves dated query mappings when the original product and offer are no longer live', async () => {
    const h = harness();
    const ref = productRef();
    const identity = { gtin: '036000291452' };
    const { row } = await seedWorkspace(h, [{ ref, items: [
      { sourceId: 'example_organic', item: nativeItem('example_organic', 'historical-organic', { identity }) },
      { sourceId: 'example_inventory', item: nativeItem('example_inventory', 'historical-inventory', { identity }) },
    ] }], { batch: true });
    const original = await h.operations.read(row.id, stateInput(row.id), h.window);
    const originalMatch = original.search_batches[0]!.query_matches[0]!.matches;
    expect(originalMatch).toHaveLength(1);
    expect(originalMatch[0]!.offer_refs).toHaveLength(2);

    const changed = await h.store.workspace(row.id);
    delete changed.state.products[ref];
    await h.store.saveWorkspace(changed, h.clock());
    const historical = await h.operations.read(row.id, stateInput(row.id), h.window);
    expect(historical.search_batches).toHaveLength(1);
    expect(historical.search_batches[0]!.product_refs).toEqual([]);
    expect(historical.search_batches[0]!.query_matches[0]!.matches).toEqual(originalMatch);
    expect(historical.search_batches[0]!.query_matches[0]!.evidence_current).toBe(false);
    await expectNoProviderUse(h);
  });

  it('validates built destinations against the unchanged admitted merchant policy', async () => {
    const h = harness({ builder: (merchant) => {
      (merchant.destinationPolicy as unknown as { hosts: string[] }).hosts = ['evil.example.test'];
      return { url: 'https://evil.example.test/item/stolen', affiliate: false, disclosure: null };
    } });
    const ref = productRef();
    const { row } = await seedWorkspace(h, [{ ref, items: [{
      sourceId: 'example_organic', item: nativeItem('example_organic', 'policy-isolation'),
    }] }]);
    const command = publishInput(row.id, row.version, { selection: { kind: 'products', product_refs: [ref] } });
    await expectFault(h.operations.publish(row.id, command, h.window), 'internal_error');
    const stored = await h.store.workspace(row.id);
    const productValue = stored.state.products[ref] as PrivateProduct;
    const originalPolicy = Object.values(productValue.admittedDestinations)[0]!.merchant.destinationPolicy;
    expect(originalPolicy.hosts).toEqual(['shop-a.example.test']);
    expect(await db.prepare('SELECT COUNT(*) AS count FROM runtime_lists').first<{ count: number }>()).toMatchObject({ count: 0 });
    await expectNoProviderUse(h);
  });

  it('paginates products, batches, and publication history together and binds cursors to workspace version', async () => {
    const h = harness();
    const refs = [productRef(), productRef()];
    const { row } = await seedWorkspace(h, refs.map((ref, index) => ({ ref, items: [{
      sourceId: index === 0 ? 'example_organic' as const : 'example_inventory' as const,
      item: nativeItem(index === 0 ? 'example_organic' : 'example_inventory', `page-item-${index}`),
    }] })), { batch: true });
    const firstPublication = await h.operations.publish(row.id, publishInput(row.id, row.version), h.window);
    const secondPublication = await h.operations.publish(row.id, publishInput(row.id,
      firstPublication.workspace.draft_version), h.window);
    expect(secondPublication.publication.results_url).not.toBe(firstPublication.publication.results_url);

    const firstPage = await h.operations.read(row.id, stateInput(row.id, { page_size: 2 }), h.window);
    expect(contracts.get_list_state.output.safeParse(firstPage).success).toBe(true);
    expect(firstPage.next_cursor).not.toBeNull();
    const foreign = await h.store.createWorkspace(h.clock());
    await expectFault(h.operations.read(foreign.id, stateInput(foreign.id, { cursor: firstPage.next_cursor }), h.window), 'unknown_reference');

    const products = [...firstPage.products];
    const batches = [...firstPage.search_batches];
    const publications = [...firstPage.publications];
    let cursor = firstPage.next_cursor;
    while (cursor !== null) {
      const page = await h.operations.read(row.id, stateInput(row.id, { page_size: 2, cursor }), h.window);
      products.push(...page.products);
      batches.push(...page.search_batches);
      publications.push(...page.publications);
      cursor = page.next_cursor;
    }
    expect(products.map(value => value.product_ref).sort()).toEqual([...refs].sort());
    expect(batches).toHaveLength(1);
    expect(publications.map(value => value.list_id).sort()).toEqual([
      firstPublication.publication.list_id, secondPublication.publication.list_id,
    ].sort());

    const stalePage = await h.operations.read(row.id, stateInput(row.id, { page_size: 1 }), h.window);
    expect(stalePage.next_cursor).not.toBeNull();
    const currentVersion = stalePage.workspace.draft_version;
    await h.operations.edit(row.id, editInput(row.id, currentVersion, { product_refs: refs }), h.window);
    await expectFault(h.operations.read(row.id, stateInput(row.id, {
      page_size: 1, cursor: stalePage.next_cursor,
    }), h.window), 'conflict');
    await expectNoProviderUse(h);
  });

  it('publishes an immutable physical-product snapshot with offer-local links and idempotent request replay', async () => {
    const h = harness({ builder: (merchant, observation) => ({
      url: observation.destination, affiliate: merchant.id === 'organic_shop',
      disclosure: merchant.id === 'organic_shop' ? 'TEST fixture affiliate disclosure' : null,
    }) });
    const ref = productRef();
    const sharedIdentity = { gtin: '036000291452' };
    const { row, products } = await seedWorkspace(h, [{ ref, items: [
      { sourceId: 'example_organic', item: nativeItem('example_organic', 'shared-item', { identity: sharedIdentity }) },
      { sourceId: 'example_inventory', item: nativeItem('example_inventory', 'shared-item', { identity: sharedIdentity }) },
    ] }]);
    const command = publishInput(row.id, row.version, { label: 'TEST fixture immutable list',
      selection: { kind: 'products', product_refs: [ref] }, affiliate_mode: 'allow_unmonetized' });
    const published = await h.operations.publish(row.id, command, h.window);
    expect(contracts.publish_list.output.safeParse(published).success).toBe(true);
    expect(published.publication.affiliate_status).toBe('partial');
    expectZeroUsage(published);
    const replay = await h.operations.publish(row.id, command, h.window);
    expect(replay.publication.results_url).toBe(published.publication.results_url);
    expect(replay.workspace.draft_version).toBe(published.workspace.draft_version);
    const changedBody = { ...command, label: 'TEST fixture changed body' };
    await expectFault(h.operations.publish(row.id, changedBody, h.window), 'idempotency_mismatch');

    const page = await h.operations.publicList(published.publication.list_id);
    expect(page.status).toBe('active');
    expect(page.items).toHaveLength(1);
    expect(JSON.stringify(published)).not.toMatch(/shop-[ab]\.example\.test|destination|affiliate disclosure/);
    expect(page.items[0]!.links.map(link => link.merchant_id)).toEqual(
      products[0]!.data.offers.map(offer => offer.merchant_id));
    expect(page.items[0]!.links.some(link => link.affiliate)).toBe(true);

    const noProviders = new LocalWorkspaceOperations(h.store, new ProviderRegistry([]), h.config, h.clock);
    const afterRemoval = await noProviders.publicList(published.publication.list_id);
    expect(afterRemoval.items).toEqual(page.items);

    const changed = await h.store.workspace(row.id);
    const savedProduct = changed.state.products[ref] as PrivateProduct;
    savedProduct.data.title = 'TEST fixture changed after publication';
    await h.store.saveWorkspace(changed, h.clock());
    const immutableRead = await noProviders.publicList(published.publication.list_id);
    expect(immutableRead.items[0]!.product.title).not.toBe('TEST fixture changed after publication');
    const required = publishInput(row.id, (await h.store.workspace(row.id)).version, {
      selection: { kind: 'products', product_refs: [ref] }, affiliate_mode: 'required',
    });
    await expectFault(h.operations.publish(row.id, required, h.window), 'affiliate_not_configured');
    h.advance(Date.parse(published.publication.expires_at) - h.clock());
    await expectFault(h.operations.publish(row.id, command, h.window), 'source_expired');
    const expired = await noProviders.publicList(published.publication.list_id);
    expect(expired.status).toBe('expired');
    expect(expired.items).toEqual([]);
    await expectNoProviderUse(h);
  });

  it('rejects configured secrets in raw or encoded edit and publication inputs before recording operations', async () => {
    const h = harness();
    const ref = productRef();
    const { row } = await seedWorkspace(h, [{ ref, items: [{ sourceId: 'example_organic', item: nativeItem('example_organic', 'secret-input') }] }]);
    const secret = 'TEST_FIXTURE_LOCAL_ORGANIC_SECRET';
    const encoded = Array.from(new TextEncoder().encode(secret), byte => `%${byte.toString(16).padStart(2, '0')}`).join('');
    for (const value of [secret, encoded]) {
      await expectFault(h.operations.edit(row.id, editInput(row.id, row.version, { product_refs: [ref], label: value }), h.window), 'invalid_input');
      await expectFault(h.operations.publish(row.id, publishInput(row.id, row.version, {
        selection: { kind: 'products', product_refs: [ref] }, label: value,
      }), h.window), 'invalid_input');
    }
    expect((await h.store.workspace(row.id)).version).toBe(row.version);
    expect(await db.prepare('SELECT COUNT(*) AS count FROM runtime_operations').first<{ count: number }>()).toMatchObject({ count: 0 });
    await expectNoProviderUse(h);
  });

  it('revalidates product and workspace deadlines after asynchronous reads and destination building', async () => {
    const h = harness({ advanceOnBuildMs: lifetime });
    const ref = productRef();
    const { row } = await seedWorkspace(h, [{ ref, items: [{ sourceId: 'example_organic', item: nativeItem('example_organic', 'clock-crossing') }] }]);
    const command = publishInput(row.id, row.version, { selection: { kind: 'products', product_refs: [ref] } });
    await expectFault(h.operations.publish(row.id, command, h.window), 'source_expired');
    expect(await db.prepare('SELECT COUNT(*) AS count FROM runtime_lists').first<{ count: number }>()).toMatchObject({ count: 0 });

    const readHarness = harness();
    const readRef = productRef();
    const seeded = await seedWorkspace(readHarness, [{ ref: readRef,
      items: [{ sourceId: 'example_organic', item: nativeItem('example_organic', 'read-clock-crossing') }] }]);
    const getWorkspace = readHarness.store.workspace.bind(readHarness.store);
    let reads = 0;
    readHarness.store.workspace = async idValue => {
      reads++;
      const result = await getWorkspace(idValue);
      if (reads === 2) readHarness.advance(lifetime);
      return result;
    };
    await expectFault(readHarness.operations.read(seeded.row.id, stateInput(seeded.row.id), readHarness.window), 'source_expired');

    const expiredWindowHarness = harness();
    const windowSeeded = await seedWorkspace(expiredWindowHarness, [{ ref: productRef(),
      items: [{ sourceId: 'example_organic', item: nativeItem('example_organic', 'window-clock-crossing') }] }]);
    const windowGet = expiredWindowHarness.store.workspace.bind(expiredWindowHarness.store);
    let windowReads = 0;
    expiredWindowHarness.store.workspace = async idValue => {
      windowReads++;
      const result = await windowGet(idValue);
      if (windowReads === 2) expiredWindowHarness.advance(windowLength);
      return result;
    };
    await expectFault(expiredWindowHarness.operations.read(windowSeeded.row.id,
      stateInput(windowSeeded.row.id), expiredWindowHarness.window), 'workspace_expired');

    const publicHarness = harness();
    const publicRef = productRef();
    const publicSeeded = await seedWorkspace(publicHarness, [{ ref: publicRef,
      items: [{ sourceId: 'example_organic', item: nativeItem('example_organic', 'public-clock-crossing') }] }]);
    const published = await publicHarness.operations.publish(publicSeeded.row.id,
      publishInput(publicSeeded.row.id, publicSeeded.row.version, { selection: { kind: 'products', product_refs: [publicRef] } }), publicHarness.window);
    const getList = publicHarness.store.list.bind(publicHarness.store);
    publicHarness.store.list = async key => {
      const result = await getList(key);
      publicHarness.advance(lifetime);
      return result;
    };
    const page = await publicHarness.operations.publicList(published.publication.list_id);
    expect(page.status).toBe('expired');
    expect(page.items).toEqual([]);
    await expectNoProviderUse(h);
  });

  it('returns the CAS-mutated edit and publication view even when a later writer advances the workspace', async () => {
    const editHarness = harness();
    const editRef = productRef();
    const editSeeded = await seedWorkspace(editHarness, [{ ref: editRef,
      items: [{ sourceId: 'example_organic', item: nativeItem('example_organic', 'cas-edit') }] }]);
    const saveWorkspace = editHarness.store.saveWorkspace.bind(editHarness.store);
    let concurrentEdit = true;
    editHarness.store.saveWorkspace = async (row, now) => {
      await saveWorkspace(row, now);
      if (concurrentEdit && row.state.draft[0] === editRef) {
        concurrentEdit = false;
        const later = await editHarness.store.workspace(row.id);
        later.state.label = 'TEST fixture later writer';
        await saveWorkspace(later, now);
      }
    };
    const editResult = await editHarness.operations.edit(editSeeded.row.id,
      editInput(editSeeded.row.id, editSeeded.row.version, { product_refs: [editRef], label: 'TEST fixture edit result' }), editHarness.window);
    expect(editResult.workspace.draft_version).toBe(editSeeded.row.version + 1);
    expect(editResult.workspace.label).toBe('TEST fixture edit result');
    expect((await editHarness.store.workspace(editSeeded.row.id)).version).toBe(editResult.workspace.draft_version + 1);

    const publishHarness = harness();
    const publishRef = productRef();
    const publishSeeded = await seedWorkspace(publishHarness, [{ ref: publishRef,
      items: [{ sourceId: 'example_organic', item: nativeItem('example_organic', 'cas-publish') }] }]);
    const publish = publishHarness.store.publish.bind(publishHarness.store);
    publishHarness.store.publish = async (...args) => {
      await publish(...args);
      const later = await publishHarness.store.workspace(args[0].id);
      later.state.label = 'TEST fixture later publisher';
      await publishHarness.store.saveWorkspace(later, args[6]);
    };
    const publication = await publishHarness.operations.publish(publishSeeded.row.id,
      publishInput(publishSeeded.row.id, publishSeeded.row.version, {
        label: 'TEST fixture publish result', selection: { kind: 'products', product_refs: [publishRef] },
      }), publishHarness.window);
    expect(publication.workspace.draft_version).toBe(publishSeeded.row.version + 1);
    expect(publication.workspace.label).toBe('TEST fixture publish result');
    expect((await publishHarness.store.workspace(publishSeeded.row.id)).version).toBe(publication.workspace.draft_version + 1);
  });

  it('reports live all-provider quota remaining for owner scope and refreshes quota on idempotent replay', async () => {
    const h = harness();
    const ref = productRef();
    const { row } = await seedWorkspace(h, [{ ref, items: [{ sourceId: 'example_organic', item: nativeItem('example_organic', 'quota') }] }]);
    h.window.budgetOwnerScope = owner;
    h.config.dailyCap = 5;
    h.config.monthlyCap = 8;
    h.config.lifetimeCap = 10;
    h.config.workspaceCap = 4;
    const seedRequest = async (provider: string, createdAt: number, scope: string | null, state: 'reserved' | 'completed' | 'possibly_consumed') => {
      const stamp = new Date(createdAt).toISOString();
      await db.prepare(`INSERT INTO runtime_provider_requests(id,provider,operation,created_at,day,month,state,workspace_id)
        VALUES (?,?, 'fixture', ?, ?, ?, ?, ?)`).bind(id(), provider, createdAt, stamp.slice(0, 10), stamp.slice(0, 7), state, scope).run();
    };
    await seedRequest('serpapi', h.clock(), owner, 'completed');
    await seedRequest('catalog_two', h.clock(), owner, 'possibly_consumed');
    await seedRequest('catalog_two', h.clock(), 'TEST_FIXTURE_OTHER_OWNER', 'reserved');
    await seedRequest('amazon', h.clock() - DAY, owner, 'reserved');
    await seedRequest('legacy', h.clock() - 35 * DAY, 'TEST_FIXTURE_OLD_OWNER', 'completed');
    await seedRequest('legacy', h.clock() - 35 * DAY, null, 'possibly_consumed');
    const read = await h.operations.read(row.id, stateInput(row.id), h.window);
    expect(read.accounting.quota_remaining).toEqual({ workspace_remaining: 1, global_remaining: 2,
      resets_at: '2026-10-26T00:00:00.000Z' });
    const edited = await h.operations.edit(row.id, editInput(row.id, read.workspace.draft_version, { product_refs: [ref] }), h.window);
    expect(edited.accounting.quota_remaining).toEqual(read.accounting.quota_remaining);
    expectZeroUsage(edited);
    const command = publishInput(row.id, edited.workspace.draft_version, { selection: { kind: 'products', product_refs: [ref] } });
    const published = await h.operations.publish(row.id, command, h.window);
    expect(published.accounting.quota_remaining).toEqual(read.accounting.quota_remaining);
    await seedRequest('fixture_provider', h.clock(), owner, 'reserved');
    const replay = await h.operations.publish(row.id, command, h.window);
    expect(replay.publication).toEqual(published.publication);
    expect(replay.workspace).toEqual(published.workspace);
    expect(replay.accounting.quota_remaining).toEqual({ workspace_remaining: 0, global_remaining: 1,
      resets_at: '2026-10-26T00:00:00.000Z' });
    expectZeroUsage(replay);
  });

  it('rejects raw or encoded API secrets in publication disclosures before snapshot or workspace mutation', async () => {
    const secret = 'TEST_FIXTURE_LOCAL_ORGANIC_SECRET';
    const encoded = Array.from(new TextEncoder().encode(secret), byte => `%${byte.toString(16).padStart(2, '0')}`).join('');
    for (const disclosure of [secret, encoded]) {
      const h = harness({ builder: (_merchant, observation) => ({
        url: observation.destination, affiliate: true, disclosure: `TEST affiliate disclosure ${disclosure}`,
      }) });
      const ref = productRef();
      const { row } = await seedWorkspace(h, [{ ref, items: [{
        sourceId: 'example_organic', item: nativeItem('example_organic', 'disclosure-secret'),
      }] }]);
      const input = publishInput(row.id, row.version, { selection: { kind: 'products', product_refs: [ref] } });
      try {
        await h.operations.publish(row.id, input, h.window);
        throw new Error('Expected secret-bearing public disclosure to be rejected');
      } catch (error) {
        expect((error as { code?: string }).code).toBe('internal_error');
        expect(String(error)).not.toContain(secret);
        expect(String(error)).not.toContain(encoded);
      }

      expect((await h.store.workspace(row.id)).version).toBe(row.version);
      expect(await db.prepare('SELECT COUNT(*) AS count FROM runtime_lists').first<{ count: number }>()).toMatchObject({ count: 0 });
      expect(await db.prepare('SELECT COUNT(*) AS count FROM runtime_revisions').first<{ count: number }>()).toMatchObject({ count: 0 });
      expect(await db.prepare('SELECT COUNT(*) AS count FROM runtime_snapshots').first<{ count: number }>()).toMatchObject({ count: 0 });
      const operationRows = await db.prepare('SELECT result_json FROM runtime_operations').all<{ result_json: string | null }>();
      expect(JSON.stringify(operationRows.results)).not.toContain(secret);
      expect(JSON.stringify(operationRows.results)).not.toContain(encoded);
      await expectNoProviderUse(h);
    }
  });

  it('fails closed on malicious builders and encoded secrets, and preserves only a single snapshot after finish failure', async () => {
    const secret = 'TEST_FIXTURE_PRIVATE_DESTINATION_SECRET';
    const h = harness({ builder: (_merchant, observation) => ({ url: observation.destination,
      affiliate: false, disclosure: null }) });
    const ref = productRef();
    const { row } = await seedWorkspace(h, [{ ref, items: [{ sourceId: 'example_organic', item: nativeItem(
      'example_organic', 'safe-item') }] }]);
    const baseRegistration = exampleOrganicProvider(secret);
    const taggedRegistry = new ProviderRegistry([{ ...baseRegistration, adapter: {
      ...baseRegistration.adapter,
      descriptor: { ...baseRegistration.adapter.descriptor, merchants: baseRegistration.adapter.descriptor.merchants.map(merchant => ({
        ...merchant, destinationPolicy: { ...merchant.destinationPolicy, queryKeys: ['tag'] },
      })) },
      buildDestination: (merchant, observation) => ({ url: `${observation.destination}?tag=${encodeURIComponent(secret)}`,
        affiliate: false, disclosure: null }),
    } }]);
    const secretH = harness({ registry: taggedRegistry });
    const secretRow = await secretH.store.createWorkspace(secretH.clock());
    await seedProduct(secretH, secretRow, ref, [{ sourceId: 'example_organic', item: nativeItem('example_organic', 'safe-item') }]);
    secretRow.state.draft = [ref];
    await secretH.store.saveWorkspace(secretRow, secretH.clock());
    const secretInput = publishInput(secretRow.id, 1, { selection: { kind: 'products', product_refs: [ref] } });
    try {
      await secretH.operations.publish(secretRow.id, secretInput, secretH.window);
      throw new Error('Expected encoded private destination to be rejected');
    } catch (error) {
      expect((error as { code?: string }).code).toBe('internal_error');
      expect(String(error)).not.toContain(secret);
    }

    const listed = await db.prepare('SELECT COUNT(*) AS count FROM runtime_lists').first<{ count: number }>();
    expect(listed?.count).toBe(0);
    const finish = h.store.finish.bind(h.store);
    h.store.finish = async (workspaceId, operation, requestId, result, expiresAt, failed) => {
      if (operation === 'v4:publish') throw new Error('TEST fixture finish failure');
      return finish(workspaceId, operation, requestId, result, expiresAt, failed);
    };
    const command = publishInput(row.id, row.version, { selection: { kind: 'products', product_refs: [ref] } });
    await expectFault(h.operations.publish(row.id, command, h.window), 'outcome_unknown');
    const afterFailure = await db.prepare('SELECT COUNT(*) AS count FROM runtime_lists').first<{ count: number }>();
    expect(afterFailure?.count).toBe(1);
    await expectFault(h.operations.publish(row.id, command, h.window), 'request_in_progress');
    const afterReplay = await db.prepare('SELECT COUNT(*) AS count FROM runtime_lists').first<{ count: number }>();
    expect(afterReplay?.count).toBe(1);
    await expectNoProviderUse(h);
  });

  it('requires valid original admission windows and rejects foreign workspace selectors and cursors', async () => {
    const h = harness();
    const { row } = await seedWorkspace(h, [{ ref: productRef(), items: [{
      sourceId: 'example_organic', item: nativeItem('example_organic', 'window-item'),
    }] }]);
    await expectFault(h.operations.read(row.id, stateInput(row.id), {
      createdAt: h.window.createdAt, expiresAt: h.window.createdAt + 86_400_000 + 1,
    }), 'invalid_input');
    const foreignInput = stateInput(productRef());
    await expectFault(h.operations.read(row.id, foreignInput, h.window), 'invalid_input');
    await expectFault(h.operations.read(row.id, stateInput(row.id, { cursor: id() }), h.window), 'unknown_reference');
    await expectNoProviderUse(h);
  });
});
