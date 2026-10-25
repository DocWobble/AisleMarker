import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { canonicalIdentity } from '../src/providers/identity.ts';
import { text as safeText } from '../src/contracts/v4/common.ts';
import {
  catalogText, normalizeObservation,
  type NativeCatalogItem, type ObservationContext,
} from '../src/providers/observation.ts';

const imagePolicy = { hosts: ['cdn.example.test'], pathPrefixes: ['/images/'], queryKeys: [] } as const;
const destinationPolicy = { hosts: ['retailer.example.test'], pathPrefixes: ['/item/'], queryKeys: ['ref'] } as const;
const baseContext: ObservationContext = {
  providerId: 'retailer_api', merchantId: 'retailer_shop', currency: 'EUR', now: 10_000, ttlMs: 5_000,
  imagePolicy, destinationPolicy,
};
const baseItem: NativeCatalogItem = {
  nativeId: 'sku-001', currency: 'EUR', price: 0, available: false, sponsored: false,
  rating: 0, reviewCount: 0, title: '  Test pump  ', description: '  Basic pump  ',
  attributes: { color: 'Blue', wattage: 900 },
  reviews: [{ text: 'Works well', rating: 0, verified_purchase: false }],
  signals: { condition: 'new', in_stock: true, rating: 0, unknown: null },
  thumbnail: 'https://cdn.example.test/images/pump%20one',
  destination: 'https://retailer.example.test/item/sku-001?ref=source',
  identity: { gtin: '036000291452', manufacturer: 'Acme' },
};

function item(patch: Partial<NativeCatalogItem> = {}): NativeCatalogItem {
  return { ...baseItem, ...patch };
}

function context(patch: Partial<ObservationContext> = {}): ObservationContext {
  return { ...baseContext, ...patch };
}

