import { normalizeGtin } from './identity.ts';
import type { CatalogProvider, ProviderRegistration } from './types.ts';

const merchantId = 'fixture_retailer_shop';
const apiHost = 'catalog-retailer.example.test';
const destinationPolicy = { hosts: ['shop-retailer.example.test'], pathPrefixes: ['/products/'], queryKeys: [] } as const;
const imagePolicy = { hosts: ['images-retailer.example.test'], pathPrefixes: ['/images/'], queryKeys: [] } as const;
const descriptor = {
  id: 'fixture_retailer', version: '1.0.0',
  merchants: [{ id: merchantId, label: 'TEST FIXTURE Retailer', countries: ['US', 'DE'], currencies: ['USD', 'EUR'],
    destinationPolicy, imagePolicy, affiliateRequired: false }],
  apiPolicy: { hosts: [apiHost], pathPrefixes: ['/v1/catalog'], queryKeys: ['term', 'country', 'currency', 'page'] },
  constraints: {}, nativeSorts: ['relevance'], maxPageSize: 20, ttlMs: 3_600_000,
} as const;

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function unavailable(): never { throw new Error('PROVIDER_UNAVAILABLE'); }
function safeSku(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 120 &&
    !/[\s\u0000-\u001f\u007f-\u009f]/u.test(value) &&
    !/^[a-z][a-z0-9+.-]*:/iu.test(value) && !value.startsWith('//') &&
    !/(?:https?:\/\/|www\.|(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/?#]|$))/iu.test(value);
}
function attributes(value: unknown): Record<string, string | number> {
  const source = record(value);
  if (!source) return {};
  const result: Record<string, string | number> = {};
  for (const [key, item] of Object.entries(source).slice(0, 100)) {
    if ((typeof item === 'string' || (typeof item === 'number' && Number.isFinite(item))) &&
      key.length > 0 && key.length <= 120 && !/[\u0000-\u001f\u007f-\u009f]/u.test(key)) result[key] = item;
  }
  return result;
}
function minorPrice(row: Record<string, unknown>, requestedCurrency: string): { price: number | null; currency: string } {
  if (row.currency !== undefined && row.currency !== requestedCurrency) unavailable();
  const currency = requestedCurrency;
  const amount = row.amount_minor;
  const price = row.currency === currency && typeof amount === 'number' && Number.isSafeInteger(amount) && amount >= 0
    ? amount / 100 : null;
  return { price, currency };
}

/** Development-only offline provider fixture for the fictional retailer protocol. */
export function retailerFixtureProvider(apiKey: string): ProviderRegistration {
  const adapter: CatalogProvider = {
    descriptor,
    async searchPage(query, page, cursor, context) {
      if (typeof apiKey !== 'string' || apiKey.length === 0 || !context || typeof context.request !== 'function') unavailable();
      if (query.delivery_zip !== undefined || !((query.country === 'US' && query.currency === 'USD') ||
        (query.country === 'DE' && query.currency === 'EUR')) || query.sort !== 'relevance' ||
        query.constraints.some(constraint => constraint.required) ||
        !Number.isInteger(page) || page < 1 || page > 3 || cursor !== (page === 1 ? null : String(page))) unavailable();
      try {
        const term = [query.query, query.category].filter(Boolean).join(' ');
        const params = new URLSearchParams({ term, country: query.country, currency: query.currency, page: String(page) });
        const retrievedAt = context.now();
        const reply = await context.request({ operation: 'catalog', method: 'GET',
          url: `https://${apiHost}/v1/catalog?${params.toString()}`, headers: { Authorization: `Bearer ${apiKey}` } });
        if (reply.status !== 200) unavailable();
        const payload = record(reply.payload), inventory = record(payload?.inventory);
        const rows = inventory?.records;
        if (!Array.isArray(rows) || rows.length > 20) unavailable();
        const nextPage = inventory?.next_page;
        const total = inventory?.total;
        if (typeof total !== 'number' || !Number.isSafeInteger(total) || total < 0) unavailable();
        let nextCursor: string | null;
        let exhausted: boolean;
        if (nextPage === null) { nextCursor = null; exhausted = true; }
        else if (nextPage === page + 1 && nextPage <= 3) { nextCursor = String(nextPage); exhausted = false; }
        else if (nextPage === undefined) { nextCursor = null; exhausted = page * 20 >= total; }
        else unavailable();

        const items = rows.flatMap(value => {
          const row = record(value);
          if (!row || !safeSku(row.sku)) return [];
          const money = minorPrice(row, query.currency);
          const stock = row.stock_state === 'available' ? true : row.stock_state === 'unavailable' ? false : null;
          return [{ merchantId, record: {
            nativeId: row.sku,
            identity: { gtin: normalizeGtin(row.barcode) },
            title: row.label,
            price: money.price,
            currency: money.currency,
            available: stock,
            sponsored: typeof row.sponsored === 'boolean' ? row.sponsored : null,
            rating: null,
            reviewCount: null,
            attributes: attributes(row.attributes),
            thumbnail: row.image_url,
            destination: `https://shop-retailer.example.test/products/${encodeURIComponent(row.sku)}`,
            retrievedAt,
            expiresAt: retrievedAt + descriptor.ttlMs,
          } }];
        });
        return { items, nextCursor, exhausted };
      } catch {
        return unavailable();
      }
    },
  };
  return { adapter, enabled: typeof apiKey === 'string' && apiKey.length > 0, secrets: apiKey ? [apiKey] : [] };
}
