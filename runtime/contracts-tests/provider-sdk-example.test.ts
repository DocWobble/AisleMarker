import { describe, expect, it, vi } from 'vitest';
import { query as querySchema } from '../src/contracts/v4/operations.ts';
import { ProviderRegistry } from '../src/providers/registry.ts';
import { normalizeObservation } from '../src/providers/observation.ts';
import { approvedUrl } from '../src/providers/urls.ts';
import type { ProviderContext, ProviderRegistration } from '../src/providers/types.ts';
import { exampleInventoryProvider, exampleOrganicProvider } from '../test/provider-sdk-example.ts';

const now = Date.parse('2026-10-24T12:00:00Z');
const organicSecret = 'TEST-fixture-organic-api-key';
const inventorySecret = 'TEST-fixture-inventory-api-key';
const query = querySchema.parse({ query_id: 'query_fixture_0001', query: 'fixture coffee & tea' });
const organicPayload = { organic_results: [{ id: 'organic-native-001', title: 'TEST fixture item, organic shape',
  price: 120, currency: 'USD', gtin: '036000291452', sponsor_label: 'ignored native field' }] };
const inventoryPayload = { inventory: { entries: [{ sku: 'inventory-native-001', display_name: 'TEST fixture item, inventory shape',
  money: { amount: 120, currency: 'USD' }, barcode: '036000291452', raw_payload: 'not projected' }] } };

function contextFor(registration: ProviderRegistration,
  request: ProviderContext['request']): ProviderContext {
  return { request, now: () => now, merchants: registration.adapter.descriptor.merchants };
}

async function requestPage(registration: ProviderRegistration, payload: unknown, status = 200) {
  const request = vi.fn(async () => ({ status, headers: {}, payload }));
  const page = await registration.adapter.searchPage(query, 1, null, contextFor(registration, request));
  return { page, request };
}

