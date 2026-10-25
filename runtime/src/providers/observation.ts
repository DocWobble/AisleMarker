import { currency as currencySchema, key as keySchema, text as textSchema } from '../contracts/v4/common.ts';
import { canonicalIdentity, type CanonicalIdentity } from './identity.ts';
import { approvedUrl, type UrlPolicy } from './urls.ts';

export interface NativeCatalogItem {
  nativeId: string;
  identity?: {
    gtin?: unknown;
    manufacturer?: string | null;
    model?: string | null;
    variant?: string | null;
    authority?: string | null;
  };
  title?: unknown;
  description?: unknown;
  attributes?: unknown;
  price?: unknown;
  currency?: unknown;
  available?: unknown;
  sponsored?: unknown;
  rating?: unknown;
  reviewCount?: unknown;
  reviews?: unknown;
  signals?: unknown;
  thumbnail?: unknown;
  destination?: unknown;
  retrievedAt?: unknown;
  expiresAt?: unknown;
}

export interface ObservationContext {
  providerId: string;
  merchantId: string;
  currency: string;
  now: number;
  ttlMs: number;
  imagePolicy: UrlPolicy;
  destinationPolicy: UrlPolicy;
}

export interface NormalizedObservation {
  identity: CanonicalIdentity;
  nativeId: string;
  merchantId: string;
  sourceId: string;
  title: string | null;
  description: string | null;
  attributes: { name: string; value: string }[];
  price: number | null;
  currency: string;
  available: boolean | null;
  sponsored: boolean | null;
  rating: number | null;
  reviewCount: number | null;
  reviews: { text: string; rating: number | null; verified_purchase: boolean | null }[];
  signals: { key: string; value: string | number | boolean | null }[];
  thumbnail: string | null;
  destination: string;
  retrievedAt: number;
  expiresAt: number;
  warnings: string[];
}

const controlCharacters = /[\u0000-\u001f\u007f-\u009f]/gu;
const trailingSentencePunctuation = /[.,!?;:)\]}]+$/u;

function isAsciiLetter(character: string | undefined): boolean {
  if (character === undefined) return false;
  const code = character.charCodeAt(0);
  return code >= 65 && code <= 90 || code >= 97 && code <= 122;
}

function isAsciiHostCharacter(character: string | undefined): boolean {
  return isAsciiLetter(character) || character !== undefined && (
    character >= '0' && character <= '9' || character === '-' || character === '.'
  );
}

function isTldContinuation(character: string | undefined): boolean {
  return isAsciiLetter(character) || character !== undefined && (
    character >= '0' && character <= '9' || character === '-'
  );
}

function suffixTerminated(token: string, index: number): boolean {
  return !isTldContinuation(token[index]);
}

function hasBareDomainSuffix(token: string, dot: number, lowercase: string): boolean {
  const suffixStart = dot + 1;
  if (lowercase.startsWith('xn--', suffixStart)) {
    let end = suffixStart + 4;
    const bodyStart = end;
    while (isAsciiHostCharacter(token[end]) && token[end] !== '.') end += 1;
    if (end - bodyStart >= 2 && suffixTerminated(token, end)) return true;
  }

  let end = suffixStart;
  while (isAsciiLetter(token[end])) end += 1;
  return end - suffixStart >= 2 && suffixTerminated(token, end);
}

function findUrlStart(token: string): { start: number; bareDomain: boolean } | null {
  const lowercase = token.replace(/[A-Z]/g, character => character.toLowerCase());
  for (let index = 0; index < token.length; index += 1) {
    if (lowercase.startsWith('https://', index) || lowercase.startsWith('http://', index)
      || lowercase.startsWith('www.', index)) return { start: index, bareDomain: false };
    if (token[index] === '.' && hasBareDomainSuffix(token, index, lowercase)) {
      return { start: index, bareDomain: true };
    }
  }
  return null;
}

function redactUrlToken(token: string): string {
  const marker = findUrlStart(token);
  if (marker === null) return token;
  let start = marker.start;
  if (marker.bareDomain) {
    while (start > 0 && isAsciiHostCharacter(token[start - 1])) start -= 1;
  }
  const trailing = token.match(trailingSentencePunctuation)?.[0] ?? '';
  const prefix = token.slice(0, start);
  return `${prefix}[link omitted]${trailing}`;
}

