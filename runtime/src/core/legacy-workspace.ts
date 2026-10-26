import { imageUrl as legacyImageUrl } from '../contracts/common.ts';
import type { MerchantDescriptor } from '../providers/types.ts';
import { normalizeObservation, type NativeCatalogItem } from '../providers/observation.ts';
import type { UrlPolicy } from '../providers/urls.ts';
import { id as idSchema } from '../contracts/v4/common.ts';
import { DAY, type Batch, type Product, type Workspace, type WorkspaceRow } from './model.ts';
import { CoreStore } from './store.ts';
import { settings } from './model.ts';
import { ProviderBroker } from './broker.ts';
import { consolidateProduct, type StoredCatalogProduct } from './catalog.ts';
import { product as projectLegacyProduct } from '../worker/projection.ts';
import { catalogText } from '../providers/observation.ts';

const maxImportBytes = 1_000_000;
const maxItems = 1_000;
const imageHostPattern = /^(?:m\.media-amazon\.com|images(?:-[a-z0-9]+)?\.ssl-images-amazon\.com)$/i;
const destinationPolicy: UrlPolicy = Object.freeze({
  hosts: Object.freeze(['www.amazon.com']), pathPrefixes: Object.freeze(['/dp/']),
  queryKeys: Object.freeze(['tag']), maxLength: 2048,
});
const baseImagePolicy: UrlPolicy = Object.freeze({
  hosts: Object.freeze(['m.media-amazon.com']), pathPrefixes: Object.freeze(['/images/I/']),
  queryKeys: Object.freeze([]), maxLength: 2048,
});

/** Credential-free legacy Amazon descriptor; converted records freeze an exact validated image host. */
export const legacyAmazonMerchant: MerchantDescriptor = Object.freeze({
  id: 'amazon_us', label: 'Amazon US', countries: Object.freeze(['US']), currencies: Object.freeze(['USD']),
  destinationPolicy, imagePolicy: baseImagePolicy, affiliateRequired: false,
});

export type LegacyDroppedProduct = { product_ref: string; reason: string };
export type LegacyWorkspaceConversion = {
  state: LegacyWorkspaceState;
  dropped: LegacyDroppedProduct[];
  legacyActiveList: string | null;
};
export type LegacyWorkspaceState = Omit<Workspace<StoredCatalogProduct>, 'batches'> & {
  batches: Array<Batch & { queryLabels: string[]; queryMatches: []; expiresAt: number }>;
};

export class LegacyImportFault extends Error {
  readonly code = 'legacy_import_invalid' as const;
  constructor() { super('legacy_import_invalid'); }
}

function invalid(): never { throw new LegacyImportFault(); }
function isRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function id(value: unknown): value is string { return idSchema.safeParse(value).success; }
function count(value: unknown): value is number { return Number.isSafeInteger(value) && typeof value === 'number' && value >= 0; }

function boundedJsonBytes(value: unknown, limit = maxImportBytes): number {
  const active = new Set<object>();
  let nodes = 0;
  const visit = (entry: unknown, depth: number): number => {
    if (++nodes > 50_000 || depth > 32) return limit + 1;
    if (entry === null || typeof entry === 'boolean') return new TextEncoder().encode(JSON.stringify(entry)).byteLength;
    if (typeof entry === 'number') return Number.isFinite(entry) ? String(entry).length : limit + 1;
    if (typeof entry === 'string') {
      if (entry.length > limit) return limit + 1;
      return new TextEncoder().encode(JSON.stringify(entry)).byteLength;
    }
    if (typeof entry !== 'object') return limit + 1;
    if (active.has(entry)) return limit + 1;
    active.add(entry);
    let total = Array.isArray(entry) ? 2 : 2;
    const parts: Array<[string, unknown]> = Array.isArray(entry)
      ? entry.map((item, index) => [String(index), item])
      : isRecord(entry) ? Object.entries(entry) : [];
    if (!Array.isArray(entry) && !isRecord(entry)) return limit + 1;
    if (Array.isArray(entry) && Object.keys(entry).length !== entry.length) return limit + 1;
    for (const [key, item] of parts) {
      if (!Array.isArray(entry)) total += new TextEncoder().encode(JSON.stringify(key)).byteLength + 1;
      total += visit(item, depth + 1) + 1;
      if (total > limit) { active.delete(entry); return limit + 1; }
    }
    active.delete(entry);
    return total;
  };
  return visit(value, 0);
}

function validWindow(window: unknown, now: number): window is { createdAt: number; expiresAt: number } {
  if (!isRecord(window)) return false;
  const createdAt = window.createdAt, expiresAt = window.expiresAt;
  return count(createdAt) && count(expiresAt) && createdAt <= now && expiresAt > now &&
    expiresAt > createdAt && expiresAt <= createdAt + DAY;
}

function sanitizeText(value: unknown, maximum: number, broker: ProviderBroker): string | null {
  const cleaned = broker.clean(value);
  return typeof cleaned === 'string' ? catalogText(cleaned, maximum) : null;
}

