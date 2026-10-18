import {
  DAY, fingerprint, id, object, parseQuery, projectProduct, redact, RuntimeFault, settings, stripUrls,
  type CoreSettings, type FaultCode, type Json, type JsonObject, type Product, type QueryInput,
  type Retrieval, type Usage, type WorkspaceRow,
} from './model';
import { catalogCoverage, type ConstraintCoverage, detailParameters, fetchProvider, filterProducts, normalizeDetails, normalizeSearch, searchParameters, type ProviderFetch } from './serpapi';
import { CoreStore } from './store';
import { directAffiliateLink } from './affiliate';

interface CallBudget { usage: Usage; maximum: number; workspaceId: string; }
export interface QueryCoverage {
  query: string; page: number; status: 'success' | 'error'; error?: FaultCode;
  retrievedCount: number; acceptedCount: number; localFilters: string[]; asins: string[]; constraints: ConstraintCoverage[];
}
export interface SearchResult {
  batchId: string; workspaceId: string; draftVersion: number; products: JsonObject[];
  coverage: QueryCoverage[]; usage: Usage; expiresAt: number;
}
export interface DetailResult {
  workspaceId: string; products: JsonObject[]; errors: { ref: string; code: FaultCode }[];
  usage: Usage; expiresAt: number;
}
export interface PublishResult {
  url: string; listId: string; label: string; count: number; revision: number;
  expiresAt: number; replacedExisting: boolean; thumbnails: string[]; usage: Usage;
}
const json = (value: unknown): Json => JSON.parse(JSON.stringify(value)) as Json;
const emptyUsage = (): Usage => ({ attempted: 0, cacheHits: 0, replayed: false });
const code = (error: unknown): FaultCode => error instanceof RuntimeFault ? error.code : 'PROVIDER_UNAVAILABLE';
const unique = <T>(values: T[]): T[] => [...new Set(values)];

function mergeDetails(base: Product, details: Product): Product {
  return {
    ...base, title: details.title ?? base.title, description: details.description ?? base.description,
    price: details.price ?? base.price, rating: details.rating ?? base.rating,
    reviewCount: details.reviewCount ?? base.reviewCount, imageUrl: details.imageUrl ?? base.imageUrl,
    prime: details.prime ?? base.prime, details: details.details,
    fetchedAt: Math.max(base.fetchedAt, details.fetchedAt), expiresAt: Math.min(base.expiresAt, details.expiresAt),
    warnings: unique([...base.warnings, ...details.warnings,
      ...(base.rating !== null && details.rating !== null && base.rating !== details.rating ? ['Search and detail ratings conflict'] : [])]),
  };
}

/** Application service independent of MCP envelopes; no login or customer accounts. */
export class CatalogCore {
  readonly config: CoreSettings;
  budgetWorkspaceId: string | null = null;
  budgetOwnerScope: string | null = null;
  readonly meter: Usage = { attempted: 0, cacheHits: 0, replayed: false, confirmed: 0, possible: 0 };
  constructor(
    readonly store: CoreStore,
    config: Partial<CoreSettings> = {},
    readonly clock: () => number = Date.now,
    readonly fetcher: ProviderFetch = (url, init) => fetch(url, init),
  ) { this.config = settings(config); }

  createWorkspace(): Promise<WorkspaceRow> { return this.store.createWorkspace(this.clock()); }

