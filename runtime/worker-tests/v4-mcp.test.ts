import { env } from 'cloudflare:workers';
import { applyD1Migrations,createExecutionContext,waitOnExecutionContext } from 'cloudflare:test';
import { beforeAll,beforeEach,afterEach,describe,expect,it,vi } from 'vitest';
import { issueToken,rpc } from './oauth-fixture';
import { toolDefinitions } from '../src/contracts/v4/tools';
import { toolDefinitions as legacyTools } from '../src/contracts/tools';
import { id } from '../src/core/model';
import worker,{ type Env } from '../src/worker/index';
const db=Reflect.get(env,'DB') as D1Database;
let calls=0,failSecond=false;
const config=()=>({...env,SERPAPI_API_KEY:'TEST_FIXTURE_MCP_API_KEY',LIVE_REQUESTS:'true',DAILY_CAP:'20',MONTHLY_CAP:'30',LIFETIME_CAP:'40',WORKSPACE_CAP:'20'}) as Env;
beforeAll(async()=>applyD1Migrations(db,Reflect.get(env,'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1]));
beforeEach(async()=>{calls=0;failSecond=false;const tables=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'runtime_%'").all<{name:string}>();await db.batch(tables.results.map(({name})=>db.prepare(`DELETE FROM ${name}`)));
 vi.spyOn(globalThis,'fetch').mockImplementation(async(input)=>{const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);if(url.hostname!=='serpapi.com')throw new Error('TEST unexpected outbound');calls++;
  const second=url.searchParams.get('k')?.includes('second');if(second&&failSecond)return Response.json({error:'TEST fixture unavailable'},{status:503});
  return Response.json({search_metadata:{status:'Success'},search_parameters:{amazon_domain:'amazon.com'},organic_results:[{asin:second?'B000000002':'B000000001',title:second?'TEST FIXTURE second':'TEST FIXTURE first',sponsored:false,extracted_price:second?20:10,rating:4,reviews:7}]});
 });
});
afterEach(()=>vi.restoreAllMocks());
async function v4(method:string,params:Record<string,unknown>={},token?:string){const ctx=createExecutionContext();const response=await worker.fetch(new Request('https://aislemarker.xyz/mcp/v4',{method:'POST',headers:{host:'aislemarker.xyz','content-type':'application/json',accept:'application/json, text/event-stream','mcp-protocol-version':'2025-03-26',...(token?{authorization:`Bearer ${token}`}:{})},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}),config(),ctx);const text=await response.text();await waitOnExecutionContext(ctx);let body:any;try{body=JSON.parse(text);}catch{const data=text.split('\n').find(line=>line.startsWith('data:'))?.slice(5).trim();try{body=data?JSON.parse(data):text;}catch{body=text;}}return{response,body};}
async function v3(params:Record<string,unknown>,token:string){const ctx=createExecutionContext();const response=await worker.fetch(new Request('https://aislemarker.xyz/mcp',{method:'POST',headers:{host:'aislemarker.xyz','content-type':'application/json',accept:'application/json, text/event-stream','mcp-protocol-version':'2025-03-26',authorization:`Bearer ${token}`},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params})}),config(),ctx);const text=await response.text();await waitOnExecutionContext(ctx);let body:any;try{body=JSON.parse(text);}catch{const data=text.split('\n').find(line=>line.startsWith('data:'))?.slice(5).trim();try{body=data?JSON.parse(data):text;}catch{body=text;}}return{response,body};}
async function tool(token:string,name:string,args:unknown,meta:Record<string,unknown>={}){const result=await v4('tools/call',{name,arguments:args,_meta:meta},token);expect(result.response.status).toBe(200);expect(result.body.error).toBeUndefined();return result.body.result;}
const open=()=>({contract_version:'4.0.0',client_request_id:id(),action:'create'});
const search=(version:number,term:string,max=1)=>({contract_version:'4.0.0',client_request_id:id(),expected_draft_version:version,max_upstream_calls:max,queries:[{query_id:id(),query:term}]});
describe('authenticated versioned v4 MCP',()=>{
 it('protects the new path and advertises exactly five v4 tools while keeping existing endpoint definitions',async()=>{
  expect((await v4('tools/list')).response.status).toBe(401);expect((await v4('tools/list',{},'TEST forged')).response.status).toBe(401);
  const token=(await issueToken('v4-discovery')).accessToken,discovery=await v4('tools/list',{},token);expect(discovery.response.status).toBe(200);expect(discovery.body.result.tools).toEqual(toolDefinitions());
  expect((await rpc('tools/list',{},token)).body).toMatchObject({result:{tools:legacyTools()}});expect(calls).toBe(0);
  expect(await db.prepare('SELECT count(*) AS n FROM runtime_workspaces').first('n')).toBe(0);
 });
 it('provides enabled catalogs and every exact command at first contact without provider calls',async()=>{
  const token=(await issueToken('v4-help')).accessToken;
  const init=await v4('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'TEST',version:'1'}},token);
  const marker='\n\nAisleMarker runtime help (JSON data):\n';
  expect(init.body.result.instructions).toContain(marker);
  const help=JSON.parse(init.body.result.instructions.split(marker)[1]);
  expect(help.commands.map((command:any)=>command.name)).toEqual(toolDefinitions().map(tool=>tool.name));
  for(const command of help.commands){
   const definition=toolDefinitions().find(tool=>tool.name===command.name)!;
   expect(command.description).toBe(definition.description);
   expect(command.required_arguments).toEqual(definition.inputSchema.required??[]);
   expect(command.annotations).toEqual(definition.annotations);
  }
  expect(help.catalogs).toEqual([{merchant_id:'amazon_us',label:'Amazon US',search_selector:{merchant_filter:['amazon_us']},supported_markets:[{country:'US',currency:'USD'}]}]);
  expect(JSON.stringify(help)).not.toContain('TEST_FIXTURE_MCP_API_KEY');
  expect(calls).toBe(0);
  expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first('n')).toBe(0);
 });
 it('runs two authenticated searches then ordered edit state and immutable publication without non-search calls',async()=>{
  const token=(await issueToken('v4-shopping')).accessToken,opened=(await tool(token,'open_workspace',open())).structuredContent;
  const input=search(opened.workspace.draft_version,'TEST first'),first=(await tool(token,'search_products',input)).structuredContent;expect(first.status,JSON.stringify({results:first.results,error:first.error,calls})).toBe('success');
  const second=(await tool(token,'search_products',search(first.workspace.draft_version,'TEST second'))).structuredContent;expect(second.status).toBe('success');
  const refs=[second.products[0].product_ref,first.products[0].product_ref],edited=(await tool(token,'edit_list',{contract_version:'4.0.0',client_request_id:id(),expected_draft_version:second.workspace.draft_version,product_refs:refs})).structuredContent;
  expect(edited.workspace.draft_product_refs).toEqual(refs);expect(calls).toBe(2);
  const publishInput={contract_version:'4.0.0',client_request_id:id(),expected_draft_version:edited.workspace.draft_version,selection:{kind:'draft'}};
  const published=(await tool(token,'publish_list',publishInput)).structuredContent;expect(published.status).toBe('success');expect(published.publication.item_count).toBe(2);expect(published.publication.results_url).toMatch(/^https:\/\/aislemarker.xyz\/list\//);
  expect((await tool(token,'publish_list',publishInput)).structuredContent.publication).toEqual(published.publication);
  const state=(await tool(token,'get_list_state',{contract_version:'4.0.0',page_size:30})).structuredContent;expect(state.workspace.draft_product_refs).toEqual(refs);expect(state.publications).toHaveLength(1);
  expect((await tool(token,'search_products',input)).structuredContent.workspace).toEqual(first.workspace);expect(calls).toBe(2);
  expect(JSON.stringify(published)).not.toContain('https://www.amazon.com');expect(JSON.stringify(first)).not.toContain('TEST_FIXTURE_MCP_API_KEY');
  const ledger=await db.prepare('SELECT provider,operation,state FROM runtime_provider_requests').all();expect(ledger.results).toHaveLength(2);expect(ledger.results.every((row)=>row.provider==='serpapi'&&row.operation==='catalog'&&row.state==='completed')).toBe(true);
  const foreignToken=(await issueToken('v4-foreign')).accessToken,foreign=(await tool(foreignToken,'get_list_state',{contract_version:'4.0.0',workspace_id:opened.workspace.workspace_id})).structuredContent;expect(foreign.error.code).toBe('capability_invalid');expect(calls).toBe(2);
 });
 it('returns truthful partial outcomes and enforces a shared call ceiling',async()=>{
  const token=(await issueToken('v4-partial')).accessToken,opened=(await tool(token,'open_workspace',open())).structuredContent;failSecond=true;
  const request={...search(opened.workspace.draft_version,'TEST first',2),queries:[{query_id:id(),query:'TEST first'},{query_id:id(),query:'TEST second'}]};
  const partial=(await tool(token,'search_products',request)).structuredContent;expect(partial.status).toBe('partial');expect(partial.results.map((r:any)=>r.status)).toEqual(['success','error']);expect(partial.products).toHaveLength(1);expect(partial.accounting.dispatched_calls).toBe(2);
  const blocked=(await tool(token,'search_products',search(partial.workspace.draft_version,'TEST uncached',0))).structuredContent;expect(blocked.status).toBe('error');expect(blocked.accounting.dispatched_calls).toBe(0);expect(calls).toBe(2);
 });
 it('imports the same grant legacy workspace once, preserving its window and source while safely omitting enriched data',async()=>{
  const token=(await issueToken('v4-legacy-import')).accessToken,session='TEST_same_issued_grant_session';
  const legacyOpen=await v3({name:'open_workspace',arguments:{contract_version:'3.0.0',client_request_id:id(),action:'create'},_meta:{'openai/session':session}},token);
  expect(legacyOpen.response.status).toBe(200);
  const legacyWorkspace=legacyOpen.body.result.structuredContent.workspace,workspaceId=legacyWorkspace.workspace_id;
  const searched=await v3({name:'search_products',arguments:{contract_version:'3.0.0',client_request_id:id(),workspace_id:workspaceId,expected_draft_version:legacyWorkspace.draft_version,max_upstream_calls:1,queries:[{query_id:id(),query:'TEST first',max_results:2}]},_meta:{'openai/session':session}},token);
  expect(searched.body.result.structuredContent.status,JSON.stringify(searched.body)).toBe('success');expect(calls).toBe(1);
  const legacyRow=await db.prepare('SELECT state_json,version FROM runtime_workspaces WHERE id=?').bind(workspaceId).first<{state_json:string;version:number}>();
  const legacyState=JSON.parse(legacyRow!.state_json);const validRef=legacyState.draft[0],validProduct=legacyState.products[validRef];
  const droppedRef='TEST_LEGACY_DROPPED_REF';legacyState.products[droppedRef]={...validProduct,ref:droppedRef,asin:'B000000001',marketplace:'CA'};
  legacyState.draft.push(droppedRef);legacyState.batches[0].refs.push(droppedRef);
  await db.prepare('UPDATE runtime_workspaces SET state_json=? WHERE id=?').bind(JSON.stringify(legacyState),workspaceId).run();
  const sourceBytes=(await db.prepare('SELECT state_json FROM runtime_workspaces WHERE id=?').bind(workspaceId).first<{state_json:string}>())!.state_json;
  const sourceAccess=await db.prepare('SELECT created_at,expires_at FROM runtime_access WHERE workspace_id=?').bind(workspaceId).first<{created_at:number;expires_at:number}>();
  const opened=await tool(token,'open_workspace',{...open(),action:'create'},{'openai/session':session}),result=opened.structuredContent;
  expect(opened._meta?.['aislemarker/access']).toBeUndefined();expect(result.workspace.draft_product_refs).toEqual([validRef]);
  expect(result.workspace.created_at).toBe(new Date(sourceAccess!.created_at).toISOString());expect(result.workspace.expires_at).toBe(new Date(sourceAccess!.expires_at).toISOString());
  expect(result.workspace.replacement_warning).toBe('Some saved products could not be imported with verified source facts. Run a new search to replace omitted items.');
  expect(JSON.stringify(result)).not.toContain(droppedRef);expect(JSON.stringify(result)).not.toContain('legacy_marketplace_unsupported');
  expect(await db.prepare('SELECT state_json FROM runtime_workspaces WHERE id=?').bind(workspaceId).first<string>('state_json')).toBe(sourceBytes);
  expect(calls).toBe(1);expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<number>('n')).toBe(1);
  expect((await db.prepare('SELECT count(*) AS n FROM runtime_workspaces WHERE id<>?').bind(workspaceId).first<number>('n'))).toBe(1);
 });
 it('rejects malformed host metadata and unlisted v3 or detail tools without workspace admission or provider use',async()=>{
  const token=(await issueToken('v4-invalid-dispatch')).accessToken;
  const workspaces=await db.prepare('SELECT count(*) AS n FROM runtime_workspaces').first<number>('n');
  const beforeLedger=await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<number>('n');
  const malformed=await v4('tools/call',{name:'open_workspace',arguments:open(),_meta:{'openai/session':{bad:'metadata'}}},token);
  expect(malformed.response.status).toBe(200);expect(JSON.stringify(malformed.body)).not.toContain('workspace_id');
  for(const name of ['search_amazon_products','get_product_details','get_product_reviews']){
   const unknown=await v4('tools/call',{name,arguments:{query:'TEST forbidden'}},token);
   expect(unknown.response.status).toBe(200);expect(unknown.body.result.isError).toBe(true);
  }
  expect(await db.prepare('SELECT count(*) AS n FROM runtime_workspaces').first<number>('n')).toBe(workspaces);
  expect(await db.prepare('SELECT count(*) AS n FROM runtime_access').first<number>('n')).toBe(0);
  expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<number>('n')).toBe(beforeLedger);
  expect(calls).toBe(0);
 });
});