describe('provider SDK mapping example (TEST FIXTURE only)', () => {
  it('routes the same query through registry selection, counted mock requests, and shared normalization', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    try {
      const organic = exampleOrganicProvider(organicSecret);
      const inventory = exampleInventoryProvider(inventorySecret);
      const registry = new ProviderRegistry([organic, inventory]);
      const selections = registry.select(query);
      expect(selections.map(selection => selection.registration.adapter.descriptor.id))
        .toEqual(['example_organic', 'example_inventory']);
      expect(selections.map(selection => selection.merchants.map(merchant => merchant.id)))
        .toEqual([['organic_shop'], ['inventory_shop']]);

      const payloads: Record<string, unknown> = {
        'catalog-a.example.test': organicPayload,
        'catalog-b.example.test': inventoryPayload,
      };
      const secrets: Record<string, string> = {
        example_organic: organicSecret,
        example_inventory: inventorySecret,
      };
      const request = vi.fn(async (nativeRequest: Parameters<ProviderContext['request']>[0]) => {
        const selected = selections.find(item => item.registration.adapter.descriptor.id ===
          Object.entries(secrets).find(([, secret]) => nativeRequest.headers?.Authorization === `Bearer ${secret}`)?.[0]);
        expect(selected).toBeDefined();
        const descriptor = selected!.registration.adapter.descriptor;
        const target = new URL(nativeRequest.url);
        expect(nativeRequest.operation).toBe('catalog');
        expect(nativeRequest.method).toBe('GET');
        expect(nativeRequest.headers).toEqual({ Authorization: `Bearer ${secrets[descriptor.id]}` });
        expect(approvedUrl(nativeRequest.url, descriptor.apiPolicy)).toBe(target.href);
        expect(target.pathname).toBe('/search');
        expect(target.searchParams.get('q')).toBe(query.query);
        expect(nativeRequest.url).toBe(`https://${target.hostname}/search?q=${encodeURIComponent(query.query)}`);
        return { status: 200, headers: {}, payload: payloads[target.hostname] };
      });

      const normalized = [];
      for (const selection of selections) {
        const registration = selection.registration;
        const page = await registration.adapter.searchPage(query, 1, null,
          contextFor(registration, request));
        expect(page.nextCursor).toBeNull();
        expect(page.exhausted).toBe(true);
        expect(page.items).toHaveLength(1);
        for (const item of page.items) {
          const merchant = selection.merchants.find(candidate => candidate.id === item.merchantId)!;
          const observation = await normalizeObservation(item.record, {
            providerId: registration.adapter.descriptor.id,
            merchantId: merchant.id,
            currency: query.currency,
            now,
            ttlMs: registration.adapter.descriptor.ttlMs,
            imagePolicy: merchant.imagePolicy,
            destinationPolicy: merchant.destinationPolicy,
          });
          expect(observation).not.toBeNull();
          normalized.push(observation!);
          expect(approvedUrl(observation!.destination, merchant.destinationPolicy)).toBe(observation!.destination);
        }
      }

      expect(request).toHaveBeenCalledTimes(2);
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(normalized).toHaveLength(2);
      expect(normalized[0].identity).toMatchObject({ canonical_id: 'gtin:00036000291452', basis: 'gtin' });
      expect(normalized[1].identity).toMatchObject({ canonical_id: 'gtin:00036000291452', basis: 'gtin' });
      expect(normalized.map(item => item.nativeId)).toEqual(['organic-native-001', 'inventory-native-001']);
      expect(normalized.map(item => item.merchantId)).toEqual(['organic_shop', 'inventory_shop']);
      expect(normalized.map(item => item.destination)).toEqual([
        'https://shop-a.example.test/item/organic-native-001',
        'https://shop-b.example.test/item/inventory-native-001',
      ]);
      for (const item of normalized) {
        expect(item.available).toBeNull();
        expect(item.sponsored).toBeNull();
        expect(item.retrievedAt).toBe(now);
        expect(item.expiresAt).toBe(now + 3_600_000);
      }
      expect(JSON.stringify([organic.adapter.descriptor, inventory.adapter.descriptor]))
        .not.toContain('TEST-fixture-');
      expect(JSON.stringify(normalized)).not.toMatch(/raw_payload|sponsor_label|api-key|Authorization/i);
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('fails closed on provider errors, malformed native arrays/identifiers, oversize pages, and later pages without retries', async () => {
    const cases: Array<{ registration: ProviderRegistration; malformed: unknown }> = [
      { registration: exampleOrganicProvider(organicSecret), malformed: { organic_results: {} } },
      { registration: exampleInventoryProvider(inventorySecret), malformed: { inventory: { entries: {} } } },
      { registration: exampleOrganicProvider(organicSecret), malformed: { organic_results: [{ id: '', title: 'TEST', price: 1, currency: 'USD' }] } },
      { registration: exampleInventoryProvider(inventorySecret), malformed: { inventory: { entries: [{ sku: 7, display_name: 'TEST', money: { amount: 1, currency: 'USD' } }] } } },
      { registration: exampleOrganicProvider(organicSecret), malformed: { organic_results: Array.from({ length: 21 }, (_, index) => ({
        id: `native-${index}`, title: 'TEST', price: 1, currency: 'USD',
      })) } },
    ];
    for (const { registration, malformed } of cases) {
      const request = vi.fn(async () => ({ status: 200, headers: {}, payload: malformed }));
      await expect(registration.adapter.searchPage(query, 1, null, contextFor(registration, request)))
        .rejects.toThrowError(new Error('PROVIDER_UNAVAILABLE'));
      expect(request).toHaveBeenCalledTimes(1);
    }

    for (const registration of [exampleOrganicProvider(organicSecret), exampleInventoryProvider(inventorySecret)]) {
      const request = vi.fn(async () => ({ status: 200, headers: {}, payload: {} }));
      await expect(registration.adapter.searchPage(query, 1, null, contextFor(registration, request)))
        .rejects.toThrowError(new Error('PROVIDER_UNAVAILABLE'));
      expect(request).toHaveBeenCalledTimes(1);
      await expect(registration.adapter.searchPage(query, 2, null, contextFor(registration, request)))
        .rejects.toThrowError(new Error('PROVIDER_UNAVAILABLE'));
      await expect(registration.adapter.searchPage(query, 1, 'fixture-cursor', contextFor(registration, request)))
        .rejects.toThrowError(new Error('PROVIDER_UNAVAILABLE'));
      expect(request).toHaveBeenCalledTimes(1);
    }

    const serverFailure = exampleOrganicProvider(organicSecret);
    const failedRequest = vi.fn(async () => ({ status: 503, headers: {}, payload: { error: 'TEST raw provider body' } }));
    await expect(serverFailure.adapter.searchPage(query, 1, null, contextFor(serverFailure, failedRequest)))
      .rejects.toThrowError(new Error('PROVIDER_UNAVAILABLE'));
    expect(failedRequest).toHaveBeenCalledTimes(1);
  });

  it('keeps credentials private and makes disabled or unsupported routes consume zero mock calls', () => {
    const organic = exampleOrganicProvider(organicSecret);
    const inventory = exampleInventoryProvider(inventorySecret);
    expect(organic.secrets).toEqual([organicSecret]);
    expect(inventory.secrets).toEqual([inventorySecret]);
    for (const registration of [organic, inventory]) {
      expect(JSON.stringify(registration.adapter.descriptor)).not.toContain(registration.secrets[0]);
      expect(registration.adapter.descriptor.apiPolicy.queryKeys).toEqual(['q']);
      expect(registration.adapter.descriptor.merchants[0].imagePolicy).toEqual({ hosts: [], pathPrefixes: [], queryKeys: [] });
      expect(registration.adapter.descriptor.merchants[0].affiliateRequired).toBe(false);
    }

    const request = vi.fn(async () => ({ status: 200, headers: {}, payload: organicPayload }));
    const disabled = new ProviderRegistry([{ ...organic, enabled: false }]);
    expect(disabled.select(query)).toEqual([]);
    for (const selection of disabled.select(query)) {
      void selection.registration.adapter.searchPage(query, 1, null, contextFor(selection.registration, request));
    }
    expect(request).not.toHaveBeenCalled();

    const registry = new ProviderRegistry([organic, inventory]);
    const constrained = querySchema.parse({ ...query, constraints: [{ key: 'fixture.required', operator: 'eq', value: true }] });
    const selected = registry.select(constrained);
    expect(selected).toHaveLength(2);
    expect(selected.map(item => item.unsupportedConstraints)).toEqual([['fixture.required'], ['fixture.required']]);
    for (const selection of selected) {
      if (selection.unsupportedConstraints.length === 0) {
        void selection.registration.adapter.searchPage(constrained, 1, null, contextFor(selection.registration, request));
      }
    }
    expect(request).not.toHaveBeenCalled();
  });
});
