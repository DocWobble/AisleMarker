import { z } from 'zod';
import { flagFilters } from '../catalog-options';
import { filterProducts } from '../core/serpapi';
import { contracts, type ToolName } from '../contracts/operations';
import { validateExchange } from '../contracts/exchange';
import { makeError, modelResult, parseInput, type ErrorCode } from '../contracts/tools';
import { DAY, fingerprint, id, object, RuntimeFault, type Json, type JsonObject, type QueryInput, type Product, parseQuery } from '../core/model';
import { CatalogCore } from '../core/service';
import { Access, WireFault, type AccessRow } from './access';
import { accounting, clean, iso, product, publication, workspace } from './projection';

export const legacyInput=z.strictObject({request:z.strictObject({
 query:z.string().trim().min(2).max(160).refine(s=>!/[\x00-\x1f]|https?:\/\//i.test(s)),marketplace:z.literal('US').default('US'),
 category:z.string().trim().min(1).max(60).nullable().default(null),budget_max:z.number().positive().max(100000).nullable().default(null),
 required_features:z.array(z.string().trim().min(1).max(80)).max(12).default([]),preferred_features:z.array(z.string().trim().min(1).max(80)).max(12).default([]),
 excluded_terms:z.array(z.string().trim().min(1).max(80)).max(12).default([]),max_results:z.number().int().min(1).max(10).default(10),
})});
const faultCodes:Record<string,ErrorCode>={INVALID_INPUT:'invalid_input',WORKSPACE_NOT_FOUND:'workspace_not_found',CONFLICT:'conflict',IDEMPOTENCY_MISMATCH:'idempotency_mismatch',QUOTA_EXCEEDED:'quota_exhausted',CALL_LIMIT_REACHED:'call_limit_reached',PROVIDER_UNAVAILABLE:'provider_unavailable',REQUEST_IN_PROGRESS:'request_in_progress',REQUEST_RESULT_EXPIRED:'source_expired',PRODUCT_NOT_IN_WORKSPACE:'unknown_reference',CATALOG_DATA_EXPIRED:'source_expired',LIST_NOT_FOUND:'unknown_reference'};
// Cached operations must expire with the facts they return, including cache hits
// whose original source deadline is earlier than this request's storage TTL.
function responseDeadline(value:unknown, maximum:number):number {
 if(!value||typeof value!=='object')return maximum;
 for(const [key,item] of Object.entries(value)) {
  if((key==='expires_at'||key==='source_expires_at')&&typeof item==='string') {
   const deadline=Date.parse(item);if(Number.isFinite(deadline))maximum=Math.min(maximum,deadline);
  } else maximum=responseDeadline(item,maximum);
 }
 return maximum;
}
export function fault(error:unknown):ErrorCode { return error instanceof WireFault?error.code:error instanceof RuntimeFault?faultCodes[error.code]??'internal_error':error instanceof z.ZodError?'invalid_input':'internal_error'; }
export class ToolAdapter {
 readonly access:Access;
 privateAccess?: {workspace_id:string;capability:string;expires_at:string};
 constructor(readonly core:CatalogCore, secret:string, caller='local', trustedSession=false) {this.access=new Access(core,secret,caller,trustedSession);}
 async call(name:ToolName,input:unknown,meta:unknown={}) {
  const suppliedId=object(input as Json).client_request_id;
  const requestId=typeof suppliedId==='string'&&/^[A-Za-z0-9_-]{12,80}$/.test(suppliedId)?suppliedId:id();
  let row:AccessRow|undefined;
  let running=false;
  try {
   const request=parseInput(name,input);
   if(JSON.stringify(request).includes(this.core.config.apiKey || '\u0000'))throw new WireFault('invalid_input');
   const access=await this.access.resolve(meta,request.workspace_id,name==='open_workspace'||name==='search_products',requestId);
   row=access.row;
   this.core.budgetWorkspaceId = this.core.budgetOwnerScope ?? row.workspace_id;
   // Wire idempotency includes edit/open/rotation as well as metered core operations.
   if('client_request_id' in request) {
    const previous=await this.core.store.begin(row.workspace_id,`wire:${name}`,request.client_request_id,await fingerprint(request),this.core.clock());
    if(previous!==null) {
     const data=object(previous); data.accounting=await accounting(this.core,undefined,true);
     const response=modelResult(name,data);
     if(name==='open_workspace' && !row.session_hash) {
      const cap=await this.access.keyed(`${'action' in request && request.action==='rotate_capability'?'rotate':'capability'}:${row.workspace_id}:${request.client_request_id}`);
      return {...response,_meta:{'aislemarker/access':{workspace_id:row.workspace_id,capability:cap,expires_at:iso(row.expires_at)}}};
     }
     return response;
    }
    running=true;
   }
   const base=async(local=false)=>({contract_version:'3.0.0',request_id:requestId,status:'success',data_mode:'live',accounting:await accounting(this.core,undefined,local)});
   let data:unknown;
   let privateMeta=access.privateMeta;
   switch(name) {
    case 'open_workspace': {
     const r=contracts.open_workspace.input.parse(request);
     if(r.action==='rotate_capability')privateMeta=await this.access.rotate(row,r.client_request_id);
     data={...await base(true),workspace:await workspace(this.core,row),access_delivery:privateMeta?'private_meta':'session_metadata'};break;
    }
    case 'search_products': {
     const r=contracts.search_products.input.parse(request);
     const inputs:QueryInput[]=r.queries.flatMap(q=>Array.from({length:q.pages},(_,i)=>({query:q.query,...(q.category?{category:q.category}:{}),page:i+1,
      sort:({relevance:'relevance',price_asc:'price_ascending',price_desc:'price_descending',rating_desc:'rating',newest:'newest'} as const)[q.sort],
      minPrice:q.budget_min,maxPrice:q.budget_max,minRating:q.rating_comparison==='gte'?q.min_rating:undefined,
      minRatingExclusive:q.rating_comparison==='gt'?q.min_rating:undefined,minReviews:q.min_review_count,primeOnly:q.prime_only,deliveryZip:q.delivery_zip,excludeSponsored:q.exclude_sponsored,
      store:q.store,department_id:q.department_id,...Object.fromEntries(Object.keys(flagFilters).map(k=>[k,q[k as keyof typeof flagFilters]])),
      unknownSponsorship:q.unknown_sponsorship,requiredFeatures:q.required_features,preferredFeatures:q.preferred_features,excludedTerms:q.excluded_terms,maxResults:q.max_results})));
     const result=await this.core.search(row.workspace_id,inputs,r.max_upstream_calls,r.client_request_id,r.draft_mode,r.expected_draft_version);
     const saved=await this.core.store.workspace(row.workspace_id);
     let offset=0;
     const results=r.queries.map(q=>{
      const coreQuery=parseQuery(inputs[offset]);
      const pages=result.coverage.slice(offset,offset+q.pages);offset+=q.pages;
      const good=pages.filter(p=>p.status==='success'),bad=pages.find(p=>p.status==='error');
      return {q,pages,good,bad,coreQuery};
     });
     const outcomes=[];
     const chosen=new Set<string>();
     for(const {q,good,bad,coreQuery} of results) {
      const error=bad?makeError(faultCodes[bad.error!]??'provider_unavailable',requestId,await accounting(this.core)).error:undefined;
      if(!good.length){outcomes.push({query_id:q.query_id,status:'error',error});continue;}
      const asins=new Set(good.flatMap(p=>p.asins));
      const refs=filterProducts(result.products as unknown as Product[],coreQuery).filter(p=>asins.has(String(p.asin))).slice(0,q.max_results).map(p=>String(p.ref));
      refs.forEach(ref=>chosen.add(ref));
      outcomes.push({query_id:q.query_id,status:bad?'partial':'success',product_refs:refs,pages_requested:q.pages,pages_completed:good.length,
       coverage:good[0]!.constraints.map(c=>({...c,unknown_count:good.reduce((n,p)=>n+(p.constraints.find(x=>x.criterion===c.criterion)?.unknown_count??0),0),excluded_count:good.reduce((n,p)=>n+(p.constraints.find(x=>x.criterion===c.criterion)?.excluded_count??0),0)})),...(error?{error}:{})});
     }
     if(outcomes.every(o=>o.status==='error')) {data=makeError(faultCodes[result.coverage.find(c=>c.error)?.error??'PROVIDER_UNAVAILABLE']??'provider_unavailable',requestId,await accounting(this.core));break;}
     // The wire batch and draft must have exactly the same bounded membership.
     const batch=saved.state.batches.find(b=>b.id===result.batchId);
     const selected=[...chosen].map(ref=>result.products.find(p=>p.ref===ref)!);
     if(batch) {
      const refs=selected.map(p=>String(p.ref));
      batch.refs=refs;
      if(r.draft_mode==='replace')saved.state.draft=refs;
      else if(r.draft_mode==='append')saved.state.draft=[...new Set([...saved.state.draft.filter(ref=>!result.products.some(p=>p.ref===ref)),...refs])];
      if(saved.state.draft.length>100)throw new WireFault('response_too_large');
      await this.core.store.saveWorkspace(saved,this.core.clock());
     }
     data={...await base(),status:outcomes.some(o=>o.status!=='success')?'partial':'success',workspace:await workspace(this.core,row),search_batch_id:result.batchId,results:outcomes,products:selected.map(p=>product(p)),expires_at:iso(result.expiresAt)};break;
    }
    case 'get_product_details': {
     const r=contracts.get_product_details.input.parse(request), result=await this.core.details(row.workspace_id,r.product_refs,r.max_upstream_calls,r.client_request_id);
     const outcomes=[];
     for(const ref of r.product_refs) {
      const p=result.products.find(p=>p.ref===ref);
      const error=result.errors.find(e=>e.ref===ref);
      if(!p)outcomes.push({product_ref:ref,status:'error',error:makeError(faultCodes[error?.code??'PROVIDER_UNAVAILABLE']??'provider_unavailable',requestId,await accounting(this.core)).error});
      else {const projected=product(p,r.fields);outcomes.push({product_ref:ref,status:'success',product:projected,unavailable_fields:r.fields.filter(f=> f==='reviews' || f==='description'&&!projected.description || f==='attributes'&&!projected.attributes.length || f==='delivery'&&!projected.delivery || f==='images'&&!projected.thumbnail || f==='offers'&&projected.price===null || f==='rating'&&projected.rating===null)});}
     }
     data={...await base(),status:outcomes.some(o=>o.status==='error')?'partial':'success',workspace:await workspace(this.core,row),results:outcomes};break;
    }
    case 'get_list_state': {
     const r=contracts.get_list_state.input.parse(request), saved=await this.core.store.workspace(row.workspace_id);
     const all=Object.values(saved.state.products).filter(p=>p.expiresAt>this.core.clock()).sort((a,b)=>a.ref.localeCompare(b.ref));
     let start=0;
     if(r.cursor){const parts=r.cursor.split('_');const match=await this.access.keyed(`cursor:${row.workspace_id}:${saved.version}:${r.page_size}:${parts[0]}`);if(parts.slice(1).join('_')!==match)throw new WireFault('conflict');start=Number(parts[0]);if(!Number.isSafeInteger(start)||start<0)throw new WireFault('invalid_input');}
     const page=all.slice(start,start+r.page_size),next=start+r.page_size;
     const lists=await this.core.store.db.prepare(`SELECT l.id FROM runtime_lists l JOIN runtime_revisions r ON r.id=l.current_revision_id WHERE l.workspace_id=? AND r.expires_at>? ORDER BY l.id LIMIT ? OFFSET ?`).bind(row.workspace_id,this.core.clock(),r.page_size+1,start).all<{id:string}>();
     if(start>0&&start>=all.length&&start>=saved.state.batches.length&&!lists.results.length)throw new WireFault('invalid_input');
     const more=next<all.length||next<saved.state.batches.length||lists.results.length>r.page_size;
     data={...await base(true),workspace:await workspace(this.core,row),products:page.map(p=>product(p as unknown as JsonObject)),next_cursor:more?`${next}_${await this.access.keyed(`cursor:${row.workspace_id}:${saved.version}:${r.page_size}:${next}`)}`:null,
      search_batches:saved.state.batches.slice(start,next).map(b=>({search_batch_id:b.id,query_labels:[clean(b.label,160)??'Search'],product_refs:b.refs.filter(ref=>(saved.state.products[ref]?.expiresAt??0)>this.core.clock()).slice(0,100),expires_at:iso(Math.min(row!.expires_at,...b.refs.map(ref=>saved.state.products[ref]?.expiresAt??row!.expires_at)))})),
      publications:await Promise.all(lists.results.slice(0,r.page_size).map(l=>publication(this.core,l.id)))};break;
    }
    case 'edit_list': {
     const r=contracts.edit_list.input.parse(request);
     await this.core.edit(row.workspace_id,r.product_refs,r.label===null?'':r.label,r.expected_draft_version);
     data={...await base(true),workspace:await workspace(this.core,row)};break;
    }
    case 'publish_list': {
     const r=contracts.publish_list.input.parse(request),saved=await this.core.store.workspace(row.workspace_id);
     if(r.affiliate_mode==='required'&&!this.core.config.associatesTag)throw new WireFault('affiliate_not_configured');
     if(r.list_id && saved.state.activeList!==r.list_id)throw new WireFault('unknown_reference');
     let refs=r.selection.kind==='draft'?saved.state.draft:r.selection.kind==='products'?r.selection.product_refs:r.selection.search_batch_ids.flatMap(b=>{const batch=saved.state.batches.find(x=>x.id===b);if(!batch)throw new WireFault('unknown_reference');return batch.refs;});
     refs=[...new Set(refs)];if(!refs.length)throw new WireFault('empty_selection');if(refs.length>100)throw new WireFault('response_too_large');
     const published=await this.core.publish(row.workspace_id,{refs,label:r.label,createNew:r.create_new,requestId:r.client_request_id,expectedVersion:r.expected_draft_version,expectedRevision:r.expected_revision,maximumExpiresAt:row.expires_at});
     data={...await base(true),workspace:await workspace(this.core,row),publication:await publication(this.core,published.listId,published.replacedExisting)};break;
    }
   }
   const response=validateExchange(name,input,data);
   if(running)await this.core.store.finish(row.workspace_id,`wire:${name}`,requestId,response.structuredContent as unknown as Json,responseDeadline(response.structuredContent,Math.min(row.expires_at,this.core.clock()+DAY)));
   return {...response,...(privateMeta?{_meta:privateMeta}:{})};
  } catch(error) {
   const data=makeError(fault(error),requestId,await accounting(this.core,undefined,!['search_products','get_product_details'].includes(name)));
   if(running&&row)await this.core.store.finish(row.workspace_id,`wire:${name}`,requestId,data as unknown as Json,row.expires_at,true);
   return modelResult(name,data);
  }
 }
 async legacy(input:unknown,meta:unknown={},requestId=id(),workspaceId?:string) {
  const unavailable=(status='invalid_input',message='The request does not match the tool contract.')=>({search_id:null,title:'Product search',results_url:null,status,result_count:0,searched_at:iso(this.core.clock()),products:[],message,data_mode:'live'});
  try {
   const {request:r}=legacyInput.parse(input), resolved=await this.access.resolve(meta,workspaceId,true,requestId);
   if(resolved.privateMeta)this.privateAccess=resolved.privateMeta['aislemarker/access'] as typeof this.privateAccess;
   const saved=await this.core.store.workspace(resolved.row.workspace_id);
   const result=await this.core.search(saved.id,[{query:r.query,category:r.category??undefined,maxPrice:r.budget_max??undefined,requiredFeatures:r.required_features,preferredFeatures:r.preferred_features,excludedTerms:r.excluded_terms,maxResults:r.max_results}],1,requestId,'replace');
   if(!result.products.length) {
    const bad=result.coverage.find(c=>c.error);
    return unavailable(bad?faultCodes[bad.error!]??'provider_unavailable':'empty_results',bad?'The catalog provider is unavailable.':'No matching products were returned.');
   }
   const published=await this.core.publish(saved.id,{requestId:await fingerprint(`legacy:${requestId}`),createNew:true});
   return {search_id:new URL(published.url).pathname.split('/').at(-1),title:clean(r.query)??'Product search',results_url:published.url,status:'success',result_count:result.products.length,searched_at:iso(this.core.clock()),
    products:result.products.map((p,i)=>{const v=product(p);return {rank:i+1,asin:v.asin,name:v.title,match_reason:v.match_reasons.join(' '),unverified_requirements:v.unverified_requirements,description:v.description,price:v.price,currency:v.currency,rating:v.rating,review_count:v.review_count,attributes:Object.fromEntries(v.attributes.map(a=>[a.name,a.value])),source_data:{...object(p.sourceData),thumbnail:v.thumbnail?.url??null}};}),message:'Saved catalog results. Affiliate links are available on the website.',data_mode:'live'};
  }catch(error){return unavailable(['quota_exhausted','provider_unavailable','throttled'].includes(fault(error))?fault(error):'invalid_input');}
 }
}
