import { env } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import { beforeAll,beforeEach,describe,expect,it } from 'vitest';
import { Access } from '../src/worker/access';
import { CoreStore } from '../src/core/store';
import { id,DAY } from '../src/core/model';
const db=Reflect.get(env,'DB') as D1Database,store=new CoreStore(db);
const secret='TEST_FIXTURE_SESSION_SECRET_32_BYTES_LONG';
let now=Date.UTC(2026,9,25);
const core={store,clock:()=>now,createWorkspace:()=>store.createWorkspace(now)};
const scoped=(principal:string,role:'oauth'|'anonymous'='oauth')=>new Access(core as never,secret,'same-client-ip',role==='oauth',
 role==='oauth'?{namespace:'v4',role,principal}:{namespace:'v4',role});
const capability=(result:Awaited<ReturnType<Access['resolve']>>)=>(result.privateMeta?.['aislemarker/access'] as {capability:string}).capability;
beforeAll(async()=>{await applyD1Migrations(db,Reflect.get(env,'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1]);});
beforeEach(async()=>{now=Date.UTC(2026,9,25);await db.batch(['runtime_access','runtime_workspaces','runtime_admission'].map(t=>db.prepare(`DELETE FROM ${t}`)));});
describe('v4 access owner and namespace isolation',()=>{
 it('separates authenticated grants even with identical host session and request IDs',async()=>{
  const request=id(),meta={'openai/session':'TEST_shared_host_session'};
  const a=await scoped('grant-a').resolve(meta,undefined,true,request),b=await scoped('grant-b').resolve(meta,undefined,true,request);
  expect(a.row.workspace_id).not.toBe(b.row.workspace_id);
  expect((await db.prepare('SELECT count(*) AS n FROM runtime_access').first('n'))).toBe(2);
 });
 it('rejects a valid stolen capability across OAuth principals and anonymous roles',async()=>{
  const a=await scoped('grant-a').resolve({},undefined,true,id()),cap=capability(a);
  await expect(scoped('grant-b').resolve({'aislemarker/workspace_capability':cap},a.row.workspace_id)).rejects.toMatchObject({code:'capability_invalid'});
  await expect(scoped('', 'anonymous').resolve({'aislemarker/workspace_capability':cap},a.row.workspace_id)).rejects.toMatchObject({code:'capability_invalid'});
 });
 it('preserves same-grant capability recovery after host session changes',async()=>{
  const a=scoped('grant-a'),first=await a.resolve({},undefined,true,id());
  const recovered=await a.resolve({'openai/session':'TEST_other_session','aislemarker/workspace_capability':capability(first)},first.row.workspace_id);
  expect(recovered.row.workspace_id).toBe(first.row.workspace_id);
 });
 it('issues an anonymous bearer capability only to the creator and permits cookie recovery across IPs',async()=>{
  const request=id(),a=scoped('','anonymous'),first=await a.resolve({},undefined,true,request);
  const cap=capability(first);expect(cap).toHaveLength(43);
  const otherIp=new Access(core,secret,'other-ip',false,{namespace:'v4',role:'anonymous'});
  expect((await otherIp.resolve({'aislemarker/workspace_capability':cap},first.row.workspace_id)).row.workspace_id).toBe(first.row.workspace_id);
  await expect(a.resolve({},undefined,true,request)).rejects.toMatchObject({code:'capability_required'});
 });
 it('prevents both legacy-to-v4 and v4-to-legacy selector capability shortcuts',async()=>{
  const legacy=new Access(core as never,secret,'legacy',false),old=await legacy.resolve({},undefined,true,id());
  await expect(scoped('grant-a').resolve({'aislemarker/workspace_capability':capability(old)},old.row.workspace_id)).rejects.toMatchObject({code:'capability_invalid'});
  const current=await scoped('grant-a').resolve({},undefined,true,id());
  await expect(legacy.resolve({'aislemarker/workspace_capability':capability(current)},current.row.workspace_id)).rejects.toMatchObject({code:'capability_invalid'});
 });
 it('never reissues a rotated bootstrap credential on duplicate bootstrap',async()=>{
  const a=scoped('grant-a'),request=id(),first=await a.resolve({},undefined,true,request);
  const rotated=await a.rotate(first.row,id());
  expect((rotated['aislemarker/access'] as {capability:string}).capability).not.toBe(capability(first));
  await expect(a.resolve({},undefined,true,request)).rejects.toMatchObject({code:'capability_required'});
 });
 it('returns winning expiry and removes unadmitted workspaces after concurrent bootstrap',async()=>{
  const request=id(),a=scoped('grant-a');
  const first=a.resolve({},undefined,true,request);now+=1000;
  const second=a.resolve({},undefined,true,request);
  const results=await Promise.all([first,second]);
  expect(new Set(results.map(r=>r.row.workspace_id)).size).toBe(1);
  for(const result of results){
   expect((result.privateMeta?.['aislemarker/access'] as {expires_at:string}).expires_at).toBe(new Date(result.row.expires_at).toISOString());
  }
  expect(await db.prepare('SELECT count(*) AS n FROM runtime_workspaces').first('n')).toBe(1);
 });
 it('preserves a trusted imported admission window instead of renewing it',async()=>{
  const createdAt=now-3600000,expiresAt=now+3600000;
  const importedCore={...core,createWorkspace:async()=>({...await store.createWorkspace(now),createdAt,expiresAt})};
  const access=new Access(importedCore,secret,'same-client-ip',true,{namespace:'v4',role:'oauth',principal:'grant-a'});
  const result=await access.resolve({},undefined,true,id());
  expect(result.row.created_at).toBe(createdAt);expect(result.row.expires_at).toBe(expiresAt);
  expect((result.privateMeta?.['aislemarker/access'] as {expires_at:string}).expires_at).toBe(new Date(expiresAt).toISOString());
 });
 it('does not reveal expired foreign admission or renew an owned expired selector',async()=>{
  const a=scoped('grant-a'),first=await a.resolve({},undefined,true,id()),cap=capability(first);
  now+=DAY;
  await expect(scoped('grant-b').resolve({'aislemarker/workspace_capability':cap},first.row.workspace_id)).rejects.toMatchObject({code:'capability_invalid'});
  await expect(a.resolve({'aislemarker/workspace_capability':cap},first.row.workspace_id)).rejects.toMatchObject({code:'workspace_expired'});
  expect((await db.prepare('SELECT expires_at FROM runtime_access WHERE workspace_id=?').bind(first.row.workspace_id).first<{expires_at:number}>())?.expires_at).toBe(first.row.expires_at);
 });
 it('rechecks an existing capability against the clock after asynchronous HMAC work',async()=>{
  const a=scoped('grant-expiry-race'),first=await a.resolve({},undefined,true,id()),cap=capability(first);
  now=first.row.expires_at-1;
  const originalKeyed=a.keyed.bind(a);let advanced=false;
  a.keyed=async value=>{
   const result=await originalKeyed(value);
   if(!advanced){advanced=true;now=first.row.expires_at;}
   return result;
  };
  await expect(a.resolve({'aislemarker/workspace_capability':cap},first.row.workspace_id))
   .rejects.toMatchObject({code:'workspace_expired'});
 });
 it('does not return newly-created v4 metadata when its admission expires during HMAC work',async()=>{
  const start=now,expiresAt=start+100;let created=false;
  const shortWindowCore={...core,createWorkspace:async()=>{
   const row=await store.createWorkspace(now);created=true;return {...row,createdAt:start,expiresAt};
  }};
  const a=new Access(shortWindowCore,secret,'same-client-ip',true,{namespace:'v4',role:'oauth',principal:'grant-new-expiry-race'});
  const originalKeyed=a.keyed.bind(a);
  a.keyed=async value=>{
   const result=await originalKeyed(value);
   if(created)now=expiresAt;
   return result;
  };
  await expect(a.resolve({},undefined,true,id())).rejects.toMatchObject({code:'workspace_expired'});
 });
 it('rejects cross-principal rotation and stale concurrent rotation without mutating another owner',async()=>{
  const a=scoped('grant-a'),first=await a.resolve({},undefined,true,id());
  await expect(scoped('grant-b').rotate(first.row,id())).rejects.toMatchObject({code:'capability_invalid'});
  await a.rotate(first.row,id());
  await expect(a.rotate(first.row,id())).rejects.toMatchObject({code:'conflict'});
 });
});
