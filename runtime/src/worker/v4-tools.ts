import { CatalogEngine, EngineFault } from '../core/catalog-engine';
import { LocalWorkspaceOperations } from '../core/local-workspace';
import { ledgerAccounting } from '../core/accounting';
import { fingerprint,id,RuntimeFault,type Json,type Usage } from '../core/model';
import { contracts,type ToolName } from '../contracts/v4/operations';
import { validateExchange } from '../contracts/v4/exchange';
import { errorMessages,makeError,modelResult,parseInput } from '../contracts/v4/tools';
import { Access,WireFault,type AccessRow } from './access';

type ErrorCode=keyof typeof errorMessages;
const zero=():Usage=>({attempted:0,cacheHits:0,replayed:false,confirmed:0,possible:0});
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
function fault(error:unknown):ErrorCode {
 if(error instanceof RuntimeFault){const map:Record<string,ErrorCode>={INVALID_INPUT:'invalid_input',WORKSPACE_NOT_FOUND:'workspace_not_found',CONFLICT:'conflict',IDEMPOTENCY_MISMATCH:'idempotency_mismatch',REQUEST_IN_PROGRESS:'request_in_progress',REQUEST_RESULT_EXPIRED:'source_expired',QUOTA_EXCEEDED:'quota_exhausted',CALL_LIMIT_REACHED:'call_limit_reached',PROVIDER_UNAVAILABLE:'provider_unavailable'};return map[error.code]??'internal_error';}
 if(error&&typeof error==='object'&&'code' in error&&typeof error.code==='string'&&Object.hasOwn(errorMessages,error.code))return error.code as ErrorCode;
 return error instanceof Error&&error.message==='invalid_input'?'invalid_input':'internal_error';
}
export function responseDeadline(value:unknown,maximum:number):number {
 if(!value||typeof value!=='object')return maximum;
 for(const [key,child] of Object.entries(value)){
  if((key==='expires_at'||key==='source_expires_at')&&typeof child==='string'){
   const deadline=Date.parse(child);if(Number.isFinite(deadline))maximum=Math.min(maximum,deadline);
  }else maximum=responseDeadline(child,maximum);
 }
 return maximum;
}
/** Neutral wire composition. Registry and validated grant association are supplied by the HTTP boundary. */
export class V4ToolAdapter {
 readonly local:LocalWorkspaceOperations;
 constructor(readonly engine:CatalogEngine,readonly access:Access,readonly budgetOwner:string,
  readonly dataMode:'live'|'fixture'='live'){
  this.local=new LocalWorkspaceOperations(engine.store,engine.registry,engine.config,engine.clock);
 }
 private accounting(usage:Usage,local=false){return ledgerAccounting(this.engine.store.db,this.engine.config,this.budgetOwner,usage,this.engine.clock(),local);}
 private window(row:AccessRow){return{createdAt:row.created_at,expiresAt:row.expires_at,budgetOwnerScope:this.budgetOwner};}
 private async workspace(row:AccessRow){
  return (await this.local.read(row.workspace_id,{contract_version:'4.0.0',workspace_id:row.workspace_id,page_size:1},this.window(row))).workspace;
 }
 async call(name:ToolName,raw:unknown,meta:unknown={}){
  let requestId=id(),row:AccessRow|undefined,wire:string|undefined,pending=false,committed=false,usage=zero();
  try{
   const request=parseInput(name,raw);
   const encoded=JSON.stringify(request);if(this.engine.broker.clean(encoded)!==encoded)throw new WireFault('invalid_input');
   if('client_request_id' in request)requestId=request.client_request_id;
   const resolved=await this.access.resolve(meta,request.workspace_id,name==='search_products'||name==='open_workspace'&&'action' in request&&request.action==='create',requestId);
   row=resolved.row;let privateMeta=resolved.privateMeta;
   if(name==='open_workspace'||name==='search_products'){
    wire=`v4:wire:${name}`;
    const previous=await this.engine.store.begin(row.workspace_id,wire,requestId,await fingerprint(request),this.engine.clock());
    if(previous!==null){
     const cached=json(previous) as Record<string,unknown>;
     cached.accounting=await this.accounting(zero(),true);cached.data_mode=this.dataMode;
     if(responseDeadline(cached,row.expires_at)<=this.engine.clock())throw new WireFault('source_expired');
     if(name==='open_workspace'&&'action' in request&&request.action==='rotate_capability')privateMeta=await this.access.replayRotation(row,requestId);
     const result=modelResult(name,validateExchange(name,request,cached));
     return {...result,...(privateMeta?{_meta:privateMeta}:{})};
    }
    pending=true;
   }
   let value:Record<string,unknown>;
   switch(name){
    case 'open_workspace':{
     const input=contracts.open_workspace.input.parse(request);
     if(input.action==='rotate_capability'){privateMeta=await this.access.rotate(row,input.client_request_id);committed=true;}
     value={contract_version:'4.0.0',request_id:requestId,status:'success',data_mode:this.dataMode,
      accounting:await this.accounting(zero(),true),workspace:await this.workspace(row),access_delivery:privateMeta?'private_meta':'session_metadata'};break;
    }
    case 'search_products':{
     const input=contracts.search_products.input.parse(request),result=await this.engine.search(row.workspace_id,input,row.expires_at,this.budgetOwner);
     usage=result.usage;committed=result.status!=='error';
     value={contract_version:'4.0.0',request_id:requestId,status:result.status,data_mode:this.dataMode,
      accounting:await this.accounting(usage),workspace:await this.workspace(row),search_batch_id:result.searchBatchId,
      results:result.results,products:result.products,expires_at:result.expiresAt===null?null:new Date(result.expiresAt).toISOString()};break;
    }
    case 'get_list_state':value=await this.local.read(row.workspace_id,contracts.get_list_state.input.parse(request),this.window(row));break;
    case 'edit_list':value=await this.local.edit(row.workspace_id,contracts.edit_list.input.parse(request),this.window(row));break;
    case 'publish_list':value=await this.local.publish(row.workspace_id,contracts.publish_list.input.parse(request),this.window(row));break;
   }
   value.data_mode=this.dataMode;
   const deadline=responseDeadline(value,row.expires_at);
   if(deadline<=this.engine.clock())throw new WireFault('source_expired');
   const result=modelResult(name,validateExchange(name,request,value));
   if(wire){
    try{await this.engine.store.finish(row.workspace_id,wire,requestId,json(value),deadline);pending=false;}
    catch{if(committed)throw new WireFault('outcome_unknown');throw new WireFault('internal_error');}
   }
   if(deadline<=this.engine.clock())throw new WireFault('source_expired');
   return {...result,...(privateMeta?{_meta:privateMeta}:{})};
  }catch(error){
   if(error instanceof EngineFault&&error.usage)usage=error.usage;
   const initial=fault(error),code=committed&&initial==='internal_error'?'outcome_unknown':initial;
   const value=makeError(code,requestId,await this.accounting(usage),this.dataMode);
   if(pending&&wire&&row){try{await this.engine.store.finish(row.workspace_id,wire,requestId,json(value),row.expires_at,true);}catch{/* Running wire operation blocks duplicate work. */}}
   return modelResult(name,value);
  }
 }
}
