import type { ProviderRegistry } from './registry.ts';

export interface CatalogDirectoryEntry {
  merchant_id: string;
  label: string;
  search_selector: { merchant_filter: string[] };
  supported_markets: Array<{ country: string; currency: string }>;
}

export function catalogDirectory(registry: ProviderRegistry): { catalogs: CatalogDirectoryEntry[] } {
  const entries = new Map<string, {
    labels: Set<string>;
    markets: Set<string>;
  }>();

  for (const registration of registry.registrations) {
    if (!registration.enabled) continue;
    for (const merchant of registration.adapter.descriptor.merchants) {
      let entry = entries.get(merchant.id);
      if (!entry) {
        entry = { labels: new Set(), markets: new Set() };
        entries.set(merchant.id, entry);
      }
      entry.labels.add(merchant.label);
      for (const country of merchant.countries) {
        for (const currency of merchant.currencies) entry.markets.add(`${country}\u0000${currency}`);
      }
    }
  }

  const catalogs = [...entries].sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)
    .map(([merchantId, entry]) => ({
      merchant_id: merchantId,
      label: [...entry.labels].sort((left, right) => left < right ? -1 : left > right ? 1 : 0)[0]!,
      search_selector: { merchant_filter: [merchantId] },
      supported_markets: [...entry.markets].map(value => {
        const [country, currency] = value.split('\u0000');
        return { country: country!, currency: currency! };
      }).sort((left, right) => left.country < right.country ? -1 : left.country > right.country ? 1 :
        left.currency < right.currency ? -1 : left.currency > right.currency ? 1 : 0),
    }));
  return { catalogs };
}
