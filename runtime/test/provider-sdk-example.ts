import type { CatalogProvider, ProviderRegistration } from '../src/providers/types.ts';

const IMAGE_DENY_ALL = { hosts: [], pathPrefixes: [], queryKeys: [] } as const;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}

function unavailable(): never {
  throw new Error('PROVIDER_UNAVAILABLE');
}

function nonemptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function organicDescriptor() {
  return {
    id: 'example_organic',
    version: '1',
    merchants: [{
      id: 'organic_shop', label: 'TEST FIXTURE Organic Shop', countries: ['US'], currencies: ['USD'],
      destinationPolicy: { hosts: ['shop-a.example.test'], pathPrefixes: ['/item/'], queryKeys: [] },
      imagePolicy: IMAGE_DENY_ALL, affiliateRequired: false,
    }],
    apiPolicy: { hosts: ['catalog-a.example.test'], pathPrefixes: ['/search'], queryKeys: ['q'] },
    constraints: {}, nativeSorts: ['relevance'], maxPageSize: 20, ttlMs: 3_600_000,
  } as const;
}

function inventoryDescriptor() {
  return {
    id: 'example_inventory',
    version: '1',
    merchants: [{
      id: 'inventory_shop', label: 'TEST FIXTURE Inventory Shop', countries: ['US'], currencies: ['USD'],
      destinationPolicy: { hosts: ['shop-b.example.test'], pathPrefixes: ['/item/'], queryKeys: [] },
      imagePolicy: IMAGE_DENY_ALL, affiliateRequired: false,
    }],
    apiPolicy: { hosts: ['catalog-b.example.test'], pathPrefixes: ['/search'], queryKeys: ['q'] },
    constraints: {}, nativeSorts: ['relevance'], maxPageSize: 20, ttlMs: 3_600_000,
  } as const;
}

function createAdapter(kind: 'organic' | 'inventory', apiKey: string): ProviderRegistration {
  const organic = kind === 'organic';
  const descriptor = organic ? organicDescriptor() : inventoryDescriptor();
  const host = organic ? 'catalog-a.example.test' : 'catalog-b.example.test';
  const merchantId = organic ? 'organic_shop' : 'inventory_shop';
  const shopHost = organic ? 'shop-a.example.test' : 'shop-b.example.test';

  const adapter: CatalogProvider = {
    descriptor,
    async searchPage(query, page, cursor, context) {
      if (page !== 1 || cursor !== null) return unavailable();
      try {
        const url = `https://${host}/search?q=${encodeURIComponent(query.query)}`;
        const response = await context.request({
          operation: 'catalog', method: 'GET', url,
          headers: { Authorization: `Bearer ${apiKey}` },
        });
        if (response.status !== 200) return unavailable();
        const payload = asRecord(response.payload);
        const nativeRows = organic
          ? payload?.organic_results
          : asRecord(payload?.inventory)?.entries;
        if (!Array.isArray(nativeRows) || nativeRows.length > 20) return unavailable();
        const items = nativeRows.map(value => {
          const row = asRecord(value);
          if (!row) return unavailable();
          const nativeId = organic ? row.id : row.sku;
          if (!nonemptyString(nativeId)) return unavailable();
          const money = organic ? null : asRecord(row.money);
          if (!organic && money === null) return unavailable();
          const native = organic
            ? {
              nativeId, identity: { gtin: row.gtin }, title: row.title, price: row.price, currency: row.currency,
              available: null, sponsored: null,
              destination: `https://${shopHost}/item/${encodeURIComponent(nativeId)}`,
            }
            : {
              nativeId, identity: { gtin: row.barcode }, title: row.display_name,
              price: money!.amount, currency: money!.currency, available: null, sponsored: null,
              destination: `https://${shopHost}/item/${encodeURIComponent(nativeId)}`,
            };
          return { merchantId, record: native };
        });
        return { items, nextCursor: null, exhausted: true };
      } catch {
        return unavailable();
      }
    },
  };
  return { adapter, enabled: true, secrets: [apiKey] };
}

/** Fictional development fixture for the organic_results provider response shape. */
export function exampleOrganicProvider(apiKey: string): ProviderRegistration {
  return createAdapter('organic', apiKey);
}

/** Fictional development fixture for the nested inventory.entries provider response shape. */
export function exampleInventoryProvider(apiKey: string): ProviderRegistration {
  return createAdapter('inventory', apiKey);
}
