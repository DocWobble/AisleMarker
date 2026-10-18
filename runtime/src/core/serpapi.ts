import { flagFilters } from '../catalog-options';
import { object, imageUrl, redact, RuntimeFault, type CoreSettings, type Json, type JsonObject, type Product, type Query } from './model';

export type ProviderFetch = (url: string, init: RequestInit) => Promise<Response>;
export interface ProviderResponse { payload: Json; status: number; }

const SORTS: Record<Query['sort'], string | null> = {
  relevance: null, price_ascending: 'price-asc-rank', price_descending: 'price-desc-rank', rating: 'review-rank', newest:'date-desc-rank',
};
export function searchParameters(query: Query): JsonObject {
  const params: JsonObject = { engine: 'amazon', amazon_domain: 'amazon.com', language: 'en_US', shipping_location: 'US', k: [query.query, query.category].filter(Boolean).join(' '), page: query.page };
  // SerpApi uses Amazon refinement grammar, not Creators API delivery flags.
  // This US-only Prime facet still requires live verification; keep the local evidence check.
  const refinements=[...(query.department_id?[`n:${query.department_id}`]:[]),...(query.primeOnly?['p_85:2470955011']:[])];
  if(refinements.length)params.rh=refinements.join(',');
  if (query.deliveryZip) params.delivery_zip = query.deliveryZip;
  if (SORTS[query.sort]) params.s = SORTS[query.sort];
  return params;
}
export function detailParameters(asin: string): JsonObject {
  if (!/^[A-Z0-9]{10}$/.test(asin)) throw new RuntimeFault('INVALID_INPUT');
  return { engine: 'amazon_product', amazon_domain: 'amazon.com', asin };
}
export async function fetchProvider(parameters: JsonObject, config: CoreSettings, fetcher: ProviderFetch): Promise<ProviderResponse> {
  const u = new URL('https://serpapi.com/search.json');
  for (const [key, value] of Object.entries(parameters)) u.searchParams.set(key, String(value));
  u.searchParams.set('api_key', config.apiKey ?? '');
  try {
    const response = await fetcher(u.href, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(config.timeoutMs) });
    const reader = response.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    if (reader) {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 2_000_000) { await reader.cancel(); throw new RuntimeFault('PROVIDER_UNAVAILABLE'); }
        chunks.push(value);
      }
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const body = new TextDecoder().decode(bytes);
    let payload: Json;
    try { payload = JSON.parse(body) as Json; }
    catch { payload = { invalid_json: true, body: body.slice(0, 50_000) }; }
    return { status: response.status, payload: redact(payload, [config.apiKey ?? '']) };
  } catch {
    // Do not propagate an HTTP exception that can contain the credential-bearing request URL.
    throw new RuntimeFault('PROVIDER_UNAVAILABLE');
  }
}
function number(value: Json | undefined, max = Infinity): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max ? value : null;
}
function text(value: Json | undefined): string | null { return typeof value === 'string' ? value : null; }

function validProductUrl(value: string, asin: string, sponsoredRedirect = false): boolean {
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:' || !['amazon.com', 'www.amazon.com'].includes(u.hostname) || u.username || u.password || u.port) return false;
    if (sponsoredRedirect && u.pathname === '/sspa/click') {
      // SerpApi documents this wrapper alongside link_clean. Validate its single
      // target without following the advertising redirect or using it as a link.
      const targets = u.searchParams.getAll('url');
      return targets.length === 1 && validProductUrl(new URL(targets[0]!, u.origin).href, asin);
    }
    return u.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?:\/|$)/)?.[1] === asin;
  } catch { return false; }
}

