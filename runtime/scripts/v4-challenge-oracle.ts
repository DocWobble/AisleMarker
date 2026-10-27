// Actual compiled Worker replacement/federation proof. Every external request is intercepted.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,readdir,writeFile,mkdtemp,mkdir,rm} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {v4WorkerModules} from './v4-worker-bridge.ts';
import {toolDefinitions,instructions} from '../src/contracts/v4/tools.ts';
import {validateExchange} from '../src/contracts/v4/exchange.ts';
import {contracts,type ToolName} from '../src/contracts/v4/operations.ts';
const root=resolve(import.meta.dirname,'../..'),runtime=resolve(root,'runtime');
const args=process.argv.slice(2);assert.equal(args.length,2);assert.equal(args[0],'--report');
const reportPath=resolve(root,args[1]!);assert.ok(reportPath.startsWith(resolve(root,'docs/v4/evidence')+'/')&&reportPath.endsWith('.json'));
const hash=(value:string|Uint8Array)=>createHash('sha256').update(value).digest('hex');
const mutation=()=>({contract_version:'4.0.0',client_request_id:crypto.randomUUID()});
const fixtureKey='TEST_TIDAL_PRIVATE_KEY',dynamicToken='tidal-issued-ticket-11';
let db:any,compiled:any;
async function request(path:string,init:RequestInit={}){return compiled.fetch(`http://127.0.0.1${path}`,{...init,redirect:'manual'});}
async function token(label:string){
 const redirect='https://client.example/callback',headers={'content-type':'application/json'};
 const reg=await request('/oauth/register',{method:'POST',headers,body:JSON.stringify({client_name:`TEST ${label}`,redirect_uris:[redirect],token_endpoint_auth_method:'none'})});assert.equal(reg.status,201);const client:any=await reg.json();
 const verifier=crypto.randomUUID()+crypto.randomUUID(),challenge=createHash('sha256').update(verifier).digest('base64url');
 const query=new URLSearchParams({client_id:client.client_id,redirect_uri:redirect,response_type:'code',scope:'aislemarker:workspace',resource:'https://aislemarker.xyz/mcp',state:label,code_challenge:challenge,code_challenge_method:'S256'});
 const initial=await request('/authorize?'+query);assert.equal(initial.status,200);const handle=(await initial.text()).match(/name="handle" value="([^"]+)"/)![1]!;
 const consent=await request('/authorize',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded',cookie:initial.headers.get('set-cookie')!.split(';')[0]!},body:new URLSearchParams({handle,decision:'approve'})});assert.equal(consent.status,302);
 const code=new URL(consent.headers.get('location')!).searchParams.get('code')!;
 const issued=await request('/oauth/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:client.client_id,grant_type:'authorization_code',code,redirect_uri:redirect,code_verifier:verifier,resource:'https://aislemarker.xyz/mcp'})});assert.equal(issued.status,200);return (await issued.json() as any).access_token as string;
}
async function rpc(method:string,params:unknown,bearer?:string){
 const response=await request('/mcp/v4',{method:'POST',headers:{'content-type':'application/json',accept:'application/json, text/event-stream','mcp-protocol-version':'2025-03-26',...(bearer?{authorization:`Bearer ${bearer}`}:{})},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});const text=await response.text();let body:any;
 try{body=JSON.parse(text);}catch{body=text.split('\n').filter(x=>x.startsWith('data:')).map(x=>JSON.parse(x.slice(5))).findLast(x=>x.id===1);}
 return{status:response.status,body};
}
function safeWire(value:unknown){const text=JSON.stringify(value);for(const secret of [fixtureKey,dynamicToken,'TEST_SERPAPI_CHALLENGE_KEY'])assert.ok(!text.includes(secret),'secret in model result');assert.ok(!text.includes('tidal-shop.example'),'tidal purchase URL in model result');assert.ok(!/https?:\/\/(?:www\.)?amazon\.com(?:\/|%2f)/i.test(text),'purchase link in model result');}
async function tool(name:ToolName,input:any,bearer:string,session='TEST_COMPILED_SESSION',validInput=true){
 const result=await rpc('tools/call',{name,arguments:input,_meta:{'openai/session':session}},bearer);assert.equal(result.status,200);assert.ok(result.body?.result?.structuredContent,JSON.stringify(result));safeWire(result.body.result);const output=result.body.result.structuredContent;if(validInput)validateExchange(name,input,output);else contracts[name].output.parse(output);return output;
}
const ok=(output:any)=>{assert.equal(output.status,'success',JSON.stringify(output));return output;};
const search=(version:number,queries:string[],max=queries.length)=>({...mutation(),expected_draft_version:version,draft_mode:'keep',max_upstream_calls:max,queries:queries.map(query=>({query_id:crypto.randomUUID(),query:`TEST COMPILED ${query}`,max_results:10}))});
const count=()=>db.prepare('SELECT COUNT(*) AS n FROM runtime_provider_requests').first('n') as Promise<number>;
async function resetAdmission(){await db.prepare('DELETE FROM runtime_admission').run();}

// Protocol/fixtures sealed before this evaluator inspected any concrete adapter.
const temp=await mkdtemp('/tmp/aislemarker-v4-challenge-');
const fixtures=resolve(runtime,'scripts/fixtures/t11');
const fixture=async(name:string)=>JSON.parse(await readFile(resolve(fixtures,name+'.json'),'utf8'));
const sourceRevision=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
assert.ok(execFileSync('git',['status','--porcelain','--','runtime/src'],{cwd:root,encoding:'utf8'}).trim()==='', 'Application candidate must be committed before evaluation');
const runFreeze=()=>execFileSync(process.execPath,[resolve(runtime,'scripts/freeze-v4-client.ts'),'--check'],{cwd:root,encoding:'utf8'}).trim();
async function frozenHashes(){
 const baseline=await fixture('baseline-sha256'),observed:Record<string,string>={};
 for(const [path,expected] of Object.entries(baseline.hashes)){
  if(Object.hasOwn(baseline.permitted_existing_source_diffs,path))continue;
  const actual=hash(await readFile(resolve(root,path)));if(path==='runtime/src/core/catalog-engine.ts'){assert.equal(expected,'e864bc83cfa8fdeba7c4a044ba8dd2e65e38cc77e4d26999cd3a735ff9262881');assert.equal(actual,'f9770eecc55ed1d2319588767dfb8282755f8be328b25fb9ad6ceb4ae3051477','Unreviewed ingestion engine transition');}else assert.equal(actual,expected,'Shared/client/SDK drift: '+path);observed[path]=actual;
 }
 const worker=await readFile(resolve(runtime,'src/worker/index.ts'),'utf8');
 const workerBase=execFileSync('git',['show','8fcf2ca:runtime/src/worker/index.ts'],{cwd:root,encoding:'utf8'});
 assert.equal(worker.replace(/\s*TIDAL_FOLIO_KEY\?:\s*string\s*;/g,''),workerBase.replace(/\s*TIDAL_FOLIO_KEY\?:\s*string\s*;/g,''),'Worker behavior changed beyond private Env field');
 return observed;
}
const beforeFreeze=runFreeze(),beforeHashes=await frozenHashes();
const dispatches:any[]=[],checks:string[]=[];let mf:Miniflare|undefined;
let backend='serpapi-tidal',failure:'none'|'auth'|'catalog'|'malformed'='none';
const page1=await fixture('page-1'),page2=await fixture('page-2'),auth=await fixture('auth'),errors=await fixture('errors'),expected=await fixture('expected');
const bundle=resolve(temp,'worker.mjs');
try{
 await build({absWorkingDir:runtime,entryPoints:['src/worker/index.ts'],bundle:true,format:'esm',platform:'browser',target:'es2023',external:['cloudflare:*','node:*'],outfile:bundle,logLevel:'silent'});
 const modules=await v4WorkerModules(bundle);
 const options=()=>convertV4MiniflareOptions({resourcePersistencePath:resolve(temp,'db'),workers:[{
  name:'entry',modules:true,compatibilityDate:'2026-10-18',script:`export default{fetch(request,env){const url=new URL(request.url);url.protocol='https:';url.host='aislemarker.xyz';const headers=new Headers(request.headers);headers.set('host','aislemarker.xyz');return env.COMPILED.fetch(new Request(url,{method:request.method,headers,body:request.body,redirect:'manual'}));}}`,serviceBindings:{COMPILED:'production'},
 },{name:'production',modules,compatibilityDate:'2026-10-18',compatibilityFlags:['nodejs_compat','global_fetch_strictly_public'],d1Databases:{DB:'challenge-db'},kvNamespaces:{OAUTH_KV:'challenge-kv'},bindings:{SESSION_SECRET:'TEST_TIDAL_CHALLENGE_SESSION_SECRET_32',SERPAPI_API_KEY:'TEST_SERPAPI_CHALLENGE_KEY',TIDAL_FOLIO_KEY:fixtureKey,AMAZON_ASSOCIATES_TAG:'testfixture-20',CATALOG_BACKEND:backend,LIVE_REQUESTS:'true',DAILY_CAP:'50',MONTHLY_CAP:'100',LIFETIME_CAP:'100',WORKSPACE_CAP:'100'},
 outboundService:async(request)=>{
  const url=new URL(request.url);assert.ok(['serpapi.com','api.tidal-folio.example'].includes(url.hostname),'Unauthorized actual dispatch '+url.hostname);
  if(url.hostname==='serpapi.com'){
   assert.equal(url.pathname,'/search.json');assert.equal(request.method,'GET');assert.equal(url.searchParams.get('api_key'),'TEST_SERPAPI_CHALLENGE_KEY');
   dispatches.push({source:'serpapi',operation:'catalog',status:200,query:url.searchParams.get('k')});
   return Response.json({organic_results:[{asin:'B000000011',title:'TEST baseline Amazon cup',price:'$9.99',extracted_price:9.99,rating:4.8,reviews:15,sponsored:false,available:true}],serpapi_pagination:{next:null}});
  }
  assert.equal(request.method,'POST');assert.equal(request.headers.get('content-type'),'application/json');assert.equal(url.search,'');
  const body:any=await request.json();
  if(url.pathname==='/v1/seal'){
   assert.deepEqual(body,{seal:fixtureKey});assert.equal(request.headers.get('authorization'),null);
   const status=failure==='auth'?401:200;dispatches.push({source:'tidal-folio',operation:'auth',status});
   return Response.json(status===200?auth:errors.auth_denied.payload,{status});
  }
  assert.equal(url.pathname,'/v1/folios');assert.equal(request.headers.get('authorization'),'Folio '+dynamicToken);
  assert.deepEqual(Object.keys(body).sort(),['words','territory','money','order','take','after','stalls','refill'].sort());
  assert.equal(body.territory,'US');assert.equal(body.money,'USD');assert.equal(body.order,'folio');assert.equal(body.take,2);assert.ok(typeof body.words==='string');
  assert.ok(Array.isArray(body.stalls)&&body.stalls.length>0&&body.stalls.every((x:string)=>['quay','cove'].includes(x)));assert.ok(body.refill===null||typeof body.refill==='boolean');
  assert.ok(body.after===null||body.after===page1.continuation);const page=body.after===null?page1:page2;
  const status=failure==='catalog'?503:200;dispatches.push({source:'tidal-folio',operation:'catalog',status,query:body.words,after:body.after,stalls:body.stalls,refill:body.refill});
  if(status!==200)return Response.json(errors.catalog_unavailable.payload,{status});
  if(failure==='malformed')return Response.json(errors.malformed.payload);
  const selected={...page,vectors:page.vectors.filter((row:any[])=>body.stalls.includes(row[1])&&(body.refill===null||row[6]===(body.refill?'Y':'N')))};
  // API columns are authoritative: actual Worker gets a permutation, not just fixture order.
  const indices=selected.columns.map((_:any,i:number)=>i).reverse();
  return Response.json({...selected,columns:indices.map((i:number)=>selected.columns[i]),vectors:selected.vectors.map((row:any[])=>indices.map((i:number)=>row[i]))});
 }}]});
 const start=async()=>{mf=new Miniflare(options());db=await mf.getD1Database('DB','production');compiled=await mf.getWorker('entry');};
 await start();
 for(const file of(await readdir(resolve(runtime,'migrations'))).filter(x=>x.endsWith('.sql')).sort()){
  const sql=(await readFile(resolve(runtime,'migrations',file),'utf8')).replace(/^\s*--.*$/gm,'');for(const part of sql.split(';').map(x=>x.trim()).filter(Boolean))await db.prepare(part).run();
 }
 const owner=await token('T11-owner');
 const discovery=(await rpc('tools/list',{},owner)).body.result.tools;assert.deepEqual(discovery,toolDefinitions());
 const initialized=(await rpc('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'TEST_FROZEN_T11',version:'4'}},owner)).body.result;assert.equal(initialized.instructions,instructions);
 ok(await tool('open_workspace',{...mutation(),action:'create'},owner));checks.push('actual OAuth + authenticated frozen discovery/instructions');
 const query=(label:string,extras:any={})=>({...search(0,[label],3),queries:[{query_id:crypto.randomUUID(),query:'TEST T11 '+label,max_results:10,...extras}]});
 const first=ok(await tool('search_products',query('MIXED',{exclude_sponsored:false}),owner));
 assert.equal(first.products.length,3);assert.deepEqual(first.results[0].sources.map((x:any)=>x.source_id).sort(),['serpapi','tidal-folio']);
 const offers=first.products.flatMap((p:any)=>p.offers),tidal=offers.filter((o:any)=>o.source.source_id==='tidal-folio');assert.equal(tidal.length,2);
 for(const e of expected.page1){const o=tidal.find((x:any)=>x.native_id===e.nativeId);assert.ok(o);assert.equal(o.merchant_id,e.merchantId);assert.equal(o.price,e.price);assert.equal(o.available,e.available);assert.equal(o.sponsored,e.sponsored);assert.equal(o.signals.find((x:any)=>x.key==='refillable')?.value,e.refillable);assert.equal(Date.parse(o.source.expires_at)-Date.parse(o.source.retrieved_at),420000);}
 assert.equal(dispatches.length,3);assert.equal(await count(),3);checks.push('actual federation; both merchants; permuted columns; UTF8 hex vocabulary; null facts; exact TTL; 3 counted dispatches');
 const refs=[first.products.find((p:any)=>p.offers.some((o:any)=>o.merchant_id==='tidal-cove')).product_ref,first.products.find((p:any)=>p.offers.some((o:any)=>o.merchant_id==='amazon_us')).product_ref,first.products.find((p:any)=>p.offers.some((o:any)=>o.merchant_id==='tidal-quay')).product_ref];
 const localStart=dispatches.length;
 const edited=ok(await tool('edit_list',{...mutation(),expected_draft_version:first.workspace.draft_version,product_refs:refs,label:'TEST T11 ordered federation'},owner));
 const state=ok(await tool('get_list_state',{contract_version:'4.0.0'},owner));assert.deepEqual(state.workspace.draft_product_refs,refs);
 const pubArgs={...mutation(),expected_draft_version:edited.workspace.draft_version,selection:{kind:'draft'},affiliate_mode:'allow_unmonetized'};
 const published=ok(await tool('publish_list',pubArgs,owner));assert.deepEqual(ok(await tool('publish_list',pubArgs,owner)),published);
 const publicPath=new URL(published.publication.results_url).pathname;const response=await request(publicPath);assert.equal(response.status,200);const html=await response.text();assert.ok(html.indexOf('Tidal steel flask')<html.indexOf('TEST baseline Amazon cup'));assert.ok(html.indexOf('TEST baseline Amazon cup')<html.indexOf('Tidal refill bottle'));
 for(const e of expected.page1)assert.ok(html.includes('href="'+e.destination.replaceAll('&','&amp;')+'"'));assert.equal((await request(publicPath,{method:'HEAD'})).status,200);
 const stored:any=await db.prepare('SELECT r.items_json,r.expires_at FROM runtime_revisions r JOIN runtime_lists l ON r.list_id=l.id WHERE l.slug=?').bind(publicPath.slice(6)).first();const saved=JSON.parse(stored.items_json);assert.deepEqual(saved.items.map((x:any)=>x.product.product_ref),refs);
 const deadline=Math.min(...offers.map((o:any)=>Date.parse(o.source.expires_at)));assert.equal(stored.expires_at,deadline);assert.equal(Date.parse(published.publication.expires_at),deadline);assert.equal(dispatches.length,localStart);checks.push('ordered mixed-source public HTML + exact saved URLs + D1 immutable source-min expiry; zero-call state/edit/publish/replay/GET/HEAD');
 let version=published.workspace.draft_version;
 const runQuery=async(label:string,extras:any={},max=3)=>{await resetAdmission();const result=await tool('search_products',{...query(label,extras),expected_draft_version:version,max_upstream_calls:max},owner);if(result.workspace)version=result.workspace.draft_version;return result;};
 const pagesStart=dispatches.length;
 const pages=ok(await runQuery('TWO_PAGES',{merchant_filter:['tidal-quay','tidal-cove'],pages:2,exclude_sponsored:false},4));assert.equal(pages.products.length,3);assert.equal(pages.results[0].sources[0].pages_completed,2);assert.equal(pages.results[0].sources[0].exhausted,true);assert.equal(dispatches.length-pagesStart,4);assert.equal(dispatches.at(-1).after,page1.continuation);checks.push('two explicitly requested pages; exact opaque continuation; exhaustion; four auth/catalog dispatches');
 const unsupportedStart=dispatches.length;
 const unsupported=await runQuery('UNSUPPORTED_REQUIRED',{merchant_filter:['tidal-quay'],constraints:[{key:'prime',operator:'eq',value:true,required:true}]},2);assert.equal(unsupported.status,'error');assert.equal(dispatches.length,unsupportedStart);assert.ok(JSON.stringify(unsupported).includes('prime'));checks.push('unsupported required prime reported without dispatch');
 const optional=ok(await runQuery('OPTIONAL_UNKNOWN',{merchant_filter:['tidal-quay'],constraints:[{key:'prime',operator:'eq',value:true,required:false}]},2));assert.ok(optional.results[0].sources[0].coverage.some((c:any)=>c.criterion==='prime'&&c.unknown_count===1&&c.excluded_count===0));assert.equal(dispatches.at(-1).refill,null);
 const refill=ok(await runQuery('REFILL_REQUIRED',{merchant_filter:['tidal-quay','tidal-cove'],constraints:[{key:'refillable',operator:'eq',value:true,required:true}]},2));assert.equal(refill.products.length,1);assert.equal(dispatches.at(-1).refill,true);checks.push('optional unsupported truth and independently native required refillable capability');
 const budgetStart=dispatches.length;
 const budget=await runQuery('AUTH_ONLY',{merchant_filter:['tidal-quay']},1);assert.equal(budget.status,'error');assert.equal(dispatches.length,budgetStart+1);assert.equal(dispatches.at(-1).operation,'auth');checks.push('one-call aggregate ceiling consumed by auth; catalog never dispatched');
 for(const mode of ['auth','catalog','malformed'] as const){failure=mode;const startCount=dispatches.length;const result=await runQuery('FAIL_'+mode,{},3);assert.equal(result.status,'partial');assert.ok(result.results[0].sources.some((s:any)=>s.source_id==='serpapi'&&s.status==='success'));assert.ok(result.results[0].sources.some((s:any)=>s.source_id==='tidal-folio'&&s.status==='error'));assert.equal(dispatches.length-startCount,mode==='auth'?2:3);assert.equal(await(await request(publicPath)).text(),html);}failure='none';checks.push('401/503/malformed source failures preserve baseline source and exact published bytes');
 assert.equal(await count(),dispatches.length);
 const ledger=(await db.prepare('SELECT provider,operation,state,COUNT(*) AS n FROM runtime_provider_requests GROUP BY provider,operation,state ORDER BY provider,operation,state').all()).results;
 const snapshots=(await db.prepare('SELECT parameters_json,payload_json FROM runtime_snapshots').all()).results;
 for(const secret of [fixtureKey,dynamicToken,'TEST_SERPAPI_CHALLENGE_KEY'])assert.ok(!JSON.stringify(snapshots).includes(secret),'persisted secret');checks.push('private auth/catalog secrets absent from D1 snapshots and public MCP');
 const consumed=dispatches.length;backend='serpapi';await mf!.dispose();mf=undefined;await start();assert.equal(await count(),consumed);assert.equal(await(await request(publicPath)).text(),html);assert.equal((await request(publicPath,{method:'HEAD'})).status,200);checks.push('process restart with Tidal removed from production registry preserves persisted mixed-source page');
 await request('/__fixture/clock',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({now:deadline})});
 assert.equal((await request(publicPath)).status,410);const expiredHtml=await(await request(publicPath)).text();assert.ok(!expiredHtml.includes('Tidal refill bottle'));assert.ok(!expiredHtml.includes('tidal-shop.example'));assert.ok(!expiredHtml.includes('href="https://www.amazon.com'));assert.equal((await request(publicPath,{method:'HEAD'})).status,410);assert.equal(dispatches.length,consumed);assert.equal(await count(),consumed);checks.push('saved exact minimum source deadline expires with410 after removal, no source/purchase facts and zero dispatch');
 assert.deepEqual(await frozenHashes(),beforeHashes);const afterFreeze=runFreeze();assert.equal(afterFreeze,beforeFreeze);
 const report={passed:true,source_revision:sourceRevision,protocol_revision:'8af8cf4',bundle_sha256:hash(await readFile(bundle)),baseline_revision:'8fcf2ca',engine_transition:{path:'runtime/src/core/catalog-engine.ts',from:'e864bc83cfa8fdeba7c4a044ba8dd2e65e38cc77e4d26999cd3a735ff9262881',to:'f9770eecc55ed1d2319588767dfb8282755f8be328b25fb9ad6ceb4ae3051477',reason:'Coordinator-adjudicated shared ingestion identity hardening; sealed protocol and original105baseline preserved'},verified_hashes:beforeHashes,freeze_before:beforeFreeze,freeze_after:afterFreeze,discovery_sha256:hash(JSON.stringify(discovery)),instructions_sha256:hash(initialized.instructions),checks,actual_dispatches:dispatches,ledger,ledger_rows:consumed,publication:{path:publicPath,ordered_product_refs:refs,source_min_deadline:deadline,saved_snapshot_sha256:hash(stored.items_json),html_sha256:hash(html)},real_provider_requests:0,provenance:'Independent internal evaluator + fresh Luna adapter exercise, intercepted fictional APIs; external-human and installed-ChatGPT visits unproven.'};
 await mkdir(dirname(reportPath),{recursive:true});await writeFile(reportPath,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:true,checks:checks.length,dispatches:consumed,real_provider_requests:0}));
}finally{await mf?.dispose();await rm(temp,{recursive:true,force:true});}
