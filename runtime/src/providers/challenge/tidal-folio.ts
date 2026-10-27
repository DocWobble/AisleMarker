import { RuntimeFault } from '../../core/model.ts';
import type { CatalogProvider, CatalogQuery, ProviderDescriptor, ProviderRegistration } from '../types.ts';
import type { NativeCatalogItem } from '../observation.ts';

const host = 'api.tidal-folio.example';
const names = Object.freeze(['folio', 'stall', 'caption', 'cents', 'iso', 'barcode', 'refill', 'stock',
  'placement', 'stars', 'votes', 'leaf', 'seal']);
const merchants = Object.freeze([
  Object.freeze({ id: 'tidal-quay', label: 'Tidal Quay', countries: Object.freeze(['US']), currencies: Object.freeze(['USD']),
    destinationPolicy: Object.freeze({ hosts: Object.freeze(['quay.tidal-shop.example']),
      pathPrefixes: Object.freeze(['/leaf/']), queryKeys: Object.freeze(['folio']) }),
    imagePolicy: Object.freeze({ hosts: Object.freeze([]), pathPrefixes: Object.freeze([]), queryKeys: Object.freeze([]) }), affiliateRequired: false }),
  Object.freeze({ id: 'tidal-cove', label: 'Tidal Cove', countries: Object.freeze(['US']), currencies: Object.freeze(['USD']),
    destinationPolicy: Object.freeze({ hosts: Object.freeze(['cove.tidal-shop.example']),
      pathPrefixes: Object.freeze(['/leaf/']), queryKeys: Object.freeze(['folio']) }),
    imagePolicy: Object.freeze({ hosts: Object.freeze([]), pathPrefixes: Object.freeze([]), queryKeys: Object.freeze([]) }), affiliateRequired: false }),
]);
const descriptor: ProviderDescriptor = Object.freeze({ id: 'tidal-folio', version: '1', merchants,
  apiPolicy: Object.freeze({ hosts: Object.freeze([host]), pathPrefixes: Object.freeze(['/v1/seal', '/v1/folios']),
    queryKeys: Object.freeze([]) }),
  constraints: Object.freeze({ refillable: Object.freeze(['eq'] as const) }),
  nativeSorts: Object.freeze(['relevance'] as const), maxPageSize: 2, ttlMs: 420_000 });