  private budget(maximum: number, workspaceId: string): CallBudget {
    if (!Number.isInteger(maximum) || maximum < 0 || maximum > 10) throw new RuntimeFault('INVALID_INPUT');
    const scope=this.budgetOwnerScope ?? workspaceId;
    this.budgetWorkspaceId = scope;
    return { maximum, usage: emptyUsage(), workspaceId:scope };
  }
  private async operation<T>(workspace: string, operation: string, requestId: string, input: unknown, work: () => Promise<T>, expiry: (result: T) => number): Promise<T> {
    if (!/^[A-Za-z0-9_-]{12,80}$/.test(requestId)) throw new RuntimeFault('INVALID_INPUT');
    // Validate the workspace before creating operation state. Workspace IDs correlate calls;
    // they are not logins. Public list reads never require one.
    await this.store.workspace(workspace);
    const previous = await this.store.begin(workspace, operation, requestId, await fingerprint(input), this.clock());
    if (previous !== null) {
      const record = object(previous);
      if (record.fault) throw new RuntimeFault(record.fault as FaultCode);
      const oldUsage = object(record.usage);
      if (record.usage) record.usage = { attempted: 0, cacheHits: 0, replayed: true, originalAttempted: typeof oldUsage.attempted === 'number' ? oldUsage.attempted : 0 };
      return record as T;
    }
    try {
      const result = await work();
      await this.store.finish(workspace, operation, requestId, json(result), Math.min(this.clock() + DAY, expiry(result)));
      return result;
    } catch (error) {
      const fault = error instanceof RuntimeFault ? error : new RuntimeFault('PROVIDER_UNAVAILABLE');
      await this.store.finish(workspace, operation, requestId, { fault: fault.code }, this.clock() + DAY, true);
      throw fault;
    }
  }
  private async retrieve(parameters: JsonObject, budget: CallBudget): Promise<Retrieval> {
    const key = await fingerprint({ provider: 'serpapi', parameters });
    const token = id();
    const deadline = Date.now() + this.config.timeoutMs + 5_000;
    for (;;) {
      const cached = await this.store.cache(key, this.clock());
      if (cached) { budget.usage.cacheHits++; this.meter.cacheHits++; return cached; }
      const claim = await this.store.claim(key, token, this.clock(), this.config.timeoutMs + 10_000);
      if (claim === 'claimed') break;
      if (claim === 'ambiguous' || Date.now() >= deadline) return { products: [], error: 'PROVIDER_UNAVAILABLE' };
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    let reservation: string | null = null;
    try {
      const cached = await this.store.cache(key, this.clock());
      if (cached) { budget.usage.cacheHits++; this.meter.cacheHits++; return cached; }
      if (!this.config.liveRequests || !this.config.apiKey) throw new RuntimeFault('PROVIDER_UNAVAILABLE');
      if (budget.usage.attempted >= budget.maximum) throw new RuntimeFault('CALL_LIMIT_REACHED');
      reservation = await this.store.reserve(String(parameters.engine), this.clock(), this.config.dailyCap, this.config.monthlyCap, budget.workspaceId, this.config.workspaceCap, this.config.lifetimeCap);
      budget.usage.attempted++; this.meter.attempted++;
      const response = await fetchProvider(parameters, this.config, this.fetcher);
      const now = this.clock();
      const snapshotId = await this.store.snapshot(String(parameters.engine), redact(parameters, [this.config.apiKey ?? '']), response.payload, response.status, now, now + this.config.ttlMs);
      if (response.status < 200 || response.status >= 300) throw new RuntimeFault(response.status === 429 ? 'QUOTA_EXCEEDED' : 'PROVIDER_UNAVAILABLE');
      const products = parameters.engine === 'amazon' ? normalizeSearch(response.payload, now, this.config.ttlMs) :
        [normalizeDetails(response.payload, String(parameters.asin), now, this.config.ttlMs)];
      const sourceId = object(object(response.payload).search_metadata).id;
      const result: Retrieval = { products, snapshotId, ...(typeof sourceId === 'string' ? { sourceRequestId: sourceId } : {}) };
      await this.store.saveCache(key, result, now + this.config.ttlMs);
      await this.store.settle(reservation, 'completed');
      budget.usage.confirmed = (budget.usage.confirmed ?? 0) + 1; this.meter.confirmed!++;
      return result;
    } catch (error) {
      const result: Retrieval = { products: [], error: code(error) };
      if (reservation) {
        await this.store.settle(reservation, 'possibly_consumed');
        budget.usage.possible = (budget.usage.possible ?? 0) + 1; this.meter.possible!++;
        await this.store.saveCache(key, result, this.clock() + 30_000);
      }
      return result;
    } finally { await this.store.release(key, token); }
  }

  async search(workspaceId: string, inputs: QueryInput[], maximumCalls: number, requestId = id(), mode: 'replace' | 'append' | 'keep' = 'replace', expectedVersion?: number): Promise<SearchResult> {
    // The boundary adapter may expand five explicitly requested three-page queries.
    if (!Array.isArray(inputs) || inputs.length < 1 || inputs.length > 15 || !['replace', 'append', 'keep'].includes(mode)) throw new RuntimeFault('INVALID_INPUT');
    const queries = inputs.map(parseQuery);
    if (this.config.apiKey && JSON.stringify(queries).includes(this.config.apiKey)) throw new RuntimeFault('INVALID_INPUT');
    const budget = this.budget(maximumCalls, workspaceId);
    return this.operation(workspaceId, 'search', requestId, { queries, maximumCalls, mode, expectedVersion }, async () => {
      const row = await this.store.workspace(workspaceId);
      if (expectedVersion !== undefined && row.version !== expectedVersion) throw new RuntimeFault('CONFLICT');
      const coverage: QueryCoverage[] = [];
      const found = new Map<string, Product>();
      for (const query of queries) {
        const result = await this.retrieve(searchParameters(query), budget);
        const accepted = filterProducts(result.products, query).filter(p => p.expiresAt > this.clock()).slice(0, query.maxResults);
        coverage.push({ query: query.query, page: query.page, status: result.error ? 'error' : 'success', ...(result.error ? { error: result.error } : {}),
          constraints:catalogCoverage(result.products,query), retrievedCount: result.products.length, acceptedCount: accepted.length, asins: accepted.map(p => p.asin),
          localFilters: [...(query.primeOnly ? ['Prime eligibility requires explicit returned evidence'] : []),
            ...(query.minPrice !== undefined || query.maxPrice !== undefined ? ['Price applies to retrieved subset; missing prices excluded'] : []),
            ...(query.minRatingExclusive !== undefined ? ['Rating applies to retrieved subset; missing ratings excluded'] : []),
            ...(query.excludedTerms.length ? ['Excluded terms apply to retrieved subset'] : []),
            ...(query.requiredFeatures.length || query.preferredFeatures.length ? ['Feature evidence uses returned specifications; unknown requirements are flagged'] : [])] });
        for (const p of accepted) if (!found.has(p.asin)) found.set(p.asin, p);
      }
      const refs: string[] = [];
      for (const product of found.values()) {
        if (product.expiresAt <= this.clock()) continue;
        const previous = Object.values(row.state.products).find(p => p.asin === product.asin);
        const ref = previous?.ref ?? id();
        row.state.products[ref] = { ...(previous && previous.expiresAt > this.clock() && Object.keys(previous.details).length ? mergeDetails(product, previous) : product), ref };
        refs.push(ref);
      }
      const batchId = id();
      const label = queries.map(q => q.query).join(' / ');
      if (coverage.some(c => c.status === 'success')) {
        row.state.batches.push({ id: batchId, label, refs, createdAt: this.clock() });
        row.state.draft = mode === 'keep' ? row.state.draft : mode === 'append' ? unique([...row.state.draft, ...refs]) : refs;
        row.state.label = label;
        if (row.state.batches.length > 20 || Object.keys(row.state.products).length > 500 || JSON.stringify(row.state).length > 1_000_000) throw new RuntimeFault('INVALID_INPUT');
        await this.store.saveWorkspace(row, this.clock());
      }
      const products = refs.map(ref => row.state.products[ref]!).filter(p => p.expiresAt > this.clock());
      return { batchId, workspaceId, draftVersion: row.version, products: products.map(projectProduct), coverage,
        usage: budget.usage, expiresAt: products.length ? Math.min(...products.map(p => p.expiresAt)) : this.clock() + 30_000 };
    }, result => result.expiresAt);
  }

  async details(workspaceId: string, refs: string[], maximumCalls: number, requestId = id()): Promise<DetailResult> {
    if (!Array.isArray(refs) || refs.length < 1 || refs.length > 20 || refs.some(ref => typeof ref !== 'string')) throw new RuntimeFault('INVALID_INPUT');
    const budget = this.budget(maximumCalls, workspaceId);
    const selection = unique(refs);
    return this.operation(workspaceId, 'details', requestId, { refs: selection, maximumCalls }, async () => {
      const row = await this.store.workspace(workspaceId);
      const selected = this.select(row, selection);
      const changed: Product[] = [];
      const errors: DetailResult['errors'] = [];
      for (const base of selected) {
        if (Object.keys(base.details).length) { budget.usage.cacheHits++; this.meter.cacheHits++; changed.push(base); continue; }
        const result = await this.retrieve(detailParameters(base.asin), budget);
        if (result.error || !result.products[0]) { errors.push({ ref: base.ref, code: result.error ?? 'PROVIDER_UNAVAILABLE' }); continue; }
        const product = mergeDetails(base, result.products[0]);
        if (product.expiresAt <= this.clock()) { errors.push({ ref: base.ref, code: 'CATALOG_DATA_EXPIRED' }); continue; }
        row.state.products[base.ref] = product; changed.push(product);
      }
      if (changed.length) await this.store.saveWorkspace(row, this.clock());
      const fresh = changed.filter(p => p.expiresAt > this.clock());
      return { workspaceId, products: fresh.map(projectProduct), errors, usage: budget.usage,
        expiresAt: fresh.length ? Math.min(...fresh.map(p => p.expiresAt)) : this.clock() + 30_000 };
    }, result => result.expiresAt);
  }

  private select(row: WorkspaceRow, refs: string[]): Product[] {
    if (refs.length > 500) throw new RuntimeFault('INVALID_INPUT');
    return unique(refs).map(ref => {
      const product = Object.hasOwn(row.state.products, ref) ? row.state.products[ref] : undefined;
      if (!product) throw new RuntimeFault('PRODUCT_NOT_IN_WORKSPACE');
      if (product.expiresAt <= this.clock()) throw new RuntimeFault('CATALOG_DATA_EXPIRED');
      return product;
    });
  }
  async state(workspaceId: string): Promise<{ workspaceId: string; draftVersion: number; products: JsonObject[]; batches: { id: string; label: string; refs: string[] }[]; activeList: string | null; label: string; usage: Usage }> {
    const row = await this.store.workspace(workspaceId);
    return { workspaceId, draftVersion: row.version,
      products: row.state.draft.map(ref => row.state.products[ref]).filter((p): p is Product => !!p && p.expiresAt > this.clock()).map(projectProduct),
      batches: row.state.batches.map(b => ({ id: b.id, label: String(stripUrls(redact(b.label, [this.config.apiKey ?? '']))), refs: b.refs.filter(ref => (row.state.products[ref]?.expiresAt ?? 0) > this.clock()) })),
      activeList: row.state.activeList, label: String(stripUrls(redact(row.state.label, [this.config.apiKey ?? '']))), usage: emptyUsage() };
  }
  async edit(workspaceId: string, refs: string[], label?: string, expectedVersion?: number): Promise<void> {
    if (!Array.isArray(refs) || refs.some(ref => typeof ref !== 'string') || label !== undefined && (typeof label !== 'string' || label.length > 160)) throw new RuntimeFault('INVALID_INPUT');
    const row = await this.store.workspace(workspaceId);
    if (expectedVersion !== undefined && row.version !== expectedVersion) throw new RuntimeFault('CONFLICT');
    this.select(row, refs);
    row.state.draft = unique(refs);
    if (label !== undefined) row.state.label = String(redact(label.trim(), [this.config.apiKey ?? '']));
    await this.store.saveWorkspace(row, this.clock());
  }
  async publish(workspaceId: string, options: { refs?: string[]; label?: string; createNew?: boolean; requestId?: string; expectedVersion?: number; expectedRevision?: number; maximumExpiresAt?: number } = {}): Promise<PublishResult> {
    if (options.label !== undefined && (typeof options.label !== 'string' || options.label.length > 160) ||
      options.refs !== undefined && (!Array.isArray(options.refs) || options.refs.some(ref => typeof ref !== 'string'))) throw new RuntimeFault('INVALID_INPUT');
    const requestId = options.requestId ?? id();
    return this.operation(workspaceId, 'publish', requestId, { ...options, requestId }, async () => {
      const row = await this.store.workspace(workspaceId);
      if (options.expectedVersion !== undefined && row.version !== options.expectedVersion) throw new RuntimeFault('CONFLICT');
      const products = this.select(row, options.refs ?? row.state.draft);
      if (!products.length) throw new RuntimeFault('CATALOG_DATA_EXPIRED');
      const previous = row.state.activeList ? await this.store.list(row.state.activeList) : null;
      if (options.expectedRevision !== undefined && (previous?.revision ?? 0) !== options.expectedRevision) throw new RuntimeFault('CONFLICT');
      // Each non-replayed publish creates an immutable URL. createNew remains accepted
      // for compatibility; every explicit publication now has these semantics.
      const listId = id();
      const slug = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(9)))).replaceAll('+', '-').replaceAll('/', '_');
      const label = String(stripUrls(redact(options.label?.trim() || row.state.label || `${products.length} items`, [this.config.apiKey ?? ''])));
      const expiresAt = Math.min(this.clock() + DAY, options.maximumExpiresAt ?? Infinity, ...products.map(p => p.expiresAt));
      const items = products.map(p => ({ ...p, amazonUrl: directAffiliateLink(p.asin, this.config.associatesTag) }));
      row.state.activeList = listId;
      await this.store.publish(row, listId, slug, 0, label, json(items), this.clock(), expiresAt);
      return { url: `${this.config.baseUrl}/amzn/${slug}`, listId, label, count: products.length, revision: 1,
        expiresAt, replacedExisting: false, thumbnails: products.map(p => p.imageUrl).filter((s): s is string => !!s).slice(0, 6), usage: emptyUsage() };
    }, result => result.expiresAt);
  }
  async publicList(slug: string): Promise<{ status: 'active' | 'expired'; label: string; revision: number; expiresAt: number; items: Json[] }> {
    const list = await this.store.list(slug);
    if (!list) throw new RuntimeFault('LIST_NOT_FOUND');
    const expired = list.expires_at <= this.clock();
    return { status: expired ? 'expired' : 'active', label: list.name, revision: list.revision, expiresAt: list.expires_at,
      items: expired ? [] : JSON.parse(list.items_json) as Json[] };
  }
}
