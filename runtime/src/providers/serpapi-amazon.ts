import { normalizeSearch } from '../core/serpapi.ts';
import { directAffiliateLink } from '../core/affiliate.ts';
import { RuntimeFault, type Json, DAY } from '../core/model.ts';
import { legacyAmazonMerchant } from '../core/legacy-workspace.ts';
import { catalogText, type NativeCatalogItem } from './observation.ts';
import { approvedUrl } from './urls.ts';
import type { CatalogProvider, CatalogQuery, ProviderDescriptor, ProviderRegistration } from './types.ts';

const imageHosts = Object.freeze(['m.media-amazon.com']);
const imagePolicy = Object.freeze({ hosts: imageHosts, pathPrefixes: Object.freeze(['/images/I/']),
  queryKeys: Object.freeze([]), maxLength: 2048 });
const merchants = Object.freeze([Object.freeze({ ...legacyAmazonMerchant, imagePolicy })]);
const apiQueryKeys = Object.freeze(['engine', 'amazon_domain', 'language', 'shipping_location', 'k', 'page',
  'delivery_zip', 's', 'rh', 'api_key']);
const sorts = Object.freeze(['relevance', 'price_asc', 'price_desc', 'rating_desc', 'newest'] as const);
const sortParameter: Readonly<Record<CatalogQuery['sort'], string | null>> = Object.freeze({
  relevance: null, price_asc: 'price-asc-rank', price_desc: 'price-desc-rank',
  rating_desc: 'review-rank', newest: 'date-desc-rank',
});
const eqOnly = Object.freeze(['eq'] as const);
const booleanSignals = Object.freeze(['amazon_fresh', 'whole_foods_market', 'snap_ebt_eligible', 'amazon_brand',
  'top_rated', 'no_featured_offers_available', 'climate_pledge_friendly', 'small_business', 'works_with_alexa']);
const primeDeliveryOffer = /^Join Prime to get FREE delivery\b/i;
const nativeIdPattern = /^[A-Z0-9]{10}$/;
const departmentPattern = /^[0-9]{1,20}$/;
const validApiKey = (value: string) => value.trim() === value && value.length >= 1 && value.length <= 8192 &&
  !/[\s\u0000-\u001f\u007f-\u009f]/u.test(value);