function unavailable(): never { throw new RuntimeFault('PROVIDER_UNAVAILABLE'); }
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}
function exactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}
function validCursor(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 1 && value.length <= 120;
}
function requiredRefill(query: CatalogQuery): boolean | null {
  let value: boolean | null = null;
  for (const constraint of query.constraints) {
    if (!constraint.required) continue;
    if (constraint.key !== 'refillable' || constraint.operator !== 'eq' || typeof constraint.value !== 'boolean' || value !== null) {
      return unavailable();
    }
    value = constraint.value;
  }
  return value;
}
function authTicket(payload: unknown): string {
  if (!isRecord(payload) || !exactKeys(payload, ['ticket', 'kind']) || payload.kind !== 'Folio' ||
    typeof payload.ticket !== 'string' || payload.ticket.length < 1 || payload.ticket.length > 200) return unavailable();
  return payload.ticket;
}
function nativeHex(value: string): string {
  const bytes = new TextEncoder().encode(value);
  if (bytes.length < 1 || bytes.length > 60 || new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes) !== value) return unavailable();
  return [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
}
function nullableText(value: unknown): value is null | string { return value === null || typeof value === 'string' && value.length > 0; }
function mapRow(columns: readonly string[], vector: readonly unknown[], context: Parameters<CatalogProvider['searchPage']>[3]):
  { merchantId: string; record: NativeCatalogItem } {
  const row = Object.fromEntries(columns.map((name, index) => [name, vector[index]]));
  if (typeof row.folio !== 'string' || !row.folio.startsWith('urn:tidal:folio/') ||
    new TextEncoder().encode(row.folio).length > 60 || typeof row.stall !== 'string' ||
    typeof row.caption !== 'string' || !Number.isSafeInteger(row.cents) || (row.cents as number) < 0 ||
    row.iso !== 'USD' || !nullableText(row.barcode) || typeof row.refill !== 'string' || !['Y', 'N', '?'].includes(row.refill) ||
    typeof row.stock !== 'string' || !['in', 'out', '?'].includes(row.stock) ||
    typeof row.placement !== 'string' || !['paid', 'organic', '?'].includes(row.placement) ||
    !(row.stars === null || typeof row.stars === 'number' && Number.isFinite(row.stars) && row.stars >= 0 && row.stars <= 5) ||
    !(row.votes === null || Number.isSafeInteger(row.votes) && (row.votes as number) >= 0) ||
    typeof row.leaf !== 'string' || !/^[a-z]{1,20}$/u.test(row.leaf) ||
    typeof row.seal !== 'string' || !/^[A-Z]{1,8}$/u.test(row.seal)) return unavailable();
  const merchantId = row.stall === 'quay' ? 'tidal-quay' : row.stall === 'cove' ? 'tidal-cove' : null;
  if (merchantId === null || !context.merchants.some(merchant => merchant.id === merchantId)) return unavailable();
  const truth = (code: string, yes: string, no: string): boolean | null => code === yes ? true : code === no ? false : null;
  const retrievedAt = context.now();
  return { merchantId, record: {
    nativeId: nativeHex(row.folio), title: row.caption,
    ...(row.barcode === null ? {} : { identity: { gtin: row.barcode } }),
    price: (row.cents as number) / 100, currency: 'USD',
    signals: { refillable: truth(row.refill, 'Y', 'N') },
    available: truth(row.stock, 'in', 'out'), sponsored: truth(row.placement, 'paid', 'organic'),
    rating: row.stars, reviewCount: row.votes,
    destination: `https://${row.stall}.tidal-shop.example/leaf/${row.seal}?folio=${row.leaf}`,
    retrievedAt, expiresAt: retrievedAt + 420_000,
  } };
}
function catalogRows(payload: unknown, context: Parameters<CatalogProvider['searchPage']>[3]):
  { items: ReturnType<typeof mapRow>[]; continuation: string | null } {
  if (!isRecord(payload) || !exactKeys(payload, ['columns', 'vectors', 'continuation'])) return unavailable();
  const columns = payload.columns, vectors = payload.vectors, continuation = payload.continuation;
  if (!Array.isArray(columns) || columns.length !== names.length || !columns.every(name => typeof name === 'string') ||
    new Set(columns).size !== names.length || names.some(name => !columns.includes(name)) ||
    !Array.isArray(vectors) || vectors.length > 2 ||
    !vectors.every(vector => Array.isArray(vector) && vector.length === names.length) ||
    !(continuation === null || validCursor(continuation))) return unavailable();
  return { items: vectors.map(vector => mapRow(columns, vector, context)), continuation };
}

export function tidalFolioProvider(key: string): ProviderRegistration {
  const enabled = typeof key === 'string' && key.length >= 1 && key.length <= 8192 && key.trim() === key &&
    !/[\s\u0000-\u001f\u007f-\u009f]/u.test(key);
  const adapter: CatalogProvider = {
    descriptor,
    async searchPage(query, page, cursor, context) {
      if (!enabled || query.country !== 'US' || query.currency !== 'USD' || !Number.isSafeInteger(page) || page < 1 ||
        (page === 1 ? cursor !== null : !validCursor(cursor))) return unavailable();
      const refill = requiredRefill(query);
      const stalls: string[] = [];
      for (const merchant of context.merchants) {
        const stall = merchant.id === 'tidal-quay' ? 'quay' : merchant.id === 'tidal-cove' ? 'cove' : null;
        if (stall === null) return unavailable();
        stalls.push(stall);
      }
      const auth = await context.request({ operation: 'auth', method: 'POST', url: `https://${host}/v1/seal`,
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ seal: key }) });
      if (!auth || auth.status !== 200) return unavailable();
      const ticket = authTicket(auth.payload);
      const reply = await context.request({ operation: 'catalog', method: 'POST', url: `https://${host}/v1/folios`,
        headers: { 'Content-Type': 'application/json', Authorization: `Folio ${ticket}` },
        body: JSON.stringify({ words: query.query, territory: 'US', money: 'USD', order: 'folio', take: 2,
          after: cursor, stalls, refill }) });
      if (!reply || reply.status !== 200) return unavailable();
      const result = catalogRows(reply.payload, context);
      return { items: result.items, nextCursor: result.continuation, exhausted: result.continuation === null };
    },
  };
  return { adapter, enabled, secrets: enabled ? [key] : [] };
}
