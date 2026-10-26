import { DAY, id, RuntimeFault, type Json, type Product, type Retrieval, type StoredProduct, type Workspace, type WorkspaceRow } from './model';

type WorkspaceSql = { id: string; version: number; state_json: string };
export interface PublicationRow {
  id: string; slug: string; revision: number; name: string; items_json: string;
  published_at: number; expires_at: number;
}

const providerPattern = /^[a-z][a-z0-9_.:-]{0,79}$/;

export class CoreStore<P extends StoredProduct = Product> {
  constructor(readonly db: D1Database) {}

  async createWorkspace(now: number): Promise<WorkspaceRow<P>> {
    const state: Workspace<P> = { products: {}, batches: [], draft: [], label: '', activeList: null };
    const key = id();
    await this.db.prepare('INSERT INTO runtime_workspaces(id,state_json,updated_at) VALUES (?,?,?)')
      .bind(key, JSON.stringify(state), now).run();
    return { id: key, version: 0, state };
  }
  async workspace(key: string): Promise<WorkspaceRow<P>> {
    const row = await this.db.prepare('SELECT id,version,state_json FROM runtime_workspaces WHERE id=?').bind(key).first<WorkspaceSql>();
    if (!row) throw new RuntimeFault('WORKSPACE_NOT_FOUND');
    return { id: row.id, version: row.version, state: JSON.parse(row.state_json) as Workspace<P> };
  }
  async saveWorkspace(row: WorkspaceRow<P>, now: number): Promise<void> {
    const result = await this.db.prepare('UPDATE runtime_workspaces SET state_json=?,version=version+1,updated_at=? WHERE id=? AND version=?')
      .bind(JSON.stringify(row.state), now, row.id, row.version).run();
    if (result.meta.changes !== 1) throw new RuntimeFault('CONFLICT');
    row.version++;
  }
  async cache(key: string, now: number): Promise<Retrieval<P> | null> {
    const row = await this.db.prepare('SELECT payload_json FROM runtime_cache WHERE key=? AND expires_at>?').bind(key, now).first<{ payload_json: string }>();
    return row ? JSON.parse(row.payload_json) as Retrieval<P> : null;
  }
  async saveCache(key: string, result: Retrieval<P>, expiresAt: number): Promise<void> {
    await this.db.prepare('INSERT INTO runtime_cache(key,payload_json,expires_at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET payload_json=excluded.payload_json,expires_at=excluded.expires_at')
      .bind(key, JSON.stringify(result), expiresAt).run();
  }
  async claim(key: string, token: string, now: number, ttl: number): Promise<'claimed' | 'busy' | 'ambiguous'> {
    const result = await this.db.prepare('INSERT INTO runtime_leases(key,token,expires_at) VALUES (?,?,?) ON CONFLICT(key) DO NOTHING')
      .bind(key, token, now + ttl).run();
    if (result.meta.changes === 1) return 'claimed';
    const row = await this.db.prepare('SELECT expires_at FROM runtime_leases WHERE key=?').bind(key).first<{ expires_at: number }>();
    // Never automatically re-dispatch an abandoned/ambiguous request by stealing its lease.
    return row && row.expires_at <= now ? 'ambiguous' : 'busy';
  }
  async release(key: string, token: string): Promise<void> {
    await this.db.prepare('DELETE FROM runtime_leases WHERE key=? AND token=?').bind(key, token).run();
  }
  async reserve(operation: string, now: number, dailyCap: number, monthlyCap: number, workspaceId: string | null = null,
    workspaceCap = 10, lifetimeCap = 250, provider = 'serpapi'): Promise<string> {
    if (typeof provider !== 'string' || !providerPattern.test(provider)) throw new RuntimeFault('INVALID_INPUT');
    const stamp = new Date(now).toISOString();
    const rid = id();
    // One SQLite write statement evaluates both limits and inserts one attempt atomically.
    const result = await this.db.prepare(`INSERT INTO runtime_provider_requests(id,provider,operation,created_at,day,month,state,workspace_id)
      SELECT ?,?,?,?,?,?,'reserved',?
      WHERE (SELECT count(*) FROM runtime_provider_requests WHERE day=?)<?
      AND (SELECT count(*) FROM runtime_provider_requests WHERE month=?)<?
      AND (? IS NULL OR (SELECT count(*) FROM runtime_provider_requests WHERE workspace_id=?)<?)
      AND (SELECT count(*) FROM runtime_provider_requests)<?`)
      .bind(rid, provider, operation, now, stamp.slice(0, 10), stamp.slice(0, 7), workspaceId,
        stamp.slice(0, 10), dailyCap, stamp.slice(0, 7), monthlyCap, workspaceId, workspaceId, workspaceCap, lifetimeCap).run();
    if (result.meta.changes !== 1) throw new RuntimeFault('QUOTA_EXCEEDED');
    return rid;
  }
  async settle(rid: string, state: 'completed' | 'possibly_consumed'): Promise<void> {
    await this.db.prepare('UPDATE runtime_provider_requests SET state=? WHERE id=?').bind(state, rid).run();
  }
  async snapshot(operation: string, parameters: Json, payload: Json, status: number, now: number, expiresAt: number): Promise<string> {
    const sid = id();
    await this.db.prepare('INSERT INTO runtime_snapshots(id,operation,parameters_json,payload_json,http_status,created_at,expires_at) VALUES (?,?,?,?,?,?,?)')
      .bind(sid, operation, JSON.stringify(parameters), JSON.stringify(payload), status, now, expiresAt).run();
    return sid;
  }
  async begin(workspace: string, operation: string, request: string, hash: string, now: number): Promise<Json | null> {
    const inserted = await this.db.prepare(`INSERT INTO runtime_operations(workspace_id,operation,request_id,input_hash,state,expires_at)
      VALUES (?,?,?,?,'running',?) ON CONFLICT(workspace_id,operation,request_id) DO NOTHING`)
      .bind(workspace, operation, request, hash, now + DAY).run();
    if (inserted.meta.changes === 1) return null;
    const old = await this.db.prepare('SELECT input_hash,state,result_json,expires_at FROM runtime_operations WHERE workspace_id=? AND operation=? AND request_id=?')
      .bind(workspace, operation, request).first<{ input_hash: string; state: string; result_json: string | null; expires_at: number }>();
    if (!old) throw new RuntimeFault('CONFLICT');
    if (old.input_hash !== hash) throw new RuntimeFault('IDEMPOTENCY_MISMATCH');
    if (old.state === 'running') throw new RuntimeFault('REQUEST_IN_PROGRESS');
    if (old.expires_at <= now || !old.result_json) throw new RuntimeFault('REQUEST_RESULT_EXPIRED');
    return JSON.parse(old.result_json) as Json;
  }
  async finish(workspace: string, operation: string, request: string, result: Json, expiresAt: number, failed = false): Promise<void> {
    await this.db.prepare('UPDATE runtime_operations SET state=?,result_json=?,expires_at=? WHERE workspace_id=? AND operation=? AND request_id=?')
      .bind(failed ? 'failed' : 'done', JSON.stringify(result), expiresAt, workspace, operation, request).run();
  }
  async publish(row: WorkspaceRow<P>, listId: string, slug: string, expectedRevision: number, name: string, items: Json, now: number, expiresAt: number): Promise<void> {
    const revisionId = id();
    const gate = 'EXISTS(SELECT 1 FROM runtime_workspaces WHERE id=? AND version=?)';
    const results = await this.db.batch([
      this.db.prepare(`INSERT INTO runtime_lists(id,workspace_id,slug) SELECT ?,?,? WHERE ${gate} ON CONFLICT(id) DO NOTHING`)
        .bind(listId, row.id, slug, row.id, row.version),
      this.db.prepare(`INSERT INTO runtime_revisions(id,list_id,name,items_json,published_at,expires_at)
        SELECT ?,?,?,?,?,? WHERE ${gate}
        AND EXISTS(SELECT 1 FROM runtime_lists WHERE id=? AND workspace_id=? AND revision=?)`)
        .bind(revisionId, listId, name, JSON.stringify(items), now, expiresAt, row.id, row.version, listId, row.id, expectedRevision),
      this.db.prepare(`UPDATE runtime_lists SET current_revision_id=?,revision=revision+1
        WHERE id=? AND revision=? AND EXISTS(SELECT 1 FROM runtime_revisions WHERE id=?)`)
        .bind(revisionId, listId, expectedRevision, revisionId),
      this.db.prepare(`UPDATE runtime_workspaces SET state_json=?,version=version+1,updated_at=?
        WHERE id=? AND version=? AND EXISTS(SELECT 1 FROM runtime_revisions WHERE id=?)`)
        .bind(JSON.stringify(row.state), now, row.id, row.version, revisionId),
    ]);
    if (results[1]?.meta.changes !== 1 || results[3]?.meta.changes !== 1) throw new RuntimeFault('CONFLICT');
    row.version++;
  }
  async list(idOrSlug: string): Promise<PublicationRow | null> {
    return this.db.prepare(`SELECT l.id,l.slug,l.revision,r.name,r.items_json,r.published_at,r.expires_at
      FROM runtime_lists l JOIN runtime_revisions r ON l.current_revision_id=r.id WHERE l.id=? OR l.slug=?`)
      .bind(idOrSlug, idOrSlug).first<PublicationRow>();
  }
  async sweep(now: number, pruneProduct?: (product: P, now: number) => P | null): Promise<void> {
    await this.db.batch([
      this.db.prepare('DELETE FROM runtime_cache WHERE expires_at<=?').bind(now),
      this.db.prepare('DELETE FROM runtime_snapshots WHERE expires_at<=?').bind(now),
      this.db.prepare("UPDATE runtime_revisions SET items_json='[]' WHERE expires_at<=?").bind(now),
      this.db.prepare('UPDATE runtime_operations SET result_json=NULL WHERE expires_at<=?').bind(now),
    ]);
    // Small bounded pages, not an unbounded scan buffered into one Worker response.
    let cursor = '';
    for (;;) {
      const page = await this.db.prepare('SELECT id,version,state_json FROM runtime_workspaces WHERE id>? ORDER BY id LIMIT 50').bind(cursor).all<WorkspaceSql>();
      if (!page.results.length) break;
      for (const sql of page.results) {
        const state = JSON.parse(sql.state_json) as Workspace<P>;
        const products: Record<string, P> = {};
        let changed = false, removed = false;
        for (const [ref, product] of Object.entries(state.products)) {
          if (product.expiresAt <= now) { changed = true; removed = true; continue; }
          const retained = pruneProduct ? pruneProduct(product, now) : product;
          if (retained === null) { changed = true; removed = true; continue; }
          if (retained !== product) changed = true;
          products[ref] = retained;
        }
        if (!changed) continue;
        state.products = products;
        if (removed) {
          state.draft = state.draft.filter(ref => products[ref]);
          state.batches = state.batches.map(batch => ({ ...batch, refs: batch.refs.filter(ref => products[ref]) }));
        }
        try { await this.saveWorkspace({ id: sql.id, version: sql.version, state }, now); }
        catch (error) { if (!(error instanceof RuntimeFault && error.code === 'CONFLICT')) throw error; }
      }
      cursor = page.results.at(-1)!.id;
    }
    // Provider reservations intentionally survive cleanup; ambiguity is never refunded.
    // Abandoned leases also survive: operator reconciliation must resolve uncertain dispatch.
  }
}
