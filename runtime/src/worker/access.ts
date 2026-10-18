import { DAY, fingerprint, id } from '../core/model';
import { CatalogCore } from '../core/service';
import { requestMeta } from '../contracts/common';
import type { ErrorCode } from '../contracts/tools';

export class WireFault extends Error { constructor(readonly code: ErrorCode) { super(code); } }
export interface AccessRow { workspace_id: string; session_hash: string | null; capability_hash: string; created_at: number; expires_at: number; }
export class Access {
 constructor(readonly core: CatalogCore, readonly secret: string, readonly caller = 'local', readonly trustedSession = false) {}
 async keyed(value: string): Promise<string> {
  if (this.secret.length < 32) throw new WireFault('internal_error');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(this.secret), {name:'HMAC',hash:'SHA-256'}, false, ['sign']);
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value)));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
 }
 async throttle(identity: string, limit = 60): Promise<void> {
  const now=this.core.clock(), bucket=Math.floor(now/60_000);
  for (const [key, cap] of [[`global:${bucket}`,300],[`client:${await this.keyed(identity)}:${bucket}`,limit]] as const) {
   const result=await this.core.store.db.prepare(`INSERT INTO runtime_admission(key,count,expires_at) VALUES (?,1,?)
    ON CONFLICT(key) DO UPDATE SET count=count+1 WHERE count<?`).bind(key,now+120_000,cap).run();
   if(result.meta.changes!==1) throw new WireFault('throttled');
  }
 }
 async resolve(metaValue: unknown, selector?: string, create = false, requestId = id()): Promise<{row: AccessRow; privateMeta?: Record<string,unknown>}> {
  const parsed=requestMeta.safeParse(metaValue ?? {});
  if(!parsed.success) throw new WireFault('invalid_input');
  const meta=parsed.data, now=this.core.clock(), db=this.core.store.db;
  const session=meta['openai/session'] ? await this.keyed(`chatgpt:${meta['openai/session']}`) : null;
  // Session and anonymous admissions must never share a replay namespace. A request
  // identifier is not proof of ownership of a session-backed workspace.
  const creationHash=await this.keyed(session ? `session-admission:${session}:${requestId}` : `admission:${this.caller}:${requestId}`);
  let row=selector ? await db.prepare('SELECT * FROM runtime_access WHERE workspace_id=?').bind(selector).first<AccessRow>() :
   session ? await db.prepare('SELECT * FROM runtime_access WHERE session_hash=?').bind(session).first<AccessRow>() : create ? await db.prepare('SELECT * FROM runtime_access WHERE creation_hash=? AND session_hash IS NULL').bind(creationHash).first<AccessRow>() : null;
  if(row && row.expires_at<=now) {
   if(selector || !create) throw new WireFault('workspace_expired');
   await db.prepare('UPDATE runtime_access SET session_hash=NULL WHERE workspace_id=? AND expires_at<=?').bind(row.workspace_id,now).run();row=null;
  }
  if(row) {
   if(this.trustedSession && !selector && !session && create) {
    const capability=await this.keyed(`capability:${row.workspace_id}:${requestId}`);
    return {row,privateMeta:{'aislemarker/access':{workspace_id:row.workspace_id,capability,expires_at:new Date(row.expires_at).toISOString()}}};
   }
   if(this.trustedSession && session && row.session_hash===session) return {row};
   const supplied=meta['aislemarker/workspace_capability'];
   if(!supplied) throw new WireFault('capability_required');
   const hash=await fingerprint(supplied);
   let diff=hash.length ^ row.capability_hash.length;
   for(let i=0;i<hash.length;i++)diff|=hash.charCodeAt(i)^row.capability_hash.charCodeAt(i);
   if(diff) throw new WireFault('capability_invalid');
   return {row};
  }
  if(selector) throw new WireFault('capability_invalid');
  if(!create) throw new WireFault('capability_required');
  const workspace=await this.core.createWorkspace();
  const capability=await this.keyed(`capability:${workspace.id}:${requestId}`);
  const fresh:AccessRow={workspace_id:workspace.id,session_hash:session,capability_hash:await fingerprint(capability),created_at:now,expires_at:now+DAY};
  await db.prepare(`INSERT INTO runtime_access(workspace_id,session_hash,creation_hash,capability_hash,created_at,expires_at) VALUES (?,?,?,?,?,?) ON CONFLICT DO NOTHING`)
   .bind(fresh.workspace_id,session,creationHash,fresh.capability_hash,now,fresh.expires_at).run();
  row=session ? await db.prepare('SELECT * FROM runtime_access WHERE session_hash=?').bind(session).first<AccessRow>() : await db.prepare('SELECT * FROM runtime_access WHERE creation_hash=? AND session_hash IS NULL').bind(creationHash).first<AccessRow>();
  if(!row)throw new WireFault('capability_invalid');
  // A duplicate bootstrap is not ownership proof. Only the request that inserted
  // the fresh workspace may receive its capability without already possessing it.
  if(!this.trustedSession && row.workspace_id!==fresh.workspace_id)throw new WireFault('capability_required');
  return {row:row!,...(!session || !this.trustedSession ? {privateMeta:{'aislemarker/access':{workspace_id:row!.workspace_id,capability:await this.keyed(`capability:${row!.workspace_id}:${requestId}`),expires_at:new Date(fresh.expires_at).toISOString()}}}: {})};
 }
 async rotate(row:AccessRow, requestId:string) {
  const capability=await this.keyed(`rotate:${row.workspace_id}:${requestId}`);
  await this.core.store.db.prepare('UPDATE runtime_access SET capability_hash=? WHERE workspace_id=?').bind(await fingerprint(capability),row.workspace_id).run();
  return {'aislemarker/access':{workspace_id:row.workspace_id,capability,expires_at:new Date(row.expires_at).toISOString()}};
 }
}
