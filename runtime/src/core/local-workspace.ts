import type { z } from 'zod';
import { approvedUrl } from '../providers/urls.ts';
import type { NormalizedObservation } from '../providers/observation.ts';
import type { MerchantDescriptor } from '../providers/types.ts';
import { ProviderRegistry } from '../providers/registry.ts';
import { contracts, query as querySchema, type ToolInput, type ToolOutput } from '../contracts/v4/operations.ts';
import { product, publication, text, workspace } from '../contracts/v4/common.ts';
import { errorMessages } from '../contracts/v4/tools.ts';
import { ProviderBroker } from './broker.ts';
import { ledgerAccounting } from './accounting.ts';
import type { StoredCatalogProduct } from './catalog.ts';
import { DAY, fingerprint, id, RuntimeFault, type CoreSettings, type Json, type Retrieval, type WorkspaceRow } from './model.ts';
import { CoreStore } from './store.ts';

type ErrorCode = keyof typeof errorMessages;
type SuccessOutput<N extends 'get_list_state' | 'edit_list' | 'publish_list'> = Extract<ToolOutput<N>, { status: 'success' }>;
type PublicProduct = z.infer<typeof product>;
type PublicPublication = z.infer<typeof publication>;
type LocalWindow = { createdAt: number; expiresAt: number; budgetOwnerScope?: string };
type CursorState = { workspaceId: string; version: number; phase: 'products' | 'batches' | 'publications'; lastKey: string };
type SavedQueryMatch = { query: z.infer<typeof querySchema>; matches: Array<{ product_ref: string; offer_refs: string[] }>; fingerprints: Record<string, string> };
type SavedBatch = { id: string; label: string; refs: string[]; createdAt: number; queryLabels?: string[]; expiresAt?: number; queryMatches?: SavedQueryMatch[] };
type AdmittedDestination = { sourceId: string; merchant: MerchantDescriptor };
type PrivateProduct = StoredCatalogProduct & { admittedDestinations?: Record<string, AdmittedDestination> };
type PublicLink = { offer_ref: string; merchant_id: string; label: string; url: string; affiliate: boolean; disclosure: string | null };
type SnapshotItem = { product: PublicProduct; links: PublicLink[] };
type SnapshotEnvelope = { version: 4; publication: PublicPublication; items: SnapshotItem[] };
type PublicEntity = { phase: CursorState['phase']; key: string; kind: 'product' | 'batch' | 'publication'; value: unknown };

const maxPageBytes = 450_000;
const maxSnapshotBytes = 1_000_000;
const replacementWarning = 'Expired source data was omitted from this list.' as const;
const localUsage = { attempted: 0, cacheHits: 0, replayed: false, confirmed: 0, possible: 0 };
const json = (value: unknown): Json => JSON.parse(JSON.stringify(value)) as Json;
const record = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).byteLength;
const compareKey = (left: string, right: string): number => left < right ? -1 : left > right ? 1 : 0;
const validData = (value: unknown): value is PublicProduct => product.safeParse(value).success;

class LocalWorkspaceFault extends Error {
  constructor(readonly code: ErrorCode) { super(code); }
}

function faultCode(error: unknown): ErrorCode {
  if (error instanceof LocalWorkspaceFault) return error.code;
  if (error instanceof RuntimeFault) {
    const mapping: Record<string, ErrorCode> = {
      INVALID_INPUT: 'invalid_input', WORKSPACE_NOT_FOUND: 'workspace_not_found', CONFLICT: 'conflict',
      IDEMPOTENCY_MISMATCH: 'idempotency_mismatch', REQUEST_IN_PROGRESS: 'request_in_progress',
      REQUEST_RESULT_EXPIRED: 'source_expired', PRODUCT_NOT_IN_WORKSPACE: 'unknown_reference',
      CATALOG_DATA_EXPIRED: 'source_expired', LIST_NOT_FOUND: 'unknown_reference',
    };
    return mapping[error.code] ?? 'internal_error';
  }
  return 'internal_error';
}

