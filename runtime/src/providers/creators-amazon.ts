import { directAffiliateLink } from '../core/affiliate.ts';
import { RuntimeFault, DAY } from '../core/model.ts';
import { catalogText, type NativeCatalogItem } from './observation.ts';
import { normalizeGtin } from './identity.ts';
import { approvedUrl } from './urls.ts';
import type { CatalogProvider, CatalogQuery, ProviderDescriptor, ProviderRegistration } from './types.ts';

const asinPattern = /^[A-Z0-9]{10}$/u;
const partnerTagPattern = /^[A-Za-z0-9_-]{1,64}-20$/u;
const controlCharacters = /[\u0000-\u001f\u007f-\u009f]/u;
const imagePolicy = Object.freeze({ hosts: Object.freeze(['m.media-amazon.com']),
  pathPrefixes: Object.freeze(['/images/I/']), queryKeys: Object.freeze([]), maxLength: 2048 });
const merchant = Object.freeze({
  id: 'amazon_us', label: 'Amazon US', countries: Object.freeze(['US']), currencies: Object.freeze(['USD']),
  destinationPolicy: Object.freeze({ hosts: Object.freeze(['www.amazon.com']),
    pathPrefixes: Object.freeze(['/dp/']), queryKeys: Object.freeze(['tag']), maxLength: 2048 }),
  imagePolicy, affiliateRequired: false,
});
const authUrl = 'https://api.amazon.com/auth/o2/token';
const searchUrl = 'https://creatorsapi.amazon/catalog/v1/searchItems';
const resources = Object.freeze([
  'images.primary.medium', 'itemInfo.title', 'itemInfo.features', 'itemInfo.byLineInfo',
  'itemInfo.manufactureInfo', 'itemInfo.externalIds', 'itemInfo.productInfo',
  'offersV2.listings.price', 'offersV2.listings.availability',
  'offersV2.listings.isBuyBoxWinner', 'offersV2.listings.merchantInfo',
]);
const nativeSorts = Object.freeze(['relevance', 'price_asc', 'price_desc'] as const);
const sortValues: Readonly<Record<'relevance' | 'price_asc' | 'price_desc', string>> = Object.freeze({
  relevance: 'Relevance', price_asc: 'Price:LowToHigh', price_desc: 'Price:HighToLow',
});
const descriptor: ProviderDescriptor = Object.freeze({
  id: 'creators_amazon', version: '1.0.0', merchants: Object.freeze([merchant]),
  apiPolicy: Object.freeze({ hosts: Object.freeze(['creatorsapi.amazon', 'api.amazon.com']),
    pathPrefixes: Object.freeze(['/catalog/v1/searchItems', '/auth/o2/token']),
    queryKeys: Object.freeze([]), maxLength: 8192 }),
  constraints: Object.freeze({}), nativeSorts, maxPageSize: 10, ttlMs: DAY,
});

type RecordValue = Record<string, unknown>;

function isRecord(value: unknown): value is RecordValue {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function unavailable(): never {
  throw new RuntimeFault('PROVIDER_UNAVAILABLE');
}

function validCredential(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 8192;
}

function displayValue(source: unknown): unknown {
  return isRecord(source) ? source.displayValue : undefined;
}

function safeText(value: unknown, maximum: number): string | null {
  return typeof value === 'string' ? catalogText(value, maximum) : null;
}

function addAttribute(attributes: Record<string, string>, name: string, value: unknown, maximum = 500): void {
  const safe = safeText(value, maximum);
  if (safe !== null) attributes[name] = safe;
}

function textList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  for (const candidate of value) {
    const safe = safeText(candidate, 2000);
    if (safe !== null) result.push(safe);
  }
  return result;
}

function listingRows(item: RecordValue): RecordValue[] {
  const offers = item.offersV2;
  if (!isRecord(offers) || !Array.isArray(offers.listings)) return [];
  return offers.listings.filter(isRecord);
}

function rejectForeignCurrency(items: readonly unknown[]): void {
  for (const value of items) {
    if (!isRecord(value)) continue;
    const offers = value.offersV2;
    if (!isRecord(offers) || !Array.isArray(offers.listings)) continue;
    for (const listing of offers.listings) {
      if (!isRecord(listing) || !isRecord(listing.price) || !isRecord(listing.price.money)) continue;
      const currency = listing.price.money.currency;
      if (currency !== undefined && currency !== null && currency !== 'USD') unavailable();
    }
  }
}

