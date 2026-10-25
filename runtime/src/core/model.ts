import { z } from 'zod';
import { shopperOptions } from '../catalog-options';

export const DAY = 86_400_000;
export const HOUR = 3_600_000;
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export type JsonObject = { [key: string]: Json };
export type FaultCode = 'INVALID_INPUT' | 'WORKSPACE_NOT_FOUND' | 'CONFLICT' | 'IDEMPOTENCY_MISMATCH' |
  'QUOTA_EXCEEDED' | 'CALL_LIMIT_REACHED' | 'PROVIDER_UNAVAILABLE' |
  'REQUEST_IN_PROGRESS' | 'REQUEST_RESULT_EXPIRED' | 'PRODUCT_NOT_IN_WORKSPACE' |
  'CATALOG_DATA_EXPIRED' | 'LIST_NOT_FOUND';

export class RuntimeFault extends Error {
  constructor(public readonly code: FaultCode) { super(code); }
}

const text = z.string().trim().min(2).max(160).refine(s => !/[\x00-\x1f]|https?:\/\//i.test(s));
export const querySchema = z.object({
  ...shopperOptions,
  excludeSponsored: z.boolean().default(true),
  query: text,
  category: z.string().trim().min(1).max(60).refine(s=>!/[\x00-\x1f]|https?:\/\//i.test(s)).optional(),
  page: z.number().int().min(1).max(3).default(1),
  sort: z.enum(['relevance', 'price_ascending', 'price_descending', 'rating', 'newest']).default('relevance'),
  minPrice: z.number().finite().min(0).optional(),
  maxPrice: z.number().finite().min(0).optional(),
  minRating: z.number().finite().min(0).max(5).optional(),
  minReviews: z.number().int().nonnegative().optional(),
  unknownSponsorship: z.enum(['include_flagged', 'exclude']).default('include_flagged'),
  maxResults: z.number().int().min(1).max(100).default(100),
  minRatingExclusive: z.number().finite().min(0).max(5).optional(),
  primeOnly: z.boolean().default(false),
  deliveryZip: z.string().regex(/^[0-9]{5}$/).optional(),
  excludedTerms: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  requiredFeatures: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  preferredFeatures: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
}).strict().refine(q => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice);
export type Query = z.infer<typeof querySchema>;
export type QueryInput = z.input<typeof querySchema>;

export interface StoredProduct { ref: string; expiresAt: number; }
export interface Product extends StoredProduct {
  asin: string;
  marketplace: 'US';
  title: string | null;
  description: string | null;
  price: number | null;
  rating: number | null;
  reviewCount: number | null;
  currency: 'USD';
  imageUrl: string | null;
  prime: boolean | null;
  sponsored: boolean | null;
  position: number | null;
  sourceData: JsonObject;
  details: JsonObject;
  warnings: string[];
  fetchedAt: number;
}
export interface Batch {
  id: string;
  label: string;
  refs: string[];
  createdAt: number;
}
export interface Workspace<P extends StoredProduct = Product> {
  products: Record<string, P>;
  batches: Batch[];
  draft: string[];
  label: string;
  activeList: string | null;
}
export interface WorkspaceRow<P extends StoredProduct = Product> { id: string; version: number; state: Workspace<P>; }
export interface Usage { confirmed?: number; possible?: number; attempted: number; cacheHits: number; replayed: boolean; originalAttempted?: number; }
export interface Retrieval<P extends StoredProduct = Product> {
  products: P[];
  error?: FaultCode;
  sourceRequestId?: string;
  snapshotId?: string;
}
export interface CoreSettings {
  apiKey?: string;
  liveRequests: boolean;
  dailyCap: number;
  monthlyCap: number;
  lifetimeCap: number;
  workspaceCap: number;
  ttlMs: number;
  timeoutMs: number;
  baseUrl: string;
  associatesTag?: string;
}

export function settings(input: Partial<CoreSettings> = {}): CoreSettings {
  const parsed = z.object({
    apiKey: z.string().optional(), liveRequests: z.boolean().default(false),
    dailyCap: z.number().int().min(0).max(50).default(50),
    monthlyCap: z.number().int().min(0).max(250).default(250),
    lifetimeCap: z.number().int().min(0).max(250).default(250),
    workspaceCap: z.number().int().min(0).max(250).default(10),
    ttlMs: z.number().int().min(1).max(DAY).default(DAY),
    timeoutMs: z.number().int().min(1).max(30_000).default(15_000),
    baseUrl: z.string().default('https://aislemarker.xyz').refine(value => {
      try { const u = new URL(value); return u.protocol === 'https:' && u.origin === value; }
      catch { return false; }
    }),
    associatesTag: z.string().regex(/^[A-Za-z0-9_-]{1,64}-20$/).optional(),
  }).safeParse(input);
  if (!parsed.success) throw new RuntimeFault('INVALID_INPUT');
  return parsed.data;
}

export function id(): string { return crypto.randomUUID().replaceAll('-', ''); }
export function parseQuery(input: unknown): Query {
  const r = querySchema.safeParse(input);
  if (!r.success) throw new RuntimeFault('INVALID_INPUT');
  return r.data;
}
export function object(value: unknown): JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as JsonObject : {};
}
export function redact(value: Json, secrets: string[]): Json {
  if (typeof value === 'string') {
    return secrets.filter(Boolean).reduce((s, secret) => s.replaceAll(secret, '[redacted]'), value);
  }
  if (Array.isArray(value)) return value.map(v => redact(v, secrets));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [
      String(redact(k, secrets)), /api.?key|token|secret|authorization|password/i.test(k) ? '[redacted]' : redact(v, secrets),
    ]));
  }
  return value;
}
export function stripUrls(value: Json): Json {
  if (typeof value === 'string') return value.replace(/https?:\/\/[^\s<>"']+|(?:www\.)?amazon\.[^\s<>"']+|amzn\.(?:to|eu)\/[^\s<>"']+/gi, '[link omitted]');
  if (Array.isArray(value)) return value.map(stripUrls);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [String(stripUrls(k)), stripUrls(v)]));
  return value;
}
export function imageUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password && !u.port &&
      (u.hostname === 'm.media-amazon.com' || /^[a-z0-9-]+\.ssl-images-amazon\.com$/.test(u.hostname)) &&
      u.pathname.startsWith('/images/') ? value : null;
  } catch { return null; }
}
export function projectProduct(product: Product): JsonObject {
  // All destination/source URLs disappear. Only validated thumbnail URLs are added back.
  const clean = object(stripUrls(JSON.parse(JSON.stringify(product)) as Json));
  clean.imageUrl = imageUrl(product.imageUrl);
  return clean;
}
export async function fingerprint(value: unknown): Promise<string> {
  const stable = (v: unknown): unknown => Array.isArray(v) ? v.map(stable) :
    v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, stable(x)])) : v;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(stable(value))));
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}
