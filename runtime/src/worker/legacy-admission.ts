import type { CatalogEngine } from '../core/catalog-engine';
import { convertLegacyWorkspace, LegacyImportFault } from '../core/legacy-workspace';
import type { Product, WorkspaceRow } from '../core/model';
import { requestMeta } from '../contracts/common';
import { WireFault, type AccessCore } from './access';

export interface OAuthAssociation { forwardedSession:string; legacySessionHash:string; budgetOwnerScope:string; }
/** Server-only: subject must come from the validated OAuth grant, never caller arguments or IP. */
export async function oauthAssociation(signer:{keyed:(value:string)=>Promise<string>},subject:string,
 hostSession?:string):Promise<OAuthAssociation> {
 if(typeof subject!=='string'||subject.length===0||subject.length>256||
  !requestMeta.safeParse(hostSession===undefined?{}:{'openai/session':hostSession}).success)throw new WireFault('invalid_input');
 const forwardedSession=await signer.keyed(`oauth:${subject}:${hostSession??'default'}`);
 return {forwardedSession,legacySessionHash:await signer.keyed(`chatgpt:${forwardedSession}`),
  budgetOwnerScope:await signer.keyed(`oauth-budget:${subject}`)};
}
interface LegacySource { workspace_id:string;created_at:number;expires_at:number;version:number;state_json:string|null; }

/** Once-only admission factory. Access's v4 unique owner/session admission selects concurrent winners. */
export class LegacyAdmissionCore implements AccessCore {
 readonly store; readonly clock;
 constructor(readonly engine:Pick<CatalogEngine,'store'|'clock'|'createWorkspace'>,
  readonly association?:OAuthAssociation,readonly secrets:readonly string[]=[]) {
  this.store=engine.store;this.clock=engine.clock;
 }
 async createWorkspace() {
  if(!this.association)return this.engine.createWorkspace();
  const source=await this.store.db.prepare(`SELECT a.workspace_id,a.created_at,a.expires_at,w.version,
    CASE WHEN length(CAST(w.state_json AS BLOB))<=1000000 THEN w.state_json ELSE NULL END AS state_json
    FROM runtime_access a JOIN runtime_workspaces w ON w.id=a.workspace_id
    WHERE a.session_hash=? AND a.expires_at>? AND (a.creation_hash IS NULL OR a.creation_hash NOT LIKE 'v4:%')`)
    .bind(this.association.legacySessionHash,this.clock()).first<LegacySource>();
  if(!source)return this.engine.createWorkspace();
  if(source.expires_at<=this.clock())throw new WireFault('workspace_expired');
  if(source.state_json===null)throw new LegacyImportFault();
  let state:WorkspaceRow<Product>['state'];
  try {state=JSON.parse(source.state_json) as WorkspaceRow<Product>['state'];}catch{throw new LegacyImportFault();}
  const converted=await convertLegacyWorkspace({id:source.workspace_id,version:source.version,state},
    {createdAt:source.created_at,expiresAt:source.expires_at},this.clock(),this.secrets);
  const current=await this.store.db.prepare(`SELECT w.version FROM runtime_workspaces w JOIN runtime_access a ON a.workspace_id=w.id
    WHERE w.id=? AND a.session_hash=? AND a.created_at=? AND a.expires_at=?`)
    .bind(source.workspace_id,this.association.legacySessionHash,source.created_at,source.expires_at).first<{version:number}>();
  if(source.expires_at<=this.clock())throw new WireFault('workspace_expired');
  if(!current||current.version!==source.version)throw new WireFault('conflict');
  const row=await this.engine.createWorkspace();
  try {
   row.state=converted.state;
   // Diagnostics stay private; public transport may disclose a fixed safe omission warning.
   Object.assign(row.state,{legacyImport:{sourceWorkspaceId:source.workspace_id,sourceVersion:source.version,
    dropped:converted.dropped,legacyActiveList:converted.legacyActiveList}});
   if(source.expires_at<=this.clock())throw new WireFault('workspace_expired');
   await this.store.saveWorkspace(row,this.clock());
   const finalSource=await this.store.db.prepare(`SELECT w.version FROM runtime_workspaces w JOIN runtime_access a ON a.workspace_id=w.id
    WHERE w.id=? AND a.session_hash=? AND a.created_at=? AND a.expires_at=?`)
    .bind(source.workspace_id,this.association.legacySessionHash,source.created_at,source.expires_at).first<{version:number}>();
   if(source.expires_at<=this.clock())throw new WireFault('workspace_expired');
   if(!finalSource||finalSource.version!==source.version)throw new WireFault('conflict');
   return {...row,createdAt:source.created_at,expiresAt:source.expires_at};
  }catch(error){
   await this.store.db.prepare('DELETE FROM runtime_workspaces WHERE id=? AND NOT EXISTS(SELECT 1 FROM runtime_access WHERE workspace_id=?)')
    .bind(row.id,row.id).run();
   throw error;
  }
 }
}
