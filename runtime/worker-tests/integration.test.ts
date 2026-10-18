import { env, exports } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, expect, it } from 'vitest';
import { CatalogCore } from '../src/core/service';
import { CoreStore } from '../src/core/store';
import { DAY, id, type JsonObject } from '../src/core/model';
import { ToolAdapter } from '../src/worker/tools';
import worker, { adapter, type Env } from '../src/worker/index';
import { renderList } from '../src/worker/render';
import { issueToken, rpc as oauthRpc } from './oauth-fixture';
const db=Reflect.get(env,'DB') as D1Database;
const secret='TEST_FIXTURE_SESSION_SECRET_32_BYTES_LONG';
const store=new CoreStore(db);
beforeAll(async()=>{await applyD1Migrations(db,Reflect.get(env,'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1]);});
beforeEach(async()=>{const tables=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'runtime_%'").all<{name:string}>();await db.batch(tables.results.map(t=>db.prepare(`DELETE FROM ${t.name}`)));});
function harness(failure=false,ttlMs=3_600_000) {
 let now=Date.now(),calls=0;const urls:URL[]=[];
 const create=()=>new ToolAdapter(new CatalogCore(store,{apiKey:'TEST_FIXTURE_PROVIDER_SECRET',liveRequests:true,associatesTag:'aislemarker-20',ttlMs},()=>now,async(url)=>{
  calls++;if(failure)throw new Error('TEST FIXTURE ambiguous dispatch');
  const u=new URL(url);urls.push(u);
  if(u.searchParams.get('engine')==='amazon_product')return Response.json({product_results:{asin:u.searchParams.get('asin'),title:'TEST FIXTURE detailed',sponsored:false,extracted_price:20,rating:4.3},about_item:['TEST FIXTURE description'],product_details:{manufacturer:'TEST FIXTURE maker',item_model_number:'TEST-1'},reviews_information:{authors_reviews:[{text:'TEST FIXTURE review',rating:4,verified_purchase:true}]}});
  return Response.json({organic_results:Array.from({length:4},(_,i)=>({asin:`B00000000${i+1}`,title:`TEST FIXTURE product ${i+1}`,sponsored:false,extracted_price:i*10,rating:4.3,reviews:12,prime:true,thumbnail:'https://m.media-amazon.com/images/I/test-fixture.jpg',specs:{port:'HDMI'},link:`https://www.amazon.com/dp/B00000000${i+1}`}))});
 }),secret,'local',true); // Authenticated fixture context; production boundary tested separately.
 return {create,urls,calls:()=>calls,advance:(ms:number)=>{now+=ms;}};
}
const meta={'openai/session':'TEST_FIXTURE_CONVERSATION'};
const mutation=()=>({contract_version:'3.0.0',client_request_id:id()});
const query=()=>({query_id:id(),query:'TEST FIXTURE hub',max_results:4});
let integrationToken: Promise<string> | undefined;
async function bearer() {
 integrationToken ??= issueToken('integration').then(result=>result.accessToken);
 return integrationToken;
}
async function searched(h= harness()) {
 const tool=h.create(),args={...mutation(),expected_draft_version:0,queries:[query()],max_upstream_calls:1};
 const r=await tool.call('search_products',args,meta);expect(r.structuredContent.status,JSON.stringify(r)).toBe('success');
 return {h,args,data:r.structuredContent as any};
}
it('initializes MCP 3.0 and discovers exactly the five public catalog/list tools',async()=>{
 const list=await rpc('tools/list');expect(list.result.tools.map((t:any)=>t.name)).toEqual(['open_workspace','search_products','get_list_state','edit_list','publish_list']);
 const init=await rpc('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'TEST_FIXTURE_CLIENT',version:'1'}});expect(init.result.serverInfo).toMatchObject({name:'AisleMarker',version:'3.0.0'});
});
it('rejects MCP calls without a bearer grant before dispatch',async()=>{
 const response=await exports.default.fetch(new Request('https://aislemarker.xyz/mcp',{method:'POST',headers:{'content-type':'application/json',accept:'application/json, text/event-stream','mcp-protocol-version':'2025-03-26'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list',params:{}})}),env as Env,{} as ExecutionContext);
 expect(response.status).toBe(401);
 expect((await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<{n:number}>())!.n).toBe(0);
});
it('serves the exact ChatGPT domain challenge token as plain text',async()=>{
 const response=await exports.default.fetch(new Request('https://aislemarker.xyz/.well-known/openai-apps-challenge'),env as Env,{} as ExecutionContext);
 expect(response.status).toBe(200);
 expect(response.headers.get('content-type')).toContain('text/plain');
 expect(await response.text()).toBe('TEST_OPENAI_CHALLENGE_TOKEN');
});
it('associates stateless MCP calls with the validated OAuth bearer grant without returning a private token',async()=>{
 const args={...mutation(),action:'create'};
 const token=await bearer();
 const a=await rpc('tools/call',{name:'open_workspace',arguments:args,_meta:meta},token);
 const workspace_id=a.result.structuredContent.workspace.workspace_id;
 const b=await rpc('tools/call',{name:'get_list_state',arguments:{contract_version:'3.0.0',workspace_id},_meta:meta},token);
 expect(a.result.structuredContent.status,JSON.stringify(a)).toBe('success');
 expect(b.result.structuredContent.workspace.workspace_id).toBe(workspace_id);
 expect(JSON.stringify(a)).not.toContain('aislemarker/access');
 expect(JSON.stringify(b)).not.toContain(token);
 const otherToken=(await issueToken('integration-other')).accessToken;
 const isolated=await rpc('tools/call',{name:'get_list_state',arguments:{contract_version:'3.0.0',workspace_id},_meta:meta},otherToken);
 expect(isolated.result.structuredContent.status).toBe('error');
});
it('maps metered search, full product data and replay with no extra calls',async()=>{
 const {h,args,data}=await searched();expect(data.accounting.dispatched_calls).toBe(1);expect(data.accounting.confirmed_consumed_calls).toBe(1);
 expect(data.products[0].price).toBe(0);expect(data.products[0].rating).toBe(4.3);expect(data.products[0].attributes).toEqual([{name:'port',value:'HDMI'}]);
 expect(JSON.stringify(data)).not.toMatch(/www\.amazon\.com|api_key|TEST_FIXTURE_PROVIDER_SECRET/);
 const replay=await h.create().call('search_products',args,meta);expect(replay.structuredContent.accounting.reserved_calls).toBe(0);expect(h.calls()).toBe(1);
});
it('enforces session isolation and private capability rotation',async()=>{
 const h=harness(),tool=h.create();const opened=await tool.call('open_workspace',{...mutation(),action:'create'});
 expect(opened.structuredContent.status).toBe('success');const privateAccess=(opened as any)._meta['aislemarker/access'];
 expect(JSON.stringify(opened.structuredContent)).not.toContain(privateAccess.capability);
 const args={contract_version:'3.0.0',workspace_id:privateAccess.workspace_id};
 expect((await h.create().call('get_list_state',args,meta)).structuredContent.status).toBe('error');
 const capabilityMeta={'aislemarker/workspace_capability':privateAccess.capability};
 expect((await h.create().call('get_list_state',args,capabilityMeta)).structuredContent.status).toBe('success');
 const rotated=await h.create().call('open_workspace',{...args,...mutation(),action:'rotate_capability'},capabilityMeta);
 expect(rotated.structuredContent.status).toBe('success');
 expect((await h.create().call('get_list_state',args,capabilityMeta)).structuredContent.status).toBe('error');
});
it('keeps every ambiguous provider attempt counted and reports it',async()=>{
 const h=harness(true),out=await h.create().call('search_products',{...mutation(),expected_draft_version:0,queries:[query()],max_upstream_calls:1},meta);
 expect(out.structuredContent.status).toBe('error');expect(out.structuredContent.accounting.possibly_consumed_calls).toBe(1);
 expect((await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<{n:number}>())!.n).toBe(1);
});
it('curates, paginates, publishes, rereads saved HTML and expires without retrieval',async()=>{
 const {h,data}=await searched();const refs=data.products.map((p:any)=>p.product_ref);
 const first=await h.create().call('get_list_state',{contract_version:'3.0.0',page_size:2},meta) as any;
 expect(first.structuredContent.products).toHaveLength(2);expect(first.structuredContent.next_cursor).toBeTruthy();
 const second=await h.create().call('get_list_state',{contract_version:'3.0.0',page_size:2,cursor:first.structuredContent.next_cursor},meta) as any;expect(second.structuredContent.products).toHaveLength(2);expect(second.structuredContent.next_cursor).toBeNull();
 const editArgs={...mutation(),expected_draft_version:data.workspace.draft_version,product_refs:[refs[2],refs[0]],label:'TEST FIXTURE selected'};
 const edit=await h.create().call('edit_list',editArgs,meta) as any;expect(edit.structuredContent.status).toBe('success');
 const repeat=await h.create().call('edit_list',editArgs,meta) as any;expect(repeat.structuredContent.workspace.draft_version).toBe(edit.structuredContent.workspace.draft_version);
 const published=await h.create().call('publish_list',{...mutation(),expected_draft_version:edit.structuredContent.workspace.draft_version,expected_revision:0},meta) as any;
 expect(published.structuredContent.status,JSON.stringify(published)).toBe('success');
 const p=published.structuredContent.publication;expect(p.item_count).toBe(2);expect(JSON.stringify(p)).not.toContain('www.amazon.com');
 const slug=new URL(p.results_url).pathname.slice(6),saved=await h.create().core.publicList(slug);
 const html=renderList(saved,slug,'aislemarker-20');expect(html).toContain('tag=aislemarker-20');expect(html).toContain('As an Amazon Associate');expect(html).toContain('fill-3');expect(html).toContain('rating-meter');expect(html).toContain('TEST FIXTURE selected');expect(html.indexOf('product 3')).toBeLessThan(html.indexOf('product 1'));expect(h.calls()).toBe(1);
 const http=await exports.default.fetch(p.results_url);expect(http.status).toBe(200);expect(await http.text()).toContain('TEST FIXTURE selected');
 h.advance(3_600_001);const expired=await h.create().core.publicList(slug);expect(expired.items).toHaveLength(0);expect(renderList(expired,slug,'aislemarker-20')).not.toContain('href="https://www.amazon.com');expect(h.calls()).toBe(1);
});
it('gets selected details only, honoring field selection and a zero-call cache reread',async()=>{
 const {h,data}=await searched();const ref=data.products[0].product_ref;
 const r=await h.create().call('get_product_details',{...mutation(),product_refs:[ref],fields:['rating'],max_upstream_calls:1},meta) as any;
 expect(r.structuredContent.status,JSON.stringify(r)).toBe('success');expect(r.structuredContent.results[0].product.rating).toBe(4.3);expect(r.structuredContent.results[0].product.price).toBeNull();expect(h.calls()).toBe(2);
 const cached=await h.create().call('get_product_details',{...mutation(),product_refs:[ref],fields:['description'],max_upstream_calls:0},meta) as any;expect(cached.structuredContent.status).toBe('success');expect(h.calls()).toBe(2);
});
it('supports newest and rejects the retired legacy tool at the public MCP boundary',async()=>{
 const h=harness();const bad=await h.create().call('search_products',{...mutation(),expected_draft_version:0,queries:[{...query(),sort:'newest'}],max_upstream_calls:1},meta);
 expect(bad.structuredContent.status).toBe('success');expect(h.urls[0].searchParams.get('s')).toBe('date-desc-rank');expect(h.calls()).toBe(1);
 const before=(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<{n:number}>())!.n;
 const legacy=await rpc('tools/call',{name:'search_amazon_products',arguments:{query:'TEST FIXTURE hub'},_meta:meta});
 expect(legacy.result.isError).toBe(true);expect(legacy.result.content[0].text).toBe('Unknown tool.');
 expect((await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<{n:number}>())!.n).toBe(before);expect(h.calls()).toBe(1);
});
it('rejects oversized bodies and cross-origin requests before provider dispatch',async()=>{
 const large=await exports.default.fetch('https://example.com/api/search',{method:'POST',body:'x'.repeat(32769)});expect(large.status).toBe(413);
 const foreign=await exports.default.fetch('https://example.com/api/search',{method:'POST',headers:{origin:'https://evil.example'}});expect(foreign.status).toBe(403);
 const health=await exports.default.fetch('https://example.com/healthz');expect(health.status).toBe(200);
});
it('scheduled cleanup scrubs expired content but keeps usage and records completion',async()=>{
 const {h}=await searched();h.advance(3_600_001);await store.sweep(h.create().core.clock());
 await worker.scheduled({} as ScheduledController,env as unknown as Env,{} as ExecutionContext);
 expect((await db.prepare('SELECT count(*) AS n FROM runtime_snapshots').first<{n:number}>())!.n).toBe(0);
 expect((await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<{n:number}>())!.n).toBe(1);
 expect(await db.prepare("SELECT completed_at FROM runtime_maintenance WHERE name='cleanup'").first()).toBeTruthy();
});
async function rpc(method:string,params:Record<string,unknown>={},accessToken?:string) {
 const {body}=await oauthRpc(method,params,accessToken??await bearer());
 if(typeof body!=='string')return body as any;
 try{return JSON.parse(body) as any;}catch{return body.split('\n').filter(s=>s.startsWith('data:')).map(s=>JSON.parse(s.slice(5))).findLast(p=>p.id===1);}
}
it('homepage search requires publish consent and preserves only cookie-authorized retries',async()=>{
 const home=await exports.default.fetch('https://example.com/');expect(home.status).toBe(200);expect.soft(await home.text()).toContain('Search &amp; publish list');
 const app=await exports.default.fetch('https://example.com/static/app.js');expect.soft(await app.text()).toContain('publish: true');
 const h=harness();await h.create().legacy({request:{query:'TEST FIXTURE homepage'}},{},id());
 const before=(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<{n:number}>())!.n;
 const workspacesBefore=(await db.prepare('SELECT count(*) AS n FROM runtime_workspaces').first<{n:number}>())!.n;
 const refusedId=id();
 const refuse=await exports.default.fetch('https://example.com/api/search',{method:'POST',headers:{'content-type':'application/json','idempotency-key':refusedId},body:JSON.stringify({query:'TEST FIXTURE homepage'})});
 expect(refuse.status).toBe(422);expect((await refuse.json() as any).status).toBe('invalid_input');expect(refuse.headers.get('set-cookie')).toBeNull();
 expect((await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<{n:number}>())!.n).toBe(before);
 expect((await db.prepare('SELECT count(*) AS n FROM runtime_workspaces').first<{n:number}>())!.n).toBe(workspacesBefore);

 const requestId=id(),body=JSON.stringify({query:'TEST FIXTURE homepage',publish:true});
 const submit=(cookie?:string)=>exports.default.fetch('https://example.com/api/search',{method:'POST',headers:{'content-type':'application/json','idempotency-key':requestId,...(cookie?{cookie}:{})},body});
 const response=await submit(),data=await response.json() as any;
 expect(response.status,JSON.stringify(data)).toBe(200);expect(data.results_url).toBeTruthy();
 const setCookie=response.headers.get('set-cookie')!;
 expect(setCookie).toMatch(/^__Host-aislemarker=[A-Za-z0-9_-]{12,80}\.[A-Za-z0-9_-]{43}; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=86400$/);
 const cookiePair=setCookie.split(';',1)[0]!;
 expect(cookiePair).toMatch(/^__Host-aislemarker=[^;]+$/);
 const workspaceId=cookiePair.slice('__Host-aislemarker='.length).split('.')[0]!;
 const access=await db.prepare('SELECT workspace_id,session_hash FROM runtime_access WHERE workspace_id=?').bind(workspaceId).first<{workspace_id:string;session_hash:string|null}>();
 expect(access).toMatchObject({workspace_id:workspaceId,session_hash:null});

 const repeated=await submit(cookiePair),repeatedData=await repeated.json() as any;
 expect(repeated.status,JSON.stringify(repeatedData)).toBe(200);expect(repeatedData.results_url).toBe(data.results_url);
 expect((await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<{n:number}>())!.n).toBe(before);
 expect(h.calls()).toBe(1);

 const withoutCookie=await submit(),denied=await withoutCookie.json() as any;
 expect(withoutCookie.status).toBe(422);expect(denied.status).toBe('invalid_input');expect(denied.results_url).toBeNull();
 expect(withoutCookie.headers.get('set-cookie')).toBeNull();
 expect((await db.prepare('SELECT count(*) AS n FROM runtime_workspaces').first<{n:number}>())!.n).toBe(workspacesBefore+1);
 expect((await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<{n:number}>())!.n).toBe(before);
 expect(h.calls()).toBe(1);
 const page=await exports.default.fetch(data.results_url);expect(page.status).toBe(200);expect(await page.text()).toContain('View on Amazon');
});
it('replays anonymous workspace creation without a new capability or workspace',async()=>{
 const h=harness(),args={...mutation(),action:'create'};
 const first=await h.create().call('open_workspace',args) as any;
 const second=await h.create().call('open_workspace',args) as any;
 expect(second.structuredContent.workspace.workspace_id).toBe(first.structuredContent.workspace.workspace_id);
 expect(second._meta['aislemarker/access'].capability).toBe(first._meta['aislemarker/access'].capability);
});
it('bounds batched pages and max results, retains keep draft, and rejects stale mutations',async()=>{
 const {h,data}=await searched();
 const response=await h.create().call('search_products',{...mutation(),expected_draft_version:data.workspace.draft_version,queries:[{...query(),pages:2,max_results:1},{...query(),max_results:2}],draft_mode:'keep',max_upstream_calls:1},meta) as any;
 expect(response.structuredContent.status,JSON.stringify(response)).toBe('success');expect(response.structuredContent.products).toHaveLength(2);
 expect(response.structuredContent.results[0].product_refs).toHaveLength(1);expect(response.structuredContent.workspace.draft_product_refs).toEqual(data.workspace.draft_product_refs);
 const stale=await h.create().call('edit_list',{...mutation(),expected_draft_version:0,product_refs:[]},meta) as any;
 expect(stale.structuredContent.error.code).toBe('conflict');
});
it('escapes saved product markup, retains source facts, and never links an arbitrary provider URL',async()=>{
 const {h,data}=await searched();
 const saved=await store.workspace(data.workspace.workspace_id),p=Object.values(saved.state.products)[0]!;
 p.title='<img src=x onerror=alert(1)>';p.sourceData.description='<script>bad</script>';
 await store.saveWorkspace(saved,h.create().core.clock());
 const pub=await h.create().core.publish(saved.id),slug=new URL(pub.url).pathname.slice(6),list=await h.create().core.publicList(slug);
 const html=renderList(list,slug,'aislemarker-20');expect(html).not.toContain('<img src=x');expect(html).toContain('&lt;img');expect(html).not.toContain('<script>bad');
});
it('publishes a fresh immutable URL after an edit and inherits the source deadline',async()=>{
 const {h,data}=await searched();
 const request={...mutation(),expected_draft_version:data.workspace.draft_version,expected_revision:0};
 const first=await h.create().call('publish_list',request,meta) as any;
 const firstUrl=first.structuredContent.publication.results_url,firstSlug=new URL(firstUrl).pathname.slice(6);
 const firstPage=await h.create().core.publicList(firstSlug);
 h.advance(30*60_000);
 const state=await h.create().call('get_list_state',{contract_version:'3.0.0'},meta) as any;
 const second=await h.create().call('publish_list',{...mutation(),expected_draft_version:state.structuredContent.workspace.draft_version,expected_revision:1,label:'TEST FIXTURE republished'},meta) as any;
 expect(second.structuredContent.status,JSON.stringify(second)).toBe('success');
 expect(second.structuredContent.publication.results_url).not.toBe(firstUrl);
 expect(second.structuredContent.publication.expires_at).toBe(first.structuredContent.publication.expires_at);
 expect(await h.create().core.publicList(firstSlug)).toEqual(firstPage);
 expect(state.structuredContent.workspace.replacement_warning).toBeNull();
 expect(h.calls()).toBe(1);
});
it('invalid request identifiers cannot echo Amazon destinations or secrets into errors',async()=>{
 const h=harness();const result=await h.create().call('search_products',{...mutation(),client_request_id:'https://www.amazon.com/dp/B000000001?tag=other-20',expected_draft_version:0,queries:[query()],max_upstream_calls:1},meta) as any;
 expect(result.structuredContent.error.code).toBe('invalid_input');expect(JSON.stringify(result)).not.toContain('amazon.com');expect(h.calls()).toBe(0);
});

it('returns technical detail evidence and review text only when selected',async()=>{
 const {h,data}=await searched();const r=await h.create().call('get_product_details',{...mutation(),product_refs:[data.products[0].product_ref],fields:['attributes','description','reviews'],max_upstream_calls:1},meta) as any;
 expect(r.structuredContent.status,JSON.stringify(r)).toBe('success');
 const p=r.structuredContent.results[0].product;expect(p.attributes).toContainEqual({name:'manufacturer',value:'TEST FIXTURE maker'});expect(p.description).toContain('TEST FIXTURE description');expect(p.reviews).toEqual([{text:'TEST FIXTURE review',rating:4,verified_purchase:true}]);expect(p.price).toBeNull();
});

it('does not advertise or dispatch paid product detail lookups in the SerpApi release',async()=>{
 const result=await rpc('tools/call',{name:'get_product_details',arguments:{...mutation(),product_refs:[id()],max_upstream_calls:10},_meta:meta});
 expect(result.result.isError).toBe(true);expect(result.result.content[0].text).toBe('Unknown tool.');
 expect((await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<{n:number}>())!.n).toBe(0);
 const initialized=await rpc('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'TEST_FIXTURE_CLIENT',version:'1'}});expect(initialized.result.instructions).toContain('Google/web search');
});

// TEST FIXTURE only: ZIP propagation and cache isolation do not use real catalog requests.
it('passes explicit delivery ZIP through MCP and isolates cached results by region',async()=>{
 const h=harness();
 const first=await h.create().call('search_products',{...mutation(),expected_draft_version:0,queries:[{...query(),delivery_zip:'90210',prime_only:true,sort:'rating_desc'}],max_upstream_calls:1},meta) as any;
 expect(first.structuredContent.status).toBe('success');
 expect(h.urls[0].searchParams.get('delivery_zip')).toBe('90210');
 expect(h.urls[0].searchParams.get('shipping_location')).toBe('US');
 expect(h.urls[0].searchParams.get('rh')).toBe('p_85:2470955011');
 expect(h.urls[0].searchParams.get('s')).toBe('review-rank');
 const second=await h.create().call('search_products',{...mutation(),expected_draft_version:first.structuredContent.workspace.draft_version,queries:[{...query(),delivery_zip:'10001'}],max_upstream_calls:1},meta) as any;
 expect(second.structuredContent.status).toBe('success');expect(h.calls()).toBe(2);
 expect(h.urls[1].searchParams.get('delivery_zip')).toBe('10001');
});

it('never exchanges a session creation request ID for an anonymous workspace capability',async()=>{
 const h=harness(),args={...mutation(),action:'create'};
 const victim=await h.create().call('open_workspace',args,meta) as any;
 const attacker=await h.create().call('open_workspace',args) as any;
 expect(victim.structuredContent.status).toBe('success');
 expect(attacker.structuredContent.workspace?.workspace_id).not.toBe(victim.structuredContent.workspace.workspace_id);
 const other=await h.create().call('open_workspace',args,{'openai/session':'TEST_OTHER_SESSION'}) as any;
 expect(other.structuredContent.status).toBe('success');
 expect(other.structuredContent.workspace.workspace_id).not.toBe(victim.structuredContent.workspace.workspace_id);
});

it('rejects foreign selectors on every workspace tool before changing state or reserving calls',async()=>{
 const {h,data}=await searched(),workspace_id=data.workspace.workspace_id;
 const before=await store.workspace(workspace_id);
 const foreign={'openai/session':'TEST_OTHER_SESSION'};
 const cases=[
  ['get_list_state',{contract_version:'3.0.0',workspace_id}],
  ['open_workspace',{...mutation(),workspace_id,action:'rotate_capability'}],
  ['search_products',{...mutation(),workspace_id,queries:[query()],max_upstream_calls:1,expected_draft_version:before.version}],
  ['edit_list',{...mutation(),workspace_id,product_refs:[],expected_draft_version:before.version}],
  ['publish_list',{...mutation(),workspace_id,expected_draft_version:before.version,expected_revision:0}],
 ] as const;
 for(const [name,args] of cases){
  const result=await h.create().call(name,args,foreign) as any;
  expect(result.structuredContent.status,name).toBe('error');
  expect(result.structuredContent.error.code,name).toBe('capability_required');
 }
 expect(await store.workspace(workspace_id)).toEqual(before);
 expect(h.calls()).toBe(1);
});

it('does not expose pre-hardening session rows through the old anonymous admission key',async()=>{
 const h=harness(),tool=h.create(),requestId=id();
 const victim=await tool.call('open_workspace',{...mutation(),action:'create'},meta) as any;
 const workspaceId=victim.structuredContent.workspace.workspace_id;
 const legacyHash=await tool.access.keyed(`admission:local:${requestId}`);
 await db.prepare('UPDATE runtime_access SET creation_hash=? WHERE workspace_id=?').bind(legacyHash,workspaceId).run();
 const attacker=await tool.call('open_workspace',{contract_version:'3.0.0',action:'create',client_request_id:requestId}) as any;
 expect(attacker.structuredContent.status).toBe('error');
 expect(attacker.structuredContent.error.code).toBe('capability_invalid');
 expect(attacker._meta).toBeUndefined();
});

it('scopes request replay by workspace and rejects a changed body without dispatch',async()=>{
 const {h,args,data}=await searched();
 const changed=await h.create().call('search_products',{...args,queries:[{...args.queries[0],query:'TEST FIXTURE altered'}]},meta) as any;
 expect(changed.structuredContent.error.code).toBe('idempotency_mismatch');
 expect(h.calls()).toBe(1);
 const other=await h.create().call('search_products',args,{'openai/session':'TEST_OTHER_SESSION'}) as any;
 expect(other.structuredContent.status).toBe('success');
 expect(other.structuredContent.workspace.workspace_id).not.toBe(data.workspace.workspace_id);
 expect(other.structuredContent.accounting.dispatched_calls).toBe(0);
 expect(h.calls()).toBe(1);
});

it('does not replay cached search facts after their original source deadline',async()=>{
 const {h}=await searched();
 h.advance(50*60_000);
 const args={...mutation(),expected_draft_version:0,queries:[query()],max_upstream_calls:0};
 const lateMeta={'openai/session':'TEST_LATE_CACHE_SESSION'};
 const cached=await h.create().call('search_products',args,lateMeta) as any;
 expect(cached.structuredContent.status).toBe('success');expect(h.calls()).toBe(1);
 h.advance(11*60_000);
 const replay=await h.create().call('search_products',args,lateMeta) as any;
 expect(replay.structuredContent.status).toBe('error');
 expect(replay.structuredContent.error.code).toBe('source_expired');
 expect(JSON.stringify(replay)).not.toContain('TEST FIXTURE product');expect(h.calls()).toBe(1);
});

it('serves expired publications as HTTP 410 without source payload or affiliate anchors',async()=>{
 const {h}=await searched();
 const published=await h.create().core.publish((await h.create().access.resolve(meta)).row.workspace_id);
 await db.prepare('UPDATE runtime_revisions SET expires_at=?').bind(Date.now()-1).run();
 const response=await exports.default.fetch(published.url);
 expect(response.status).toBe(410);
 const html=await response.text();
 expect(html).toContain('Product content expired');
 expect(html).not.toContain('TEST FIXTURE product');
 expect(html).not.toContain('href="https://www.amazon.com');
 expect(response.headers.get('cache-control')).toBe('no-store');
});

it('paginates search batches and binds cursors to the requested page size',async()=>{
 const {h,data}=await searched();let version=data.workspace.draft_version;
 for(let i=0;i<3;i++) {
  const result=await h.create().call('search_products',{...mutation(),expected_draft_version:version,queries:[query()],draft_mode:'keep',max_upstream_calls:0},meta) as any;
  expect(result.structuredContent.status).toBe('success');version=result.structuredContent.workspace.draft_version;
 }
 const first=await h.create().call('get_list_state',{contract_version:'3.0.0',page_size:2},meta) as any;
 expect(first.structuredContent.search_batches).toHaveLength(2);
 const cursor=first.structuredContent.next_cursor;
 const wrongSize=await h.create().call('get_list_state',{contract_version:'3.0.0',page_size:3,cursor},meta) as any;
 expect(wrongSize.structuredContent.status).toBe('error');
 const second=await h.create().call('get_list_state',{contract_version:'3.0.0',page_size:2,cursor},meta) as any;
 expect(second.structuredContent.search_batches).toHaveLength(2);
 expect(second.structuredContent.next_cursor).toBeNull();
 expect(new Set([...first.structuredContent.search_batches,...second.structuredContent.search_batches].map(b=>b.search_batch_id)).size).toBe(4);
 expect(h.calls()).toBe(1);
});


it('retains production catalog facts, publication and replay for 24 hours from retrieval',async()=>{
 expect(adapter(env as Env).core.config.ttlMs).toBe(DAY);
 const {h,data}=await searched(harness(false,DAY));
 const retrieved=Date.parse(data.products[0].retrieved_at);
 expect(Date.parse(data.products[0].expires_at)-retrieved).toBe(DAY);
 expect(data.products[0].freshness.every(f=>Date.parse(f.expires_at)-Date.parse(f.retrieved_at)===DAY)).toBe(true);
 h.advance(2*3_600_000);
 const args={...mutation(),expected_draft_version:data.workspace.draft_version,expected_revision:0};
 const published=await h.create().call('publish_list',args,meta) as any;
 expect(published.structuredContent.status).toBe('success');
 expect(Date.parse(published.structuredContent.publication.expires_at)).toBe(retrieved+DAY);
 h.advance(DAY-2*3_600_000-1);
 const replay=await h.create().call('publish_list',args,meta) as any;
 expect(replay.structuredContent.status).toBe('success');
 expect(replay.structuredContent.publication.expires_at).toBe(published.structuredContent.publication.expires_at);
 const slug=new URL(replay.structuredContent.publication.results_url).pathname.slice(6);
 expect((await h.create().core.publicList(slug)).status).toBe('active');
 h.advance(1);
 expect((await h.create().core.publicList(slug)).status).toBe('expired');
 expect(h.calls()).toBe(1);
});
it('persists anonymous page views and only valid published-product clicks',async()=>{
 const {h,data}=await searched();
 const published=await h.create().call('publish_list',{...mutation(),workspace_id:data.workspace.workspace_id,expected_draft_version:data.workspace.draft_version,expected_revision:0},meta);
 const result=published.structuredContent as any;
 const url=result.publication?.results_url;
 expect(url,JSON.stringify(result)).toBeTruthy();
 const slug=new URL(url).pathname.split('/').pop();
 const send=(body:unknown,origin='https://aislemarker.xyz')=>exports.default.fetch(new Request('https://aislemarker.xyz/api/events',{method:'POST',headers:{'content-type':'application/json',origin},body:JSON.stringify(body)}),env as Env,{} as ExecutionContext);
 expect((await exports.default.fetch(new Request(url),env as Env,{} as ExecutionContext)).status).toBe(200);
 expect((await exports.default.fetch(new Request(url,{method:'HEAD'}),env as Env,{} as ExecutionContext)).status).toBe(200);
 expect((await send({search_id:slug,asin:'B000000001'})).status).toBe(204);
 expect((await send({search_id:slug,asin:'B000000099'})).status).toBe(400);
 expect((await send({search_id:slug,asin:'B000000001',visitor:'private'})).status).toBe(400);
 expect((await send({search_id:slug,asin:'B000000001'},'https://other.example')).status).toBe(403);
 expect((await send(null)).status).toBe(400);
 expect((await db.prepare('SELECT event,count FROM runtime_site_metrics ORDER BY event').all()).results).toEqual([{event:'amazon_click',count:1},{event:'list_view',count:1}]);
});
