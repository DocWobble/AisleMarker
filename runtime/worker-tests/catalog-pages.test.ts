import { env } from 'cloudflare:workers';
import { applyD1Migrations,createExecutionContext,waitOnExecutionContext } from 'cloudflare:test';
import { beforeAll,beforeEach,describe,expect,it,vi } from 'vitest';
import worker,{type Env} from '../src/worker/index';
import { CatalogCore } from '../src/core/service';
import { CatalogPages } from '../src/worker/catalog-pages';
import { LocalWorkspaceOperations } from '../src/core/local-workspace';
import { CatalogEngine } from '../src/core/catalog-engine';
import { CoreStore } from '../src/core/store';
import { ProviderRegistry } from '../src/providers/registry';
import { settings,id } from '../src/core/model';
import type { StoredCatalogProduct } from '../src/core/catalog';
import { searchInput } from '../src/contracts/v4/operations';
import { exampleOrganicProvider,exampleInventoryProvider } from '../test/provider-sdk-example';
const db=Reflect.get(env,'DB') as D1Database,secret='TEST_FIXTURE_SESSION_SECRET_32_BYTES_LONG';
let now=Date.UTC(2026,9,26),calls=0;
beforeAll(async()=>applyD1Migrations(db,Reflect.get(env,'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1]));
beforeEach(async()=>{now=Date.UTC(2026,9,26);calls=0;const tables=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'runtime_%'").all<{name:string}>();await db.batch(tables.results.map(({name})=>db.prepare(`DELETE FROM ${name}`)));});
async function snapshot(){
 const registrations=[exampleOrganicProvider('TEST_FIXTURE_PUBLIC_KEY'),exampleInventoryProvider('TEST_FIXTURE_PUBLIC_OTHER_KEY')];
 registrations.forEach((r,index)=>{r.adapter.searchPage=async()=>({items:[{merchantId:r.adapter.descriptor.merchants[0]!.id,record:{nativeId:`TEST_NATIVE_${index}`,title:`TEST FIXTURE product ${index}`,price:index,currency:'USD',sponsored:false,destination:`https://${index?'shop-b':'shop-a'}.example.test/item/test`}}],nextCursor:null,exhausted:true});});
 const store=new CoreStore<StoredCatalogProduct>(db),engine=new CatalogEngine(store,new ProviderRegistry(registrations),settings({liveRequests:true}),()=>now,async()=>{calls++;throw new Error('No provider fetch expected');});
 const workspace=await engine.createWorkspace(),window={createdAt:now,expiresAt:now+3600000};
 await engine.search(workspace.id,searchInput.parse({contract_version:'4.0.0',client_request_id:id(),expected_draft_version:0,max_upstream_calls:0,queries:[{query_id:id(),query:'TEST fixture product'}],draft_mode:'replace'}),window.expiresAt,'TEST_OWNER');
 const local=new LocalWorkspaceOperations(store,engine.registry,engine.config,()=>now),result=await local.publish(workspace.id,{contract_version:'4.0.0',client_request_id:id(),expected_draft_version:1,selection:{kind:'draft'},affiliate_mode:'allow_unmonetized'},window);
 const slug=new URL(result.publication.results_url).pathname.split('/').at(-1)!,page=await local.publicList(slug);
 return{slug,page,id:result.publication.list_id};
}
const request=(path:string,init:RequestInit={})=>new Request(`https://aislemarker.xyz${path}`,init);
const controller=()=>new CatalogPages(db,secret,(page)=>({html:page.status==='active'?`<p>TEST ACTIVE ${page.items.length}</p>`:'<p>TEST EXPIRED</p>',imageOrigins:['https://images.example.test']}),()=>now);
describe('public snapshot HTTP controller',()=>{
 it('serves only live public slugs with HEAD parity, anonymous view counts and no provider calls',async()=>{
  const value=await snapshot(),api=controller(),response=await api.page(request(`/list/${value.slug}`),value.slug);expect(response.status).toBe(200);expect(await response.text()).toContain('TEST ACTIVE 2');expect(response.headers.get('content-security-policy')).toContain('https://images.example.test');expect(response.headers.get('cache-control')).toBe('no-store');
  const head=await api.page(request(`/list/${value.slug}`,{method:'HEAD'}),value.slug);expect(head.status).toBe(200);expect(await head.text()).toBe('');
  expect(await db.prepare("SELECT count FROM runtime_site_metrics WHERE event='list_view'").first('count')).toBe(1);expect(calls).toBe(0);
  expect((await api.page(request(`/list/${value.id}`),value.id)).status).toBe(404);
  now=Date.parse(value.page.expiresAt);const expired=await api.page(request(`/list/${value.slug}`),value.slug);expect(expired.status).toBe(410);expect(await expired.text()).not.toContain('TEST ACTIVE');expect(await db.prepare("SELECT count FROM runtime_site_metrics WHERE event='list_view'").first('count')).toBe(1);
 });
 it('validates exact active links and records only daily click totals without identifiers or calls',async()=>{
  const value=await snapshot(),api=controller(),offer=value.page.items[0]!.links[0]!.offer_ref;
  const event=(body:unknown,origin='https://aislemarker.xyz')=>request('/api/catalog-events',{method:'POST',headers:{'content-type':'application/json',origin},body:JSON.stringify(body)});
  const wrongMime=event({event:'merchant_click',slug:value.slug,offer_ref:offer});wrongMime.headers.set('content-type','application/jsonx');expect((await api.event(wrongMime)).status).toBe(415);
  expect((await api.event(event({event:'merchant_click',slug:value.slug,offer_ref:offer}))).status).toBe(200);
  expect((await api.event(event({event:'merchant_click',slug:value.slug,offer_ref:id()}))).status).toBe(400);
  expect((await api.event(event({event:'merchant_click',slug:value.slug,offer_ref:offer,url:'https://evil.example.test'}))).status).toBe(400);
  expect((await api.event(event({event:'merchant_click',slug:value.slug,offer_ref:offer},'https://evil.example.test'))).status).toBe(403);
  const rows=await db.prepare('SELECT * FROM runtime_catalog_clicks').all();expect(rows.results).toEqual([{day:'2026-10-26',count:1}]);expect(calls).toBe(0);
  now=Date.parse(value.page.expiresAt);expect((await api.event(event({event:'merchant_click',slug:value.slug,offer_ref:offer}))).status).toBe(410);
  expect(await db.prepare('SELECT count FROM runtime_catalog_clicks').first('count')).toBe(1);
 });
});

async function http(path:string,init:RequestInit={}){
 const ctx=createExecutionContext();const response=await worker.fetch(request(path,init),env as unknown as Env,ctx);await waitOnExecutionContext(ctx);return response;
}
describe('actual Worker anonymous catalog routes',()=>{
 it('renders persisted mixed merchants, serves local assets, validates clicks and preserves legacy pages without retrieval',async()=>{
  now=Date.now();const value=await snapshot();
  const legacy=new CatalogCore(new CoreStore(db),{apiKey:'TEST_FIXTURE_LEGACY_API',liveRequests:true,associatesTag:'aislemarker-20'},()=>now,async()=>Response.json({organic_results:[{asin:'B000000001',title:'TEST FIXTURE legacy page',sponsored:false,extracted_price:5}]}));
  const workspace=await legacy.createWorkspace();await legacy.search(workspace.id,[{query:'TEST legacy',maxResults:1}],1);
  const old=await legacy.publish(workspace.id);
  const before=await db.prepare('SELECT COUNT(*) FROM runtime_provider_requests').first('COUNT(*)');
  const response=await http(`/list/${value.slug}`);expect(response.status).toBe(200);
  const html=await response.text();
  expect(html.indexOf('TEST FIXTURE product 0')).toBeLessThan(html.indexOf('TEST FIXTURE product 1'));
  for(const item of value.page.items)for(const link of item.links)expect(html).toContain(`href="${link.url.replaceAll('&','&amp;')}"`);
  expect(html).toMatch(/USD\s0\.00/);expect(html).not.toContain('TEST_FIXTURE_PUBLIC_KEY');
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect((await http(`/list/${value.slug}`,{method:'HEAD'})).status).toBe(200);
  expect(await (await http(`/list/${value.slug}`,{method:'HEAD'})).text()).toBe('');
  for(const [path,type]of [['/static/v4-list.css','text/css'],['/static/v4-list.js','text/javascript']]){const asset=await http(path!);expect(asset.status).toBe(200);expect(asset.headers.get('content-type')).toContain(type);expect((await asset.text()).length).toBeGreaterThan(50);}
  const privacy=await http('/privacy');expect(privacy.status).toBe(200);expect(await privacy.text()).toContain('validated merchant-link clicks');
  expect((await http(`/list/${value.id}`)).status).toBe(404);
  expect((await http(`/list/${value.slug}`,{method:'POST',body:'{}'})).status).toBe(405);
  const payload={event:'merchant_click',slug:value.slug,offer_ref:value.page.items[0]!.links[0]!.offer_ref};
  expect((await http('/api/catalog-events',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)})).status).toBe(200);
  expect((await http('/api/catalog-events',{method:'POST',headers:{'content-type':'application/json',origin:'https://foreign.example'},body:JSON.stringify(payload)})).status).toBe(403);
  expect(await db.prepare('SELECT * FROM runtime_catalog_clicks').first()).toEqual({day:new Date(now).toISOString().slice(0,10),count:1});
  const oldPage=await http(new URL(old.url).pathname);expect(oldPage.status).toBe(200);expect(await oldPage.text()).toContain('TEST FIXTURE legacy page');
  const clock=vi.spyOn(Date,'now').mockReturnValue(Date.parse(value.page.expiresAt));
  try{const expired=await http(`/list/${value.slug}`);expect(expired.status).toBe(410);const text=await expired.text();expect(text).not.toContain('TEST FIXTURE product');expect(text).not.toContain('shop-a.example.test');expect(await(await http(`/list/${value.slug}`,{method:'HEAD'})).text()).toBe('');
   expect((await http('/api/catalog-events',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)})).status).toBe(410);
  }finally{clock.mockRestore();}
  expect(await db.prepare('SELECT COUNT(*) FROM runtime_provider_requests').first('COUNT(*)')).toBe(before);expect(calls).toBe(0);
 });
});
