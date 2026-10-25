import { env } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CatalogEngine } from '../src/core/catalog-engine';
import { CoreStore } from '../src/core/store';
import { id, settings } from '../src/core/model';
import type { StoredCatalogProduct } from '../src/core/catalog';
import { ProviderRegistry } from '../src/providers/registry';
import { searchInput, queryOutcome } from '../src/contracts/v4/operations';
import { product } from '../src/contracts/v4/common';
import { exampleOrganicProvider, exampleInventoryProvider } from './provider-sdk-example';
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
describe('provider-neutral engine search with actual local D1',()=>{
 it('merges proven physical identity while keeping merchant offers and original deadlines',async()=>{
  const h=harness(),row=await h.engine.createWorkspace(),deadline=h.clock()+1800000;
  const result=await h.engine.search(row.id,input(),deadline,'TEST_owner');
  expect(result.status).toBe('success');expect(result.products).toHaveLength(1);expect(result.products[0]!.offers).toHaveLength(2);
  expect(product.safeParse(result.products[0]).success).toBe(true);expect(result.results.every(x=>queryOutcome.safeParse(x).success)).toBe(true);
  expect(result.expiresAt).toBe(deadline);expect(result.draftVersion).toBe(1);expect(result.searchBatchId).not.toBeNull();
  expect(result.usage.attempted).toBe(2);expect(h.calls).toHaveLength(2);
  const stored=await store.workspace(row.id);expect(stored.state.draft).toEqual([result.products[0]!.product_ref]);
  expect(stored.state.products[result.products[0]!.product_ref]!.observations).toHaveLength(2);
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
  expect(h.calls).toHaveLength(2);
 });
});