const descriptor: ProviderDescriptor = Object.freeze({
  id: 'serpapi', version: '1.0.0', merchants, apiPolicy: Object.freeze({
    hosts: Object.freeze(['serpapi.com']), pathPrefixes: Object.freeze(['/search.json']), queryKeys: apiQueryKeys, maxLength: 8192,
  }),
  constraints: Object.freeze({
    prime: eqOnly, amazon_fresh: eqOnly, whole_foods_market: eqOnly, snap_ebt_eligible: eqOnly,
    amazon_brand: eqOnly, top_rated: eqOnly, no_featured_offers_available: eqOnly,
    climate_pledge_friendly: eqOnly, small_business: eqOnly, works_with_alexa: eqOnly, department_id: eqOnly,
  }), nativeSorts: sorts, maxPageSize: 100, ttlMs: DAY,
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function unavailable(): never { throw new RuntimeFault('PROVIDER_UNAVAILABLE'); }
function invalidInput(): never { throw new RuntimeFault('INVALID_INPUT'); }

function validateRequiredSemantics(query: CatalogQuery): void {
  for (const constraint of query.constraints) {
    if (!constraint.required) continue;
    if (constraint.key === 'department_id') {
      if (constraint.operator !== 'eq' || typeof constraint.value !== 'string' || !departmentPattern.test(constraint.value)) invalidInput();
      continue;
    }
    if (booleanSignals.includes(constraint.key) || constraint.key === 'prime') {
      if (constraint.operator !== 'eq' || typeof constraint.value !== 'boolean') invalidInput();
    }
  }
}

function requestUrl(query: CatalogQuery, page: number, apiKey: string): string {
  if (!Number.isInteger(page) || page < 1 || page > 3 ||
    query.country !== 'US' || query.currency !== 'USD') unavailable();
  validateRequiredSemantics(query);
  const params = new URLSearchParams({ engine: 'amazon', amazon_domain: 'amazon.com', language: 'en_US',
    shipping_location: 'US', k: [query.query, query.category].filter(Boolean).join(' '), page: String(page), api_key: apiKey });
  if (query.delivery_zip) params.set('delivery_zip', query.delivery_zip);
  const mappedSort = sortParameter[query.sort];
  if (mappedSort) params.set('s', mappedSort);
  const refinements: string[] = [];
  for (const constraint of query.constraints) {
    if (constraint.key === 'department_id' && constraint.operator === 'eq' &&
      typeof constraint.value === 'string' && departmentPattern.test(constraint.value)) {
      refinements.push(`n:${constraint.value}`);
    }
    if (constraint.key === 'prime' && constraint.operator === 'eq' && constraint.required && constraint.value === true) {
      refinements.push('p_85:2470955011');
    }
  }
  if (refinements.length) params.set('rh', refinements.join(','));
  return `https://serpapi.com/search.json?${params.toString()}`;
}

function responseClaimsForeign(payload: unknown): boolean {
  if (!isRecord(payload)) return false;
  const parameters = isRecord(payload.search_parameters) ? payload.search_parameters : {};
  const domains = [parameters.amazon_domain, payload.amazon_domain];
  if (domains.some(domain => domain !== undefined && domain !== null && domain !== 'amazon.com')) return true;
  const currencies = [parameters.currency, parameters.currency_code, payload.currency, payload.currency_code];
  if (currencies.some(currency => currency !== undefined && currency !== null && currency !== 'USD')) return true;
  if (Array.isArray(payload.organic_results)) {
    for (const row of payload.organic_results.slice(0, 100)) {
      if (!isRecord(row)) continue;
      const rowCurrencies = [row.currency, row.currency_code];
      if (rowCurrencies.some(currency => currency !== undefined && currency !== null && currency !== 'USD')) return true;
      const rowDomains = [row.amazon_domain];
      if (rowDomains.some(domain => domain !== undefined && domain !== null && domain !== 'amazon.com')) return true;
    }
  }
  return false;
}

function safeImage(value: string | null): string | null {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return imageHosts.includes(parsed.hostname) && approvedUrl(value, imagePolicy) === value ? value : null;
  } catch { return null; }
}

function normalizeNative(payload: Json, now: number): NativeCatalogItem[] {
  const products = normalizeSearch(payload, now, DAY);
  return products.flatMap(product => {
    const source = product.sourceData;
    const signals: Record<string, string | number | boolean | null> = {};
    for (const key of booleanSignals) if (typeof source[key] === 'boolean') signals[key] = source[key] as boolean;
    let prime = product.prime;
    let inferredPrime = false;
    const delivery = source.delivery;
    if (prime === null && Array.isArray(delivery) && delivery.some(line => typeof line === 'string' && primeDeliveryOffer.test(line))) {
      prime = true;
      inferredPrime = true;
    }
    if (prime !== null) signals.prime = prime;
    if (typeof source.department_id === 'string' && departmentPattern.test(source.department_id)) {
      signals.department_id = source.department_id;
    }
    const attributes: Record<string, string | number> = {};
    if (isRecord(source.specs)) {
      for (const [rawName, rawValue] of Object.entries(source.specs).slice(0, 100)) {
        if (typeof rawValue !== 'string' && !(typeof rawValue === 'number' && Number.isFinite(rawValue))) continue;
        const name = catalogText(rawName, 120), value = catalogText(rawValue, 2_000);
        if (name !== null && value !== null) attributes[name] = value;
      }
    }
    if (inferredPrime) attributes['Prime eligibility evidence'] = 'Inferred from explicit product delivery offer; membership required.';
    if (Array.isArray(delivery)) {
      delivery.filter((line): line is string => typeof line === 'string').slice(0, 5).forEach((line, index) => {
        const value = catalogText(line, 500);
        if (value !== null) attributes[`Delivery information ${index + 1}`] = value;
      });
    }
    const record: NativeCatalogItem = {
      nativeId: product.asin, title: catalogText(product.title, 500), description: catalogText(product.description, 12_000),
      attributes, price: product.price, currency: 'USD',
      available: typeof source.available === 'boolean' ? source.available : null,
      sponsored: product.sponsored, rating: product.rating, reviewCount: product.reviewCount,
      signals, thumbnail: safeImage(product.imageUrl), destination: `https://www.amazon.com/dp/${product.asin}`,
      retrievedAt: now, expiresAt: now + DAY,
    };
    return [record];
  });
}

function pagination(payload: unknown, page: number): { nextCursor: string | null; exhausted: boolean } {
  if (!isRecord(payload) || !isRecord(payload.serpapi_pagination)) return { nextCursor: null, exhausted: false };
  const pagination = payload.serpapi_pagination;
  if (Object.hasOwn(pagination, 'next') && pagination.next === null) return { nextCursor: null, exhausted: true };
  if (typeof pagination.next !== 'string') return { nextCursor: null, exhausted: false };
  try {
    const next = new URL(pagination.next);
    const nextPage = Number(next.searchParams.get('page'));
    if (next.origin !== 'https://serpapi.com' || next.pathname !== '/search.json' ||
      next.searchParams.get('engine') !== 'amazon' || next.searchParams.get('amazon_domain') !== 'amazon.com' ||
      nextPage !== page + 1 || page >= 3) return { nextCursor: null, exhausted: false };
    return { nextCursor: String(nextPage), exhausted: false };
  } catch { return { nextCursor: null, exhausted: false }; }
}

export function serpapiAmazonProvider(apiKey: string, associatesTag?: string): ProviderRegistration {
  const enabled = validApiKey(apiKey);
  const provider: CatalogProvider = {
    descriptor,
    async searchPage(query, page, cursor, context) {
      if (!enabled || cursor !== null && cursor !== String(page)) unavailable();
      const url = requestUrl(query, page, apiKey);
      let reply;
      try {
        reply = await context.request({ operation: 'catalog', method: 'GET', url });
      } catch { return unavailable(); }
      if (!reply || reply.status !== 200 || responseClaimsForeign(reply.payload)) unavailable();
      const items = normalizeNative(reply.payload as Json, context.now());
      return { items: items.map(record => ({ merchantId: 'amazon_us', record })), ...pagination(reply.payload, page) };
    },
    buildDestination(merchant, observation) {
      if (merchant.id !== 'amazon_us' || !nativeIdPattern.test(observation.nativeId) ||
        observation.destination !== `https://www.amazon.com/dp/${observation.nativeId}`) unavailable();
      const link = directAffiliateLink(observation.nativeId, associatesTag);
      return link === null
        ? { url: observation.destination, affiliate: false, disclosure: null }
        : { url: link, affiliate: true, disclosure: 'Amazon affiliate link' };
    },
  };
  return { adapter: provider, enabled, secrets: enabled ? [apiKey] : [] };
}

