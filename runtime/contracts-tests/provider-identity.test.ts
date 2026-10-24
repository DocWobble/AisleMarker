import { describe, expect, it } from 'vitest';
import { canonicalIdentity, normalizeGtin } from '../src/providers/identity.ts';

describe('provider identity helpers', () => {
  it('validates GTIN-8, GTIN-12, GTIN-13 and GTIN-14 without inventing digits', () => {
    expect(normalizeGtin('96385074')).toBe('00000096385074');
    expect(normalizeGtin('036000291452')).toBe('00036000291452');
    expect(normalizeGtin('4006381333931')).toBe('04006381333931');
    expect(normalizeGtin('00036000291452')).toBe('00036000291452');
    expect(normalizeGtin('036000291453')).toBeNull();
    expect(normalizeGtin(' 036000291452')).toBeNull();
    expect(normalizeGtin('1234567')).toBeNull();
    expect(normalizeGtin('123456789012345')).toBeNull();
    expect(normalizeGtin(36000291452)).toBeNull();
    expect(normalizeGtin('00000000')).toBeNull();
  });

  it('normalizes equivalent GTIN forms and matches them across provider scopes', async () => {
    expect(normalizeGtin('036000291452')).toBe(normalizeGtin('00036000291452'));
    const first = await canonicalIdentity({
      providerId: 'provider_one', merchantId: 'shop_one', nativeId: 'listing-1', gtin: '036000291452',
    });
    const second = await canonicalIdentity({
      providerId: 'provider_two', merchantId: 'shop_two', nativeId: 'listing-2', gtin: '00036000291452',
    });
    const differentGtinSameModel = await canonicalIdentity({
      providerId: 'provider_two', merchantId: 'shop_two', nativeId: 'listing-3',
      gtin: '96385074', manufacturer: 'Acme', model: 'Same model', variant: 'Blue', authority: 'Acme catalog',
    });
    expect(first).toEqual({ canonical_id: 'gtin:00036000291452', manufacturer: null, model: null,
      variant: null, gtin: '00036000291452', basis: 'gtin' });
    expect(second).toEqual(first);
    expect(differentGtinSameModel.canonical_id).not.toBe(first.canonical_id);
  });

  it('uses exact manufacturer evidence, preserving case and variant distinctions', async () => {
    const identity = { manufacturer: ' Acme  Tools ', model: 'Pump X', variant: 'Blue', authority: ' Acme catalog ' };
    const first = await canonicalIdentity({ ...identity, providerId: 'provider_one', merchantId: 'shop_one', nativeId: 'listing-1' });
    const same = await canonicalIdentity({ ...identity, providerId: 'provider_two', merchantId: 'shop_two', nativeId: 'listing-2' });
    const changedCase = await canonicalIdentity({ ...identity, model: 'pump X', providerId: 'provider_two', merchantId: 'shop_two', nativeId: 'listing-3' });
    const changedVariant = await canonicalIdentity({ ...identity, variant: 'Green', providerId: 'provider_two', merchantId: 'shop_two', nativeId: 'listing-4' });
    const ordinaryToken = await canonicalIdentity({ providerId: 'provider_one', merchantId: 'shop_one', nativeId: 'listing-5',
      manufacturer: 'Acme', model: 'pump.model-1', variant: 'Blue', authority: 'Acme catalog' });
    expect(first).toEqual(same);
    expect(first).toMatchObject({ manufacturer: 'Acme  Tools', model: 'Pump X', variant: 'Blue', basis: 'manufacturer_model_variant', gtin: null });
    expect(changedCase.canonical_id).not.toBe(first.canonical_id);
    expect(changedVariant.canonical_id).not.toBe(first.canonical_id);
    expect(ordinaryToken).toMatchObject({ model: 'pump.model-1', basis: 'manufacturer_model_variant' });
  });

  it('keeps unknown or invalid evidence scoped, including a supplied bad GTIN', async () => {
    const base = { providerId: 'provider_one', merchantId: 'shop_one', nativeId: 'listing-1', model: 'Pump X' };
    const unknownVariant = await canonicalIdentity({ ...base, manufacturer: 'Acme', authority: 'Acme catalog' });
    const missingAuthority = await canonicalIdentity({ ...base, manufacturer: 'Acme', variant: 'Blue' });
    const otherScope = await canonicalIdentity({ ...base, providerId: 'provider_two' });
    const invalidGtin = await canonicalIdentity({ ...base, manufacturer: 'Acme', variant: 'Blue', authority: 'Acme catalog', gtin: '036000291453' });
    const emptyGtin = await canonicalIdentity({ ...base, gtin: '' });
    expect(unknownVariant.basis).toBe('provider_scoped');
    expect(missingAuthority.basis).toBe('provider_scoped');
    expect(otherScope.canonical_id).not.toBe(unknownVariant.canonical_id);
    expect(invalidGtin.basis).toBe('provider_scoped');
    expect(invalidGtin.gtin).toBeNull();
    expect(invalidGtin.canonical_id).toBe(emptyGtin.canonical_id);
  });

  it('rejects hostile required scope without echoing values and safely drops invalid optional facts', async () => {
    await expect(canonicalIdentity({ providerId: 'https://evil.test', merchantId: 'shop', nativeId: 'item' }))
      .rejects.toThrowError(/^INVALID_IDENTITY$/);
    await expect(canonicalIdentity({ providerId: 'provider', merchantId: 'shop', nativeId: 'https://evil.test' }))
      .rejects.toThrowError(/^INVALID_IDENTITY$/);
    await expect(canonicalIdentity({ providerId: `p${'x'.repeat(80)}`, merchantId: 'shop', nativeId: 'item' }))
      .rejects.toThrowError(/^INVALID_IDENTITY$/);
    const result = await canonicalIdentity({ providerId: 'provider', merchantId: 'shop', nativeId: 'item',
      manufacturer: 'https://evil.test', model: 'valid model', variant: `x${'y'.repeat(200)}`, authority: 'auth' });
    expect(result).toMatchObject({ manufacturer: null, model: 'valid model', variant: null, basis: 'provider_scoped' });
  });

  it.each(['shop.example.org?item=123', 'shop.example.org#item'])(
    'rejects bare-domain URL syntax in native IDs: %s', async nativeId => {
      await expect(canonicalIdentity({ providerId: 'provider', merchantId: 'shop', nativeId }))
        .rejects.toThrowError(/^INVALID_IDENTITY$/);
    },
  );

  it.each([
    { field: 'model', value: 'shop.example.org?item=123' },
    { field: 'authority', value: 'shop.example.org#catalog' },
  ])('drops URL-like optional $field and falls back to a scoped identity', async ({ field, value }) => {
    const base = { providerId: 'provider_one', merchantId: 'shop_one', nativeId: 'item-1',
      manufacturer: 'Acme', model: 'Pump X', variant: 'Blue', authority: 'Acme catalog' };
    const identity = await canonicalIdentity({ ...base, [field]: value });
    const otherSource = await canonicalIdentity({ ...base, providerId: 'provider_two', [field]: value });
    expect(identity.basis).toBe('provider_scoped');
    if (field === 'model') expect(identity.model).toBeNull();
    else expect(identity).not.toHaveProperty('authority');
    expect(otherSource.canonical_id).not.toBe(identity.canonical_id);
  });

  it('does not depend on network access or mutable time', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (() => { throw new Error('network access forbidden'); }) as typeof fetch;
    try {
      await expect(canonicalIdentity({ providerId: 'provider', merchantId: 'shop', nativeId: 'item', gtin: '96385074' }))
        .resolves.toMatchObject({ canonical_id: 'gtin:00000096385074', basis: 'gtin' });
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
