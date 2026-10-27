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
const fixtureKey='TEST_CREATORS_PRIVATE_SECRET',clientId='TEST_CREATORS_PRIVATE_ID',dynamicToken='TEST_DYNAMIC_ACCESS_TOKEN';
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
function safeWire(value:unknown){const text=JSON.stringify(value);assert.ok(!text.includes(fixtureKey),'secret in model result');assert.ok(!/https?:\/\/(?:www\.)?amazon\.com(?:\/|%2f)/i.test(text),'purchase link in model result');}
async function tool(name:ToolName,input:any,bearer:string,session='TEST_COMPILED_SESSION',validInput=true){
 const result=await rpc('tools/call',{name,arguments:input,_meta:{'openai/session':session}},bearer);assert.equal(result.status,200);assert.ok(result.body?.result?.structuredContent,JSON.stringify(result));safeWire(result.body.result);const output=result.body.result.structuredContent;if(validInput)validateExchange(name,input,output);else contracts[name].output.parse(output);return output;
}
const ok=(output:any)=>{assert.equal(output.status,'success',JSON.stringify(output));return output;};
const search=(version:number,queries:string[],max=queries.length)=>({...mutation(),expected_draft_version:version,draft_mode:'keep',max_upstream_calls:max,queries:queries.map(query=>({query_id:crypto.randomUUID(),query:`TEST COMPILED ${query}`,max_results:10}))});
const count=()=>db.prepare('SELECT COUNT(*) AS n FROM runtime_provider_requests').first('n') as Promise<number>;
async function resetAdmission(){await db.prepare('DELETE FROM runtime_admission').run();}