describe('private provider observation normalization', () => {
  it('normalizes an unrelated EUR retailer into the exact private shape without an ASIN', async () => {
    const identity = await canonicalIdentity({
      providerId: baseContext.providerId, merchantId: baseContext.merchantId, nativeId: 'sku-001',
      gtin: '036000291452', manufacturer: 'Acme',
    });
    expect(await normalizeObservation(item(), baseContext)).toEqual({
      identity, nativeId: 'sku-001', merchantId: 'retailer_shop', sourceId: 'retailer_api',
      title: 'Test pump', description: 'Basic pump',
      attributes: [{ name: 'color', value: 'Blue' }, { name: 'wattage', value: '900' }],
      price: 0, currency: 'EUR', available: false, sponsored: false, rating: 0, reviewCount: 0,
      reviews: [{ text: 'Works well', rating: 0, verified_purchase: false }],
      signals: [
        { key: 'condition', value: 'new' }, { key: 'in_stock', value: true },
        { key: 'rating', value: 0 }, { key: 'unknown', value: null },
      ],
      thumbnail: 'https://cdn.example.test/images/pump%20one',
      destination: 'https://retailer.example.test/item/sku-001?ref=source',
      retrievedAt: 10_000, expiresAt: 15_000, warnings: [],
    });
  });

  it('derives scoped and authoritative identities through canonicalIdentity', async () => {
    const scopedItem = item({ identity: undefined });
    const scopedExpected = await canonicalIdentity({ providerId: 'retailer_api', merchantId: 'retailer_shop', nativeId: 'sku-001' });
    expect((await normalizeObservation(scopedItem, baseContext))?.identity).toEqual(scopedExpected);

    const authoritativeItem = item({ identity: {
      manufacturer: 'Acme', model: 'Pump X', variant: 'Blue', authority: 'Acme catalog',
    } });
    const authoritativeExpected = await canonicalIdentity({ providerId: 'retailer_api', merchantId: 'retailer_shop', nativeId: 'sku-001',
      manufacturer: 'Acme', model: 'Pump X', variant: 'Blue', authority: 'Acme catalog' });
    expect((await normalizeObservation(authoritativeItem, baseContext))?.identity).toEqual(authoritativeExpected);
  });

  it.each([
    { providerId: 'Bad', merchantId: 'retailer_shop' },
    { providerId: 'retailer_api', merchantId: 'Bad' },
    { providerId: 'retailer_api', merchantId: 'retailer_shop', currency: 'eur' },
    { providerId: 'retailer_api', merchantId: 'retailer_shop', now: -1 },
    { providerId: 'retailer_api', merchantId: 'retailer_shop', now: 1.5 },
    { providerId: 'retailer_api', merchantId: 'retailer_shop', now: Number.NaN },
    { providerId: 'retailer_api', merchantId: 'retailer_shop', ttlMs: 0 },
    { providerId: 'retailer_api', merchantId: 'retailer_shop', ttlMs: 86_400_001 },
    { providerId: 'retailer_api', merchantId: 'retailer_shop', ttlMs: 1.5 },
  ])('rejects invalid required observation context %#', async patch => {
    expect(await normalizeObservation(item(), context(patch as Partial<ObservationContext>))).toBeNull();
  });

  it.each([
    { nativeId: '' }, { nativeId: '  ' }, { nativeId: 'https://retailer.example.test/item/sku' },
    { nativeId: `sku-${'x'.repeat(160)}` },
  ])('rejects missing, unsafe or oversized native IDs %#', async patch => {
    expect(await normalizeObservation(item(patch), baseContext)).toBeNull();
  });

  it.each([
    { currency: undefined }, { currency: 'eur' }, { currency: 'US' }, { currency: 'USD' },
  ])('rejects missing, invalid or mismatched item currency %#', async patch => {
    expect(await normalizeObservation(item(patch), baseContext)).toBeNull();
  });

  it('rejects missing or unapproved destinations but drops an unsafe thumbnail only', async () => {
    expect(await normalizeObservation(item({ destination: undefined }), baseContext)).toBeNull();
    expect(await normalizeObservation(item({ destination: 'https://other.example.test/item/sku-001' }), baseContext)).toBeNull();
    const observation = await normalizeObservation(item({ thumbnail: 'http://cdn.example.test/images/bad' }), baseContext);
    expect(observation).not.toBeNull();
    expect(observation?.thumbnail).toBeNull();
    expect(observation?.destination).toBe('https://retailer.example.test/item/sku-001?ref=source');
  });

  it('preserves false and zero while invalid numeric and boolean facts become unknown', async () => {
    const observation = await normalizeObservation(item({
      price: Number.NaN, available: 'yes', sponsored: 0, rating: 6, reviewCount: -1,
      reviews: [
        { text: 'Good', rating: Number.NaN, verified_purchase: 'yes' },
        { text: 'Bad', rating: -1, verified_purchase: true },
      ],
    }), baseContext);
    expect(observation).toMatchObject({ price: null, available: null, sponsored: null, rating: null, reviewCount: null,
      reviews: [{ text: 'Good', rating: null, verified_purchase: null }, { text: 'Bad', rating: null, verified_purchase: true }],
      warnings: ['Sponsorship status unknown'] });
    expect(await normalizeObservation(item({ price: -1, rating: -0.1, reviewCount: 1.5 }), baseContext))
      .toMatchObject({ price: null, rating: null, reviewCount: null, available: false, sponsored: false });
  });

  it('scrubs URL tokens case-insensitively without losing surrounding text or ordinary model tokens', () => {
    expect(catalogText('Store HTTPS://retailer.example.test/item?q=1, then www.other.example/p/2 and plain.example.test/item?x=3 next', 500))
      .toBe('Store [link omitted], then [link omitted] and [link omitted] next');
    expect(catalogText('Model pump.model-1 remains available', 500)).toBe('Model pump.model-1 remains available');
    expect(catalogText('HTTP://retailer.example.test/item', 500)).toBe('[link omitted]');
    expect(catalogText('Visit(shop.example.org?item=1) suffix', 500)).toBe('Visit([link omitted]) suffix');
    expect(catalogText('shop.xn--p1ai/item and SHOP.XN--P1AI/ITEM', 500))
      .toBe('[link omitted] and [link omitted]');
    expect(catalogText('<a href="HTTPS://shop.example.org/item">WWW.SHOP.EXAMPLE.ORG/item</a>', 500))
      .toBe('<a href="[link omitted]">[link omitted]</a>');
    const finalText = catalogText('before\u0001 Visit(shop.example.org?item=1) after', 500);
    expect(finalText).toBe('before Visit([link omitted]) after');
    expect(safeText(500).safeParse(finalText).success).toBe(true);
    expect(finalText).not.toMatch(/[\u0000-\u001f\u007f-\u009f]/u);
  });

  it('preserves Unicode prefixes when redacting URL markers', () => {
    expect(catalogText('İhttps://shop.example.org/path', 500)).toBe('İ[link omitted]');
    expect(catalogText('İWWW.SHOP.EXAMPLE.ORG/path', 500)).toBe('İ[link omitted]');
    expect(catalogText('İshop.xn--p1ai/path', 500)).toBe('İ[link omitted]');
    const prefix = 'İ'.repeat(64);
    expect(catalogText(`${prefix}https://shop.example.org/path`, 500)).toBe(`${prefix}[link omitted]`);
    expect(catalogText(`${prefix}WWW.SHOP.EXAMPLE.ORG/path`, 500)).toBe(`${prefix}[link omitted]`);
  });

  it('strips controls, caps valid text, preserves hostile HTML as data and rejects unsupported values', () => {
    expect(catalogText('  <b>Hello\u0001</b>\n ', 100)).toBe('<b>Hello</b>');
    expect(catalogText('x'.repeat(150), 120)).toBe('x'.repeat(120));
    expect(catalogText({ secret: 'must not leak' }, 100)).toBeNull();
    expect(catalogText(true, 100)).toBeNull();
    expect(catalogText(Number.NaN, 100)).toBeNull();
    expect(catalogText('   ', 100)).toBeNull();
    expect(catalogText('ok', 0)).toBeNull();
    expect(catalogText('ok', 1.5)).toBeNull();
    expect(catalogText('ok', 12_001)).toBeNull();
    expect(catalogText('https://retailer.example.test/item', 100)).toBe('[link omitted]');
  });

  it('maps only the first 100 source attribute entries and never leaks object values', async () => {
    const attributes: Record<string, unknown> = {
      first: 'one', numeric: 2, object: { secret: 'raw JSON' }, bool: true, linked: 'https://other.example.test/p',
    };
    for (let index = 5; index < 105; index += 1) attributes[`key${index}`] = `value${index}`;
    const observation = await normalizeObservation(item({ attributes }), baseContext);
    expect(observation?.attributes).toHaveLength(98);
    expect(observation?.attributes.slice(0, 5)).toEqual([
      { name: 'first', value: 'one' }, { name: 'numeric', value: '2' },
      { name: 'linked', value: '[link omitted]' }, { name: 'key5', value: 'value5' },
      { name: 'key6', value: 'value6' },
    ]);
    expect(JSON.stringify(observation)).not.toContain('raw JSON');
    expect(observation?.attributes.some(attribute => attribute.name === 'key99')).toBe(true);
    expect(observation?.attributes.some(attribute => attribute.name === 'key100')).toBe(false);
  });

  it('keeps at most ten valid reviews and leaves reviewCount independent', async () => {
    const reviews: unknown[] = [null, { rating: 5 }, { text: {} }];
    for (let index = 0; index < 12; index += 1) {
      reviews.push({ text: `Review ${index}`, rating: index, verified_purchase: index % 2 === 0 });
    }
    const observation = await normalizeObservation(item({ reviewCount: 0, reviews }), baseContext);
    expect(observation?.reviewCount).toBe(0);
    expect(observation?.reviews).toHaveLength(10);
    expect(observation?.reviews[0]).toEqual({ text: 'Review 0', rating: 0, verified_purchase: true });
    expect(observation?.reviews[5]).toEqual({ text: 'Review 5', rating: 5, verified_purchase: false });
    expect(observation?.reviews[6]).toEqual({ text: 'Review 6', rating: null, verified_purchase: true });
  });

  it('keeps only the first 30 valid-key supported signals', async () => {
    const signals: Record<string, unknown> = { Upper: 'skip', obj: { secret: 'raw JSON' } };
    for (let index = 0; index < 32; index += 1) signals[`signal_${index}`] = index === 0 ? null : `value${index}`;
    signals.unsupported = ['array'];
    const observation = await normalizeObservation(item({ signals }), baseContext);
    expect(observation?.signals).toHaveLength(30);
    expect(observation?.signals[0]).toEqual({ key: 'signal_0', value: null });
    expect(observation?.signals[29]).toEqual({ key: 'signal_29', value: 'value29' });
    expect(JSON.stringify(observation)).not.toContain('raw JSON');
  });

  it.each([
    { sponsored: true, warnings: ['Sponsored listing'] },
    { sponsored: null, warnings: ['Sponsorship status unknown'] },
    { sponsored: false, warnings: [] },
  ])('uses only the fixed sponsorship warning for %#', async ({ sponsored, warnings }) => {
    expect(await normalizeObservation(item({ sponsored }), baseContext)).toMatchObject({ sponsored, warnings });
  });

  it('preserves explicit dates and applies the earlier of source expiry and observation TTL', async () => {
    expect(await normalizeObservation(item({ retrievedAt: 8_000, expiresAt: 12_000 }), baseContext))
      .toMatchObject({ retrievedAt: 8_000, expiresAt: 12_000 });
    expect(await normalizeObservation(item({ retrievedAt: 8_000, expiresAt: 20_000 }), context({ now: 8_000, ttlMs: 1_000 })))
      .toMatchObject({ retrievedAt: 8_000, expiresAt: 9_000 });
    expect(await normalizeObservation(item({ retrievedAt: 8_000 }), context({ now: 8_000, ttlMs: 1_000 })))
      .toMatchObject({ retrievedAt: 8_000, expiresAt: 9_000 });
    expect(await normalizeObservation(item({}), baseContext)).toMatchObject({ retrievedAt: 10_000, expiresAt: 15_000 });
  });

  it.each([
    { retrievedAt: 10_001 }, { retrievedAt: -1 }, { retrievedAt: 9_999.5 },
    { retrievedAt: Number.NaN }, { expiresAt: 9_000 }, { expiresAt: 10_000 },
    { expiresAt: 9_999.5 }, { expiresAt: Number.POSITIVE_INFINITY },
  ])('rejects invalid or expired source dates %#', async patch => {
    expect(await normalizeObservation(item(patch), baseContext)).toBeNull();
  });

  it('does not extend old data from the normalization time', async () => {
    expect(await normalizeObservation(item({ retrievedAt: 1_000 }), context({ now: 10_000, ttlMs: 5_000 }))).toBeNull();
  });

  it('does not call fetch', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (() => { throw new Error('network access forbidden'); }) as typeof fetch;
    try {
      expect(await normalizeObservation(item(), baseContext)).not.toBeNull();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('clips 200KB and 2MB malformed scalars in a bounded subprocess', () => {
    const moduleUrl = new URL('../src/providers/observation.ts', import.meta.url).href;
    const program = `import {catalogText} from ${JSON.stringify(moduleUrl)};
const inputs=[100000,1000000].map(count=>'a-'.repeat(count));
const outputs=inputs.map(input=>catalogText(input,500));
console.log(JSON.stringify(outputs.map((output,index)=>({length:output?.length,prefix:output===inputs[index].slice(0,500)}))));`;
    const child = spawnSync(process.execPath, ['--input-type=module', '-e', program], {
      encoding: 'utf8', timeout: 900, killSignal: 'SIGKILL', maxBuffer: 2_048,
    });
    expect(child.error).toBeUndefined();
    expect(child.status).toBe(0);
    expect(JSON.parse(child.stdout.trim())).toEqual([
      { length: 500, prefix: true }, { length: 500, prefix: true },
    ]);
  });
});