function fail(code: ErrorCode): never { throw new LocalWorkspaceFault(code); }

async function localResultHeader(db: D1Database, config: CoreSettings, ownerScope: string, now: number,
  requestId: string, dataMode: 'live' | 'fixture') {
  return { contract_version: '4.0.0' as const, request_id: requestId, data_mode: dataMode,
    accounting: await ledgerAccounting(db, config, ownerScope, localUsage, now, true), status: 'success' as const };
}

export interface PublicListResult {
  status: 'active' | 'expired'; label: string; publishedAt: string; expiresAt: string; items: SnapshotItem[];
}

/** Local workspace operations over saved facts only. This class never invokes provider search or transport. */
export class LocalWorkspaceOperations {
  readonly #broker: ProviderBroker;
  constructor(readonly store: CoreStore<StoredCatalogProduct>, readonly registry: ProviderRegistry,
    readonly config: CoreSettings, readonly clock: () => number = Date.now) {
    this.#broker = new ProviderBroker(store, config, clock, async () => {
      throw new Error('Local workspace operations do not dispatch provider requests');
    }, registry.registrations.flatMap(value => [...value.secrets]));
  }

  private window(value: LocalWindow): void {
    const now = this.clock();
    if (!value || !Number.isSafeInteger(value.createdAt) || !Number.isSafeInteger(value.expiresAt) ||
      value.createdAt > now || value.expiresAt <= value.createdAt || value.expiresAt > value.createdAt + DAY) fail('invalid_input');
    if (now >= value.expiresAt) fail('workspace_expired');
  }

  private selector(workspaceId: string, input: { workspace_id?: string }): void {
    if (input.workspace_id !== undefined && input.workspace_id !== workspaceId) fail('invalid_input');
  }

  private ownerScope(workspaceId: string, window: LocalWindow): string {
    return window.budgetOwnerScope ?? workspaceId;
  }

  private rejectSecretInput(input: unknown): void {
    const encoded = JSON.stringify(input);
    if (this.#broker.clean(encoded) !== encoded) fail('invalid_input');
  }

  private liveProducts(row: WorkspaceRow<StoredCatalogProduct>, now: number): Map<string, PrivateProduct> {
    const live = new Map<string, PrivateProduct>();
    for (const [ref, value] of Object.entries(row.state.products)) {
      if (value.expiresAt <= now || !validData(value.data) || value.data.product_ref !== ref ||
        Date.parse(value.data.expires_at) <= now) continue;
      live.set(ref, value as PrivateProduct);
    }
    return live;
  }

  private workspaceView(workspaceId: string, row: WorkspaceRow<StoredCatalogProduct>, window: LocalWindow,
    live: Map<string, PrivateProduct>) {
    const draft = row.state.draft.filter(ref => live.has(ref));
    if (draft.length > 100) fail('response_too_large');
    const label = typeof row.state.label === 'string' && text(120).safeParse(row.state.label).success
      ? row.state.label || null : null;
    const batches = row.state.batches as SavedBatch[];
    const latest = [...batches].sort((a, b) => b.createdAt - a.createdAt || compareKey(b.id, a.id))[0];
    const imported = (row.state as unknown as {legacyImport?:{dropped?:unknown[]}}).legacyImport;
    return workspace.parse({
      workspace_id: workspaceId, created_at: new Date(window.createdAt).toISOString(),
      expires_at: new Date(window.expiresAt).toISOString(), draft_version: row.version,
      draft_product_refs: draft, label, latest_search_batch_id: latest?.id ?? null,
      active_list_id: row.state.activeList, replacement_warning: draft.length < row.state.draft.length ? replacementWarning : Array.isArray(imported?.dropped) && imported.dropped.length ? 'Some saved products could not be imported with verified source facts. Run a new search to replace omitted items.' : null,
    });
  }

  private batchDeadline(batch: SavedBatch, live: Map<string, PrivateProduct>, window: LocalWindow): number {
    const deadlines = [window.expiresAt, Number.isFinite(batch.expiresAt) ? batch.expiresAt! : Number.POSITIVE_INFINITY,
      ...batch.refs.map(ref => live.get(ref)?.expiresAt ?? Number.POSITIVE_INFINITY)];
    if (!Number.isSafeInteger(batch.createdAt) || batch.createdAt < window.createdAt || batch.createdAt >= window.expiresAt) return 0;
    return Math.min(...deadlines);
  }

  private async batchView(batch: SavedBatch, live: Map<string, PrivateProduct>, window: LocalWindow, now: number) {
    const expiresAt = this.batchDeadline(batch, live, window);
    if (expiresAt <= now) return null;
    const refs = batch.refs.filter(ref => live.has(ref));
    if (refs.length > 100) fail('response_too_large');
    const labels = (batch.queryLabels ?? [batch.label]).filter(value => text(160).safeParse(value).success).slice(0, 5);
    const queryMatches: Array<{ query: z.infer<typeof querySchema>; matches: Array<{ product_ref: string; offer_refs: string[] }>; evidence_current: boolean }> = [];
    for (const saved of batch.queryMatches ?? []) {
      const parsedQuery = querySchema.safeParse(saved.query);
      if (!parsedQuery.success || !Array.isArray(saved.matches)) continue;
      let current = expiresAt > now;
      const matches: Array<{ product_ref: string; offer_refs: string[] }> = [];
      for (const match of saved.matches) {
        const currentProduct = live.get(match.product_ref);
        if (!currentProduct) current = false;
        for (const offerRef of match.offer_refs) {
          const offer = currentProduct?.data.offers.find(value => value.offer_ref === offerRef);
          if (!offer) { current = false; continue; }
          const savedHash = saved.fingerprints?.[JSON.stringify([match.product_ref, offerRef])];
          if (!savedHash || savedHash !== await fingerprint(offer)) current = false;
        }
        // Query matches are historical evidence. Keep their original refs when current offers disappear.
        matches.push({ product_ref: match.product_ref, offer_refs: [...match.offer_refs] });
      }
      queryMatches.push({ query: parsedQuery.data, matches, evidence_current: current });
    }
    return {
      search_batch_id: batch.id, query_labels: labels.length ? labels : ['Saved search'],
      product_refs: refs, expires_at: new Date(expiresAt).toISOString(), query_matches: queryMatches,
    };
  }

  private async cursor(token: string): Promise<CursorState> {
    const cached = await this.store.cache(`v4:local:cursor:${token}`, this.clock());
    if (!cached?.sourceRequestId) fail('unknown_reference');
    try {
      const decoded = JSON.parse(cached.sourceRequestId) as CursorState;
      if (!decoded || !['products', 'batches', 'publications'].includes(decoded.phase) ||
        typeof decoded.workspaceId !== 'string' || typeof decoded.lastKey !== 'string' || !Number.isSafeInteger(decoded.version)) fail('unknown_reference');
      return decoded;
    } catch (error) {
      if (error instanceof LocalWorkspaceFault) throw error;
      return fail('unknown_reference');
    }
  }

  private async saveCursor(state: CursorState, window: LocalWindow): Promise<string> {
    const now = this.clock();
    const token = id();
    const payload = { products: [], sourceRequestId: JSON.stringify(state) } as unknown as Retrieval<StoredCatalogProduct>;
    await this.store.saveCache(`v4:local:cursor:${token}`, payload, Math.min(window.expiresAt, now + DAY));
    return token;
  }

  async read(workspaceId: string, inputValue: ToolInput<'get_list_state'>, windowValue: LocalWindow): Promise<SuccessOutput<'get_list_state'>> {
    const now = this.clock();
    try {
      const parsed = contracts.get_list_state.input.safeParse(inputValue);
      if (!parsed.success) fail('invalid_input');
      const input = parsed.data;
      this.selector(workspaceId, input);
      this.window(windowValue);
      const row = await this.store.workspace(workspaceId);
      const start: CursorState = input.cursor ? await this.cursor(input.cursor) : {
        workspaceId, version: row.version, phase: 'products', lastKey: '',
      };
      if (start.workspaceId !== workspaceId) fail('unknown_reference');
      if (start.version !== row.version) fail('conflict');

      const live = this.liveProducts(row, now);
      const phaseOrder: CursorState['phase'][] = ['products', 'batches', 'publications'];
      const phaseIndex = phaseOrder.indexOf(start.phase);
      const after = (phase: CursorState['phase'], key: string) => phaseOrder.indexOf(phase) > phaseIndex ||
        phase === start.phase && key > start.lastKey;
      const entities: PublicEntity[] = [];
      if (phaseIndex <= 0) for (const [key, value] of [...live.entries()].sort(([a], [b]) => compareKey(a, b))) {
        if (after('products', key)) entities.push({ phase: 'products', key, kind: 'product', value: value.data });
      }
      if (phaseIndex <= 1) {
        const batches = [...(row.state.batches as SavedBatch[])].sort((a, b) => compareKey(a.id, b.id));
        for (const batch of batches) {
          if (!after('batches', batch.id)) continue;
          const value = await this.batchView(batch, live, windowValue, now);
          if (value !== null) entities.push({ phase: 'batches', key: batch.id, kind: 'batch', value });
        }
      }
      const pubAfter = start.phase === 'publications' ? start.lastKey : '';
      const pubRows = await this.store.db.prepare(`SELECT l.id FROM runtime_lists l
        JOIN runtime_revisions r ON l.current_revision_id=r.id
        WHERE l.workspace_id=? AND r.expires_at>? AND l.id COLLATE BINARY > ?
        ORDER BY l.id COLLATE BINARY LIMIT ?`).bind(workspaceId, now, pubAfter, input.page_size + 1)
        .all<{ id: string }>();
      for (const listed of pubRows.results) {
        if (!after('publications', listed.id)) continue;
        const saved = await this.store.list(listed.id);
        if (!saved || saved.expires_at <= now) continue;
        const envelope = this.parseEnvelope(saved.items_json);
        entities.push({ phase: 'publications', key: saved.id, kind: 'publication', value: envelope.publication });
      }
      entities.sort((a, b) => phaseOrder.indexOf(a.phase) - phaseOrder.indexOf(b.phase) || compareKey(a.key, b.key));

      const selected: PublicEntity[] = [];
      let selectedBytes = 0;
      for (const entity of entities.slice(0, input.page_size + 1)) {
        if (selected.length >= input.page_size) break;
        const entityBytes = bytes(entity.value);
        if (selectedBytes + entityBytes > maxPageBytes) {
          if (selected.length === 0) fail('response_too_large');
          break;
        }
        selected.push(entity);
        selectedBytes += entityBytes;
      }
      if (selected.length === 0 && entities.length > 0) fail('response_too_large');
      const latest = await this.store.workspace(workspaceId);
      if (latest.version !== row.version) fail('conflict');
      this.window(windowValue);
      const finalNow = this.clock();
      const finalLive = this.liveProducts(row, finalNow);
      for (const entity of selected) {
        if (entity.kind === 'product' && !finalLive.has(entity.key)) fail('source_expired');
        if (entity.kind === 'batch' && Date.parse((entity.value as { expires_at: string }).expires_at) <= finalNow) fail('source_expired');
        if (entity.kind === 'publication' && Date.parse((entity.value as PublicPublication).expires_at) <= finalNow) fail('source_expired');
      }
      const header = await localResultHeader(this.store.db, this.config, this.ownerScope(workspaceId, windowValue), finalNow,
        id(), this.config.liveRequests ? 'live' : 'fixture');
      this.window(windowValue);
      const outputNow = this.clock();
      const outputLive = this.liveProducts(row, outputNow);
      for (const entity of selected) {
        if (entity.kind === 'product' && !outputLive.has(entity.key)) fail('source_expired');
        if (entity.kind === 'batch' && Date.parse((entity.value as { expires_at: string }).expires_at) <= outputNow) fail('source_expired');
        if (entity.kind === 'publication' && Date.parse((entity.value as PublicPublication).expires_at) <= outputNow) fail('source_expired');
      }
      const resultBase = () => ({
        ...header,
        workspace: this.workspaceView(workspaceId, row, windowValue, outputLive),
        products: selected.filter(entity => entity.kind === 'product').map(entity => entity.value),
        search_batches: selected.filter(entity => entity.kind === 'batch').map(entity => entity.value),
        publications: selected.filter(entity => entity.kind === 'publication').map(entity => entity.value),
        next_cursor: null as string | null,
      });
      let output = resultBase();
      while (bytes(output) > maxPageBytes && selected.length > 0) {
        selected.pop();
        if (selected.length === 0) fail('response_too_large');
        output = resultBase();
      }
      const overflow = selected.length < entities.length;
      if (overflow && selected.length > 0) {
        const last = selected.at(-1)!;
        output.next_cursor = await this.saveCursor({ workspaceId, version: row.version, phase: last.phase, lastKey: last.key }, windowValue);
      }
      return contracts.get_list_state.output.parse(output) as SuccessOutput<'get_list_state'>;
    } catch (error) { throw error instanceof LocalWorkspaceFault ? error : new LocalWorkspaceFault(faultCode(error)); }
  }

  private async beginOperation<T extends ToolOutput<'edit_list'> | ToolOutput<'publish_list'>>(
    workspaceId: string, operation: 'v4:edit' | 'v4:publish', requestId: string, input: unknown,
    window: LocalWindow, run: (row: WorkspaceRow<StoredCatalogProduct>, markCommitted: () => void) => Promise<T>,
  ): Promise<T> {
    const now = this.clock();
    this.window(window);
    let row: WorkspaceRow<StoredCatalogProduct>;
    try { row = await this.store.workspace(workspaceId); }
    catch (error) { throw new LocalWorkspaceFault(faultCode(error)); }
    const hash = await fingerprint(input);
    let previous: Json | null;
    try { previous = await this.store.begin(workspaceId, operation, requestId, hash, now); }
    catch (error) { throw new LocalWorkspaceFault(faultCode(error)); }
    if (previous !== null) {
      const saved = record(previous);
      if (saved && typeof saved.fault === 'string' && saved.fault in errorMessages) fail(saved.fault as ErrorCode);
      if (saved && 'accounting' in saved) {
        saved.accounting = await ledgerAccounting(this.store.db, this.config, this.ownerScope(workspaceId, window), localUsage, this.clock(), true);
      }
      return previous as unknown as T;
    }
    let committed = false;
    try {
      const result = await run(row, () => { committed = true; });
      this.window(window);
      const publicationExpiry = operation === 'v4:publish'
        ? Date.parse((result as ToolOutput<'publish_list'> & { status: 'success' }).publication.expires_at)
        : Number.POSITIVE_INFINITY;
      if (this.clock() >= publicationExpiry) fail('source_expired');
      await this.store.finish(workspaceId, operation, requestId, json(result),
        Math.min(window.expiresAt, now + DAY, publicationExpiry));
      return result;
    } catch (error) {
      const code = committed ? 'outcome_unknown' : faultCode(error);
      try {
        await this.store.finish(workspaceId, operation, requestId, { fault: code }, Math.min(window.expiresAt, now + DAY), true);
      } catch { /* A running record blocks duplicate writes until operator reconciliation. */ }
      throw new LocalWorkspaceFault(code);
    }
  }

  async edit(workspaceId: string, inputValue: ToolInput<'edit_list'>, window: LocalWindow): Promise<SuccessOutput<'edit_list'>> {
    try {
      const parsed = contracts.edit_list.input.safeParse(inputValue);
      if (!parsed.success) fail('invalid_input');
      const input = parsed.data;
      this.selector(workspaceId, input);
      this.rejectSecretInput(input);
      return await this.beginOperation(workspaceId, 'v4:edit', input.client_request_id, input, window, async (row, committed) => {
        if (row.version !== input.expected_draft_version) fail('conflict');
        const live = this.liveProducts(row, this.clock());
        for (const ref of input.product_refs) {
          const stored = row.state.products[ref];
          if (!stored) fail('unknown_reference');
          if (!live.has(ref)) fail('source_expired');
        }
        row.state.draft = [...input.product_refs];
        if (input.label !== undefined) row.state.label = input.label ?? '';
        await this.store.saveWorkspace(row, this.clock());
        committed();
        this.window(window);
        const now = this.clock();
        const header = await localResultHeader(this.store.db, this.config, this.ownerScope(workspaceId, window), now,
          input.client_request_id, this.config.liveRequests ? 'live' : 'fixture');
        this.window(window);
        const output = { ...header, workspace: this.workspaceView(workspaceId, row, window, this.liveProducts(row, this.clock())) };
        return contracts.edit_list.output.parse(output) as SuccessOutput<'edit_list'>;
      });
    } catch (error) { throw error instanceof LocalWorkspaceFault ? error : new LocalWorkspaceFault(faultCode(error)); }
  }

  private resolveSelection(row: WorkspaceRow<StoredCatalogProduct>, input: ToolInput<'publish_list'>, now: number,
    window: LocalWindow): { refs: string[]; batchDeadline: number } {
    let requested: string[];
    let batchDeadline = window.expiresAt;
    if (input.selection.kind === 'draft') requested = [...row.state.draft];
    else if (input.selection.kind === 'products') requested = [...input.selection.product_refs];
    else {
      requested = [];
      const selected = input.selection.search_batch_ids;
      const saved = row.state.batches as SavedBatch[];
      for (const batchId of selected) {
        const batch = saved.find(value => value.id === batchId);
        if (!batch) fail('unknown_reference');
        const live = this.liveProducts(row, now);
        const deadline = this.batchDeadline(batch, live, window);
        if (deadline <= now) fail('source_expired');
        batchDeadline = Math.min(batchDeadline, deadline);
        requested.push(...batch.refs);
      }
    }
    const refs = [...new Set(requested)];
    if (refs.length === 0) fail('empty_selection');
    if (refs.length > 100) fail('response_too_large');
    const live = this.liveProducts(row, now);
    for (const ref of refs) {
      if (!row.state.products[ref]) fail('unknown_reference');
      if (!live.has(ref)) fail('source_expired');
    }
    return { refs, batchDeadline };
  }

  private async destination(productValue: StoredCatalogProduct, offer: PublicProduct['offers'][number], secrets: string[], affiliateRequired: boolean) {
    const stored = productValue as PrivateProduct;
    const observation = stored.observations.find(value => value.sourceId === offer.source.source_id &&
      value.merchantId === offer.merchant_id && value.nativeId === offer.native_id &&
      value.retrievedAt === Date.parse(offer.source.retrieved_at));
    if (!observation) fail('source_expired');
    const admitted = stored.admittedDestinations?.[offer.offer_ref];
    const registration = this.registry.get(offer.source.source_id);
    const merchant = admitted?.sourceId === offer.source.source_id ? admitted.merchant :
      registration?.adapter.descriptor.merchants.find(value => value.id === offer.merchant_id);
    if (!merchant || merchant.id !== offer.merchant_id) fail('affiliate_not_configured');
    let value: unknown = { url: observation.destination, affiliate: false, disclosure: null };
    if (registration?.adapter.buildDestination) {
      try { value = registration.adapter.buildDestination(json(merchant) as unknown as MerchantDescriptor,
        json(observation) as unknown as NormalizedObservation); }
      catch { fail('internal_error'); }
    }
    const candidate = record(value);
    if (!candidate || Object.keys(candidate).some(key => !['url', 'affiliate', 'disclosure'].includes(key)) ||
      typeof candidate.url !== 'string' || typeof candidate.affiliate !== 'boolean' ||
      candidate.disclosure !== null && (typeof candidate.disclosure !== 'string' || !text(500).safeParse(candidate.disclosure).success)) {
      fail('internal_error');
    }
    const approved = approvedUrl(candidate.url, merchant.destinationPolicy);
    if (!approved) fail('internal_error');
    const clean = new ProviderBroker(this.store, this.config, this.clock, async () => {
      throw new Error('Local publisher does not dispatch');
    }, secrets).clean(approved);
    if (clean !== approved) fail('internal_error');
    if ((merchant.affiliateRequired || affiliateRequired) && (!candidate.affiliate || !candidate.disclosure)) {
      fail('affiliate_not_configured');
    }
    const publicLink = { offer_ref: offer.offer_ref, merchant_id: merchant.id, label: merchant.label,
      url: approved, affiliate: candidate.affiliate, disclosure: candidate.disclosure as string | null } satisfies PublicLink;
    const cleanPublicLink = new ProviderBroker(this.store, this.config, this.clock, async () => {
      throw new Error('Local publisher does not dispatch');
    }, secrets).clean(publicLink);
    if (JSON.stringify(cleanPublicLink) !== JSON.stringify(publicLink)) fail('internal_error');
    return publicLink;
  }

  private parseEnvelope(value: string): SnapshotEnvelope {
    try {
      const envelope = JSON.parse(value) as SnapshotEnvelope;
      if (envelope.version !== 4 || !publication.safeParse(envelope.publication).success ||
        !Array.isArray(envelope.items) || envelope.items.some(item => !validData(item?.product) || !Array.isArray(item.links))) {
        fail('internal_error');
      }
      return envelope;
    } catch (error) {
      if (error instanceof LocalWorkspaceFault) throw error;
      return fail('internal_error');
    }
  }

  async publish(workspaceId: string, inputValue: ToolInput<'publish_list'>, window: LocalWindow): Promise<SuccessOutput<'publish_list'>> {
    try {
      const parsed = contracts.publish_list.input.safeParse(inputValue);
      if (!parsed.success) fail('invalid_input');
      const input = parsed.data;
      this.selector(workspaceId, input);
      this.rejectSecretInput(input);
      return await this.beginOperation(workspaceId, 'v4:publish', input.client_request_id, input, window,
        async (row, committed) => {
          if (row.version !== input.expected_draft_version) fail('conflict');
          const now = this.clock();
          const selected = this.resolveSelection(row, input, now, window);
          const live = this.liveProducts(row, now);
          const products = selected.refs.map(ref => live.get(ref)!.data);
          const sourceDeadline = Math.min(window.expiresAt, selected.batchDeadline,
            ...selected.refs.map(ref => live.get(ref)!.expiresAt), ...products.flatMap(value => [
              Date.parse(value.expires_at), ...value.offers.map(offer => Date.parse(offer.source.expires_at)),
            ]));
          const expiresAt = Math.min(sourceDeadline, now + DAY);
          if (expiresAt <= now) fail('source_expired');
          const label = input.label ?? (text(120).safeParse(row.state.label).success ? row.state.label : 'Shopping list');
          const secrets = this.registry.registrations.flatMap(value => [...value.secrets]);
          const snapshots: SnapshotItem[] = [];
          for (const productValue of products) {
            const stored = live.get(productValue.product_ref)!;
            const links: PublicLink[] = [];
            for (const offer of productValue.offers) {
              if (Date.parse(offer.source.expires_at) <= now) fail('source_expired');
              links.push(await this.destination(stored, offer, secrets, input.affiliate_mode === 'required'));
            }
            snapshots.push({ product: productValue, links });
          }
          const allLinks = snapshots.flatMap(value => value.links);
          const affiliateCount = allLinks.filter(value => value.affiliate).length;
          const affiliateStatus = affiliateCount === 0 ? 'unmonetized' : affiliateCount === allLinks.length ? 'configured' : 'partial';
          const slugBytes = crypto.getRandomValues(new Uint8Array(16));
          const slug = Array.from(slugBytes, value => value.toString(16).padStart(2, '0')).join('');
          const listId = id();
          const publicationValue = publication.parse({
            list_id: listId, revision: 1, results_url: `https://aislemarker.xyz/list/${slug}`, label,
            item_count: products.length, published_at: new Date(now).toISOString(),
            source_expires_at: new Date(sourceDeadline).toISOString(), expires_at: new Date(expiresAt).toISOString(),
            replaced_existing: false, affiliate_status: affiliateStatus,
            preview: products.slice(0, 12).map(value => ({ product_ref: value.product_ref, title: value.title, thumbnail: value.thumbnail })),
            preview_truncated: products.length > 12,
          });
          const envelope: SnapshotEnvelope = { version: 4, publication: publicationValue, items: snapshots };
          if (bytes(envelope) > maxSnapshotBytes) fail('response_too_large');
          this.window(window);
          const commitNow = this.clock();
          if (commitNow >= sourceDeadline || selected.refs.some(ref => !this.liveProducts(row, commitNow).has(ref)) ||
            (input.selection.kind === 'batches' && input.selection.search_batch_ids.some(batchId => {
              const batch = (row.state.batches as SavedBatch[]).find(value => value.id === batchId);
              return !batch || this.batchDeadline(batch, this.liveProducts(row, commitNow), window) <= commitNow;
            }))) fail('source_expired');
          row.state.activeList = listId;
          row.state.label = label;
          await this.store.publish(row, listId, slug, 0, label, json(envelope), now, expiresAt);
          committed();
          const header = await localResultHeader(this.store.db, this.config, this.ownerScope(workspaceId, window), this.clock(),
            input.client_request_id, this.config.liveRequests ? 'live' : 'fixture');
          this.window(window);
          if (this.clock() >= expiresAt) fail('source_expired');
          const output = { ...header,
            workspace: this.workspaceView(workspaceId, row, window, this.liveProducts(row, this.clock())),
            publication: publicationValue };
          return contracts.publish_list.output.parse(output) as SuccessOutput<'publish_list'>;
        });
    } catch (error) { throw error instanceof LocalWorkspaceFault ? error : new LocalWorkspaceFault(faultCode(error)); }
  }

  async publicList(idOrSlug: string): Promise<PublicListResult> {
    let row;
    try { row = await this.store.list(idOrSlug); }
    catch { return fail('internal_error'); }
    if (!row) return fail('unknown_reference');
    const now = this.clock();
    if (row.expires_at <= now) return { status: 'expired', label: row.name,
      publishedAt: new Date(row.published_at).toISOString(), expiresAt: new Date(row.expires_at).toISOString(), items: [] };
    const envelope = this.parseEnvelope(row.items_json);
    const finalNow = this.clock();
    if (row.expires_at <= finalNow || Date.parse(envelope.publication.expires_at) <= finalNow ||
      envelope.publication.list_id !== row.id || envelope.items.some(item => Date.parse(item.product.expires_at) <= finalNow ||
        item.product.offers.some(offer => Date.parse(offer.source.expires_at) <= finalNow))) {
      return { status: 'expired', label: row.name, publishedAt: new Date(row.published_at).toISOString(),
        expiresAt: new Date(row.expires_at).toISOString(), items: [] };
    }
    return { status: 'active', label: row.name, publishedAt: new Date(row.published_at).toISOString(),
      expiresAt: new Date(row.expires_at).toISOString(), items: envelope.items };
  }
}