const temp=await mkdtemp('/tmp/aislemarker-v4-provider-');
const evidence:any[]=[];let mf:Miniflare|undefined;
const sourceRevision=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
const runFreeze=()=>execFileSync(process.execPath,[resolve(runtime,'scripts/freeze-v4-client.ts'),'--check'],{cwd:root,encoding:'utf8'}).trim();
async function sharedHashes(){
 const files:string[]=[];
 async function walk(path:string){for(const entry of await readdir(resolve(root,path),{withFileTypes:true})){const rel=path+'/'+entry.name;if(entry.isDirectory())await walk(rel);else if(rel.endsWith('.ts'))files.push(rel);}}
 await walk('runtime/src/core');await walk('runtime/src/contracts');
 for(const name of ['types','identity','observation','urls','registry'])files.push(`runtime/src/providers/${name}.ts`);
 for(const name of ['access','v4-tools','v4-service','catalog-pages','catalog-render'])files.push(`runtime/src/worker/${name}.ts`);
 const result:Record<string,string>={};for(const file of files.sort()){const current=await readFile(resolve(root,file));const baseline=execFileSync('git',['show','ca71595:'+file],{cwd:root});assert.equal(hash(current),hash(baseline),'Shared engine/SDK changed: '+file);result[file]=hash(current);}return result;
}
const freezeBefore=runFreeze(),sharedBefore=await sharedHashes();
try{
 for(const mode of ['replacement','federation']){
  const federation=mode==='federation',path=resolve(temp,mode+'.mjs');let disabled=false,failRetailer=false;
  const dispatches:{host:string;operation:string;query?:string;status:number}[]=[];
  const alias=resolve(temp,'federated-registration.ts');
  await writeFile(alias,`import {ProviderRegistry} from ${JSON.stringify(resolve(runtime,'src/providers/registry.ts'))};
import {creatorsAmazonProvider} from ${JSON.stringify(resolve(runtime,'src/providers/creators-amazon.ts'))};
import {retailerFixtureProvider} from ${JSON.stringify(resolve(runtime,'src/providers/retailer-fixture.ts'))};
export function configuredProviders(env){return new ProviderRegistry([creatorsAmazonProvider({clientId:env.CREATORS_CLIENT_ID??'',clientSecret:env.CREATORS_CLIENT_SECRET??'',partnerTag:env.AMAZON_ASSOCIATES_TAG}),...(env.TEST_RETAILER_KEY?[retailerFixtureProvider(env.TEST_RETAILER_KEY)]:[])]);}`);
  await build({absWorkingDir:runtime,entryPoints:['src/worker/index.ts'],bundle:true,format:'esm',platform:'browser',target:'es2023',external:['cloudflare:*','node:*'],outfile:path,logLevel:'silent',plugins:federation?[{name:'declared-backend-registration-only',setup(builder){builder.onResolve({filter:/configured$/},args=>resolve(args.resolveDir,args.path)===resolve(runtime,'src/providers/configured')?{path:alias}:undefined);}}]:[]});
  const modules=await v4WorkerModules(path);
  function creatorItem(n:number,barcode?:string){return{asin:`B00000000${n}`,itemInfo:{title:{displayValue:n<=2?'TEST SAME TITLE <script>bad()</script>':'TEST SECOND BATCH'},features:{displayValues:['TEST factual feature']},externalIds:barcode?{eans:{displayValues:[barcode]}}:{}},images:{primary:{medium:{url:'https://m.media-amazon.com/images/I/fixture.jpg'}}},offersV2:{listings:[{isBuyBoxWinner:true,availability:{type:'IN_STOCK'},price:{money:{amount:n===1?0:n*10,currency:'USD'}}}]}};}
  const options=()=>convertV4MiniflareOptions({resourcePersistencePath:resolve(temp,mode+'-db'),workers:[{
   name:'entry',modules:true,compatibilityDate:'2026-10-18',script:`export default{fetch(request,env){const url=new URL(request.url);url.protocol='https:';url.host='aislemarker.xyz';const headers=new Headers(request.headers);headers.set('host','aislemarker.xyz');return env.COMPILED.fetch(new Request(url,{method:request.method,headers,body:request.body,redirect:'manual'}));}}`,serviceBindings:{COMPILED:'production'},
  },{name:'production',modules,compatibilityDate:'2026-10-18',compatibilityFlags:['nodejs_compat','global_fetch_strictly_public'],d1Databases:{DB:'provider-db'},kvNamespaces:{OAUTH_KV:'provider-kv'},bindings:{SESSION_SECRET:'TEST_FIXTURE_V4_PROVIDER_SESSION_32_BYTES',SERPAPI_API_KEY:'TEST_PRESENT_BUT_MUST_NOT_DISPATCH',CATALOG_BACKEND:'creators',LIVE_REQUESTS:disabled?'false':'true',DAILY_CAP:'30',MONTHLY_CAP:'30',LIFETIME_CAP:'30',WORKSPACE_CAP:'30',...(disabled?{}:{CREATORS_CLIENT_ID:clientId,CREATORS_CLIENT_SECRET:fixtureKey,AMAZON_ASSOCIATES_TAG:'testfixture-20',...(federation?{TEST_RETAILER_KEY:'TEST_RETAILER_PRIVATE_KEY'}:{})})},
   outboundService:async(request)=>{
    const url=new URL(request.url);assert.ok(['api.amazon.com','creatorsapi.amazon','catalog-retailer.example.test'].includes(url.hostname),'Unexpected outbound host '+url.hostname);
    if(url.hostname==='api.amazon.com'){assert.equal(url.pathname,'/auth/o2/token');assert.equal(request.method,'POST');const body:any=await request.json();assert.equal(body.client_id,clientId);assert.equal(body.client_secret,fixtureKey);assert.equal(body.scope,'creatorsapi::default');dispatches.push({host:url.hostname,operation:'auth',status:200});return Response.json({access_token:dynamicToken,token_type:'bearer',expires_in:3600});}
    if(url.hostname==='creatorsapi.amazon'){assert.equal(url.pathname,'/catalog/v1/searchItems');assert.equal(request.method,'POST');assert.equal(request.headers.get('authorization'),'Bearer '+dynamicToken);const body:any=await request.json();assert.equal(body.marketplace,'www.amazon.com');const query=String(body.keywords);dispatches.push({host:url.hostname,operation:'catalog',query,status:200});const rows=query.includes('SECOND')?[creatorItem(3)]:[creatorItem(1,'4006381333931'),creatorItem(2)];return Response.json({searchResult:{items:rows,totalResultCount:rows.length}});}
    assert.equal(url.pathname,'/v1/catalog');assert.equal(request.method,'GET');assert.equal(request.headers.get('authorization'),'Bearer TEST_RETAILER_PRIVATE_KEY');const query=url.searchParams.get('term')??'';dispatches.push({host:url.hostname,operation:'catalog',query,status:failRetailer?500:200});if(failRetailer)return new Response('TEST fixture source failure',{status:500});
    const rows=query.includes('SECOND')?[{sku:'TEST-SKU-D',label:'TEST SECOND BATCH',amount_minor:500,currency:'USD',stock_state:'unavailable',sponsored:false}]:[{sku:'TEST-SKU-A',label:'TEST SAME TITLE',amount_minor:1250,currency:'USD',barcode:'4006381333931',stock_state:'available',sponsored:false,image_url:'https://images-retailer.example.test/images/a.jpg'},{sku:'TEST-SKU-C',label:'TEST SAME TITLE',amount_minor:2500,currency:'USD',barcode:'5901234123457',stock_state:'available',sponsored:false}];return Response.json({inventory:{records:rows,next_page:null,total:rows.length}});
   }}]});
  const start=async()=>{mf=new Miniflare(options());db=await mf.getD1Database('DB','production');compiled=await mf.getWorker('entry');};
  await start();
  for(const file of(await readdir(resolve(runtime,'migrations'))).filter(x=>x.endsWith('.sql')).sort()){const sql=(await readFile(resolve(runtime,'migrations',file),'utf8')).replace(/^\s*--.*$/gm,'');for(const part of sql.split(';').map(x=>x.trim()).filter(Boolean))await db.prepare(part).run();}
  const owner=await token('owner-'+mode),attacker=await token('attacker-'+mode);
  const discovery=(await rpc('tools/list',{},owner)).body.result.tools;assert.deepEqual(discovery,toolDefinitions());
  const init=(await rpc('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'TEST_FROZEN_CLIENT',version:'4'}},owner)).body.result;assert.equal(init.instructions,instructions);
  const opened=ok(await tool('open_workspace',{...mutation(),action:'create'},owner));const workspace_id=opened.workspace.workspace_id;
  assert.equal((await tool('get_list_state',{contract_version:'4.0.0',workspace_id},attacker)).status,'error');assert.equal(dispatches.length,0);
  const zero=await tool('search_products',search(0,['ZERO_MISS'],0),owner);assert.equal(zero.status,'error');assert.equal(dispatches.length,0);assert.equal(await count(),0);
  const budget=federation?3:2;
  const first=ok(await tool('search_products',search(0,['FIRST'],budget),owner));assert.equal(first.products.length,federation?3:2);
  const shared=first.products.find((item:any)=>item.identity.gtin==='04006381333931');assert.ok(shared);assert.equal(shared.offers.length,federation?2:1);
  assert.equal(new Set(first.products.map((item:any)=>item.identity.canonical_id)).size,first.products.length);
  if(federation){assert.deepEqual(shared.offers.map((offer:any)=>offer.price).sort((a:number,b:number)=>a-b),[0,12.5]);assert.equal(new Set(shared.offers.map((offer:any)=>offer.merchant_id)).size,2);}
  const second=ok(await tool('search_products',search(first.workspace.draft_version,['SECOND'],budget),owner));
  const secondCreator=second.products.find((item:any)=>item.offers.some((offer:any)=>offer.source.source_id==='creators_amazon'));assert.ok(secondCreator);
  const refs=[secondCreator.product_ref,shared.product_ref],beforeLocal=dispatches.length;
  const edited=ok(await tool('edit_list',{...mutation(),expected_draft_version:second.workspace.draft_version,product_refs:refs,label:'TEST PROVIDER ORDER'},owner));assert.deepEqual(edited.workspace.draft_product_refs,refs);
  const state=ok(await tool('get_list_state',{contract_version:'4.0.0'},owner));assert.deepEqual(state.workspace.draft_product_refs,refs);
  const pubArgs={...mutation(),expected_draft_version:edited.workspace.draft_version,selection:{kind:'draft'},affiliate_mode:'allow_unmonetized'};
  const published=ok(await tool('publish_list',pubArgs,owner));assert.deepEqual(ok(await tool('publish_list',pubArgs,owner)),published);
  const publicPath=new URL(published.publication.results_url).pathname,response=await request(publicPath);assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');const html=await response.text();assert.ok(html.indexOf('TEST SECOND BATCH')<html.indexOf('TEST SAME TITLE'));assert.ok(!html.includes('<script>bad()'));assert.match(html,/USD\s0\.00/);
  const stored:any=await db.prepare('SELECT r.items_json,r.expires_at FROM runtime_revisions r JOIN runtime_lists l ON r.list_id=l.id WHERE l.slug=?').bind(publicPath.slice(6)).first();const saved=JSON.parse(stored.items_json);assert.deepEqual(saved.items.map((item:any)=>item.product.product_ref),refs);
  for(const item of saved.items)for(const link of item.links)assert.ok(html.includes(`href="${link.url.replaceAll('&','&amp;')}"`));
  const mixed=saved.items.find((item:any)=>item.product.product_ref===shared.product_ref);assert.equal(mixed.links.length,federation?2:1);
  assert.equal((await request(publicPath,{method:'HEAD'})).status,200);assert.equal(dispatches.length,beforeLocal);assert.equal(await count(),dispatches.length);
  assert.equal(dispatches.filter(row=>row.host==='serpapi.com').length,0);
  const privateResults=JSON.stringify([first,second,state,published]);for(const secret of [fixtureKey,clientId,dynamicToken,'TEST_RETAILER_PRIVATE_KEY'])assert.ok(!privateResults.includes(secret));
  if(federation){failRetailer=true;const partial=await tool('search_products',search(published.workspace.draft_version,['PARTIAL'],budget),owner);assert.equal(partial.status,'partial');assert.ok(partial.results.some((result:any)=>result.sources.some((source:any)=>source.status==='error')));assert.equal(await(await request(publicPath)).text(),html);failRetailer=false;}
  const current=ok(await tool('get_list_state',{contract_version:'4.0.0'},owner)),beforeCold=dispatches.length;
  const cold=await tool('search_products',search(current.workspace.draft_version,['AUTH_BUDGET_ONLY'],1),owner);assert.equal(cold.status,'error');assert.equal(dispatches.length,beforeCold+1);assert.equal(dispatches.at(-1)!.operation,'auth');assert.equal(await count(),dispatches.length);
  const consumed=dispatches.length;disabled=true;await mf!.dispose();mf=undefined;await start();assert.equal(await count(),consumed);assert.equal(await(await request(publicPath)).text(),html);assert.equal(dispatches.length,consumed);
  const deadline=Date.parse(published.publication.expires_at);assert.equal(deadline,stored.expires_at);const maxSource=Math.max(...mixed.product.offers.map((offer:any)=>Date.parse(offer.source.expires_at)));if(federation)assert.ok(maxSource>deadline);
  await request('/__fixture/clock',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({now:deadline})});
  const expired=await request(publicPath);assert.equal(expired.status,410);const expiredHtml=await expired.text();assert.ok(!expiredHtml.includes('TEST SAME TITLE'));assert.ok(!expiredHtml.includes('<img'));assert.ok(!expiredHtml.includes('href="https://www.amazon.com'));assert.ok(!expiredHtml.includes('shop-retailer.example.test'));
  const head=await request(publicPath,{method:'HEAD'});assert.equal(head.status,410);assert.equal(await head.text(),'');assert.equal(dispatches.length,consumed);assert.equal(await count(),consumed);
  evidence.push({mode,registration:federation?'Temporary declared backend registration module alias only':'Actual production configuredProviders with CATALOG_BACKEND=creators',bundle_sha256:hash(await readFile(path)),discovery_sha256:hash(JSON.stringify(discovery)),instructions_sha256:hash(init.instructions),first_products:first.products.length,shared_offers:shared.offers.length,ordered_selection:refs,published_expiry:published.publication.expires_at,dispatch_log:dispatches,fake_dispatches:consumed,ledger_rows:await count(),serpapi_dispatches:0,restart_preserved:true,exact_expiry:true});
  if(!federation){const target=resolve(root,'dist/runtime/v4/worker-t10.mjs');await mkdir(dirname(target),{recursive:true});await writeFile(target,await readFile(path));}
  await mf!.dispose();mf=undefined;
 }
 assert.deepEqual(await sharedHashes(),sharedBefore);const freezeAfter=runFreeze();assert.equal(freezeAfter,freezeBefore);
 const report={passed:true,source_revision:sourceRevision,shared_engine_sdk_hashes:sharedBefore,freeze_before:freezeBefore,freeze_after:freezeAfter,configurations:evidence,real_provider_requests:0,notes:['Every catalog/auth request intercepted; all products are explicitly synthetic TEST fixtures.','Federation differs only in backend registration module; fictional retailer is absent production configuredProviders.','Shared engine/SDK/contract/Worker behavior hashes match accepted ca71595; only Env declarations and provider registration extend production configuration.','Client/schema/instructions/package hashes unchanged; no installed-host acceptance, real source eligibility, deployment or merchant click claimed.']};await mkdir(dirname(reportPath),{recursive:true});await writeFile(reportPath,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:true,configurations:evidence.map(item=>({mode:item.mode,fake:item.fake_dispatches,rows:item.ledger_rows})),real:0}));
}finally{try{await mf?.dispose();}finally{await rm(temp,{recursive:true,force:true});}}