function normalize(record: JsonObject, now: number, ttl: number): Product | null {
  if (typeof record.asin !== 'string' || !/^[A-Z0-9]{10}$/.test(record.asin)) return null;
  if (record.sponsored !== undefined && record.sponsored !== null && record.sponsored !== false && record.sponsored !== true) return null;
  for (const name of ['link', 'link_clean']) {
    if (record[name] === undefined) continue;
    if (typeof record[name] !== 'string' || !validProductUrl(record[name], record.asin, name === 'link' && record.sponsored === true)) return null;
  }
  if (!text(record.title)) return null;
  const sponsored = typeof record.sponsored === 'boolean' ? record.sponsored : null;
  return {
    ref: '', asin: record.asin, marketplace: 'US', title: text(record.title),
    description: text(record.description) ?? text(record.snippet), price: number(record.extracted_price),
    currency: 'USD', rating: number(record.rating, 5), reviewCount: number(record.reviews),
    imageUrl: imageUrl(record.thumbnail), prime: typeof record.prime === 'boolean' ? record.prime : null,
    sponsored, position: number(record.position), sourceData: record, details: {},
    warnings: sponsored === null ? ['Sponsorship status unverified'] : sponsored ? ['Sponsored listing'] : [], fetchedAt: now, expiresAt: now + ttl,
  };
}
export function normalizeSearch(payload: Json, now: number, ttl: number): Product[] {
  const body = object(payload);
  if (body.error || object(body.search_metadata).status && object(body.search_metadata).status !== 'Success' ||
    object(body.search_parameters).amazon_domain && object(body.search_parameters).amazon_domain !== 'amazon.com' ||
    !Array.isArray(body.organic_results)) throw new RuntimeFault('PROVIDER_UNAVAILABLE');
  const productIndexes = new Map<string, number>();
  const products: Product[] = [];
  for (const value of body.organic_results.slice(0, 100)) {
    const product = normalize(object(value), now, ttl);
    if (!product) continue;
    const previousIndex = productIndexes.get(product.asin);
    if (previousIndex === undefined) {
      productIndexes.set(product.asin, products.length);
      products.push(product);
      continue;
    }
    const previous = products[previousIndex]!;
    const sponsored = previous.sponsored === true || product.sponsored === true ? true :
      previous.sponsored === false || product.sponsored === false ? false : null;
    const warnings = previous.warnings.filter(warning =>
      warning !== 'Sponsored listing' && warning !== 'Sponsorship status unverified');
    if (sponsored === true) warnings.push('Sponsored listing');
    else if (sponsored === null) warnings.push('Sponsorship status unverified');
    products[previousIndex] = {...previous, sponsored, warnings};
  }
  return products;
}
export function normalizeDetails(payload: Json, asin: string, now: number, ttl: number): Product {
  const body = object(payload);
  const record = object(body.product_results);
  if (body.error || body.invalid_json || object(body.search_metadata).status && object(body.search_metadata).status !== 'Success' ||
    object(body.search_parameters).amazon_domain && object(body.search_parameters).amazon_domain !== 'amazon.com' || record.asin !== asin) {
    throw new RuntimeFault('PROVIDER_UNAVAILABLE');
  }
  const product = normalize({ ...record, thumbnail: record.thumbnail ?? (Array.isArray(record.images) ? object(record.images[0]).link ?? record.images[0] ?? null : null) }, now, ttl);
  if (!product) throw new RuntimeFault('PROVIDER_UNAVAILABLE');
  product.details = Object.fromEntries(Object.entries(body).filter(([key]) =>
    ['product_results', 'product_details', 'product_description', 'about_item', 'product_features', 'product_specifications', 'item_specifications', 'reviews_information', 'purchase_options'].includes(key)));
  product.warnings = [];
  const otherRating = number(object(body.product_details).rating, 5);
  if (otherRating !== null && product.rating !== null && otherRating !== product.rating) product.warnings.push('Provider rating fields conflict');
  return product;
}
export function filterProducts(products: Product[], query: Query): Product[] {
  const escaped = (term: string): string => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matches = (term: string, evidence: string): boolean => new RegExp(`(?<!\\w)${escaped(term)}(?!\\w)`, 'i').test(evidence);
  // Re-evaluate retained source evidence on cache reads too; never spend to repair normalization.
  return products.map(p => {
    if (p.prime !== null) return p;
    const delivery = p.sourceData.delivery;
    const explicitOffer = Array.isArray(delivery) && delivery.some(line =>
      typeof line === 'string' && /^Join Prime to get FREE delivery\b/i.test(line));
    return explicitOffer ? {...p,prime:true,warnings:[...p.warnings,'Prime eligibility inferred from explicit product delivery offer; membership required']} : p;
  }).filter(p => {
    if (query.excludeSponsored && p.sponsored===true) return false;
    if(query.store!=='any' && p.sourceData[query.store==='fresh'?'amazon_fresh':'whole_foods_market']!==true)return false;
    for(const [input,field] of Object.entries(flagFilters)) {
      if(query[input as keyof typeof flagFilters] && p.sourceData[field] !== (input==='featured_offer_only'?false:true))return false;
    }
    if (query.minRating !== undefined && (p.rating === null || p.rating < query.minRating)) return false;
    if (query.minReviews !== undefined && (p.reviewCount === null || p.reviewCount < query.minReviews)) return false;
    if (query.unknownSponsorship === 'exclude' && p.sponsored === null) return false;
    if (query.minPrice !== undefined && (p.price === null || p.price < query.minPrice)) return false;
    if (query.maxPrice !== undefined && (p.price === null || p.price > query.maxPrice)) return false;
    if (query.minRatingExclusive !== undefined && (p.rating === null || p.rating <= query.minRatingExclusive)) return false;
    if (query.primeOnly && p.prime !== true) return false;
    const specs = Object.entries(object(p.sourceData.specs)).filter(([,v]) => typeof v === 'string' || typeof v === 'number').map(([k,v])=>`${k}: ${v}`).join(' ');
    if (query.requiredFeatures.some(term => new RegExp(`\\b(?:no|not|without|unsupported)\\s+${escaped(term)}(?!\\w)|(?<!\\w)${escaped(term)}\\s*[:=-]?\\s*(?:no|not supported|unsupported|absent)\\b`, 'i').test(specs))) return false;
    const evidence = [p.title ?? '', p.description ?? '', specs].join(' ');
    return !query.excludedTerms.some(term => matches(term, evidence));
  }).map(p => {
    const specs = Object.entries(object(p.sourceData.specs)).filter(([,v]) => typeof v === 'string' || typeof v === 'number').map(([k,v])=>`${k}: ${v}`).join(' ');
    return { ...p, warnings: [...new Set([...p.warnings, ...query.requiredFeatures.filter(term => !matches(term, specs)).map(term => `Required feature unverified: ${term}`)])] };
  }).sort((a, b) => {
    if(query.sort==='price_ascending')return (a.price??Infinity)-(b.price??Infinity);
    if(query.sort==='price_descending')return (b.price??-Infinity)-(a.price??-Infinity);
    if (query.sort === 'rating') return (b.rating ?? -1) - (a.rating ?? -1);
    if (query.sort !== 'relevance') return 0;
    const score = (p: Product): number => query.preferredFeatures.filter(term => { const specs=Object.entries(object(p.sourceData.specs)).filter(([,v])=>typeof v==='string'||typeof v==='number').map(([k,v])=>`${k}: ${v}`).join(' '); return matches(term,specs)&&!new RegExp(`(?<!\\w)${escaped(term)}\\s*[:=-]?\\s*(?:no|not supported|unsupported|absent)\\b`, 'i').test(specs); }).length * 5 - p.warnings.length;
    return score(b) - score(a);
  });
}

