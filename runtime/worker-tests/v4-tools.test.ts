import { env } from 'cloudflare:workers';
import { applyD1Migrations,createExecutionContext } from 'cloudflare:test';
import { beforeAll,beforeEach,describe,expect,it } from 'vitest';
import { V4ToolAdapter } from '../src/worker/v4-tools';
import { Access } from '../src/worker/access';
import { CatalogEngine } from '../src/core/catalog-engine';
import { CoreStore } from '../src/core/store';
import { ProviderRegistry } from '../src/providers/registry';
import { id,settings } from '../src/core/model';
import { contracts } from '../src/contracts/v4/operations';
import { exampleInventoryProvider, exampleOrganicProvider } from '../test/provider-sdk-example';
import worker,{type Env} from '../src/worker/index';
const db=Reflect.get(env,'DB') as D1Database,secret='TEST_FIXTURE_SESSION_SECRET_32_BYTES_LONG';
let now=Date.UTC(2026,9,26),calls=0;
beforeAll(async()=>applyD1Migrations(db,Reflect.get(env,'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1]));
beforeEach(async()=>{calls=0;now=Date.UTC(2026,9,26);const tables=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'runtime_%'").all<{name:string}>();await db.batch(tables.results.map(({name})=>db.prepare(`DELETE FROM ${name}`)));});
function fixture(subject='grant-a',options:{providers?:1|2}={}){
 const registrations=[exampleOrganicProvider('TEST_FIXTURE_WIRE_API_KEY'),exampleInventoryProvider('TEST_FIXTURE_INVENTORY_WIRE_API_KEY')]
  .slice(0,options.providers??1);
 for(const registration of registrations){
  const descriptor=registration.adapter.descriptor,merchant=descriptor.merchants[0]!;
  const host=descriptor.apiPolicy.hosts[0]!,shop=merchant.destinationPolicy.hosts[0]!;
  registration.adapter.searchPage=async(q,_page,_cursor,context)=>{
   const response=await context.request({operation:'catalog',method:'GET',url:`https://${host}/search?q=${encodeURIComponent(q.query)}`});
   if(response.status<200||response.status>=300)throw new Error('PROVIDER_UNAVAILABLE');
   return {items:[{merchantId:merchant.id,record:response.payload as never}],nextCursor:null,exhausted:true};
  };
 }
 const registry=new ProviderRegistry(registrations),failedQueries=new Set<string>();
 const engine=new CatalogEngine(new CoreStore(db),registry,settings({liveRequests:true,dailyCap:20,monthlyCap:30,lifetimeCap:40,workspaceCap:20}),()=>now,async(url)=>{
  calls++;const parsed=new URL(url),query=parsed.searchParams.get('q')??'',second=query.includes('second');
  if(failedQueries.has(query))return Response.json({error:'TEST FIXTURE provider failure'},{status:503});
  const shop=parsed.hostname==='catalog-b.example.test'?'shop-b.example.test':'shop-a.example.test';
  return Response.json({nativeId:second?'SECOND_ITEM':'FIRST_ITEM',title:second?'TEST FIXTURE second':'TEST FIXTURE first',price:second?20:10,currency:'USD',sponsored:false,destination:`https://${shop}/item/${second?'second':'first'}`});
 });
 const access=new Access(engine,secret,'same-ip',true,{namespace:'v4',role:'oauth',principal:subject});
 return {engine,access,adapter:new V4ToolAdapter(engine,access,`TEST_BUDGET_${subject}`,'fixture'),
  meta:{'openai/session':'TEST_same_host_session'},setFailure:(query:string)=>failedQueries.add(query),
  advance:(ms:number)=>{now+=ms;}};
}
const open=()=>({contract_version:'4.0.0',client_request_id:id(),action:'create'});
const search=(version:number,term='TEST first')=>({contract_version:'4.0.0',client_request_id:id(),expected_draft_version:version,max_upstream_calls:1,queries:[{query_id:id(),query:term}]});
const body=(result:Awaited<ReturnType<V4ToolAdapter['call']>>)=>result.structuredContent as any;
describe('neutral v4 wire composition',()=>{
 it('composes searches ordered edit state publication and full original replay without extra calls',async()=>{
  const a=fixture(),opened=body(await a.adapter.call('open_workspace',open(),a.meta));expect(opened.status).toBe('success');
  const firstInput=search(opened.workspace.draft_version),first=body(await a.adapter.call('search_products',firstInput,a.meta));expect(first.status).toBe('success');const refA=first.products[0].product_ref;
  const second=body(await a.adapter.call('search_products',search(first.workspace.draft_version,'TEST second'),a.meta));expect(second.status).toBe('success');const refB=second.products[0].product_ref;
  const edit=body(await a.adapter.call('edit_list',{contract_version:'4.0.0',client_request_id:id(),workspace_id:opened.workspace.workspace_id,expected_draft_version:second.workspace.draft_version,product_refs:[refB,refA]},a.meta));expect(edit.workspace.draft_product_refs).toEqual([refB,refA]);
  const replay=body(await a.adapter.call('search_products',firstInput,a.meta));expect(replay.workspace).toEqual(first.workspace);expect(replay.accounting.dispatched_calls).toBe(0);expect(calls).toBe(2);
  const publishInput={contract_version:'4.0.0',client_request_id:id(),expected_draft_version:edit.workspace.draft_version,selection:{kind:'draft'},affiliate_mode:'allow_unmonetized'};
  const published=body(await a.adapter.call('publish_list',publishInput,a.meta));expect(published.status).toBe('success');expect(published.publication.item_count).toBe(2);expect(calls).toBe(2);
  expect(body(await a.adapter.call('publish_list',publishInput,a.meta)).publication).toEqual(published.publication);
  const state=body(await a.adapter.call('get_list_state',{contract_version:'4.0.0',page_size:30},a.meta));expect(state.workspace.draft_product_refs).toEqual([refB,refA]);expect(state.publications).toHaveLength(1);expect(calls).toBe(2);
  expect(JSON.stringify(published)).not.toContain('https://shop-a.example.test');expect(JSON.stringify(first)).not.toContain('TEST_FIXTURE_WIRE_API_KEY');expect(contracts.search_products.output.safeParse(first).success).toBe(true);
 });
 it('rejects secret-bearing input and foreign owner before dispatch and never exposes private capability in public data',async()=>{
  const a=fixture(),opened=body(await a.adapter.call('open_workspace',open(),a.meta));
  expect(body(await a.adapter.call('search_products',search(0,'TEST_FIXTURE_WIRE_API_KEY'),a.meta)).error.code).toBe('invalid_input');
  const b=fixture('grant-b'),foreign=body(await b.adapter.call('get_list_state',{contract_version:'4.0.0',workspace_id:opened.workspace.workspace_id},b.meta));expect(foreign.error.code).toBe('capability_invalid');expect(calls).toBe(0);
  const invalid=body(await a.adapter.call('open_workspace',{...open(),extra:'unsafe'},a.meta));expect(invalid.error.code).toBe('invalid_input');expect(JSON.stringify(opened)).not.toContain('capability_hash');
 });

 it('never echoes a configured provider secret supplied as the request nonce',async()=>{
  const a=fixture(),args=search(0,'TEST nonce secret');args.client_request_id='TEST_FIXTURE_WIRE_API_KEY';
  const result=await a.adapter.call('search_products',args,a.meta),serialized=JSON.stringify(result.structuredContent);
  expect(result.structuredContent.error.code).toBe('invalid_input');expect(serialized).not.toContain('TEST_FIXTURE_WIRE_API_KEY');expect(calls).toBe(0);
 });

 it('replays only the current capability rotation without reactivating an older token',async()=>{
  const a=fixture(),created=body(await a.adapter.call('open_workspace',open(),a.meta));
  const workspaceId=created.workspace.workspace_id;
  const rotate=(requestId:string)=>({contract_version:'4.0.0',client_request_id:requestId,
   action:'rotate_capability',workspace_id:workspaceId});
  const firstInput=rotate('TEST_ROTATION_REQUEST_0001'),secondInput=rotate('TEST_ROTATION_REQUEST_0002');
  const first=await a.adapter.call('open_workspace',firstInput,a.meta),firstPrivate=first._meta?.['aislemarker/access'];
  expect(first.structuredContent.status).toBe('success');expect(firstPrivate).toBeDefined();
  const firstHash=(await db.prepare('SELECT capability_hash FROM runtime_access WHERE workspace_id=?')
   .bind(workspaceId).first<{capability_hash:string}>())!.capability_hash;
  const second=await a.adapter.call('open_workspace',secondInput,a.meta),secondPrivate=second._meta?.['aislemarker/access'];
  expect(second.structuredContent.status).toBe('success');expect(secondPrivate).toBeDefined();
  expect(secondPrivate.capability).not.toBe(firstPrivate.capability);
  const currentHash=(await db.prepare('SELECT capability_hash FROM runtime_access WHERE workspace_id=?')
   .bind(workspaceId).first<{capability_hash:string}>())!.capability_hash;
  expect(currentHash).not.toBe(firstHash);

  const oldReplay=await a.adapter.call('open_workspace',firstInput,a.meta);
  expect(oldReplay.structuredContent.error.code).toBe('capability_invalid');
  expect(oldReplay._meta).toBeUndefined();
  expect((await db.prepare('SELECT capability_hash FROM runtime_access WHERE workspace_id=?')
   .bind(workspaceId).first<{capability_hash:string}>())!.capability_hash).toBe(currentHash);

  const latestReplay=await a.adapter.call('open_workspace',secondInput,a.meta);
  expect(latestReplay.structuredContent.status).toBe('success');
  expect(latestReplay._meta?.['aislemarker/access']).toEqual(secondPrivate);
  expect((await db.prepare('SELECT capability_hash FROM runtime_access WHERE workspace_id=?')
   .bind(workspaceId).first<{capability_hash:string}>())!.capability_hash).toBe(currentHash);
 });

 it('returns outcome_unknown after wire-finish failure with actual paid usage and blocks same-ID redispatch',async()=>{
  const a=fixture(),args=search(0,'TEST wire finish injection');
  args.client_request_id='TEST_WIRE_FINISH_REQUEST_001';
  const store=a.engine.store,finish=store.finish.bind(store);let injected=false;
  store.finish=async(workspace,operation,requestId,result,expiresAt,failed=false)=>{
   if(operation==='v4:wire:search_products'&&!failed&&!injected){injected=true;throw new Error('TEST FIXTURE wire finish failure');}
   return finish(workspace,operation,requestId,result,expiresAt,failed);
  };
  const first=body(await a.adapter.call('search_products',args,a.meta));
  expect(injected).toBe(true);
  expect(first.error.code).toBe('outcome_unknown');
  expect(first.accounting.dispatched_calls).toBe(1);
  expect(first.accounting.confirmed_consumed_calls).toBe(1);
  expect(calls).toBe(1);
  expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<number>('n')).toBe(1);
  const replay=body(await a.adapter.call('search_products',args,a.meta));
  expect(replay.error.code).toBe('outcome_unknown');
  expect(calls).toBe(1);
  expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<number>('n')).toBe(1);
 });

 it('rejects a cached search replay after original source expiry without another provider request',async()=>{
  const a=fixture(),args=search(0,'TEST source expiry replay');
  args.client_request_id='TEST_SOURCE_EXPIRY_REQUEST_001';
  const first=body(await a.adapter.call('search_products',args,a.meta));
  expect(first.status).toBe('success');expect(calls).toBe(1);
  const expiry=Date.parse(first.products[0].expires_at);
  a.advance(expiry-now);
  const replay=body(await a.adapter.call('search_products',args,a.meta));
  expect(replay.error.code).toBe('source_expired');
  expect(replay.accounting.dispatched_calls).toBe(0);
  expect(calls).toBe(1);
  expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<number>('n')).toBe(1);
  expect(JSON.stringify(replay)).not.toContain('TEST FIXTURE first');
 });

 it('retains ordered structured outcomes and preserves the existing draft on all-source failure',async()=>{
  const a=fixture('grant-a',{providers:2}),opened=body(await a.adapter.call('open_workspace',open(),a.meta));
  const initial=search(opened.workspace.draft_version,'TEST initial two providers');initial.max_upstream_calls=2;
  const baseline=body(await a.adapter.call('search_products',initial,a.meta));
  expect(baseline.status).toBe('success');expect(baseline.products).toHaveLength(2);
  const priorDraft=baseline.workspace.draft_product_refs,priorVersion=baseline.workspace.draft_version;
  const failedQuery='TEST both sources fail';a.setFailure(failedQuery);
  const failedInput=search(priorVersion,failedQuery);failedInput.max_upstream_calls=2;
  const failed=body(await a.adapter.call('search_products',failedInput,a.meta));
  expect(failed.status).toBe('error');expect(failed.search_batch_id).toBeNull();expect(failed.products).toEqual([]);
  expect(failed.results[0].sources.map((source:any)=>source.source_id)).toEqual(['example_organic','example_inventory']);
  expect(failed.results[0].sources.map((source:any)=>source.status)).toEqual(['error','error']);
  expect(failed.workspace.draft_product_refs).toEqual(priorDraft);expect(failed.workspace.draft_version).toBe(priorVersion);
  expect(calls).toBe(4);
 });

 it('honors client max_upstream_calls zero before fetch or reservation',async()=>{
  const a=fixture(),args=search(0,'TEST client zero calls');args.max_upstream_calls=0;
  const result=body(await a.adapter.call('search_products',args,a.meta));
  expect(result.status).toBe('error');expect(result.results[0].sources[0].error.code).toBe('call_limit_reached');
  expect(result.usage?.attempted??result.accounting.dispatched_calls).toBe(0);
  expect(calls).toBe(0);
  expect(await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<number>('n')).toBe(0);
 });

 it('surfaces only a fixed omission warning from direct local read of dropped legacy refs',async()=>{
  const a=fixture(),opened=body(await a.adapter.call('open_workspace',open(),a.meta));
  const row=await a.engine.store.workspace(opened.workspace.workspace_id);
  Object.assign(row.state,{legacyImport:{dropped:[{product_ref:'TEST_PRIVATE_DROPPED_REFERENCE',reason:'TEST_PRIVATE_INTERNAL_REASON'}]}});
  await a.engine.store.saveWorkspace(row,now);
  const access=await db.prepare('SELECT created_at,expires_at FROM runtime_access WHERE workspace_id=?')
   .bind(row.id).first<{created_at:number;expires_at:number}>();
  const direct=await a.adapter.local.read(row.id,{contract_version:'4.0.0',workspace_id:row.id,page_size:30},
   {createdAt:access!.created_at,expiresAt:access!.expires_at,budgetOwnerScope:'TEST_BUDGET_grant-a'});
  expect(direct.workspace.replacement_warning)
   .toBe('Some saved products could not be imported with verified source facts. Run a new search to replace omitted items.');
  expect(JSON.stringify(direct)).not.toContain('TEST_PRIVATE_DROPPED_REFERENCE');
  expect(JSON.stringify(direct)).not.toContain('TEST_PRIVATE_INTERNAL_REASON');
 });
 it('runs the real scheduled cleanup to prune expired private observations without changing public facts, dates, refs, quota, or ambiguous leases',async()=>{
  now=Date.now();const a=fixture(),opened=body(await a.adapter.call('open_workspace',open(),a.meta));
  const searched=body(await a.adapter.call('search_products',search(opened.workspace.draft_version,'TEST cron retention'),a.meta));
  expect(searched.status).toBe('success');expect(calls).toBe(1);
  const row=await a.engine.store.workspace(opened.workspace.workspace_id),ref=searched.products[0].product_ref;
  const product=row.state.products[ref] as any,publicJson=JSON.stringify(product.data),productDeadline=product.expiresAt;
  const publicDates={retrieved_at:product.data.retrieved_at,expires_at:product.data.expires_at,source:product.data.offers[0].source};
  product.observations[0].expiresAt=now-1;await a.engine.store.saveWorkspace(row,now);
  await db.prepare("INSERT INTO runtime_provider_requests(id,provider,operation,created_at,day,month,state,workspace_id) VALUES ('TEST_AMBIGUOUS_CRON','example_organic','catalog',?,?,?,'possibly_consumed',?)")
   .bind(now,new Date(now).toISOString().slice(0,10),new Date(now).toISOString().slice(0,7),row.id).run();
  await db.prepare("INSERT INTO runtime_leases(key,token,expires_at) VALUES ('TEST_AMBIGUOUS_LEASE','TEST_LEASE_TOKEN',?)").bind(now-1000).run();
  const quotaBefore=await db.prepare('SELECT id,provider,operation,created_at,day,month,state,workspace_id FROM runtime_provider_requests ORDER BY id').all();
  const refsBefore=[...row.state.draft],ctx=createExecutionContext();
  await worker.scheduled({} as ScheduledController,env as Env,ctx);
  const after=await a.engine.store.workspace(row.id),retained=after.state.products[ref] as any;
  expect(retained.observations).toHaveLength(0);expect(retained.expiresAt).toBe(productDeadline);
  expect(JSON.stringify(retained.data)).toBe(publicJson);expect({retrieved_at:retained.data.retrieved_at,expires_at:retained.data.expires_at,source:retained.data.offers[0].source}).toEqual(publicDates);
  expect(after.state.draft).toEqual(refsBefore);expect(after.state.batches.map((batch:any)=>batch.refs)).toEqual(row.state.batches.map((batch:any)=>batch.refs));
  expect((await db.prepare('SELECT id,provider,operation,created_at,day,month,state,workspace_id FROM runtime_provider_requests ORDER BY id').all()).results).toEqual(quotaBefore.results);
  expect(await db.prepare("SELECT token FROM runtime_leases WHERE key='TEST_AMBIGUOUS_LEASE'").first<string>('token')).toBe('TEST_LEASE_TOKEN');
  expect(calls).toBe(1);
 });
});
