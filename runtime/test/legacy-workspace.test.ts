import { describe, expect, it } from 'vitest';
import type { Product, WorkspaceRow } from '../src/core/model.ts';
import { normalizeObservation } from '../src/providers/observation.ts';
import { convertLegacyWorkspace } from '../src/core/legacy-workspace.ts';

const retrieved = Date.UTC(2026, 9, 25, 12);
const sourceLifetime = 60 * 60 * 1000;
const productRef = 'product_legacy_001';
const asin = 'B000000001';
const secret = 'ABCD123456';
const encodedSecret = 'LEGACY TEST SECRET';

function legacyProduct(patch: Partial<Product> = {}): Product {
  return {
    ref: productRef, expiresAt: retrieved + sourceLifetime, asin, marketplace: 'US',
    title: 'TEST fixture imported kettle', description: 'TEST fixture source description',
    price: 19.95, rating: 4.4, reviewCount: 18, currency: 'USD',
    imageUrl: 'https://m.media-amazon.com/images/I/TEST_fixture.jpg', prime: true,
    sponsored: false, position: 3, sourceData: { amazon_fresh: true, snap_ebt_eligible: false,
      specs: { capacity: '1.7 L' } }, details: {},
    warnings: ['Prime eligibility inferred from explicit product delivery offer; membership required'],
    fetchedAt: retrieved,
    ...patch,
  };
}

function legacyRow(products: Product[], patch: Partial<WorkspaceRow<Product>> = {}): WorkspaceRow<Product> {
  const byRef = Object.fromEntries(products.map(value => [value.ref, value]));
  return {
    id: 'workspace_legacy_001', version: 7,
    state: { products: byRef, batches: [{ id: 'batch_legacy_001', label: 'TEST fixture kettle query',
      refs: products.map(value => value.ref), createdAt: retrieved + 500 }], draft: products.map(value => value.ref),
      label: 'TEST fixture saved list', activeList: 'legacy_list_0001' },
    ...patch,
  };
}

const window = { createdAt: retrieved - 1000, expiresAt: retrieved + sourceLifetime };