export interface ConstraintCoverage {
 criterion:'query'|'category'|'department'|'budget'|'rating'|'review_count'|'prime'|'delivery'|'sort'|'sponsored'|'required_features'|'preferred_features'|'excluded_terms'|'store'|'snap_ebt'|'product_flags';
 enforcement:'provider'|'local'|'both'; unknown_count:number; excluded_count:number; note:string;
}
/** Per-criterion counts cover normalized retrieved rows; exclusions may overlap. */
export function catalogCoverage(products:Product[],q:Query):ConstraintCoverage[] {
 const rows:ConstraintCoverage[]=[];
 const add=(criterion:ConstraintCoverage['criterion'],enforcement:ConstraintCoverage['enforcement'],note:string,
  known:(p:Product)=>boolean=()=>true,accept:(p:Product)=>boolean=()=>true)=>rows.push({criterion,enforcement,note,
   unknown_count:products.filter(p=>!known(p)).length,excluded_count:products.filter(p=>!accept(p)).length});
 add('query','provider','Only explicitly requested provider pages; no exhaustive coverage claim.');
 if(q.category)add('category','provider','Category text expands keywords; it is not a department restriction.');
 if(q.department_id)add('department','provider','Verified department refinement is sent with keywords; no local inventory guarantee.');
 if(q.deliveryZip)add('delivery','provider','User-supplied ZIP and US country sent to provider; no basket or delivery-slot guarantee.');
 if(q.sort!=='relevance')add('sort',q.sort==='newest'?'provider':'both',q.sort==='newest'?'Provider newest-arrivals ordering; dates are not inferred.':'Provider order plus numeric ordering across the retrieved subset; missing values last.');
 if(q.minPrice!==undefined||q.maxPrice!==undefined)add('budget','local','Numeric USD bounds on the retrieved subset; missing prices excluded.',p=>p.price!==null,p=>p.price!==null&&(q.minPrice===undefined||p.price>=q.minPrice)&&(q.maxPrice===undefined||p.price<=q.maxPrice));
 if(q.minRating!==undefined||q.minRatingExclusive!==undefined)add('rating','local','Explicit inclusive or strict numerical threshold; missing ratings excluded.',p=>p.rating!==null,p=>p.rating!==null&&(q.minRating===undefined||p.rating>=q.minRating)&&(q.minRatingExclusive===undefined||p.rating>q.minRatingExclusive));
 if(q.minReviews!==undefined)add('review_count','local','Minimum returned review count; missing counts excluded.',p=>p.reviewCount!==null,p=>p.reviewCount!==null&&p.reviewCount>=q.minReviews!);
 if(q.primeOnly)add('prime','both','Provider Prime facet and explicit product evidence; text-based inference is disclosed.',p=>p.prime!==null||primeOffer(p),p=>p.prime===true||p.prime===null&&primeOffer(p));
 add('sponsored','local',q.excludeSponsored?'Known ads excluded; unknown status follows the selected policy.':'Validated known ads included and labeled; unknown status follows the selected policy.',p=>p.sponsored!==null,p=>!(q.excludeSponsored&&p.sponsored===true)&&!(q.unknownSponsorship==='exclude'&&p.sponsored===null));
 if(q.store!=='any'){const field=q.store==='fresh'?'amazon_fresh':'whole_foods_market';add('store','local','Strict returned store signal, independent of Prime; unknown evidence excluded.',p=>typeof p.sourceData[field]==='boolean',p=>p.sourceData[field]===true);}
 if(q.snap_ebt_only)add('snap_ebt','local','Explicit product SNAP/EBT flag only; fees and checkout coverage are not inferred.',p=>typeof p.sourceData.snap_ebt_eligible==='boolean',p=>p.sourceData.snap_ebt_eligible===true);
 const flags=Object.entries(flagFilters).filter(([input])=>input!=='snap_ebt_only'&&q[input as keyof typeof flagFilters]);
 if(flags.length)add('product_flags','local','All requested badge/offer flags require explicit booleans; missing is unknown.',p=>flags.every(([,field])=>typeof p.sourceData[field]==='boolean'),p=>flags.every(([input,field])=>p.sourceData[field]===(input==='featured_offer_only'?false:true)));
 if(q.requiredFeatures.length)add('required_features','local','Explicit negative specifications are excluded; missing requirements remain flagged, not verified.');
 if(q.preferredFeatures.length)add('preferred_features','local','Preferences affect relevance ordering using returned specifications; explicit numeric/newest sort takes precedence.');
 if(q.excludedTerms.length)add('excluded_terms','local','Whole-term exclusions apply to returned title, description and specifications.');
 return rows;
}
function primeOffer(p:Product):boolean {
 return Array.isArray(p.sourceData.delivery)&&p.sourceData.delivery.some(line=>typeof line==='string'&&/^Join Prime to get FREE delivery\b/i.test(line));
}
