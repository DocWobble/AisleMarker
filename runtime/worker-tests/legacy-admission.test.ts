import { env } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import { beforeAll,beforeEach,describe,expect,it } from 'vitest';
import { Access } from '../src/worker/access';
import { LegacyAdmissionCore, oauthAssociation } from '../src/worker/legacy-admission';
import { CoreStore } from '../src/core/store';
import { CatalogEngine } from '../src/core/catalog-engine';
import { ProviderRegistry } from '../src/providers/registry';
import { DAY,id,settings,type Product } from '../src/core/model';
const db=Reflect.get(env,'DB') as D1Database, secret='TEST_FIXTURE_SESSION_SECRET_32_BYTES_LONG';
let now=Date.UTC(2026,9,26),legacy=new CoreStore(db);
const engine=()=>new CatalogEngine(new CoreStore(db),new ProviderRegistry([]),settings(),()=>now);
const signer=()=>new Access({store:legacy,clock:()=>now,createWorkspace:()=>legacy.createWorkspace(now)},secret);
beforeAll(async()=>applyD1Migrations(db,Reflect.get(env,'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1]));
beforeEach(async()=>{now=Date.UTC(2026,9,26);await db.batch(['runtime_access','runtime_operations','runtime_workspaces','runtime_provider_requests'].map(t=>db.prepare(`DELETE FROM ${t}`)));});
async function oldWorkspace(subject='grant-a',session='host-a') {
 const association=await oauthAssociation(signer(),subject,session),created=now-DAY/2,expires=now+3600000;
 const row=await legacy.createWorkspace(created),ref=id();
 const p:Product={ref,asin:'B012345678',marketplace:'US',currency:'USD',title:'TEST fixture retained product',description:'Fixture facts',price:12,rating:4,reviewCount:7,imageUrl:null,prime:null,sponsored:false,position:1,sourceData:{snap_ebt_eligible:true},details:{},warnings:[],fetchedAt:now-60000,expiresAt:now+1800000};
 row.state.products[ref]=p;row.state.draft=[ref];row.state.label='TEST saved draft';row.state.batches=[{id:id(),label:'TEST original search',refs:[ref],createdAt:now-60000}];await legacy.saveWorkspace(row,now);
 await db.prepare('INSERT INTO runtime_access(workspace_id,session_hash,creation_hash,capability_hash,created_at,expires_at) VALUES (?,?,?,?,?,?)').bind(row.id,association.legacySessionHash,id(),'TEST_PRIVATE_OLD_CAPABILITY_HASH',created,expires).run();
 return {row,ref,created,expires,association,bytes:JSON.stringify(row.state)};
}
async function v4(subject='grant-a',session='host-a') {
 const association=await oauthAssociation(signer(),subject,session),core=new LegacyAdmissionCore(engine(),association);
 return {core,association,access:new Access(core,secret,'ip',true,{namespace:'v4',role:'oauth',principal:subject}),meta:{'openai/session':association.forwardedSession}};
}
describe('one-time legacy admission',()=>{
 it('imports only proven session state without renewing dates, refs, order or budget owner',async()=>{
  const old=await oldWorkspace(),a=await v4();
  await db.prepare("INSERT INTO runtime_provider_requests(id,provider,operation,state,day,month,workspace_id,created_at) VALUES (?,?,?,?,?,?,?,?)").bind(id(),'other_provider','catalog','possibly_consumed','2026-10-26','2026-10',old.association.budgetOwnerScope,now).run();
  const result=await a.access.resolve(a.meta,undefined,true,id()),row=await a.core.store.workspace(result.row.workspace_id);
  expect(result.row.workspace_id).not.toBe(old.row.id);expect(result.row.created_at).toBe(old.created);expect(result.row.expires_at).toBe(old.expires);
  expect(row.state.draft).toEqual([old.ref]);expect(row.state.batches[0]?.id).toBe(old.row.state.batches[0]?.id);
  expect(row.state.products[old.ref]?.data.offers[0]?.native_id).toBe('B012345678');expect(row.state.products[old.ref]?.expiresAt).toBe(old.row.state.products[old.ref]?.expiresAt);
  expect(JSON.stringify((await legacy.workspace(old.row.id)).state)).toBe(old.bytes);expect(a.association.budgetOwnerScope).toBe(await signer().keyed('oauth-budget:grant-a'));
  expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first('n')).toBe(1);
 });
 it('never imports a foreign grant, changed host session, anonymous state or expired source',async()=>{
  const old=await oldWorkspace();
  for(const [subject,session] of [['grant-b','host-a'],['grant-a','host-b']]){const a=await v4(subject,session),result=await a.access.resolve(a.meta,undefined,true,id());expect((await a.core.store.workspace(result.row.workspace_id)).state.draft).toEqual([]);}
  const anonymous=new LegacyAdmissionCore(engine());expect((await anonymous.createWorkspace()).state.draft).toEqual([]);
  now=old.expires;const a=await v4(),result=await a.access.resolve(a.meta,undefined,true,id());expect((await a.core.store.workspace(result.row.workspace_id)).state.draft).toEqual([]);expect(result.row.created_at).toBe(now);
  expect(JSON.stringify((await legacy.workspace(old.row.id)).state)).toBe(old.bytes);
 });
 it('chooses one concurrent clone and does not resync after the winning admission',async()=>{
  const old=await oldWorkspace(),a=await v4(),b=await v4(),request=id();
  const [first,second]=await Promise.all([a.access.resolve(a.meta,undefined,true,request),b.access.resolve(b.meta,undefined,true,request)]);
  expect(first.row.workspace_id).toBe(second.row.workspace_id);expect(await db.prepare('SELECT count(*) AS n FROM runtime_workspaces').first('n')).toBe(2);
  const changed=await legacy.workspace(old.row.id);changed.state.draft=[];await legacy.saveWorkspace(changed,now);
  const recovered=await a.access.resolve(a.meta,undefined,true,id());expect(recovered.row.workspace_id).toBe(first.row.workspace_id);expect((await a.core.store.workspace(first.row.workspace_id)).state.draft).toEqual([old.ref]);
 });
 it('fails closed when the proven source changes or expires during an actual D1 read',async()=>{
  const old=await oldWorkspace();
  for(const mode of ['version','expiry'] as const){
   now=Date.UTC(2026,9,26);
   const delegated={prepare(sql:string){const statement=db.prepare(sql);if(!sql.includes('CASE WHEN length'))return statement;
    return {bind(...values:unknown[]){const bound=statement.bind(...values);return {async first(){const result=await bound.first();
     if(mode==='version')await db.prepare('UPDATE runtime_workspaces SET version=version+1 WHERE id=?').bind(old.row.id).run();else now=old.expires;
     return result;}};}};}} as unknown as D1Database;
   const e=new CatalogEngine(new CoreStore(delegated),new ProviderRegistry([]),settings(),()=>now),bridge=new LegacyAdmissionCore(e,old.association);
   await expect(bridge.createWorkspace()).rejects.toMatchObject({code:mode==='version'?'conflict':'workspace_expired'});
   expect(await db.prepare('SELECT count(*) AS n FROM runtime_workspaces').first('n')).toBe(1);
  }
 });
 it('rechecks original source after clone creation before admitting the converted snapshot',async()=>{
  const old=await oldWorkspace(),e=engine();
  const bridge=new LegacyAdmissionCore({store:e.store,clock:e.clock,async createWorkspace(){
   await db.prepare('UPDATE runtime_workspaces SET version=version+1 WHERE id=?').bind(old.row.id).run();return e.createWorkspace();
  }},old.association);
  await expect(bridge.createWorkspace()).rejects.toMatchObject({code:'conflict'});
  expect(await db.prepare('SELECT count(*) AS n FROM runtime_workspaces').first('n')).toBe(1);
  expect(JSON.stringify((await legacy.workspace(old.row.id)).state)).toBe(old.bytes);
 });
 it('removes an unadmitted clone when its save fails without changing source bytes',async()=>{
  const old=await oldWorkspace(),delegated={prepare(sql:string){const statement=db.prepare(sql);
   if(!sql.startsWith('UPDATE runtime_workspaces SET state_json'))return statement;
   return {bind(){return {async run(){throw new Error('TEST injected clone save failure');}};}};
  }} as unknown as D1Database;
  const e=new CatalogEngine(new CoreStore(delegated),new ProviderRegistry([]),settings(),()=>now);
  await expect(new LegacyAdmissionCore(e,old.association).createWorkspace()).rejects.toThrow('TEST injected clone save failure');
  expect(await db.prepare('SELECT count(*) AS n FROM runtime_workspaces').first('n')).toBe(1);
  expect(JSON.stringify((await legacy.workspace(old.row.id)).state)).toBe(old.bytes);
  expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first('n')).toBe(0);
 });
 it('uses the exact legacy/default host association and fixed shared budget derivation',async()=>{
  const a=await oauthAssociation(signer(),'grant-a');expect(a.forwardedSession).toBe(await signer().keyed('oauth:grant-a:default'));expect(a.legacySessionHash).toBe(await signer().keyed(`chatgpt:${a.forwardedSession}`));
  expect(a.budgetOwnerScope).toBe(await signer().keyed('oauth-budget:grant-a'));
  await expect(oauthAssociation(signer(),'', 'host-a')).rejects.toMatchObject({code:'invalid_input'});
 });
});