describe('pure v4 legacy workspace conversion', () => {
  it('preserves valid refs, draft/batch order and original dates while converting search-only facts', async () => {
    const secondRef = 'product_legacy_002';
    const first = legacyProduct();
    const second = legacyProduct({ ref: secondRef, asin: 'B000000002', title: 'TEST fixture second kettle',
      sourceData: { whole_foods_market: true }, imageUrl: null });
    const row = legacyRow([first, second]);
    row.state.draft = [secondRef, productRef];
    row.state.batches[0]!.refs = [productRef, secondRef];
    const converted = await convertLegacyWorkspace(row, window, retrieved + 1000);

    expect(converted.dropped).toEqual([]);
    expect(converted.legacyActiveList).toBe('legacy_list_0001');
    expect(converted.state.draft).toEqual([secondRef, productRef]);
    expect(converted.state.label).toBe('TEST fixture saved list');
    expect(converted.state.activeList).toBeNull();
    expect(converted.state.batches).toEqual([expect.objectContaining({
      id: 'batch_legacy_001', label: 'TEST fixture kettle query', refs: [productRef, secondRef],
      createdAt: retrieved + 500, queryLabels: ['TEST fixture kettle query'], queryMatches: [],
      expiresAt: retrieved + sourceLifetime,
    })]);
    expect(converted.state.products[productRef]!.expiresAt).toBe(first.expiresAt);
    expect(converted.state.products[productRef]!.data).toMatchObject({
      product_ref: productRef, title: first.title, description: first.description,
      rating: first.rating, review_count: first.reviewCount,
      offers: [{ merchant_id: 'amazon_us', native_id: asin, currency: 'USD', available: null,
        price: first.price, sponsored: false, source: { source_id: 'serpapi', retrieved_at: new Date(first.fetchedAt).toISOString(),
          expires_at: new Date(first.expiresAt).toISOString() } }],
    });
    expect(converted.state.products[productRef]!.data.offers[0]!.signals).toContainEqual({ key: 'prime', value: true });
    expect(converted.state.products[productRef]!.data.offers[0]!.signals).toContainEqual({ key: 'amazon_fresh', value: true });
    expect(converted.state.products[productRef]!.data.offers[0]!.signals).toContainEqual({ key: 'snap_ebt_eligible', value: false });
    expect(converted.state.products[productRef]!.data.offers[0]!.signals).not.toContainEqual({ key: 'whole_foods_market', value: false });
    expect(converted.state.products[productRef]!.data.unverified_requirements).toContain(
      'Prime eligibility inferred from explicit product delivery offer; membership required');
    expect(JSON.stringify(converted.state)).not.toContain('sourceData');
    expect(JSON.stringify(converted.state)).not.toContain('details');
    expect(converted.state.products[productRef]!.admittedDestinations).toMatchObject({
      [converted.state.products[productRef]!.data.offers[0]!.offer_ref]: {
        sourceId: 'serpapi', merchant: { id: 'amazon_us', countries: ['US'], currencies: ['USD'], affiliateRequired: false,
          destinationPolicy: { hosts: ['www.amazon.com'], pathPrefixes: ['/dp/'], queryKeys: ['tag'] },
          imagePolicy: { hosts: ['m.media-amazon.com'], pathPrefixes: ['/images/I/'], queryKeys: [] } },
      },
    });
    const frozenMerchant = converted.state.products[productRef]!.admittedDestinations![
      converted.state.products[productRef]!.data.offers[0]!.offer_ref]!.merchant;
    expect(Object.isFrozen(frozenMerchant)).toBe(true);
    expect(Object.isFrozen(frozenMerchant.imagePolicy)).toBe(true);
    expect(Object.isFrozen(frozenMerchant.imagePolicy.hosts)).toBe(true);
    expect(converted.state.products[productRef]!.observations[0]!.destination).toBe(`https://www.amazon.com/dp/${asin}`);
    expect(converted.state.products[secondRef]!.observations[0]!.thumbnail).toBeNull();
  });

  it('drops detail-enriched, expired, and invalid evidence without renewing refs or dates', async () => {
    const enriched = legacyProduct({ ref: 'product_enriched_001', details: { product_details: { rating: 4.9 } } });
    const expired = legacyProduct({ ref: 'product_expired_001', asin: 'B000000003', expiresAt: retrieved + 1000 });
    const malformed = legacyProduct({ ref: 'product_invalid_001', asin: 'not-an-asin' });
    const live = legacyProduct({ ref: 'product_live_0001', asin: 'B000000004' });
    const row = legacyRow([enriched, expired, malformed, live]);
    row.state.draft = [enriched.ref, expired.ref, malformed.ref, live.ref];
    const converted = await convertLegacyWorkspace(row, window, retrieved + 2000);

    expect(converted.dropped).toEqual(expect.arrayContaining([
      { product_ref: enriched.ref, reason: 'legacy_provenance_unavailable' },
      { product_ref: expired.ref, reason: 'legacy_source_expired' },
      { product_ref: malformed.ref, reason: 'legacy_identity_invalid' },
    ]));
    expect(Object.keys(converted.state.products)).toEqual([live.ref]);
    expect(converted.state.draft).toEqual([live.ref]);
    expect(converted.state.batches[0]!.refs).toEqual([live.ref]);
    expect(converted.state.batches[0]!.expiresAt).toBe(live.expiresAt);
  });

  it('rejects unsupported marketplace/currency and sanitizes bare domains in workspace and batch labels', async () => {
    const unsupportedMarketplace = legacyProduct({ ref: 'product_region_001', asin: 'B000000005',
      marketplace: 'CA' as Product['marketplace'] });
    const unsupportedCurrency = legacyProduct({ ref: 'product_currency_001', asin: 'B000000006',
      currency: 'CAD' as Product['currency'] });
    const safe = legacyProduct({ ref: 'product_safe_0001', asin: 'B000000007' });
    const row = legacyRow([unsupportedMarketplace, unsupportedCurrency, safe]);
    row.state.label = 'TEST saved example.com list';
    row.state.batches[0]!.label = 'TEST search at example.com';

    const converted = await convertLegacyWorkspace(row, window, retrieved + 1000);
    expect(converted.dropped).toContainEqual({ product_ref: unsupportedMarketplace.ref, reason: 'legacy_marketplace_unsupported' });
    expect(converted.dropped).toContainEqual({ product_ref: unsupportedCurrency.ref, reason: 'legacy_currency_unsupported' });
    expect(converted.state.products[unsupportedMarketplace.ref]).toBeUndefined();
    expect(converted.state.products[unsupportedCurrency.ref]).toBeUndefined();
    expect(converted.state.label).toBe('TEST saved [link omitted] list');
    expect(converted.state.batches[0]!.label).toBe('TEST search at [link omitted]');
    expect(JSON.stringify(converted.state)).not.toContain('example.com');
  });

  it('sanitizes known secrets before projection and rejects secret-bearing stable identities', async () => {
    const taintedFacts = legacyProduct({ ref: 'product_secret_001', description: `TEST ${secret}`,
      sourceData: { specs: { note: `TEST ${encodeURIComponent(encodedSecret)}` } } });
    const safeRow = legacyRow([taintedFacts]);
    const converted = await convertLegacyWorkspace(safeRow, window, retrieved + 1000, [secret, encodedSecret]);
    expect(JSON.stringify(converted.state)).not.toContain(secret);
    expect(JSON.stringify(converted.state)).not.toContain(encodedSecret);
    expect(JSON.stringify(converted.state)).not.toContain(encodeURIComponent(encodedSecret));
    expect(JSON.stringify(converted.state)).toContain('[redacted]');

    const taintedIdentity = legacyProduct({ asin: secret.slice(0, 10) });
    await expect(convertLegacyWorkspace(legacyRow([taintedIdentity]), window, retrieved + 1000, [secret]))
      .rejects.toMatchObject({ code: 'legacy_import_invalid' });
    const taintedReference = legacyProduct({ ref: secret });
    await expect(convertLegacyWorkspace(legacyRow([taintedReference]), window, retrieved + 1000, [secret]))
      .rejects.toMatchObject({ code: 'legacy_import_invalid' });
  });

  it('rejects configured secrets in stable outer and batch identifiers', async () => {
    const safeProduct = legacyProduct();
    const base = legacyRow([safeProduct]);
    const cases: Array<{ row: WorkspaceRow<Product>; secret: string }> = [
      { row: { ...base, id: 'workspace_legacy_001' }, secret: 'workspace_legacy_001' },
      { row: { ...base, state: { ...base.state, activeList: 'legacy_list_0001' } }, secret: 'legacy_list_0001' },
      { row: { ...base, state: { ...base.state,
        batches: [{ ...base.state.batches[0]!, id: 'batch_legacy_001' }] } }, secret: 'batch_legacy_001' },
      { row: { ...base, state: { ...base.state,
        batches: [{ ...base.state.batches[0]!, refs: [productRef] }] } }, secret: productRef },
    ];
    for (const { row, secret: configured } of cases) {
      await expect(convertLegacyWorkspace(row, window, retrieved + 1000, [configured]))
        .rejects.toMatchObject({ code: 'legacy_import_invalid' });
    }
  });

  it('rejects invalid admission/state envelopes and bounded-count/byte overflow deterministically', async () => {
    const row = legacyRow([legacyProduct()]);
    await expect(convertLegacyWorkspace(row, { createdAt: window.createdAt, expiresAt: window.createdAt + 86_400_001 }, retrieved + 1000))
      .rejects.toMatchObject({ code: 'legacy_import_invalid' });
    await expect(convertLegacyWorkspace({ ...row, state: { ...row.state, draft: Array(101).fill(productRef) } }, window, retrieved + 1000))
      .rejects.toMatchObject({ code: 'legacy_import_invalid' });
    const oversized = legacyProduct({ description: 'X'.repeat(1_000_001) });
    await expect(convertLegacyWorkspace(legacyRow([oversized]), window, retrieved + 1000))
      .rejects.toMatchObject({ code: 'legacy_import_invalid' });
  });
});