function selectedListing(item: RecordValue): RecordValue | null {
  const offers = item.offersV2;
  if (!isRecord(offers) || !Array.isArray(offers.listings)) return null;
  const values = offers.listings;
  if (values.some(value => !isRecord(value))) return null;
  const listings = values as RecordValue[];
  if (listings.length === 1) return listings[0] ?? null;
  const winners = listings.filter(value => value.isBuyBoxWinner === true);
  return winners.length === 1 ? winners[0]! : null;
}

function selectedPrice(listing: RecordValue | null): number | null {
  if (!listing || !isRecord(listing.price) || !isRecord(listing.price.money)) return null;
  const money = listing.price.money;
  if (money.currency !== 'USD' || typeof money.amount !== 'number' || !Number.isFinite(money.amount) || money.amount < 0) {
    return null;
  }
  return money.amount;
}

function selectedAvailability(listing: RecordValue | null): boolean | null {
  if (!listing || !isRecord(listing.availability) || typeof listing.availability.type !== 'string') return null;
  const value = listing.availability.type;
  if (['IN_STOCK', 'INSTOCK', 'INSTOCKSCARCE'].includes(value)) return true;
  if (['OUTOFSTOCK', 'UNAVAILABLE'].includes(value)) return false;
  return null;
}

function identityGtin(itemInfo: RecordValue): string | undefined {
  const externalIds = itemInfo.externalIds;
  if (!isRecord(externalIds)) return undefined;
  const canonical = new Set<string>();
  for (const kind of ['eans', 'upcs']) {
    const group = externalIds[kind];
    if (!isRecord(group) || !Array.isArray(group.displayValues)) continue;
    for (const candidate of group.displayValues) {
      const normalized = normalizeGtin(candidate);
      if (normalized !== null) canonical.add(normalized);
    }
  }
  return canonical.size === 1 ? [...canonical][0] : undefined;
}

function safeThumbnail(item: RecordValue): string | null {
  const images = item.images;
  if (!isRecord(images) || !isRecord(images.primary) || !isRecord(images.primary.medium)) return null;
  return approvedUrl(images.primary.medium.url, imagePolicy);
}

function nativeRecord(value: unknown, retrievedAt: number): NativeCatalogItem | null {
  if (!isRecord(value) || typeof value.asin !== 'string' || !asinPattern.test(value.asin)) return null;
  const asin = value.asin;
  const itemInfo = isRecord(value.itemInfo) ? value.itemInfo : {};
  const features = isRecord(itemInfo.features) ? textList(itemInfo.features.displayValues) : [];
  const attributes: Record<string, string> = {};
  addAttribute(attributes, 'Manufacturer', displayValue(isRecord(itemInfo.byLineInfo) ? itemInfo.byLineInfo.manufacturer : undefined));
  addAttribute(attributes, 'Model', displayValue(isRecord(itemInfo.manufactureInfo) ? itemInfo.manufactureInfo.model : undefined));
  const productInfo = isRecord(itemInfo.productInfo) ? itemInfo.productInfo : {};
  addAttribute(attributes, 'Color', displayValue(productInfo.color));
  addAttribute(attributes, 'Size', displayValue(productInfo.size));
  for (const [index, feature] of features.entries()) attributes[`Feature ${index + 1}`] = feature;

  const listing = selectedListing(value);
  const availabilityType = listing && isRecord(listing.availability) ? listing.availability.type : undefined;
  addAttribute(attributes, 'Availability type', availabilityType, 120);
  const merchantInfo = listing && isRecord(listing.merchantInfo) ? listing.merchantInfo : {};
  addAttribute(attributes, 'Offer merchant', merchantInfo.name, 200);
  addAttribute(attributes, 'Offer merchant ID', merchantInfo.id, 120);
  const title = isRecord(itemInfo.title) ? displayValue(itemInfo.title) : undefined;
  const description = features.length > 0 ? safeText(features.join('; '), 12_000) : null;
  const gtin = identityGtin(itemInfo);

  return {
    nativeId: asin,
    ...(gtin === undefined ? {} : { identity: { gtin } }),
    title: safeText(title, 500), description, attributes,
    price: selectedPrice(listing), currency: 'USD', available: selectedAvailability(listing),
    sponsored: null, rating: null, reviewCount: null, reviews: [],
    signals: {
      prime: null, snap_ebt_eligible: null, amazon_fresh: null, whole_foods_market: null,
      amazon_brand: null, top_rated: null, no_featured_offers_available: null,
      climate_pledge_friendly: null, small_business: null, works_with_alexa: null,
    },
    thumbnail: safeThumbnail(value), destination: `https://www.amazon.com/dp/${asin}`,
    retrievedAt, expiresAt: retrievedAt + DAY,
  };
}

