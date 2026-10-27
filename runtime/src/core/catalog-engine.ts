// Candidate neutral search service; public Worker routing remains a separate integration gate.
import type { z } from 'zod';
import { CoreStore } from './store';
import { DAY, fingerprint, id, RuntimeFault, type CoreSettings, type Json, type Usage, type WorkspaceRow, type Batch } from './model';
import { consolidateProduct, type StoredCatalogProduct } from './catalog';
import { ProviderBroker, type BrokerBudget } from './broker';
import { filterObservations } from './catalog-filter';
import { ProviderRegistry } from '../providers/registry';
import { normalizeObservation, type NativeCatalogItem, type NormalizedObservation } from '../providers/observation';
import type { CatalogQuery, ProviderSelection } from '../providers/types';
import { queryOutcome, searchInput, sourceOutcome, type ToolInput } from '../contracts/v4/operations';
import { makeError, type errorMessages } from '../contracts/v4/tools';

type ErrorCode = keyof typeof errorMessages;
type Outcome = z.infer<typeof queryOutcome>;
type SourceOutcome = z.infer<typeof sourceOutcome>;
export class EngineFault extends Error { constructor(readonly code: ErrorCode, readonly contacted=false, readonly usage?:Usage) { super(code); } }
export interface EngineSearchResult {
  status: 'success'|'partial'|'error'; draftVersion:number; searchBatchId:string|null;
  results:Outcome[]; products:StoredCatalogProduct['data'][]; expiresAt:number|null; usage:Usage;
}
interface PageRecord { ref:string; expiresAt:number; observations:NormalizedObservation[]; rejectedCount?:number; cursor:string|null; exhausted:boolean; errorCode?:ErrorCode; }
interface SourceWork { selection:ProviderSelection; observations:NormalizedObservation[]; rejectedCount:number; outcome:SourceOutcome; }
export type EngineBatch = Batch & {queryLabels:string[];expiresAt:number;queryMatches:Array<{query:CatalogQuery;matches:Outcome['matches'];fingerprints:Record<string,string>}>};
const zeroAccounting={reserved_calls:0,dispatched_calls:0,confirmed_consumed_calls:0,possibly_consumed_calls:0,
  confirmed_free_calls:0,cache_hits:0,coalesced_calls:0,
  quota_remaining:{workspace_remaining:0,global_remaining:0,resets_at:'1970-01-01T00:00:00.000Z'}};
const fault=(code:ErrorCode)=>makeError(code,'internal_fault_context',zeroAccounting).error;
const code=(error:unknown):ErrorCode=>{
 if(error instanceof EngineFault)return error.code;
 if(error instanceof RuntimeFault){const map:Record<string,ErrorCode>={INVALID_INPUT:'invalid_input',WORKSPACE_NOT_FOUND:'workspace_not_found',
 CONFLICT:'conflict',IDEMPOTENCY_MISMATCH:'idempotency_mismatch',QUOTA_EXCEEDED:'quota_exhausted',CALL_LIMIT_REACHED:'call_limit_reached',
 PROVIDER_UNAVAILABLE:'provider_unavailable',REQUEST_IN_PROGRESS:'request_in_progress',REQUEST_RESULT_EXPIRED:'source_expired'};return map[error.code]??'internal_error';}
 return 'provider_unavailable';
};
const listing=(o:NormalizedObservation)=>JSON.stringify([o.identity.canonical_id,o.merchantId,o.nativeId]);
const sourceListing=(o:NormalizedObservation)=>JSON.stringify([listing(o),o.sourceId]);
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
const usage=():Usage=>({attempted:0,cacheHits:0,replayed:false,confirmed:0,possible:0});