function rejectSecretIdentifier(value: string, broker: ProviderBroker): void {
  if (broker.clean(value) !== value) invalid();
}

function exactImagePolicy(value: unknown): UrlPolicy | null {
  if (!legacyImageUrl.safeParse(value).success || typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (!imageHostPattern.test(url.hostname) || !url.pathname.startsWith('/images/I/') || url.search || url.hash) return null;
    return Object.freeze({ hosts: Object.freeze([url.hostname]), pathPrefixes: Object.freeze(['/images/I/']),
      queryKeys: Object.freeze([]), maxLength: 2048 });
  } catch { return null; }
}

function makeBroker(now: number, secrets: readonly string[]): ProviderBroker {
  return new ProviderBroker({} as CoreStore<StoredCatalogProduct>, settings({ liveRequests: false }), () => now,
    async () => { throw new Error('Legacy conversion never dispatches'); }, secrets);
}

function validateOuter(row: unknown, window: unknown, now: number): asserts row is WorkspaceRow<Product> {
  if (!isRecord(row) || !id(row.id) || !count(row.version) || !isRecord(row.state) || !validWindow(window, now)) invalid();
  const state = row.state;
  if (!isRecord(state.products) || Object.keys(state.products).length > maxItems ||
    !Array.isArray(state.draft) || state.draft.length > 100 || state.draft.some(ref => !id(ref)) ||
    new Set(state.draft).size !== state.draft.length || !Array.isArray(state.batches) || state.batches.length > maxItems ||
    typeof state.label !== 'string' || state.label.length > 10_000 ||
    !(state.activeList === null || id(state.activeList))) invalid();
  const refs = Object.keys(state.products);
  if (refs.some(ref => !id(ref)) || new Set(refs).size !== refs.length) invalid();
  const batchIds = new Set<string>();
  for (const raw of state.batches) {
    if (!isRecord(raw) || !id(raw.id) || batchIds.has(raw.id) || typeof raw.label !== 'string' || raw.label.length > 10_000 ||
      !count(raw.createdAt) || raw.createdAt > now || !Array.isArray(raw.refs) || raw.refs.length > maxItems ||
      raw.refs.some(ref => !id(ref)) || new Set(raw.refs).size !== raw.refs.length) invalid();
    batchIds.add(raw.id);
  }
  if (boundedJsonBytes(row) > maxImportBytes) invalid();
}