/** Convert a safe scalar to bounded display text while replacing URL tokens. */
export function catalogText(value: unknown, max: number): string | null {
  if (!Number.isInteger(max) || max < 1 || max > 12_000) return null;
  if (typeof value !== 'string' && !(typeof value === 'number' && Number.isFinite(value))) return null;

  const bounded = String(value).slice(0, max + 2_048);
  const tokens = bounded.split(/(\s+|[<>"'`])/u);
  const withoutUrls = tokens.map(token => /^\s+$/u.test(token) || token.length === 1 && /[<>"'`]/u.test(token)
    ? token : redactUrlToken(token)).join('');
  const cleaned = withoutUrls.replace(controlCharacters, '').trim().slice(0, max);
  const parsed = textSchema(max).safeParse(cleaned);
  return parsed.success ? parsed.data : null;
}

function finiteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function nullableRange(value: unknown, min: number, max: number): number | null {
  return finiteNumber(value) && value >= min && value <= max ? value : null;
}

function normalizeAttributes(value: unknown): { name: string; value: string }[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  const normalized: { name: string; value: string }[] = [];
  for (const [name, rawValue] of Object.entries(value).slice(0, 100)) {
    if (typeof rawValue !== 'string' && !finiteNumber(rawValue)) continue;
    const safeName = catalogText(name, 120);
    const safeValue = catalogText(rawValue, 2_000);
    if (safeName !== null && safeValue !== null) normalized.push({ name: safeName, value: safeValue });
  }
  return normalized;
}

function normalizeReviews(value: unknown): { text: string; rating: number | null; verified_purchase: boolean | null }[] {
  if (!Array.isArray(value)) return [];
  const normalized: { text: string; rating: number | null; verified_purchase: boolean | null }[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const reviewText = catalogText((entry as { text?: unknown }).text, 6_000);
    if (reviewText === null) continue;
    const rating = nullableRange((entry as { rating?: unknown }).rating, 0, 5);
    const rawVerified = (entry as { verified_purchase?: unknown }).verified_purchase;
    const verifiedPurchase = typeof rawVerified === 'boolean' ? rawVerified : null;
    normalized.push({ text: reviewText, rating, verified_purchase: verifiedPurchase });
    if (normalized.length === 10) break;
  }
  return normalized;
}

function normalizeSignals(value: unknown): { key: string; value: string | number | boolean | null }[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  const normalized: { key: string; value: string | number | boolean | null }[] = [];
  for (const [signalKey, rawValue] of Object.entries(value)) {
    if (!keySchema.safeParse(signalKey).success) continue;
    let signalValue: string | number | boolean | null;
    if (rawValue === null) signalValue = null;
    else if (typeof rawValue === 'string') {
      const safeValue = catalogText(rawValue, 200);
      if (safeValue === null) continue;
      signalValue = safeValue;
    } else if (finiteNumber(rawValue) || typeof rawValue === 'boolean') signalValue = rawValue;
    else continue;
    normalized.push({ key: signalKey, value: signalValue });
    if (normalized.length === 30) break;
  }
  return normalized;
}

function isIntegerAtLeastZero(value: unknown): value is number {
  return finiteNumber(value) && Number.isInteger(value) && value >= 0;
}

function normalizeIdentity(item: NativeCatalogItem, context: ObservationContext, nativeId: string): Promise<CanonicalIdentity> {
  const input = { providerId: context.providerId, merchantId: context.merchantId, nativeId } as {
    providerId: string; merchantId: string; nativeId: string; gtin?: unknown;
    manufacturer?: string | null; model?: string | null; variant?: string | null; authority?: string | null;
  };
  if (item.identity !== undefined) {
    if (!item.identity || typeof item.identity !== 'object' || Array.isArray(item.identity)) {
      throw new Error('INVALID_IDENTITY');
    }
    input.gtin = item.identity.gtin;
    input.manufacturer = item.identity.manufacturer;
    input.model = item.identity.model;
    input.variant = item.identity.variant;
    input.authority = item.identity.authority;
  }
  return canonicalIdentity(input);
}

/** Normalize one provider observation without network access or public projection. */
export async function normalizeObservation(
  item: NativeCatalogItem,
  context: ObservationContext,
): Promise<NormalizedObservation | null> {
  try {
    if (!item || typeof item !== 'object' || Array.isArray(item)
      || !context || typeof context !== 'object' || Array.isArray(context)) return null;
    if (!keySchema.safeParse(context.providerId).success || !keySchema.safeParse(context.merchantId).success
      || !currencySchema.safeParse(context.currency).success || !isIntegerAtLeastZero(context.now)
      || !finiteNumber(context.ttlMs) || !Number.isInteger(context.ttlMs)
      || context.ttlMs < 1 || context.ttlMs > 86_400_000) return null;

    const nativeId = item.nativeId;
    if (typeof nativeId !== 'string' || nativeId.length < 1 || nativeId.length > 160
      || !textSchema(160).safeParse(nativeId).success) return null;

    const itemCurrency = item.currency;
    if (typeof itemCurrency !== 'string' || !currencySchema.safeParse(itemCurrency).success
      || itemCurrency !== context.currency) return null;

    const identity = await normalizeIdentity(item, context, nativeId);
    const destination = approvedUrl(item.destination, context.destinationPolicy);
    if (destination === null) return null;

    const retrievedAt = item.retrievedAt === undefined ? context.now : item.retrievedAt;
    if (!isIntegerAtLeastZero(retrievedAt) || retrievedAt > context.now) return null;
    const sourceExpiresAt = item.expiresAt === undefined ? retrievedAt + context.ttlMs : item.expiresAt;
    if (!finiteNumber(sourceExpiresAt) || !Number.isInteger(sourceExpiresAt) || sourceExpiresAt <= retrievedAt) return null;
    const expiresAt = Math.min(sourceExpiresAt, retrievedAt + context.ttlMs);
    if (!finiteNumber(expiresAt) || !Number.isInteger(expiresAt) || expiresAt <= context.now) return null;

    const rawThumbnail = approvedUrl(item.thumbnail, context.imagePolicy);
    const price = finiteNumber(item.price) && item.price >= 0 ? item.price : null;
    const available = typeof item.available === 'boolean' ? item.available : null;
    const sponsored = typeof item.sponsored === 'boolean' ? item.sponsored : null;
    const rating = nullableRange(item.rating, 0, 5);
    const reviewCount = isIntegerAtLeastZero(item.reviewCount) ? item.reviewCount : null;
    const warnings = sponsored === true ? ['Sponsored listing']
      : sponsored === null ? ['Sponsorship status unknown'] : [];

    return {
      identity, nativeId, merchantId: context.merchantId, sourceId: context.providerId,
      title: catalogText(item.title, 500), description: catalogText(item.description, 12_000),
      attributes: normalizeAttributes(item.attributes), price, currency: itemCurrency,
      available, sponsored, rating, reviewCount, reviews: normalizeReviews(item.reviews),
      signals: normalizeSignals(item.signals), thumbnail: rawThumbnail, destination,
      retrievedAt, expiresAt, warnings,
    };
  } catch {
    return null;
  }
}
