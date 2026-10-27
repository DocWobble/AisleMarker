import { env } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CatalogEngine } from '../src/core/catalog-engine';
import { CoreStore } from '../src/core/store';
import { fingerprint, id, settings } from '../src/core/model';
import type { StoredCatalogProduct } from '../src/core/catalog';
import { ProviderRegistry } from '../src/providers/registry';
import { searchInput, queryOutcome } from '../src/contracts/v4/operations';
import { product } from '../src/contracts/v4/common';
import { exampleOrganicProvider, exampleInventoryProvider } from './provider-sdk-example';
import type { NativeCatalogItem } from '../src/providers/observation';
import type { CatalogProvider, CatalogQuery, ProviderDescriptor, ProviderRegistration } from '../src/providers/types';
const db=Reflect.get(env,'DB') as D1Database;
const store=new CoreStore<StoredCatalogProduct>(db);
const tables=['runtime_revisions','runtime_lists','runtime_operations','runtime_snapshots','runtime_cache','runtime_leases','runtime_provider_requests','runtime_workspaces'];
beforeAll(async()=>{await applyD1Migrations(db,Reflect.get(env,'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1]);});
beforeEach(async()=>{await db.batch(tables.map(t=>db.prepare(`DELETE FROM ${t}`)));});
function harness() {
 let now=Date.UTC(2026,9,25),failure:'none'|'inventory'|'all'='none';
 const calls:string[]=[];
 const registry=new ProviderRegistry([exampleOrganicProvider('TEST_ORGANIC_SECRET'),exampleInventoryProvider('TEST_INVENTORY_SECRET')]);
 const engine=new CatalogEngine(store,registry,settings({liveRequests:true,dailyCap:50,monthlyCap:100,lifetimeCap:100,workspaceCap:20}),()=>now,async(url:string)=>{
  calls.push(url);const inventory=new URL(url).hostname==='catalog-b.example.test';
  if(failure==='all'||failure==='inventory'&&inventory)return Response.json({error:'TEST fixture failure'},{status:500});
  return Response.json(inventory?{inventory:{entries:[{sku:'inventory-1',display_name:'TEST fixture item B',money:{amount:9,currency:'USD'},barcode:'036000291452'}]}}:
   {organic_results:[{id:'organic-1',title:'TEST fixture item A',price:10,currency:'USD',gtin:'036000291452'}]});
 });
 return {engine,calls,clock:()=>now,advance:(ms:number)=>{now+=ms;},fail:(value:typeof failure)=>{failure=value;}};
}
function input(version=0,maximum=2,query='TEST fixture coffee',requestId=id(),queryId=id()) {
 return searchInput.parse({contract_version:'4.0.0',client_request_id:requestId,expected_draft_version:version,max_upstream_calls:maximum,
  queries:[{query_id:queryId,query}]});
}
function query(queryText:string,patch:Record<string,unknown>={}) {return {query_id:id(),query:queryText,...patch};}
function batchInput(queries:Record<string,unknown>[],version=0,maximum=4,requestId=id()) {
 return searchInput.parse({contract_version:'4.0.0',client_request_id:requestId,expected_draft_version:version,max_upstream_calls:maximum,queries});
}
function fixtureProvider(options:{id:string;host:string;merchantId:string;merchantHost:string;ttlMs?:number;maxPageSize?:number;
 constraints?:ProviderDescriptor['constraints'];exhausted?:(page:number)=>boolean}):ProviderRegistration {
 const borrowed=exampleOrganicProvider(`TEST_FIXTURE_${options.id.toUpperCase()}_SECRET`).adapter.descriptor;
 const originalMerchant=borrowed.merchants[0]!;
 const descriptor:ProviderDescriptor={...borrowed,id:options.id,version:'1',
  merchants:[{...originalMerchant,id:options.merchantId,label:`TEST FIXTURE ${options.merchantId}`,
   destinationPolicy:{hosts:[options.merchantHost],pathPrefixes:['/item/'],queryKeys:[]}}],
  apiPolicy:{hosts:[options.host],pathPrefixes:['/search'],queryKeys:['q','page']},
  constraints:options.constraints??{'eligibility.snap':['eq']},nativeSorts:['relevance'],
  maxPageSize:options.maxPageSize??20,ttlMs:options.ttlMs??3_600_000};
 const adapter:CatalogProvider={descriptor,async searchPage(queryValue,page,cursor,context){
  if(cursor!==null)throw new Error('PROVIDER_UNAVAILABLE');
  const response=await context.request({operation:'catalog',method:'GET',
   url:`https://${options.host}/search?q=${encodeURIComponent(queryValue.query)}&page=${page}`,
   headers:{Authorization:`Bearer TEST_FIXTURE_${options.id.toUpperCase()}_SECRET`}});
  const payload=response.payload;
  if(response.status<200||response.status>=300||!payload||typeof payload!=='object'||Array.isArray(payload)||
   !Array.isArray((payload as {items?:unknown}).items))throw new Error('PROVIDER_UNAVAILABLE');
  const items=(payload as {items:unknown[]}).items;
  if(items.length>descriptor.maxPageSize)throw new Error('PROVIDER_UNAVAILABLE');
  return {items:items.map(record=>({merchantId:options.merchantId,record:record as NativeCatalogItem})),
   nextCursor:null,exhausted:options.exhausted?.(page)??true};
 }};
 return {adapter,enabled:true,secrets:[`TEST_FIXTURE_${options.id.toUpperCase()}_SECRET`]};
}
function nativeItem(merchantHost:string,nativeId:string,patch:Partial<NativeCatalogItem>={}):NativeCatalogItem {
 return {nativeId,identity:{gtin:'036000291452'},title:'TEST fixture catalog item',description:'TEST fixture description',
  attributes:{feature:'present'},price:10,currency:'USD',available:true,sponsored:false,rating:4,reviewCount:12,
  signals:{'eligibility.snap':true},destination:`https://${merchantHost}/item/${encodeURIComponent(nativeId)}`,...patch};
}
function adverseHarness(registrations:ProviderRegistration[],respond:(url:URL)=>Promise<Response>|Response=()=>Response.json({items:[]}),
 options:{dailyCap?:number;workspaceCap?:number;ttlMs?:number;monthlyCap?:number;lifetimeCap?:number}={}) {
 let now=Date.UTC(2026,9,25,12);const calls:URL[]=[];const registry=new ProviderRegistry(registrations);
 const engine=new CatalogEngine(store,registry,settings({liveRequests:true,dailyCap:options.dailyCap??50,
  monthlyCap:options.monthlyCap??100,lifetimeCap:options.lifetimeCap??100,workspaceCap:options.workspaceCap??20,
  ttlMs:options.ttlMs??3_600_000,timeoutMs:1000}),()=>now,async url=>{const parsed=new URL(url);calls.push(parsed);return respond(parsed);});
 return {engine,registry,calls,clock:()=>now,advance:(ms:number)=>{now+=ms;}};
}
async function pageCacheKey(registry:ProviderRegistry,queryValue:CatalogQuery):Promise<string> {
 const selection=registry.select(queryValue)[0]!;
 const {query_id:ignored,...criteria}=queryValue;void ignored;
 return fingerprint({namespace:'v4-page',descriptor:selection.registration.adapter.descriptor,criteria,page:1,cursor:null,
  ttlMs:Math.min(3_600_000,selection.registration.adapter.descriptor.ttlMs),merchants:selection.merchants,secrets:await fingerprint(selection.registration.secrets)});
}
describe('provider-neutral engine search with actual local D1',()=>{
 it.each(['nativeId','identity'] as const)('rejects secret-bearing %s instead of merging distinct listings through redaction markers',async kind=>{
  const registration=fixtureProvider({id:'fixture_secret_identity',host:'catalog-secret-identity.example.test',merchantId:'identity_shop',merchantHost:'identity-shop.example.test'});
  const secrets=['TEST_NATIVE_PRIVATE_ALPHA','TEST_NATIVE_PRIVATE_BETA'];
  registration.secrets=[...registration.secrets,...secrets];
  const h=adverseHarness([registration],()=>Response.json({items:secrets.map((secret,index)=>nativeItem('identity-shop.example.test',kind==='nativeId'?secret:`safe-native-${index}`,{identity:kind==='nativeId'?undefined:{manufacturer:secret,model:'Fixed',variant:'Fixed',authority:'Same'},title:`TEST distinct physical model ${index}`,destination:`https://identity-shop.example.test/item/safe-${index}`}))}));
  const row=await h.engine.createWorkspace();
  const result=await h.engine.search(row.id,input(0,1,'TEST secret native identities'),h.clock()+7_200_000,'TEST_identity_owner');
  expect(result.products).toHaveLength(0);
  expect(result.results[0]!.sources[0]!.coverage.some(c=>c.criterion==='normalization'&&c.excluded_count===2)).toBe(true);
  expect(h.calls).toHaveLength(1);
  expect(JSON.stringify(result)).not.toMatch(/TEST_NATIVE_PRIVATE_ALPHA|TEST_NATIVE_PRIVATE_BETA/);
 });
 it('merges proven physical identity while keeping merchant offers and original deadlines',async()=>{
  const h=harness(),row=await h.engine.createWorkspace(),deadline=h.clock()+1800000;
  const result=await h.engine.search(row.id,input(),deadline,'TEST_owner');
  expect(result.status).toBe('success');expect(result.products).toHaveLength(1);expect(result.products[0]!.offers).toHaveLength(2);
  expect(product.safeParse(result.products[0]).success).toBe(true);expect(result.results.every(x=>queryOutcome.safeParse(x).success)).toBe(true);
  expect(result.expiresAt).toBe(deadline);expect(result.draftVersion).toBe(1);expect(result.searchBatchId).not.toBeNull();
  expect(result.usage.attempted).toBe(2);expect(h.calls).toHaveLength(2);
  const stored=await store.workspace(row.id);expect(stored.state.draft).toEqual([result.products[0]!.product_ref]);
  expect(stored.state.products[result.products[0]!.product_ref]!.observations).toHaveLength(2);
  expect(Object.keys(stored.state.products[result.products[0]!.product_ref]!.admittedDestinations??{})).toHaveLength(2);
  expect(JSON.stringify(result)).not.toMatch(/shop-[ab]\.example\.test|destination|TEST_ORGANIC_SECRET|TEST_INVENTORY_SECRET/);
 });
 it('reuses business-query cache across correlation IDs without new calls or renewed source dates',async()=>{
  const h=harness(),row=await h.engine.createWorkspace(),deadline=h.clock()+7200000;
  const first=await h.engine.search(row.id,input(),deadline,'TEST_owner');h.advance(60000);
  const replayedQuery=await h.engine.search(row.id,input(1,0),deadline,'TEST_owner');
  expect(replayedQuery.usage.attempted).toBe(0);expect(replayedQuery.usage.cacheHits).toBe(2);expect(h.calls).toHaveLength(2);
  expect(replayedQuery.products[0]!.product_ref).toBe(first.products[0]!.product_ref);
  expect(replayedQuery.products[0]!.expires_at).toBe(first.products[0]!.expires_at);
  expect(replayedQuery.products[0]!.retrieved_at).toBe(first.products[0]!.retrieved_at);
 });
 it('keeps an existing draft unchanged when every source fails',async()=>{
  const h=harness(),row=await h.engine.createWorkspace(),deadline=h.clock()+7200000;
  await h.engine.search(row.id,input(),deadline,'TEST_owner');const before=await store.workspace(row.id);h.fail('all');
  const failed=await h.engine.search(row.id,input(1,2,'TEST fixture other'),deadline,'TEST_owner');
  expect(failed.status).toBe('error');expect(failed.searchBatchId).toBeNull();expect(failed.products).toEqual([]);expect(failed.expiresAt).toBeNull();
  expect(failed.results[0]!.sources.map(x=>x.status)).toEqual(['error','error']);expect(await store.workspace(row.id)).toEqual(before);
 });
 it('reports source failure and local ceiling as partial without hiding the source outcome',async()=>{
  const h=harness(),row=await h.engine.createWorkspace(),deadline=h.clock()+7200000;h.fail('inventory');
  const partial=await h.engine.search(row.id,input(),deadline,'TEST_owner');
  expect(partial.status).toBe('partial');expect(partial.results[0]!.sources.map(x=>x.status)).toEqual(['success','error']);expect(partial.products).toHaveLength(1);
  h.fail('none');const limited=await h.engine.search(row.id,input(1,1,'TEST fixture new coffee'),deadline,'TEST_owner');
  expect(limited.status).toBe('partial');expect(limited.usage.attempted).toBe(1);
  expect(limited.results[0]!.sources.some(x=>x.status==='not_dispatched'&&x.error?.code==='call_limit_reached')).toBe(true);
  expect(h.calls).toHaveLength(3);
 });
 it('does not dispatch unsupported required criteria or invent a source for an unsupported country',async()=>{
  const h=harness(),row=await h.engine.createWorkspace(),deadline=h.clock()+7200000;
  const unsupported=input();unsupported.queries[0]!.constraints=[{key:'eligibility.snap',operator:'eq',value:true,required:true}];
  const denied=await h.engine.search(row.id,unsupported,deadline,'TEST_owner');
  expect(denied.status).toBe('error');expect(denied.results[0]!.sources.map(x=>x.status)).toEqual(['not_dispatched','not_dispatched']);
  expect(denied.results[0]!.sources.every(x=>x.error?.code==='unsupported_filter')).toBe(true);
  const elsewhere=input();elsewhere.queries[0]!.country='GB';
  const empty=await h.engine.search(row.id,elsewhere,deadline,'TEST_owner');
  expect(empty.results[0]!.sources).toEqual([]);expect(empty.results[0]!.status).toBe('error');expect(h.calls).toHaveLength(0);
  expect((await store.workspace(row.id)).version).toBe(0);
 });
 it('replays the original mutation but rejects changed bodies before spending again',async()=>{
  const h=harness(),row=await h.engine.createWorkspace(),deadline=h.clock()+7200000,command=input();
  const first=await h.engine.search(row.id,command,deadline,'TEST_owner');
  const replay=await h.engine.search(row.id,command,deadline,'TEST_owner');
  expect(replay.searchBatchId).toBe(first.searchBatchId);expect(replay.usage.attempted).toBe(0);expect(replay.usage.replayed).toBe(true);
  const changed={...command,max_upstream_calls:1};
  await expect(h.engine.search(row.id,changed,deadline,'TEST_owner')).rejects.toMatchObject({code:'idempotency_mismatch'});
 });

 it('combines two merchants by GTIN but matches each query to only qualifying offers',async()=>{
  const hostA='catalog-fixture-a.example.test',hostB='catalog-fixture-b.example.test';
  const providerA=fixtureProvider({id:'fixture_a',host:hostA,merchantId:'merchant_a',merchantHost:'shop-a.example.test'});
  const providerB=fixtureProvider({id:'fixture_b',host:hostB,merchantId:'merchant_b',merchantHost:'shop-b.example.test'});
  const rows=new Map([[hostA,[nativeItem('shop-a.example.test','merchant-a-coffee',{rating:5,sponsored:false})]],
   [hostB,[nativeItem('shop-b.example.test','merchant-b-coffee',{rating:2,sponsored:true})]]]);
  const h=adverseHarness([providerA,providerB],url=>Response.json({items:rows.get(url.hostname)??[]}));
  const workspace=await h.engine.createWorkspace(),deadline=h.clock()+7_200_000;
  const request=batchInput([
   query('TEST fixture coffee',{min_rating:4}),
   query('TEST fixture coffee',{exclude_sponsored:false}),
  ],0,4);
  const result=await h.engine.search(workspace.id,request,deadline,'TEST_quota_owner');
  expect(result.status).toBe('success');expect(result.products).toHaveLength(1);
  expect(result.products[0]!.offers).toHaveLength(2);
  expect(result.products[0]!.offers.map(offer=>offer.facts.rating).sort()).toEqual([2,5]);
  expect(result.results[0]!.matches).toHaveLength(1);expect(result.results[0]!.matches[0]!.offer_refs).toHaveLength(1);
  expect(result.results[1]!.matches).toHaveLength(1);expect(result.results[1]!.matches[0]!.offer_refs).toHaveLength(2);
  expect(new Set(result.products[0]!.offers.map(offer=>offer.merchant_id))).toEqual(new Set(['merchant_a','merchant_b']));
  expect(h.calls).toHaveLength(4);
 });

 it('selects the newest same-merchant native observation before applying rating filters',async()=>{
  const oldHost='catalog-fixture-old.example.test',newHost='catalog-fixture-new.example.test';
  const oldProvider=fixtureProvider({id:'source_old',host:oldHost,merchantId:'shared_shop',merchantHost:'shared-shop.example.test'});
  const newProvider=fixtureProvider({id:'source_new',host:newHost,merchantId:'shared_shop',merchantHost:'shared-shop.example.test'});
  const old=nativeItem('shared-shop.example.test','same-native',{rating:5,retrievedAt:Date.UTC(2026,9,25,11,58)});
  const fresh=nativeItem('shared-shop.example.test','same-native',{rating:2,retrievedAt:Date.UTC(2026,9,25,11,59)});
  const rows=new Map([[oldHost,[old]],[newHost,[fresh]]]);
  const h=adverseHarness([oldProvider,newProvider],url=>Response.json({items:rows.get(url.hostname)??[]}));
  const workspace=await h.engine.createWorkspace();
  const result=await h.engine.search(workspace.id,batchInput([query('TEST fixture coffee',{min_rating:4})]),h.clock()+7_200_000,'TEST_quota_owner');
  expect(result.products).toEqual([]);expect(result.results[0]!.matches).toEqual([]);
  expect(result.results[0]!.sources.map(source=>source.status)).toEqual(['success','success']);
  expect(h.calls).toHaveLength(2);
 });

 it('retains page one as partial after page two fails and does not request page three',async()=>{
  const host='catalog-fixture-pages.example.test';
  const registration=fixtureProvider({id:'fixture_pages',host,merchantId:'page_shop',merchantHost:'page-shop.example.test',exhausted:page=>page===3});
  const h=adverseHarness([registration],url=>url.searchParams.get('page')==='2'
   ? Response.json({error:'TEST FIXTURE page failure'},{status:500})
   : Response.json({items:[nativeItem('page-shop.example.test','page-one-item')]}));
  const workspace=await h.engine.createWorkspace();
  const result=await h.engine.search(workspace.id,batchInput([query('TEST fixture pages',{pages:3})],0,5),h.clock()+7_200_000,'TEST_quota_owner');
  expect(result.status).toBe('partial');expect(result.products).toHaveLength(1);
  expect(result.results[0]!.pages_requested).toBe(3);expect(result.results[0]!.pages_completed).toBe(1);
  expect(result.results[0]!.sources[0]!.status).toBe('partial');
  expect(result.usage.attempted).toBe(2);expect(h.calls.map(url=>url.searchParams.get('page'))).toEqual(['1','2']);
  const persisted=await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<{n:number}>();
  expect(persisted?.n).toBe(2);
 });

 it('passes an ordinary private JSON continuation through two separately metered adapter pages',async()=>{
  const host='catalog-fixture-continuation.example.test',registration=fixtureProvider({id:'fixture_continuation',host,
   merchantId:'continuation_shop',merchantHost:'continuation-shop.example.test'});
  const cursors:Array<string|null>=[];
  registration.adapter={...registration.adapter,async searchPage(queryValue,page,cursor,context){
   cursors.push(cursor);
   const response=await context.request({operation:'catalog',method:'GET',
    url:`https://${host}/search?q=${encodeURIComponent(queryValue.query)}&page=${page}`});
   const payload=response.payload as {items?:unknown;next_page_token?:unknown};
   expect(response.headers['x-page']).toBe(String(page));
   return {items:Array.isArray(payload.items)?payload.items as Array<{merchantId:string;record:NativeCatalogItem}>:[],
    nextCursor:typeof payload.next_page_token==='string'?payload.next_page_token:null,exhausted:payload.next_page_token===null};
  }};
  const h=adverseHarness([registration],url=>Response.json({items:[],next_page_token:url.searchParams.get('page')==='1'?'opaque-continuation':null},
   {headers:{'x-page':url.searchParams.get('page')!}}));
  const workspace=await h.engine.createWorkspace();
  const result=await h.engine.search(workspace.id,batchInput([query('TEST fixture continuation',{pages:2})],0,2),h.clock()+7_200_000,'TEST_quota_owner');
  expect(result.results[0]!.pages_completed).toBe(2);expect(result.usage.attempted).toBe(2);
  expect(cursors).toEqual([null,'opaque-continuation']);
  expect(h.calls.map(url=>url.searchParams.get('page'))).toEqual(['1','2']);
  expect(JSON.stringify(result)).not.toContain('opaque-continuation');
  expect((await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<{n:number}>())?.n).toBe(2);
 });

 it('rejects a configured secret continuation before saving it in the private page cache',async()=>{
  const host='catalog-fixture-secretcursor.example.test',secret='TEST_FIXTURE_CURSOR_CREDENTIAL';
  const registration=fixtureProvider({id:'fixture_secretcursor',host,merchantId:'secret_shop',merchantHost:'secret-shop.example.test'});
  registration.secrets=[...registration.secrets,secret];
  registration.adapter={...registration.adapter,async searchPage(_query,_page,_cursor,context){
   await context.request({operation:'catalog',method:'GET',url:`https://${host}/search?q=TEST`});
   return {items:[],nextCursor:secret,exhausted:false};
  }};
  const h=adverseHarness([registration],()=>Response.json({items:[]}));
  const workspace=await h.engine.createWorkspace();
  const result=await h.engine.search(workspace.id,batchInput([query('TEST fixture secret cursor')],0,1),h.clock()+7_200_000,'TEST_quota_owner');
  expect(result.status).toBe('error');expect(result.results[0]!.sources[0]!.error?.code).toBe('provider_unavailable');
  expect(result.usage.attempted).toBe(1);
  const cache=await db.prepare('SELECT payload_json FROM runtime_cache').all<{payload_json:string}>();
  expect(JSON.stringify(cache.results)).not.toContain(secret);
 });

 it('coalesces an identical page fetch across concurrent workspaces without sharing product refs',async()=>{
  const host='catalog-fixture-coalesce.example.test';
  const registration=fixtureProvider({id:'fixture_coalesce',host,merchantId:'coalesce_shop',merchantHost:'coalesce-shop.example.test'});
  const h=adverseHarness([registration],async()=>{
   await new Promise(resolve=>setTimeout(resolve,20));
   return Response.json({items:[nativeItem('coalesce-shop.example.test','one-native-item')]});
  });
  const first=await h.engine.createWorkspace(),second=await h.engine.createWorkspace(),deadline=h.clock()+7_200_000;
  const left=h.engine.search(first.id,batchInput([query('TEST fixture shared query')],0,1),deadline,'TEST_owner_left');
  const right=h.engine.search(second.id,batchInput([query('TEST fixture shared query')],0,1),deadline,'TEST_owner_right');
  const [a,b]=await Promise.all([left,right]);
  expect(h.calls).toHaveLength(1);expect(a.products).toHaveLength(1);expect(b.products).toHaveLength(1);
  expect(a.products[0]!.product_ref).not.toBe(b.products[0]!.product_ref);
  const persisted=await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<{n:number}>();
  expect(persisted?.n).toBe(1);
 });

 it('does not steal an expired abandoned page lease or dispatch a replacement call',async()=>{
  const host='catalog-fixture-lease.example.test';
  const registration=fixtureProvider({id:'fixture_lease',host,merchantId:'lease_shop',merchantHost:'lease-shop.example.test'});
  const h=adverseHarness([registration],()=>Response.json({items:[nativeItem('lease-shop.example.test','lease-item')]}));
  const row=await h.engine.createWorkspace(),queryValue=batchInput([query('TEST fixture leased query')]).queries[0]!;
  const key=await pageCacheKey(h.registry,queryValue);
  await db.prepare('INSERT INTO runtime_leases(key,token,expires_at) VALUES (?,?,?)')
   .bind(key,'TEST_FIXTURE_ABANDONED_LEASE',h.clock()-1).run();
  const result=await h.engine.search(row.id,batchInput([query('TEST fixture leased query')],0,1),h.clock()+7_200_000,'TEST_quota_owner');
  expect(result.status).toBe('error');expect(result.usage.attempted).toBe(0);expect(h.calls).toHaveLength(0);
  expect(result.results[0]!.sources[0]!.error?.code).toBe('outcome_unknown');
  const lease=await db.prepare('SELECT token,expires_at FROM runtime_leases WHERE key=?').bind(key).first<{token:string;expires_at:number}>();
  expect(lease).toEqual({token:'TEST_FIXTURE_ABANDONED_LEASE',expires_at:h.clock()-1});
 });

 it('shares the trusted-owner cap across workspaces while retaining the global cap for other owners',async()=>{
  const host='catalog-fixture-budget.example.test';
  const registration=fixtureProvider({id:'fixture_budget',host,merchantId:'budget_shop',merchantHost:'budget-shop.example.test'});
  const h=adverseHarness([registration],()=>Response.json({items:[nativeItem('budget-shop.example.test','budget-item')]}),
   {dailyCap:2,monthlyCap:10,lifetimeCap:10,workspaceCap:1});
  const workspaces=await Promise.all(Array.from({length:4},()=>h.engine.createWorkspace()));
  const deadline=h.clock()+7_200_000;
  const first=await h.engine.search(workspaces[0]!.id,batchInput([query('TEST owner shared one')],0,1),deadline,'trusted_owner_shared');
  const sameOwner=await h.engine.search(workspaces[1]!.id,batchInput([query('TEST owner shared two')],0,1),deadline,'trusted_owner_shared');
  const differentOwner=await h.engine.search(workspaces[2]!.id,batchInput([query('TEST owner independent')],0,1),deadline,'trusted_owner_other');
  const globalLimit=await h.engine.search(workspaces[3]!.id,batchInput([query('TEST owner global cap')],0,1),deadline,'trusted_owner_third');
  expect(first.status).toBe('success');expect(sameOwner.status).toBe('error');
  expect(sameOwner.results[0]!.sources[0]!.error?.code).toBe('quota_exhausted');
  expect(differentOwner.status).toBe('success');expect(globalLimit.status).toBe('error');
  expect(globalLimit.results[0]!.sources[0]!.error?.code).toBe('quota_exhausted');
  expect(h.calls).toHaveLength(2);
  const rows=await db.prepare('SELECT workspace_id,state FROM runtime_provider_requests ORDER BY rowid').all<{workspace_id:string;state:string}>();
  expect(rows.results.map(value=>value.workspace_id)).toEqual(['trusted_owner_shared','trusted_owner_other']);
 });

 it('does not renew an expired source cache or return its content when refresh has zero call budget',async()=>{
  const host='catalog-fixture-expiry.example.test';
  const registration=fixtureProvider({id:'fixture_expiry',host,merchantId:'expiry_shop',merchantHost:'expiry-shop.example.test',ttlMs:1000});
  const h=adverseHarness([registration],()=>Response.json({items:[nativeItem('expiry-shop.example.test','expires-soon')]}),{ttlMs:60_000});
  const workspace=await h.engine.createWorkspace(),deadline=h.clock()+7_200_000;
  const first=await h.engine.search(workspace.id,batchInput([query('TEST fixture expiring item')],0,1),deadline,'TEST_quota_owner');
  expect(first.products).toHaveLength(1);
  const originalProduct=first.products[0]!;
  const originalStored=(await store.workspace(workspace.id)).state.products[originalProduct.product_ref]!;
  const originalObservationExpiry=originalStored.observations[0]!.expiresAt;
  h.advance(2000);
  const refreshed=await h.engine.search(workspace.id,batchInput([query('TEST fixture expiring item')],1,0),deadline,'TEST_quota_owner');
  expect(refreshed.products).toEqual([]);expect(refreshed.expiresAt).toBeNull();expect(refreshed.usage.attempted).toBe(0);
  expect(h.calls).toHaveLength(1);
  const after=(await store.workspace(workspace.id)).state.products[originalProduct.product_ref]!;
  expect(after.expiresAt).toBe(originalStored.expiresAt);expect(after.observations[0]!.expiresAt).toBe(originalObservationExpiry);
  expect(after.observations[0]!.retrievedAt).toBe(originalStored.observations[0]!.retrievedAt);
 });

 it('does not reuse page data after the effective configured TTL is tightened',async()=>{
  const host='catalog-fixture-ttl-policy.example.test';
  const registration=fixtureProvider({id:'ttl_policy',host,merchantId:'ttl_shop',merchantHost:'ttl-shop.example.test',ttlMs:60_000});
  const h=adverseHarness([registration],()=>Response.json({items:[nativeItem('ttl-shop.example.test','ttl-item')]}),{ttlMs:60_000});
  const workspace=await h.engine.createWorkspace(),deadline=h.clock()+7_200_000;
  const first=await h.engine.search(workspace.id,batchInput([query('TEST fixture effective ttl')],0,1),deadline,'TEST_quota_owner');
  expect(first.products).toHaveLength(1);expect(first.expiresAt).toBe(h.clock()+60_000);
  h.advance(2000);
  const tighter=new CatalogEngine(store,h.registry,settings({liveRequests:true,dailyCap:50,monthlyCap:100,lifetimeCap:100,
   workspaceCap:20,ttlMs:1000,timeoutMs:1000}),h.clock,async url=>{const parsed=new URL(url);h.calls.push(parsed);return Response.json({items:[nativeItem('ttl-shop.example.test','ttl-item')]});});
  const result=await tighter.search(workspace.id,batchInput([query('TEST fixture effective ttl')],1,0),deadline,'TEST_quota_owner');
  expect(result.products).toEqual([]);expect(result.usage.cacheHits).toBe(0);expect(result.usage.attempted).toBe(0);
  expect(result.results[0]!.sources[0]!.status).toBe('not_dispatched');
  expect(result.results[0]!.sources[0]!.error?.code).toBe('call_limit_reached');
  expect(h.calls).toHaveLength(1);
 });

 it('reports native observations rejected during normalization and preserves that count on page-cache hits',async()=>{
  const host='catalog-fixture-normalization-loss.example.test';
  const registration=fixtureProvider({id:'normalization_loss',host,merchantId:'normalization_shop',merchantHost:'normalization-shop.example.test'});
  const h=adverseHarness([registration],()=>Response.json({items:[nativeItem('normalization-shop.example.test','bad-currency',{currency:'BAD'})]}));
  const workspace=await h.engine.createWorkspace(),deadline=h.clock()+7_200_000;
  const first=await h.engine.search(workspace.id,batchInput([query('TEST fixture invalid native currency')],0,1),deadline,'TEST_quota_owner');
  const row1=first.results[0]!.sources[0]!.coverage.find(item=>item.criterion==='normalization');
  expect(row1).toMatchObject({enforcement:'local',unknown_count:0,excluded_count:1});
  expect(row1!.note).toMatch(/invalid|expired|currency|destination/i);
  const cached=await h.engine.search(workspace.id,batchInput([query('TEST fixture invalid native currency')],first.draftVersion,0),deadline,'TEST_quota_owner');
  const row2=cached.results[0]!.sources[0]!.coverage.find(item=>item.criterion==='normalization');
  expect(row2).toMatchObject({enforcement:'local',unknown_count:0,excluded_count:1});
  expect(cached.usage.cacheHits).toBe(1);expect(h.calls).toHaveLength(1);
 });

 it('retains charged usage and outcome-unknown after D1 fails to finish a paid committed batch',async()=>{
  const host='catalog-fixture-finish-failure.example.test';
  const registration=fixtureProvider({id:'finish_failure',host,merchantId:'finish_shop',merchantHost:'finish-shop.example.test'});
  const h=adverseHarness([registration],()=>Response.json({items:[nativeItem('finish-shop.example.test','finish-item')]}));
  const workspace=await h.engine.createWorkspace();
  await db.prepare("CREATE TRIGGER TEST_FAIL_OPERATION_FINISH BEFORE UPDATE ON runtime_operations WHEN NEW.state='done' BEGIN SELECT RAISE(FAIL,'TEST_FINISH_FAILURE'); END").run();
  const command=batchInput([query('TEST fixture finish failure')],0,1),deadline=h.clock()+7_200_000;
  let caught:{code?:string;usage?:{attempted:number;confirmed:number;possible:number}}|null=null;
  try{await h.engine.search(workspace.id,command,deadline,'TEST_quota_owner');}
  catch(error){caught=error as {code?:string;usage?:{attempted:number;confirmed:number;possible:number}};}
  finally{await db.prepare('DROP TRIGGER IF EXISTS TEST_FAIL_OPERATION_FINISH').run();}
  expect(caught).toMatchObject({code:'outcome_unknown',usage:{attempted:1,confirmed:1,possible:0}});
  expect((await store.workspace(workspace.id)).version).toBe(1);
  expect((await db.prepare('SELECT state FROM runtime_operations').first('state'))).toBe('failed');
  let replay:{code?:string;usage?:{attempted:number;cacheHits:number;replayed:boolean}}|null=null;
  try{await h.engine.search(workspace.id,command,deadline,'TEST_quota_owner');}
  catch(error){replay=error as {code?:string;usage?:{attempted:number;cacheHits:number;replayed:boolean}};}
  expect(replay).toMatchObject({code:'outcome_unknown',usage:{attempted:0,cacheHits:0,replayed:true}});
  expect(h.calls).toHaveLength(1);
  expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first('n')).toBe(1);
 });

 it('keeps both omission rows and all required constraint coverage within the thirty-row limit',async()=>{
  const host='catalog-fixture-coverage-bound.example.test';
  const constraintKeys=Array.from({length:20},(_,index)=>`fixture.signal_${String(index+1).padStart(2,'0')}`);
  const supported=Object.fromEntries(constraintKeys.map(key=>[key,['eq']])) as ProviderDescriptor['constraints'];
  const registration=fixtureProvider({id:'coverage_bound',host,merchantId:'coverage_shop',merchantHost:'coverage-shop.example.test',
   maxPageSize:25,constraints:supported});
  const requiredSignals=Object.fromEntries(constraintKeys.map(key=>[key,true]));
  const valid=Array.from({length:17},(_,index)=>nativeItem('coverage-shop.example.test',`coverage-${index+1}`,{
   price:10,rating:5,reviewCount:100,sponsored:false,attributes:{feature:'organic'},signals:requiredSignals}));
  const invalid=nativeItem('coverage-shop.example.test','bad-currency',{currency:'BAD'});
  const h=adverseHarness([registration],()=>Response.json({items:[...valid,invalid]}));
  const workspace=await h.engine.createWorkspace();
  const criteria=constraintKeys.map(key=>({key,operator:'eq',value:true,required:true}));
  const request=batchInput([query('TEST fixture coverage bound',{category:'coffee',budget_min:1,budget_max:20,min_rating:4,
   min_review_count:1,delivery_zip:'94103',sort:'price_asc',required_features:['organic'],excluded_terms:['hazard'],constraints:criteria})],0,1);
  const result=await h.engine.search(workspace.id,request,h.clock()+7_200_000,'TEST_quota_owner');
  const coverage=result.results[0]!.sources[0]!.coverage;
  expect(coverage.length).toBeLessThanOrEqual(30);
  expect(constraintKeys.every(key=>coverage.some(row=>row.criterion===key))).toBe(true);
  expect(coverage.some(row=>row.criterion==='category')).toBe(true);expect(coverage.some(row=>row.criterion==='delivery')).toBe(true);
  expect(coverage.some(row=>row.criterion==='query'&&row.note==='Only requested source pages are searched; no exhaustive inventory claim.')).toBe(false);
  expect(coverage.some(row=>row.criterion==='sort'&&row.note.startsWith('Ordering covers the retrieved subset;'))).toBe(false);
  expect(coverage.find(row=>row.criterion==='normalization')).toMatchObject({enforcement:'local',unknown_count:0,excluded_count:1});
  expect(coverage.find(row=>row.criterion==='offer_limit')).toMatchObject({enforcement:'local',unknown_count:0,excluded_count:1});
 });

 it('rejects registered fixture secrets in raw and URI-encoded query text before ledger, fetch, or history echo',async()=>{
  const host='catalog-fixture-secret-guard.example.test';
  const registration=fixtureProvider({id:'secret_guard',host,merchantId:'secret_shop',merchantHost:'secret-shop.example.test'});
  const secret='TEST_FIXTURE_SECRET_GUARD_SECRET';
  const h=adverseHarness([registration]);
  const observations=[];
  for(const [index,queryText] of [secret,secret.replaceAll('_','%5F')].entries()){
   const workspace=await h.engine.createWorkspace(),request=batchInput([query(queryText)],0,1),beforeCalls=h.calls.length;
   const beforeRequests=Number(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first('n'));
   let rejectedCode:string|null=null;
   try{await h.engine.search(workspace.id,request,h.clock()+7_200_000,`TEST_quota_owner_${index}`);}
   catch(error){rejectedCode=(error as {code?:string}).code??null;}
   const persisted=JSON.stringify({workspace:await store.workspace(workspace.id),operations:await db.prepare('SELECT * FROM runtime_operations').all(),
    snapshots:await db.prepare('SELECT * FROM runtime_snapshots').all()});
   observations.push({rejectedCode,calls:h.calls.length-beforeCalls,
    requests:Number(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first('n'))-beforeRequests,
    echoesSecret:persisted.includes(secret)||persisted.includes(secret.replaceAll('_','%5F'))});
  }
  expect(observations).toEqual(Array.from({length:2},()=>({rejectedCode:'invalid_input',calls:0,requests:0,echoesSecret:false})));
 });

 it('reports the seventeenth same-merchant listing omitted by the sixteen-offer consolidation bound',async()=>{
  const host='catalog-fixture-offer-cap.example.test';
  const registration=fixtureProvider({id:'fixture_offer_cap',host,merchantId:'offer_cap_shop',merchantHost:'offer-cap-shop.example.test',maxPageSize:20});
  const items=Array.from({length:17},(_,index)=>nativeItem('offer-cap-shop.example.test',`native-${index+1}`));
  const h=adverseHarness([registration],()=>Response.json({items}));
  const workspace=await h.engine.createWorkspace();
  const result=await h.engine.search(workspace.id,batchInput([query('TEST fixture same physical item')],0,1),h.clock()+7_200_000,'TEST_quota_owner');
  expect(result.products).toHaveLength(1);expect(result.products[0]!.offers).toHaveLength(16);
  const coverage=result.results[0]!.sources[0]!.coverage.find(row=>row.criterion==='offer_limit');
  expect(coverage).toMatchObject({enforcement:'local',unknown_count:0,excluded_count:1});
  expect(coverage!.note.toLowerCase()).toContain('omitted');expect(coverage!.note).toContain('1');
 });

 it('preserves the prior private batch fingerprints and expiry during a cache-backed explicit refresh',async()=>{
  const host='catalog-fixture-batch.example.test';
  const registration=fixtureProvider({id:'fixture_batch',host,merchantId:'batch_shop',merchantHost:'batch-shop.example.test'});
  const h=adverseHarness([registration],()=>Response.json({items:[nativeItem('batch-shop.example.test','batch-item')]}));
  const workspace=await h.engine.createWorkspace(),deadline=h.clock()+7_200_000;
  const first=await h.engine.search(workspace.id,batchInput([query('TEST fixture batch refresh')],0,1),deadline,'TEST_quota_owner');
  const before=(await store.workspace(workspace.id)).state.batches[0] as unknown as {expiresAt:number;queryMatches:Array<{fingerprints:Record<string,string>}>};
  const priorJson=JSON.stringify(before),priorDeadline=before.expiresAt;
  expect(Object.keys(before.queryMatches[0]!.fingerprints).length).toBeGreaterThan(0);
  h.advance(30_000);
  const refresh=await h.engine.search(workspace.id,batchInput([query('TEST fixture batch refresh')],1,0),deadline,'TEST_quota_owner');
  const after=(await store.workspace(workspace.id)).state.batches[0] as unknown as {expiresAt:number;queryMatches:Array<{fingerprints:Record<string,string>}>};
  expect(refresh.usage.attempted).toBe(0);expect(refresh.usage.cacheHits).toBe(1);expect(h.calls).toHaveLength(1);
  expect(JSON.stringify(after)).toBe(priorJson);expect(after.expiresAt).toBe(priorDeadline);
  expect(refresh.products[0]!.product_ref).toBe(first.products[0]!.product_ref);
 });
});
