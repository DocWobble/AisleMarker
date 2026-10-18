import { env, exports } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, expect, it } from 'vitest';
import { id } from '../src/core/model';
import { issueToken } from './oauth-fixture';
const db=Reflect.get(env,'DB') as D1Database;
const version='3.0.0';
let ownerToken:string, attackerToken:string;
beforeAll(async()=>{await applyD1Migrations(db,Reflect.get(env,'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1]);});
beforeEach(async()=>{
 const tables=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'runtime_%'").all<{name:string}>();
 await db.batch(tables.results.map(t=>db.prepare(`DELETE FROM ${t.name}`)));
 ownerToken=(await issueToken('owner-'+id())).accessToken; attackerToken=(await issueToken('attacker-'+id())).accessToken;
});
async function rpc(name:string,args:unknown,meta:Record<string,unknown>={},token=ownerToken) {
 const response=await exports.default.fetch('https://aislemarker.xyz/mcp',{method:'POST',headers:{authorization:`Bearer ${token}`,host:'aislemarker.xyz','mcp-protocol-version':'2025-03-26','content-type':'application/json',accept:'application/json, text/event-stream'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args,_meta:meta}})});
 const text=await response.text(); let body:any; try{body=JSON.parse(text);}catch{body=text.split('\n').filter(line=>line.startsWith('data:')).map(line=>JSON.parse(line.slice(5))).findLast(value=>value.id===1);} expect(body?.result ?? body?.error,JSON.stringify(body)).toBeDefined(); return body;
}
async function open(session='FIXTURE_VICTIM_SESSION',request=id()) {
 const body=await rpc('open_workspace',{contract_version:version,client_request_id:request,action:'create'},{'openai/session':session});
 expect(body.result.structuredContent.status,JSON.stringify(body)).toBe('success');
 return {body,session,request,access:{workspace_id:body.result.structuredContent.workspace.workspace_id,capability:'NO_CAPABILITY_IN_AUTHENTICATED_MODEL_RESULT'}};
}
it('A02 rejects forged session metadata for every private operation at the actual HTTP boundary',async()=>{
 const victim=await open(),wid=victim.access.workspace_id;
 const cases:[string,unknown][]=[
  ['get_list_state',{contract_version:version}],
  ['get_list_state',{contract_version:version,workspace_id:wid}],
  ['edit_list',{contract_version:version,workspace_id:wid,client_request_id:id(),expected_draft_version:0,product_refs:[]}],
  ['publish_list',{contract_version:version,workspace_id:wid,client_request_id:id(),expected_draft_version:0,expected_revision:0}],
  ['open_workspace',{contract_version:version,workspace_id:wid,client_request_id:id(),action:'rotate_capability'}],

 ];
 for(const [name,args]of cases){
  const result=await rpc(name,args,{'openai/session':victim.session},attackerToken);
  expect(result.result.structuredContent.status,JSON.stringify(result)).toBe('error');
  expect(JSON.stringify(result)).not.toContain(ownerToken); expect(JSON.stringify(result)).not.toContain(victim.session);
 }
 expect(await db.prepare('SELECT version FROM runtime_workspaces WHERE id=?').bind(wid).first('version')).toBe(0);
 expect(await db.prepare('SELECT count(*) AS n FROM runtime_lists').first('n')).toBe(0);
 expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first('n')).toBe(0);
 const valid=await rpc('get_list_state',{contract_version:version,workspace_id:wid},{'openai/session':victim.session});
 expect(valid.result.structuredContent.status).toBe('success');
 expect(JSON.stringify(valid.result.structuredContent)).not.toContain(ownerToken);
});
it('A02 request identifiers and session metadata without bearer cannot recover workspace access',async()=>{
 const victim=await open(),args={contract_version:version,workspace_id:victim.access.workspace_id};
 const r=await exports.default.fetch('https://aislemarker.xyz/mcp',{method:'POST',headers:{host:'aislemarker.xyz','content-type':'application/json',accept:'application/json, text/event-stream'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'get_list_state',arguments:args,_meta:{'openai/session':victim.session}}})});
 expect(r.status).toBe(401);expect(await r.text()).not.toContain(victim.access.workspace_id);
 expect(await db.prepare('SELECT version FROM runtime_workspaces WHERE id=?').bind(victim.access.workspace_id).first('version')).toBe(0);
});
it('A01 exposes no implicit-publishing legacy search or development detail operation',async()=>{
 for(const name of ['search_amazon_products','get_product_details','exec','sql','fetch']){
  const result=await rpc(name,{query:'FIXTURE malicious',url:'http://127.0.0.1/',sql:'DROP TABLE runtime_workspaces'});
  expect(result.result.isError,JSON.stringify(result)).toBe(true);
 }
 expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first('n')).toBe(0);
 expect(await db.prepare('SELECT count(*) AS n FROM runtime_lists').first('n')).toBe(0);
});
it('A01 invalid command arguments and hostile origins have no provider/publication effects',async()=>{
 for(const args of [null,[],{contract_version:version,client_request_id:id(),action:'create',shell:'$(cat /etc/passwd)'},{contract_version:version,client_request_id:'x',action:'create'}]){
  const r=await rpc('open_workspace',args);if(r.error)expect(r.error.code).toBe(-32602);else expect(r.result.structuredContent.status).toBe('error');
 }
 const r=await exports.default.fetch('https://aislemarker.xyz/api/search',{method:'POST',headers:{origin:'https://attacker.example','content-type':'application/json'},body:JSON.stringify({query:'FIXTURE hub',publish:true})});
 expect(r.status).toBe(403);
 expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first('n')).toBe(0);
 expect(await db.prepare('SELECT count(*) AS n FROM runtime_lists').first('n')).toBe(0);
});