/** Shared catalog transaction service. Authenticated ownership is resolved by the Worker before entry. */
export class CatalogEngine {
 readonly broker:ProviderBroker;
 readonly #pages:CoreStore<PageRecord>;
 constructor(readonly store:CoreStore<StoredCatalogProduct>,readonly registry:ProviderRegistry,readonly config:CoreSettings,
  readonly clock:()=>number=Date.now,fetcher:(url:string,init:RequestInit)=>Promise<Response>=(url,init)=>fetch(url,init)) {
  this.broker=new ProviderBroker(store,config,clock,fetcher,registry.registrations.flatMap(r=>[...r.secrets]));
  this.#pages=new CoreStore<PageRecord>(store.db);
 }
 createWorkspace():Promise<WorkspaceRow<StoredCatalogProduct>>{return this.store.createWorkspace(this.clock());}
 private async page(selection:ProviderSelection,query:CatalogQuery,page:number,cursor:string|null,budget:BrokerBudget):Promise<PageRecord>{
  const {query_id:ignored,...criteria}=query;void ignored;
  const registration=selection.registration,descriptor=registration.adapter.descriptor;
  const key=await fingerprint({namespace:'v4-page',descriptor,criteria,page,cursor,ttlMs:Math.min(this.config.ttlMs,descriptor.ttlMs),
    merchants:selection.merchants,secrets:await fingerprint(registration.secrets)});
  const token=id(),deadline=Date.now()+Math.min(this.config.timeoutMs,15000)+5000;
  const cached=async()=>{
   const hit=await this.#pages.cache(key,this.clock());
   const record=hit?.products[0];
   if(!record)return null;
   budget.usage.cacheHits++;
   if(record.errorCode)throw new EngineFault(record.errorCode);
   return record;
  };
  for(;;){
   const hit=await cached();if(hit)return hit;
   const claim=await this.#pages.claim(key,token,this.clock(),Math.min(this.config.timeoutMs,15000)+10000);
   if(claim==='claimed')break;
   if(claim==='ambiguous')throw new EngineFault('outcome_unknown');
   if(Date.now()>=deadline)throw new EngineFault('request_in_progress');
   await new Promise(resolve=>setTimeout(resolve,20));
  }
  let contacted=false,brokerFailure:unknown=null;
  try{
   const hit=await cached();if(hit)return hit;
   const result=await registration.adapter.searchPage(query,page,cursor,{now:this.clock,merchants:selection.merchants,
    request:async request=>{try{const reply=await this.broker.request(registration,request,budget);contacted=true;return reply;}catch(error){brokerFailure=error;throw error;}}});
   if(brokerFailure)throw brokerFailure;
   if(!result||!Array.isArray(result.items)||result.items.length>descriptor.maxPageSize||typeof result.exhausted!=='boolean'||
    !(result.nextCursor===null||typeof result.nextCursor==='string'&&result.nextCursor.length<=1024)||
    result.exhausted&&result.nextCursor!==null)throw new EngineFault('provider_unavailable');
   if(result.nextCursor!==null&&this.broker.clean(result.nextCursor)!==result.nextCursor)
    throw new EngineFault('provider_unavailable');
   const now=this.clock(),observations:NormalizedObservation[]=[];let rejectedCount=0;
   for(const item of result.items){
    const merchant=selection.merchants.find(m=>m.id===item.merchantId);
    if(!merchant)throw new EngineFault('provider_unavailable');
    const rawRecord=item.record;
    const record=this.broker.clean(rawRecord) as unknown as NativeCatalogItem;
    const identityJson=(_key:string,value:unknown)=>value===undefined?null:value;
    if(rawRecord?.nativeId!==record?.nativeId||JSON.stringify(rawRecord?.identity,identityJson)!==JSON.stringify(record?.identity,identityJson)){
     rejectedCount++;continue;
    }
    const normalized=await normalizeObservation(record,{providerId:descriptor.id,merchantId:merchant.id,currency:query.currency,
     now,ttlMs:Math.min(descriptor.ttlMs,this.config.ttlMs),imagePolicy:merchant.imagePolicy,destinationPolicy:merchant.destinationPolicy});
    if(normalized)observations.push(normalized);else rejectedCount++;
   }
   const record:PageRecord={ref:key,expiresAt:Math.min(now+Math.min(descriptor.ttlMs,this.config.ttlMs),...observations.map(o=>o.expiresAt)),
    observations,rejectedCount,cursor:result.nextCursor,exhausted:result.exhausted};
   if(record.expiresAt>now)await this.#pages.saveCache(key,{products:[record]},record.expiresAt);
   return record;
  }catch(error){
   const failure=code(brokerFailure??error);
   if(failure==='provider_unavailable'){
    const record:PageRecord={ref:key,expiresAt:this.clock()+Math.min(30000,descriptor.ttlMs,this.config.ttlMs),
     observations:[],rejectedCount:0,cursor:null,exhausted:false,errorCode:failure};
    await this.#pages.saveCache(key,{products:[record]},record.expiresAt);
   }
   throw new EngineFault(failure,contacted);
  }finally{await this.#pages.release(key,token);}
 }
 private async source(selection:ProviderSelection,query:CatalogQuery,budget:BrokerBudget,workspaceExpiresAt:number):Promise<SourceWork>{
  const descriptor=selection.registration.adapter.descriptor;
  const base={source_id:descriptor.id,merchant_ids:selection.merchants.map(m=>m.id),exhausted:false,
   coverage:[{criterion:'query',enforcement:'provider' as const,unknown_count:0,excluded_count:0,
    note:'Only requested source pages are searched; no exhaustive inventory claim.'}]};
  if(selection.unsupportedConstraints.length||query.sort==='newest'&&!descriptor.nativeSorts.includes('newest')){
   const criteria=selection.unsupportedConstraints.length?selection.unsupportedConstraints:['sort'];
   return{selection,observations:[],rejectedCount:0,outcome:sourceOutcome.parse({...base,status:'not_dispatched',pages_completed:0,error:fault('unsupported_filter'),
    coverage:criteria.map(criterion=>({criterion,enforcement:'unsupported',unknown_count:0,excluded_count:0,note:'Required capability is unsupported; this source was not dispatched.'}))})};
  }
  const observations:NormalizedObservation[]=[];let rejectedCount=0,pages=0,cursor:string|null=null,exhausted=false;
  const sourceCoverage=()=>rejectedCount? [...base.coverage,{criterion:'normalization',enforcement:'local' as const,unknown_count:0,excluded_count:rejectedCount,
   note:'Returned native records were omitted when required fields, expiry, currency, or destination policy could not be validated; only normalized retrieved evidence is shown.'}]:base.coverage;
  try{
   for(let page=1;page<=query.pages;page++){
    if(this.clock()>=workspaceExpiresAt)throw new EngineFault('workspace_expired');
    const record=await this.page(selection,query,page,cursor,budget);
    observations.push(...record.observations);rejectedCount+=record.rejectedCount??0;pages++;cursor=record.cursor;exhausted=record.exhausted;
    if(exhausted)break;
   }
   return{selection,observations,rejectedCount,outcome:sourceOutcome.parse({...base,coverage:sourceCoverage(),exhausted,status:'success',pages_completed:pages,error:null})};
  }catch(error){
   const failure=code(error),notDispatched=pages===0&&!(error instanceof EngineFault&&error.contacted)&&
    ['call_limit_reached','quota_exhausted','unsupported_filter','request_in_progress','outcome_unknown','workspace_expired'].includes(failure);
   return{selection,observations,rejectedCount,outcome:sourceOutcome.parse({...base,coverage:sourceCoverage(),exhausted,status:pages?'partial':notDispatched?'not_dispatched':'error',
    pages_completed:pages,error:fault(failure)})};
  }
 }
 async search(workspaceId:string,inputValue:ToolInput<'search_products'>,workspaceExpiresAt:number,trustedBudgetOwner:string):Promise<EngineSearchResult>{
  const parsed=searchInput.safeParse(inputValue);
  if(!parsed.success||parsed.data.workspace_id!==undefined&&parsed.data.workspace_id!==workspaceId)throw new EngineFault('invalid_input');
  const input=parsed.data,now=this.clock();
  const encodedInput=JSON.stringify(input);
  if(this.broker.clean(encodedInput)!==encodedInput)throw new EngineFault('invalid_input');
  if(!Number.isFinite(workspaceExpiresAt)||workspaceExpiresAt<=now)throw new EngineFault('workspace_expired');
  await this.store.workspace(workspaceId);
  const budget:BrokerBudget={maximum:input.max_upstream_calls,owner:trustedBudgetOwner,usage:usage()};
  let previous:Json|null;
  try{previous=await this.store.begin(workspaceId,'v4:search',input.client_request_id,await fingerprint(input),now);}
  catch(error){throw new EngineFault(code(error));}
  if(previous!==null){
   const old=previous as unknown as EngineSearchResult&{fault?:ErrorCode};
   if(old.fault)throw new EngineFault(old.fault,false,{...usage(),replayed:true});
   return{...old,usage:{...usage(),replayed:true,originalAttempted:old.usage.attempted}};
  }
  let workspaceCommitted=false;
  try{
   const row=await this.store.workspace(workspaceId);
   if(row.version!==input.expected_draft_version)throw new EngineFault('conflict');
   const work:Array<{query:CatalogQuery;sources:SourceWork[]}>=[];
   for(const query of input.queries){
    work.push({query,sources:await Promise.all(this.registry.select(query).map(selection=>this.source(selection,query,budget,workspaceExpiresAt)))});
   }
   if(this.clock()>=workspaceExpiresAt)throw new EngineFault('workspace_expired');
   // Select current facts per physical listing before applying any query's predicates.
   const ranked=await Promise.all(work.flatMap(w=>w.sources.flatMap(s=>s.observations))
    .filter(o=>o.expiresAt>this.clock()&&o.retrievedAt<=this.clock()).map(async observation=>({observation,hash:await fingerprint(observation)})));
   ranked.sort((a,b)=>b.observation.retrievedAt-a.observation.retrievedAt||a.observation.sourceId.localeCompare(b.observation.sourceId)||a.hash.localeCompare(b.hash));
   const current=new Map<string,NormalizedObservation>();
   for(const {observation} of ranked)if(!current.has(listing(observation)))current.set(listing(observation),observation);
   const selected:Array<{query:CatalogQuery;sources:SourceWork[];observations:NormalizedObservation[]}>=[];
   for(const item of work){
    const candidates:NormalizedObservation[]=[];
    for(const source of item.sources){
     const scoped=new Set(source.observations.map(sourceListing));
     const live=[...current.values()].filter(o=>scoped.has(sourceListing(o)));
     const filtered=filterObservations(live,item.query);
     const additional=[];
     if(item.query.category)additional.push({criterion:'category',enforcement:'provider' as const,unknown_count:0,excluded_count:0,note:'Category text is keyword assistance, not a department guarantee.'});
     if(item.query.delivery_zip)additional.push({criterion:'delivery',enforcement:'provider' as const,unknown_count:0,excluded_count:0,note:'Only the supplied postal code is used; no basket or delivery-slot guarantee.'});
     if(item.query.sort!=='relevance')additional.push({criterion:'sort',enforcement:item.query.sort==='newest'?'provider' as const:'local' as const,unknown_count:0,excluded_count:0,note:'Ordering covers the retrieved subset; no exhaustive inventory claim.'});
     if(source.outcome.pages_completed>0)source.outcome={...source.outcome,coverage:[...source.outcome.coverage,...additional,...filtered.coverage]};
     candidates.push(...filtered.items);
    }
    const sorted=filterObservations(candidates,item.query).items;
    const canonical=new Set<string>();
    for(const observation of sorted){if(canonical.size>=item.query.max_results&&!canonical.has(observation.identity.canonical_id))continue;canonical.add(observation.identity.canonical_id);}
    selected.push({...item,observations:sorted.filter(o=>canonical.has(o.identity.canonical_id))});
   }
   const pooled=new Map<string,NormalizedObservation[]>();
   for(const item of selected)for(const observation of item.observations){
    const key=observation.identity.canonical_id,group=pooled.get(key)??[];
    if(!group.some(o=>listing(o)===listing(observation))&&group.length<16)group.push(observation);
    pooled.set(key,group);
   }
   for(const item of selected)for(const source of item.sources){
    const omitted=item.observations.filter(o=>o.sourceId===source.selection.registration.adapter.descriptor.id&&
      !pooled.get(o.identity.canonical_id)?.some(selected=>listing(selected)===listing(o))).length;
    if(!omitted)continue;
    const coverage=[...source.outcome.coverage];
    coverage.push({criterion:'offer_limit',enforcement:'local',unknown_count:0,excluded_count:omitted,
      note:`${omitted} additional matching listings were omitted by the 16-offer response limit; results cover only the requested retrieved subset.`});
    source.outcome={...source.outcome,coverage};
   }
   const existing=new Map(Object.values(row.state.products).map(p=>[p.data.identity.canonical_id,p]));
   const products:StoredCatalogProduct['data'][]=[];
   const stored=new Map<string,StoredCatalogProduct>();
   for(const [canonical,observations] of pooled){
    const old=existing.get(canonical),ref=old?.ref??`p_${id()}`;
    const product=await consolidateProduct(ref,observations,this.clock(),workspaceExpiresAt);
    if(!product)continue;
    const retained=new Map<string,NormalizedObservation>();
    for(const observation of [...(old?.observations??[]),...observations]){
     if(observation.expiresAt<=this.clock())continue;
     const key=sourceListing(observation),previous=retained.get(key);
     if(!previous||observation.retrievedAt>=previous.retrievedAt)retained.set(key,observation);
    }
    if(retained.size>128)throw new EngineFault('response_too_large');
    product.observations=[...retained.values()];
    product.admittedDestinations=Object.fromEntries(product.data.offers.map(offer=>{
     const merchant=this.registry.get(offer.source.source_id)?.adapter.descriptor.merchants.find(m=>m.id===offer.merchant_id);
     if(!merchant)throw new EngineFault('internal_error');
     return[offer.offer_ref,{sourceId:offer.source.source_id,merchant:structuredClone(merchant)}];
    }));
    stored.set(canonical,product);products.push(product.data);
   }
   // Bound only synthetic engine coverage after all provider, normalization, filter, sort, and offer-limit rows exist.
   for(const item of selected)for(const source of item.sources){
    const coverage=[...source.outcome.coverage];
    if(coverage.length>30){
     const index=coverage.findIndex(row=>row.criterion==='query'&&row.enforcement==='provider'&&
      row.note==='Only requested source pages are searched; no exhaustive inventory claim.');
     if(index>=0)coverage.splice(index,1);
    }
    if(coverage.length>30){
     const index=coverage.findIndex(row=>row.criterion==='sort'&&row.note.startsWith('Ordering covers the retrieved subset;'));
     if(index>=0)coverage.splice(index,1);
    }
    source.outcome=sourceOutcome.parse({...source.outcome,coverage});
   }
   const results:Outcome[]=selected.map(item=>{
    const matches:Outcome['matches']=[];
    for(const observation of item.observations){
     const product=stored.get(observation.identity.canonical_id);if(!product)continue;
     const offer=product.data.offers.find(o=>o.merchant_id===observation.merchantId&&o.native_id===observation.nativeId);
     if(!offer)continue;
     let match=matches.find(m=>m.product_ref===product.ref);
     if(!match){match={product_ref:product.ref,offer_refs:[]};matches.push(match);}
     if(!match.offer_refs.includes(offer.offer_ref))match.offer_refs.push(offer.offer_ref);
    }
    const outcomes=item.sources.map(source=>source.outcome);
    const any=outcomes.some(source=>source.pages_completed>0),all=outcomes.length>0&&outcomes.every(source=>source.status==='success');
    const error=outcomes.find(source=>source.error!==null)?.error??fault('unsupported_filter');
    return queryOutcome.parse({query_id:item.query.query_id,status:all?'success':any?'partial':'error',
     product_refs:matches.map(m=>m.product_ref),matches,pages_requested:item.query.pages,
     pages_completed:Math.max(0,...outcomes.map(source=>source.pages_completed)),sources:outcomes,error:all?null:error});
   });
   const any=results.some(result=>result.status!=='error'),all=results.every(result=>result.status==='success');
   const result:EngineSearchResult={status:all?'success':any?'partial':'error',draftVersion:row.version,searchBatchId:null,
    results,products,expiresAt:products.length?Math.min(...products.map(p=>Date.parse(p.expires_at))):null,usage:budget.usage};
   if(new TextEncoder().encode(JSON.stringify(result)).byteLength>400000)throw new EngineFault('response_too_large');
   if(any){
    const productsByRef=Object.fromEntries(Object.entries(row.state.products).filter(([,p])=>p.expiresAt>this.clock()));
    for(const product of stored.values())productsByRef[product.ref]=product;
    if(Object.keys(productsByRef).length>1000)throw new EngineFault('response_too_large');
    row.state.products=productsByRef;
    const refs=products.map(p=>p.product_ref);
    const originalDraft=row.state.draft.filter(ref=>Object.hasOwn(productsByRef,ref));
    row.state.draft=input.draft_mode==='replace'?refs:input.draft_mode==='append'?[...new Set([...originalDraft,...refs])]:originalDraft;
    if(row.state.draft.length>100)throw new EngineFault('response_too_large');
    const batch:EngineBatch={id:id(),label:input.queries.map(q=>q.query).join(' · '),refs,createdAt:this.clock(),
     queryLabels:input.queries.map(q=>q.query),expiresAt:result.expiresAt??workspaceExpiresAt,queryMatches:[]};
    for(let index=0;index<input.queries.length;index++){
     const matches=results[index]!.matches,fingerprints:Record<string,string>={};
     for(const match of matches){
      const product=products.find(p=>p.product_ref===match.product_ref)!;
      for(const offerRef of match.offer_refs){
       fingerprints[JSON.stringify([match.product_ref,offerRef])]=await fingerprint(product.offers.find(o=>o.offer_ref===offerRef));
      }
     }
     batch.queryMatches.push({query:input.queries[index]!,matches,fingerprints});
    }
    row.state.batches.push(batch);
    if(new TextEncoder().encode(JSON.stringify(row.state)).byteLength>1000000)throw new EngineFault('response_too_large');
    await this.store.saveWorkspace(row,this.clock());
    workspaceCommitted=true;
    result.draftVersion=row.version;result.searchBatchId=batch.id;
   }
   await this.store.finish(workspaceId,'v4:search',input.client_request_id,json(result),Math.min(workspaceExpiresAt,result.expiresAt??workspaceExpiresAt));
   return result;
  }catch(error){
   const failure:ErrorCode=workspaceCommitted?'outcome_unknown':code(error);
   try{await this.store.finish(workspaceId,'v4:search',input.client_request_id,{fault:failure,usage:{...budget.usage}},workspaceExpiresAt,true);}
   catch{/* Preserve the operation failure; finish is best-effort once execution has failed. */}
   throw new EngineFault(failure,false,{...budget.usage});
  }
 }
}