function pageResult(payload: unknown, page: number, itemCount: number, now: number) {
  if (!isRecord(payload) || Object.hasOwn(payload, 'errors') &&
    (!Array.isArray(payload.errors) || payload.errors.length > 0)) unavailable();
  const search = payload.searchResult;
  if (!isRecord(search) || !Array.isArray(search.items) || search.items.length > 10) unavailable();
  rejectForeignCurrency(search.items);
  const items = search.items.flatMap(value => {
    const record = nativeRecord(value, now);
    return record === null ? [] : [{ merchantId: 'amazon_us', record }];
  });
  const total = search.totalResultCount;
  const totalValid = typeof total === 'number' && Number.isSafeInteger(total) && total >= 0;
  const exhausted = totalValid && page * itemCount >= total;
  return {
    items,
    exhausted,
    nextCursor: exhausted ? null : page < 3 && search.items.length > 0 ? String(page + 1) : null,
  };
}

function authReply(value: ProviderReplyLike): string {
  if (value.status !== 200 || !isRecord(value.payload)) return unavailable();
  const token = value.payload.access_token;
  const type = value.payload.token_type;
  const expires = value.payload.expires_in;
  if (typeof token !== 'string' || token.length < 1 || token.length > 8192 || controlCharacters.test(token) ||
    typeof type !== 'string' || type.toLowerCase() !== 'bearer' ||
    typeof expires !== 'number' || !Number.isFinite(expires) || expires <= 0) return unavailable();
  return token;
}

type ProviderReplyLike = { status: number; payload: unknown };

function querySort(query: CatalogQuery): string {
  if (query.sort !== 'relevance' && query.sort !== 'price_asc' && query.sort !== 'price_desc') return unavailable();
  return sortValues[query.sort];
}

export function creatorsAmazonProvider(configuration: {
  clientId: string; clientSecret: string; partnerTag?: string;
}): ProviderRegistration {
  const clientId = configuration && validCredential(configuration.clientId) ? configuration.clientId : '';
  const clientSecret = configuration && validCredential(configuration.clientSecret) ? configuration.clientSecret : '';
  const partnerTag = configuration && typeof configuration.partnerTag === 'string' &&
    partnerTagPattern.test(configuration.partnerTag) ? configuration.partnerTag : undefined;
  const enabled = clientId.length > 0 && clientSecret.length > 0 && partnerTag !== undefined;
  const adapter: CatalogProvider = {
    descriptor,
    async searchPage(query, page, cursor, context) {
      const sortBy = querySort(query);
      if (!enabled || query.country !== 'US' || query.currency !== 'USD' || query.delivery_zip !== undefined ||
        query.constraints.some(constraint => constraint.required) || !Number.isInteger(page) || page < 1 || page > 3 ||
        cursor !== (page === 1 ? null : String(page))) unavailable();
      const itemCount = Math.min(query.max_results, 10);
      let authReplyValue;
      try {
        authReplyValue = await context.request({ operation: 'auth', responseFormat: 'json', method: 'POST', url: authUrl,
          headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ grant_type: 'client_credentials',
            client_id: clientId, client_secret: clientSecret, scope: 'creatorsapi::default' }) });
      } catch { return unavailable(); }
      const accessToken = authReply(authReplyValue);
      const body = {
        keywords: [query.query, query.category].filter(Boolean).join(' '),
        marketplace: 'www.amazon.com', partnerTag, itemCount, itemPage: page, currencyOfPreference: 'USD',
        sortBy, availability: 'IncludeOutOfStock', resources,
      };
      let catalogReply;
      try {
        catalogReply = await context.request({ operation: 'catalog', responseFormat: 'json', method: 'POST', url: searchUrl,
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json',
            'x-marketplace': 'www.amazon.com' }, body: JSON.stringify(body) });
      } catch { return unavailable(); }
      if (catalogReply.status !== 200) unavailable();
      let now: number;
      try { now = context.now(); } catch { return unavailable(); }
      if (!Number.isSafeInteger(now) || now < 0 || !Number.isSafeInteger(now + DAY)) unavailable();
      return pageResult(catalogReply.payload, page, itemCount, now);
    },
    buildDestination(merchantValue, observation) {
      if (!enabled || !partnerTag || merchantValue.id !== 'amazon_us' || observation.merchantId !== 'amazon_us' ||
        !asinPattern.test(observation.nativeId) || observation.destination !== `https://www.amazon.com/dp/${observation.nativeId}`) {
        return unavailable();
      }
      const url = directAffiliateLink(observation.nativeId, partnerTag);
      if (url === null) return unavailable();
      return { url, affiliate: true, disclosure: 'Amazon affiliate link' };
    },
  };
  return { adapter, enabled, secrets: enabled ? [clientId, clientSecret] : [] };
}