/** Pure, bounded conversion. Does not mutate the legacy row or perform storage/network operations. */
export async function convertLegacyWorkspace(row: WorkspaceRow<Product>, window: { createdAt: number; expiresAt: number },
  now: number, secrets: readonly string[] = []): Promise<LegacyWorkspaceConversion> {
  validateOuter(row, window, now);
  const broker = makeBroker(now, secrets);
  rejectSecretIdentifier(row.id, broker);
  if (row.state.activeList !== null) rejectSecretIdentifier(row.state.activeList, broker);
  for (const ref of Object.keys(row.state.products)) rejectSecretIdentifier(ref, broker);
  for (const batch of row.state.batches) {
    rejectSecretIdentifier(batch.id, broker);
    for (const ref of batch.refs) rejectSecretIdentifier(ref, broker);
  }
  for (const ref of row.state.draft) rejectSecretIdentifier(ref, broker);
  const dropped: LegacyDroppedProduct[] = [];
  const converted: Record<string, StoredCatalogProduct> = {};

  for (const [ref, raw] of Object.entries(row.state.products)) {
    if (!isRecord(raw)) {
      dropped.push({ product_ref: ref, reason: 'legacy_product_invalid' });
      continue;
    }
    const rawProductRef = raw.ref;
    const rawAsin = raw.asin;
    if (typeof rawProductRef !== 'string' || rawProductRef !== ref || broker.clean(rawProductRef) !== rawProductRef ||
      typeof rawAsin !== 'string' || broker.clean(rawAsin) !== rawAsin) invalid();
    if (raw.marketplace !== 'US') {
      dropped.push({ product_ref: ref, reason: 'legacy_marketplace_unsupported' });
      continue;
    }
    if (raw.currency !== 'USD') {
      dropped.push({ product_ref: ref, reason: 'legacy_currency_unsupported' });
      continue;
    }
    if (!isRecord(raw.details) || !isRecord(raw.sourceData)) {
      dropped.push({ product_ref: ref, reason: 'legacy_product_invalid' });
      continue;
    }
    if (Object.keys(raw.details).length > 0) {
      dropped.push({ product_ref: ref, reason: 'legacy_provenance_unavailable' });
      continue;
    }
    if (!/^[A-Z0-9]{10}$/.test(rawAsin)) {
      dropped.push({ product_ref: ref, reason: 'legacy_identity_invalid' });
      continue;
    }
    const privateProduct = broker.clean(raw);
    if (!isRecord(privateProduct)) {
      dropped.push({ product_ref: ref, reason: 'legacy_product_invalid' });
      continue;
    }
    const fetchedAt = privateProduct.fetchedAt;
    const originalExpiry = privateProduct.expiresAt;
    if (!count(fetchedAt) || fetchedAt > now || !count(originalExpiry) || originalExpiry <= fetchedAt) {
      dropped.push({ product_ref: ref, reason: 'legacy_source_invalid' });
      continue;
    }
    const sourceExpiry = Math.min(originalExpiry, window.expiresAt, fetchedAt + DAY);
    if (sourceExpiry <= now) {
      dropped.push({ product_ref: ref, reason: 'legacy_source_expired' });
      continue;
    }
    let projected: ReturnType<typeof projectLegacyProduct>;
    try { projected = projectLegacyProduct(privateProduct as unknown as import('./model.ts').JsonObject); }
    catch {
      dropped.push({ product_ref: ref, reason: 'legacy_product_invalid' });
      continue;
    }
    const sourceData = isRecord(privateProduct.sourceData) ? privateProduct.sourceData : {};
    const signals: Record<string, unknown> = {};
    for (const key of ['amazon_fresh', 'whole_foods_market', 'snap_ebt_eligible', 'amazon_brand', 'top_rated',
      'no_featured_offers_available', 'climate_pledge_friendly', 'small_business', 'works_with_alexa']) {
      if (typeof sourceData[key] === 'boolean') signals[key] = sourceData[key];
    }
    if (typeof privateProduct.prime === 'boolean') signals.prime = privateProduct.prime;
    const attributes = Object.fromEntries(projected.attributes.map((value: { name: string; value: string }) => [value.name, value.value]));
    const thumbnail = exactImagePolicy(projected.thumbnail?.url ?? null) ? projected.thumbnail!.url : null;
    const imagePolicy = thumbnail === null ? baseImagePolicy : exactImagePolicy(thumbnail)!;
    const merchant: MerchantDescriptor = Object.freeze({ ...legacyAmazonMerchant, imagePolicy });
    const item: NativeCatalogItem = {
      nativeId: rawAsin,
      title: projected.title,
      description: projected.description,
      attributes,
      price: privateProduct.price,
      currency: 'USD',
      sponsored: typeof privateProduct.sponsored === 'boolean' ? privateProduct.sponsored : null,
      rating: privateProduct.rating,
      reviewCount: privateProduct.reviewCount,
      signals,
      thumbnail,
      destination: `https://www.amazon.com/dp/${rawAsin}`,
      retrievedAt: fetchedAt,
      expiresAt: sourceExpiry,
    };
    const observation = await normalizeObservation(item, {
      providerId: 'serpapi', merchantId: legacyAmazonMerchant.id, currency: 'USD', now,
      ttlMs: DAY, imagePolicy, destinationPolicy: destinationPolicy,
    });
    if (observation === null) {
      dropped.push({ product_ref: ref, reason: 'legacy_product_invalid' });
      continue;
    }
    const oldWarnings = Array.isArray(projected.unverified_requirements)
      ? projected.unverified_requirements.map((value: string) => sanitizeText(value, 1_000, broker)).filter((value: string | null): value is string => value !== null)
      : [];
    observation.warnings = [...new Set([...observation.warnings, ...oldWarnings])];
    let stored: StoredCatalogProduct | null;
    try { stored = await consolidateProduct(ref, [observation], now, window.expiresAt); }
    catch {
      dropped.push({ product_ref: ref, reason: 'legacy_product_invalid' });
      continue;
    }
    if (stored === null) {
      dropped.push({ product_ref: ref, reason: 'legacy_source_expired' });
      continue;
    }
    converted[ref] = stored;
    stored.admittedDestinations = Object.fromEntries(stored.data.offers.map(offer => [offer.offer_ref, {
      sourceId: 'serpapi', merchant,
    }]));
  }

  const state: LegacyWorkspaceState = {
    products: converted,
    batches: row.state.batches.map(batch => {
      const refs = batch.refs.filter(ref => converted[ref]);
      const sanitizedLabel = sanitizeText(batch.label, 160, broker) ?? 'Saved search';
      return Object.assign({ id: batch.id, label: sanitizedLabel, refs, createdAt: batch.createdAt }, {
        queryLabels: [sanitizedLabel], queryMatches: [],
        expiresAt: Math.min(window.expiresAt, ...refs.map(ref => converted[ref]!.expiresAt)),
      }) as Batch & { queryLabels: string[]; queryMatches: []; expiresAt: number };
    }),
    draft: row.state.draft.filter(ref => converted[ref]),
    label: sanitizeText(row.state.label, 120, broker) ?? '',
    activeList: null,
  };
  if (boundedJsonBytes(state) > maxImportBytes || Object.keys(state.products).length > maxItems ||
    state.draft.length > 100 || state.batches.length > maxItems) invalid();
  return { state, dropped, legacyActiveList: row.state.activeList };
}
