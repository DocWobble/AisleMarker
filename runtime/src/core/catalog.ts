import type { z } from 'zod';
import { product } from '../contracts/v4/common.ts';
import type { NormalizedObservation } from '../providers/observation.ts';
import type { MerchantDescriptor } from '../providers/types.ts';

export interface StoredCatalogProduct {
  ref: string;
  expiresAt: number;
  data: z.infer<typeof product>;
  observations: NormalizedObservation[];
  /** Frozen, credential-free merchant policy admitted with each displayed offer. */
  admittedDestinations?: Record<string, { sourceId: string; merchant: MerchantDescriptor }>;
}
async function fingerprint(value: unknown): Promise<string> {
  const stable = (v: unknown): unknown => Array.isArray(v) ? v.map(stable) :
    v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => compare(a, b)).map(([k, x]) => [k, stable(x)])) : v;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(stable(value))));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}
const iso = (value: number) => new Date(value).toISOString();
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const listingKey = (value: NormalizedObservation) => JSON.stringify([value.merchantId, value.nativeId]);
const observationKey = (value: NormalizedObservation) => JSON.stringify([value.sourceId, value.merchantId, value.nativeId]);

/** Pure projection of already normalized private evidence. Never dispatches or refreshes dates. */
export async function consolidateProduct(ref: string, input: readonly NormalizedObservation[], now: number,
  workspaceExpiresAt: number): Promise<StoredCatalogProduct | null> {
  if (input.length > 128 || !Number.isFinite(now) || !Number.isFinite(workspaceExpiresAt)) {
    throw new Error('INVALID_CATALOG_EVIDENCE');
  }
  if (workspaceExpiresAt <= now) return null;
  const live = input.filter(value => value.retrievedAt <= now && value.expiresAt > now);
  if (live.length === 0) return null;
  if (new Set(live.map(value => value.identity.canonical_id)).size !== 1) {
    throw new Error('CONFLICTING_CATALOG_IDENTITY');
  }
  // Newest evidence wins. Stable source/key/hash ties make input order immaterial.
  const ranked = await Promise.all(live.map(async value => ({ value, hash: await fingerprint(value) })));
  ranked.sort((a, b) => b.value.retrievedAt - a.value.retrievedAt ||
    compare(a.value.sourceId, b.value.sourceId) || compare(observationKey(a.value), observationKey(b.value)) || compare(a.hash, b.hash));
  const observationsByKey = new Map<string, NormalizedObservation>();
  for (const { value } of ranked) if (!observationsByKey.has(observationKey(value))) {
    observationsByKey.set(observationKey(value), value);
  }
  const observations = [...observationsByKey.values()];
  const listings = new Map<string, NormalizedObservation>();
  for (const value of observations) if (!listings.has(listingKey(value))) listings.set(listingKey(value), value);
  if (listings.size > 16) throw new Error('TOO_MANY_CATALOG_OFFERS');
  const primary = observations[0]!;
  const displayed = [...listings.values()].sort((a, b) => compare(listingKey(a), listingKey(b)));
  const included = [primary, ...displayed];
  const retrievedAt = Math.min(...included.map(value => value.retrievedAt));
  const expiresAt = Math.min(workspaceExpiresAt, retrievedAt + 86_400_000, ...included.map(value => value.expiresAt));
  if (expiresAt <= now) return null;
  const fields = ['identity', 'title', 'description', 'attributes', 'rating', 'reviews', 'images', 'signals'] as const;
  const offers = await Promise.all(displayed.map(async value => ({
    offer_ref: `offer_${(await fingerprint([ref, value.merchantId, value.nativeId])).slice(0, 40)}`,
    merchant_id: value.merchantId, native_id: value.nativeId, price: value.price, currency: value.currency,
    available: value.available, sponsored: value.sponsored, signals: value.signals,
    facts: { title: value.title, description: value.description, attributes: value.attributes,
      rating: value.rating, review_count: value.reviewCount, reviews: value.reviews,
      thumbnail: value.thumbnail === null ? null : {
        url: value.thumbnail, alt: value.title ?? 'Product image', expires_at: iso(value.expiresAt),
      } },
    source: { source_id: value.sourceId, retrieved_at: iso(value.retrievedAt), expires_at: iso(value.expiresAt) },
  })));
  const data = product.parse({
    product_ref: ref, identity: primary.identity, title: primary.title, description: primary.description,
    attributes: primary.attributes, rating: primary.rating, review_count: primary.reviewCount, reviews: primary.reviews,
    thumbnail: primary.thumbnail === null ? null : {
      url: primary.thumbnail, alt: primary.title ?? 'Product image', expires_at: iso(primary.expiresAt),
    },
    signals: primary.signals, offers, retrieved_at: iso(retrievedAt), expires_at: iso(expiresAt),
    freshness: fields.map(field => ({ field, source_id: primary.sourceId,
      retrieved_at: iso(primary.retrievedAt), expires_at: iso(primary.expiresAt) })),
    match_reasons: ['Returned by the catalog provider.'],
    unverified_requirements: [...new Set(included.flatMap(value => value.warnings))].slice(0, 30),
  });
  // The caller may retain its input; neither stored private evidence nor public data aliases it.
  return { ref, expiresAt, data, observations: structuredClone(observations) };
}
