import type { z } from 'zod';
import type { query } from '../contracts/v4/operations.ts';
import type { NativeCatalogItem, NormalizedObservation } from './observation.ts';
import type { UrlPolicy } from './urls.ts';

/** Server-only extension contract. No credentials or native request crosses MCP. */
export type CatalogQuery = z.infer<typeof query>;
export type ConstraintOperator = CatalogQuery['constraints'][number]['operator'];
export type CatalogSort = CatalogQuery['sort'];
export interface MerchantDescriptor {
  id: string;
  label: string;
  countries: readonly string[];
  currencies: readonly string[];
  destinationPolicy: UrlPolicy;
  imagePolicy: UrlPolicy;
  affiliateRequired: boolean;
}
export interface ProviderDescriptor {
  id: string;
  version: string;
  merchants: readonly MerchantDescriptor[];
  apiPolicy: UrlPolicy;
  constraints: Readonly<Record<string, readonly ConstraintOperator[]>>;
  nativeSorts: readonly CatalogSort[];
  maxPageSize: number;
  ttlMs: number;
}
export interface ProviderRequest {
  operation: 'catalog' | 'auth';
  /** Private adapter protocol selector. Defaults to JSON for compatibility. */
  responseFormat?: 'json' | 'text';
  url: string;
  method: 'GET' | 'POST';
  headers?: Readonly<Record<string, string>>;
  body?: string;
}
/** Private transport data for trusted installed adapters; never publish or persist directly. */
export interface ProviderReply { status: number; headers: Readonly<Record<string, string>>; payload: unknown; }
export interface ProviderContext {
  /** The only permitted network path: every auth/catalog attempt is reserved and metered. */
  request: (request: ProviderRequest) => Promise<ProviderReply>;
  now: () => number;
  merchants: readonly MerchantDescriptor[];
}
export interface ProviderItem { merchantId: string; record: NativeCatalogItem; }
export interface ProviderPage {
  items: readonly ProviderItem[];
  nextCursor: string | null;
  exhausted: boolean;
}
export interface PublicationDestination {
  url: string;
  affiliate: boolean;
  disclosure: string | null;
}
export interface CatalogProvider {
  descriptor: ProviderDescriptor;
  /** One requested page; no automatic catalog retry, pagination, detail or enrichment. */
  searchPage: (query: CatalogQuery, page: number, cursor: string | null,
    context: ProviderContext) => Promise<ProviderPage>;
  /** Pure selected-only link construction. Publication may not perform network I/O. */
  buildDestination?: (merchant: MerchantDescriptor, observation: NormalizedObservation) => PublicationDestination;
}
export interface ProviderRegistration {
  adapter: CatalogProvider;
  enabled: boolean;
  /** Private configured values for redaction, never public descriptors or persisted verbatim. */
  secrets: readonly string[];
}
export interface ProviderSelection {
  registration: ProviderRegistration;
  merchants: readonly MerchantDescriptor[];
  unsupportedConstraints: readonly string[];
}
