import { DAY, fingerprint, id } from '../core/model';
import { requestMeta } from '../contracts/common';
import type { ErrorCode } from '../contracts/tools';

export class WireFault extends Error { constructor(readonly code: ErrorCode) { super(code); } }
export interface AccessCore { clock:()=>number; store:{db:D1Database}; createWorkspace:()=>Promise<{id:string;createdAt?:number;expiresAt?:number}>; }
export type V4AccessScope = {namespace:'v4';role:'oauth';principal:string}|{namespace:'v4';role:'anonymous'};
export interface AccessRow { creation_hash?:string|null; workspace_id: string; session_hash: string | null; capability_hash: string; created_at: number; expires_at: number; }
export class Access {
 constructor(readonly core: AccessCore, readonly secret: string, readonly caller = 'local', readonly trustedSession = false, readonly scope?:V4AccessScope) {}
 private async ownerPrefix():Promise<string> {
  if(!this.scope)return '';
  if(this.scope.namespace!=='v4'||!['oauth','anonymous'].includes(this.scope.role)||
   this.scope.role==='oauth'&&(!this.scope.principal||this.scope.principal.length>256))throw new WireFault('internal_error');
  return `v4:${await this.keyed(JSON.stringify(['owner',this.scope.role,this.scope.role==='oauth'?this.scope.principal:'anonymous']))}:`;
 }
 private checkScope(row:AccessRow,prefix:string):void {
  if(this.scope ? !row.creation_hash?.startsWith(prefix) : row.creation_hash?.startsWith('v4:'))throw new WireFault('capability_invalid');
 }
 private checkV4Expiry(row:AccessRow):void {
  if(this.scope&&row.expires_at<=this.core.clock())throw new WireFault('workspace_expired');
 }
 private capability(workspace:string,request:string,prefix:string,rotate=false):Promise<string> {
  return this.keyed(this.scope?JSON.stringify([prefix,rotate?'rotate':'capability',workspace,request]):`${rotate?'rotate':'capability'}:${workspace}:${request}`);
 }
 private async verifyCapability(row:AccessRow,value:string):Promise<void> {
  const hash=await fingerprint(value);let diff=hash.length^row.capability_hash.length;
  for(let i=0;i<hash.length;i++)diff|=hash.charCodeAt(i)^row.capability_hash.charCodeAt(i);
  if(diff)throw new WireFault('capability_invalid');
 }
 private privateMeta(row:AccessRow,capability:string) {
  return {'aislemarker/access':{workspace_id:row.workspace_id,capability,expires_at:new Date(row.expires_at).toISOString()}};
 }
 private async authorizeV4(row:AccessRow,meta:ReturnType<typeof requestMeta.parse>,session:string|null,selector:string|undefined,create:boolean,request:string,prefix:string) {
  this.checkScope(row,prefix);
  if(this.trustedSession&&session&&row.session_hash===session)return {};
  const supplied=meta['aislemarker/workspace_capability'];
  if(supplied){await this.verifyCapability(row,supplied);return {privateMeta:this.privateMeta(row,supplied)};}
  if(this.trustedSession&&!selector&&!session&&create){
   const capability=await this.capability(row.workspace_id,request,prefix);
   if(await fingerprint(capability)!==row.capability_hash)throw new WireFault('capability_required');
   return {privateMeta:this.privateMeta(row,capability)};
  }
  throw new WireFault('capability_required');
 }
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
  const prefix=await this.ownerPrefix();
  const session=meta['openai/session'] ? await this.keyed(this.scope?JSON.stringify([prefix,'chatgpt',meta['openai/session']]):`chatgpt:${meta['openai/session']}`) : null;
  // Session and anonymous admissions must never share a replay namespace. A request
  // identifier is not proof of ownership of a session-backed workspace.
  const creationHash=this.scope?prefix+await this.keyed(JSON.stringify([prefix,session?'session-admission':'admission',session,this.scope.role==='anonymous'?this.caller:null,requestId])):
   await this.keyed(session ? `session-admission:${session}:${requestId}` : `admission:${this.caller}:${requestId}`);
  let row=selector ? await db.prepare('SELECT * FROM runtime_access WHERE workspace_id=?').bind(selector).first<AccessRow>() :
   session ? await db.prepare('SELECT * FROM runtime_access WHERE session_hash=?').bind(session).first<AccessRow>() : create ? await db.prepare('SELECT * FROM runtime_access WHERE creation_hash=? AND session_hash IS NULL').bind(creationHash).first<AccessRow>() : null;
  if(row)this.checkScope(row,prefix);
  if(row&&this.scope){
   const authorization=await this.authorizeV4(row,meta,session,selector,create,requestId,prefix);
   if(row.expires_at>now){this.checkV4Expiry(row);return {row,...authorization};}
   if(selector||!create||row.creation_hash===creationHash)throw new WireFault('workspace_expired');
   await db.prepare('UPDATE runtime_access SET session_hash=NULL WHERE workspace_id=? AND expires_at<=?').bind(row.workspace_id,now).run();row=null;
  }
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
  const capability=await this.capability(workspace.id,requestId,prefix);
  const createdAt=this.scope&&workspace.createdAt!==undefined?workspace.createdAt:now;
  const expiresAt=this.scope&&workspace.expiresAt!==undefined?workspace.expiresAt:now+DAY;
  if(this.scope&&((workspace.createdAt===undefined)!==(workspace.expiresAt===undefined)||
   !Number.isSafeInteger(createdAt)||!Number.isSafeInteger(expiresAt)||createdAt>now||expiresAt<=createdAt||expiresAt>createdAt+DAY||expiresAt<=now)){
   await db.prepare('DELETE FROM runtime_workspaces WHERE id=? AND NOT EXISTS(SELECT 1 FROM runtime_access WHERE workspace_id=?)').bind(workspace.id,workspace.id).run();
   throw new WireFault(expiresAt<=now?'workspace_expired':'internal_error');
  }
  const fresh:AccessRow={creation_hash:creationHash,workspace_id:workspace.id,session_hash:session,capability_hash:await fingerprint(capability),created_at:createdAt,expires_at:expiresAt};
  await db.prepare(`INSERT INTO runtime_access(workspace_id,session_hash,creation_hash,capability_hash,created_at,expires_at) VALUES (?,?,?,?,?,?) ON CONFLICT DO NOTHING`)
   .bind(fresh.workspace_id,session,creationHash,fresh.capability_hash,fresh.created_at,fresh.expires_at).run();
  row=session ? await db.prepare('SELECT * FROM runtime_access WHERE session_hash=?').bind(session).first<AccessRow>() : await db.prepare('SELECT * FROM runtime_access WHERE creation_hash=? AND session_hash IS NULL').bind(creationHash).first<AccessRow>();
  if(!row)throw new WireFault('capability_invalid');
  if(this.scope){
   this.checkScope(row,prefix);
   if(row.workspace_id!==fresh.workspace_id)await db.prepare('DELETE FROM runtime_workspaces WHERE id=? AND NOT EXISTS(SELECT 1 FROM runtime_access WHERE workspace_id=?)').bind(fresh.workspace_id,fresh.workspace_id).run();
   if(row.expires_at<=now)throw new WireFault('workspace_expired');
   this.checkV4Expiry(row);
   if(!this.trustedSession&&row.workspace_id!==fresh.workspace_id)throw new WireFault('capability_required');
   if(row.workspace_id===fresh.workspace_id){this.checkV4Expiry(row);return {row,...(!(this.trustedSession&&session)?{privateMeta:this.privateMeta(row,capability)}:{})};}
   const authorization=await this.authorizeV4(row,meta,session,selector,create,requestId,prefix);
   this.checkV4Expiry(row);
   return {row,...authorization};
  }
  // A duplicate bootstrap is not ownership proof. Only the request that inserted
  // the fresh workspace may receive its capability without already possessing it.
  if(!this.trustedSession && row.workspace_id!==fresh.workspace_id)throw new WireFault('capability_required');
  return {row:row!,...(!session || !this.trustedSession ? {privateMeta:{'aislemarker/access':{workspace_id:row!.workspace_id,capability:await this.keyed(`capability:${row!.workspace_id}:${requestId}`),expires_at:new Date(fresh.expires_at).toISOString()}}}: {})};
 }
 async replayRotation(row:AccessRow,requestId:string) {
  if(!this.scope)throw new WireFault('internal_error');
  const prefix=await this.ownerPrefix(),actual=await this.core.store.db.prepare('SELECT * FROM runtime_access WHERE workspace_id=?').bind(row.workspace_id).first<AccessRow>();
  if(!actual)throw new WireFault('capability_invalid');this.checkScope(actual,prefix);
  const capability=await this.capability(actual.workspace_id,requestId,prefix,true);
  await this.verifyCapability(actual,capability);
  if(actual.expires_at<=this.core.clock())throw new WireFault('workspace_expired');
  return this.privateMeta(actual,capability);
 }
 async rotate(row:AccessRow, requestId:string) {
  if(this.scope){
   const prefix=await this.ownerPrefix(),actual=await this.core.store.db.prepare('SELECT * FROM runtime_access WHERE workspace_id=?').bind(row.workspace_id).first<AccessRow>();
   if(!actual)throw new WireFault('capability_invalid');this.checkScope(actual,prefix);
   if(actual.expires_at<=this.core.clock())throw new WireFault('workspace_expired');
   if(actual.capability_hash!==row.capability_hash)throw new WireFault('conflict');
   const capability=await this.capability(actual.workspace_id,requestId,prefix,true);
   const result=await this.core.store.db.prepare('UPDATE runtime_access SET capability_hash=? WHERE workspace_id=? AND capability_hash=? AND creation_hash=? AND expires_at>?')
    .bind(await fingerprint(capability),actual.workspace_id,actual.capability_hash,actual.creation_hash!,this.core.clock()).run();
   if(result.meta.changes!==1)throw new WireFault('conflict');
   return this.privateMeta(actual,capability);
  }
  const capability=await this.keyed(`rotate:${row.workspace_id}:${requestId}`);
  await this.core.store.db.prepare('UPDATE runtime_access SET capability_hash=? WHERE workspace_id=?').bind(await fingerprint(capability),row.workspace_id).run();
  return {'aislemarker/access':{workspace_id:row.workspace_id,capability,expires_at:new Date(row.expires_at).toISOString()}};
 }
}
