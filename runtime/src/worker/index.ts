import { Server, type Tool } from '@modelcontextprotocol/server';
import { createMcpHandler } from 'agents/mcp/server';
import { contracts, type ToolName } from '../contracts/operations';
import { toolDefinitions, instructions } from '../contracts/tools';
import { CatalogCore } from '../core/service';
import { CoreStore } from '../core/store';
import { DAY, id, type JsonObject } from '../core/model';
import { ToolAdapter, fault } from './tools';
import { assets, renderList } from './render';
import { CatalogPages } from './catalog-pages';
import { renderCatalogList,catalogListAssets } from './catalog-render';
import privacyAsset from './privacy.generated.json';
import type { OAuthHelpers, OAuthResourceContext } from '@cloudflare/workers-oauth-provider';
import { createOAuth, WORKSPACE_SCOPE } from './oauth';
import { contracts as v4Contracts,type ToolName as V4ToolName } from '../contracts/v4/operations';
import { toolDefinitions as v4ToolDefinitions } from '../contracts/v4/tools';
import { requestMeta } from '../contracts/common';
import { v4Service } from './v4-service';
import { runtimeInstructions } from './runtime-help';
import { configuredProviders } from '../providers/configured';
import { pruneCatalogEvidence } from '../core/catalog-retention';
import type { StoredCatalogProduct } from '../core/catalog';
import type { Product } from '../core/model';

export interface Env { DB:D1Database; SESSION_SECRET:string; SERPAPI_API_KEY?:string; OPENAI_APPS_CHALLENGE?:string; AMAZON_ASSOCIATES_TAG?:string;
 OAUTH_KV:KVNamespace; OAUTH_PROVIDER?:OAuthHelpers;
 CATALOG_BACKEND?:string; CREATORS_CLIENT_ID?:string; CREATORS_CLIENT_SECRET?:string; TIDAL_FOLIO_KEY?:string;
 LIVE_REQUESTS?:string; DAILY_CAP?:string; MONTHLY_CAP?:string; LIFETIME_CAP?:string; WORKSPACE_CAP?:string; }
const SECURITY={
 'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' https://m.media-amazon.com https://*.ssl-images-amazon.com; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
 'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Strict-Transport-Security':'max-age=31536000',
 'Cache-Control':'no-store',
};
const json=(body:unknown,status=200,headers:Record<string,string>={})=>new Response(JSON.stringify(body),{status,headers:{...SECURITY,'Content-Type':'application/json',...headers}});
export function adapter(env:Env, caller='local', trustedSession=false) {
 return new ToolAdapter(new CatalogCore(new CoreStore(env.DB),{apiKey:env.SERPAPI_API_KEY,associatesTag:env.AMAZON_ASSOCIATES_TAG,
  liveRequests:env.LIVE_REQUESTS==='true',dailyCap:Number(env.DAILY_CAP??'2'),monthlyCap:Number(env.MONTHLY_CAP??'2'),lifetimeCap:Number(env.LIFETIME_CAP??env.MONTHLY_CAP??'2'),workspaceCap:Number(env.WORKSPACE_CAP??'10'),ttlMs:DAY}),env.SESSION_SECRET,caller,trustedSession);
}
async function bounded(request:Request,limit=32768):Promise<Request> {
 if(Number(request.headers.get('content-length')??0)>limit)throw new Error('body_too_large');
 if(!request.body)return request;
 const reader=request.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw new Error('body_too_large');}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 return new Request(request,{body:bytes});
}
async function recordMetric(env:Env,event:'amazon_click'|'list_view') {
 await env.DB.prepare('INSERT INTO runtime_site_metrics(day,event,count) VALUES (?,?,1) ON CONFLICT(day,event) DO UPDATE SET count=count+1').bind(new Date().toISOString().slice(0,10),event).run();
}
const application = {
 async fetch(original:Request,env:Env,ctx:ExecutionContext):Promise<Response> {
  const url=new URL(original.url);
  if(!['aislemarker.xyz','localhost','127.0.0.1','example.com'].includes(url.hostname)&&!url.hostname.endsWith('.workers.dev'))return json({message:'Host rejected'},403);
  if(original.headers.get('origin')&&original.headers.get('origin')!==url.origin)return json({message:'Origin rejected'},403);
  let request=original;
  try {
   if(request.method==='POST')request=await bounded(request);
   if(url.pathname==='/.well-known/openai-apps-challenge'&&request.method==='GET') {
    if(!env.OPENAI_APPS_CHALLENGE)return new Response('Challenge token not configured.',{status:503,headers:{...SECURITY,'Content-Type':'text/plain; charset=utf-8'}});
    return new Response(env.OPENAI_APPS_CHALLENGE,{headers:{...SECURITY,'Content-Type':'text/plain; charset=utf-8'}});
   }
   if(url.pathname==='/mcp/v4') {
    const auth=ctx as OAuthResourceContext<{subject:string}>;
    if(!auth.auth?.scope.includes(WORKSPACE_SCOPE)||typeof auth.props?.subject!=='string')return json({message:'Workspace authorization required.'},401);
    const handler=createMcpHandler(()=>{
     const server=new Server({name:'AisleMarker',version:'4.0.0'},{capabilities:{tools:{}},instructions:runtimeInstructions(configuredProviders(env))});
     const tools=v4ToolDefinitions() as Tool[];
     server.setRequestHandler('tools/list',async()=>({tools}));
     server.setRequestHandler('tools/call',async(req,context)=>{
      if(!Object.hasOwn(v4Contracts,req.params.name))return{content:[{type:'text' as const,text:'Unknown tool.'}],isError:true};
      const supplied=context.mcpReq._meta??{},parsedMeta=requestMeta.safeParse(supplied);
      const {service,association,access}=await v4Service(env,auth.props.subject,parsedMeta.success?parsedMeta.data['openai/session']:undefined,request.headers.get('cf-connecting-ip')??'local');
      await access.throttle(request.headers.get('cf-connecting-ip')??'local');
      const meta=parsedMeta.success?{...parsedMeta.data,'openai/session':association.forwardedSession}:supplied;
      const result=await service.call(req.params.name as V4ToolName,req.params.arguments,meta);
      return server.projectCallToolResult(result,tools.find(t=>t.name===req.params.name)?.outputSchema);
     });
     return server;
    },{route:'/mcp/v4',responseMode:'json',corsOptions:false,allowedHostnames:[url.hostname],allowedOriginHostnames:[url.hostname]});
    return handler(request,env,ctx);
   }
   if(url.pathname==='/mcp') {
    const auth=ctx as OAuthResourceContext<{subject:string}>;
    if(!auth.auth?.scope.includes(WORKSPACE_SCOPE)||typeof auth.props?.subject!=='string')return json({message:'Workspace authorization required.'},401);
    const handler=createMcpHandler(()=>{
     const server=new Server({name:'AisleMarker',version:'3.0.0'},{capabilities:{tools:{}},instructions});
     const tools=toolDefinitions() as Tool[];
     server.setRequestHandler('tools/list',async()=>({tools}));
     server.setRequestHandler('tools/call',async(req,context)=>{
      const service=adapter(env,request.headers.get('cf-connecting-ip')??'local',true);
      service.core.budgetOwnerScope=await service.access.keyed(`oauth-budget:${auth.props.subject}`);
      await service.access.throttle(request.headers.get('cf-connecting-ip')??'local');
      let result;
      // Only the validated grant supplies identity. Raw conversation metadata is
      // correlation within that grant, and cannot select another grant's state.
      const supplied=context.mcpReq._meta??{};
      const meta={...supplied,'openai/session':await service.access.keyed(`oauth:${auth.props.subject}:${supplied['openai/session']??'default'}`)};
      if(req.params.name!=='get_product_details'&&Object.hasOwn(contracts,req.params.name))result=await service.call(req.params.name as ToolName,req.params.arguments,meta);
      else result={content:[{type:'text' as const,text:'Unknown tool.'}],isError:true};
      return server.projectCallToolResult(result,tools.find(t=>t.name===req.params.name)?.outputSchema);
     });
     return server;
    },{responseMode:'json',corsOptions:false,allowedHostnames:[url.hostname],allowedOriginHostnames:[url.hostname]});
    return handler(request,env,ctx);
   }
   if(url.pathname==='/healthz') {
    await env.DB.prepare('SELECT name FROM runtime_maintenance LIMIT 1').all();
    return json({status:'ok',runtime:'worker-d1',catalog_configured:!!env.SERPAPI_API_KEY,live_requests_enabled:env.LIVE_REQUESTS==='true',affiliate_configured:!!env.AMAZON_ASSOCIATES_TAG});
   }
   if(url.pathname==='/api/search'&&request.method==='POST') {
    if(!request.headers.get('content-type')?.includes('application/json'))return json({status:'invalid_input',message:'JSON required.'},415);
    const service=adapter(env,request.headers.get('cf-connecting-ip')??'local');await service.access.throttle(request.headers.get('cf-connecting-ip')??'local',20);
    // Each submitted site search receives an independent anonymous workspace/publication.
    const body=await request.json() as Record<string,unknown>;
    if(!body || typeof body!=='object' || Array.isArray(body) || body.publish!==true)return json({status:'invalid_input',message:'Explicit publication consent is required.'},422);
    const {publish: _consent,...input}=body;
    const requestId=request.headers.get('idempotency-key')??id();
    if(!/^[A-Za-z0-9_-]{12,80}$/.test(requestId))return json({status:'invalid_input',message:'Invalid request identifier.'},422);
    const cookies=(request.headers.get('cookie')??'').split(';').map(v=>v.trim()).filter(v=>v.startsWith('__Host-aislemarker='));
    if(cookies.length>1)return json({status:'invalid_input',message:'Invalid website session.'},422);
    const credential=cookies[0]?.slice('__Host-aislemarker='.length);
    if(credential&&!/^[A-Za-z0-9_-]{12,80}\.[A-Za-z0-9_-]{43}$/.test(credential))return json({status:'invalid_input',message:'Invalid website session.'},422);
    const [workspaceId,capability]=credential?.split('.')??[];
    const data=await service.legacy({request:input},capability?{'aislemarker/workspace_capability':capability}:{},requestId,workspaceId);
    const status=data.status==='success'||data.status==='empty_results'?200:data.status==='quota_exhausted'?429:data.status==='invalid_input'?422:503;
    const headers:Record<string,string>=status===429?{'Retry-After':'60'}:{};
    if(service.privateAccess)headers['Set-Cookie']=`__Host-aislemarker=${service.privateAccess.workspace_id}.${service.privateAccess.capability}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=86400`;
    if(credential&&data.status==='invalid_input')headers['Set-Cookie']='__Host-aislemarker=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0';
    return json(data,status,headers);
   }
   if(url.pathname.startsWith('/list/'))return new CatalogPages(env.DB,env.SESSION_SECRET,renderCatalogList).page(request,url.pathname.slice(6));
   if(url.pathname==='/api/catalog-events')return new CatalogPages(env.DB,env.SESSION_SECRET,renderCatalogList).event(request);
   const catalogAsset=catalogListAssets[url.pathname];
   if(catalogAsset&&['GET','HEAD'].includes(request.method))return new Response(request.method==='HEAD'?null:catalogAsset.body,{headers:{...SECURITY,'Content-Type':catalogAsset.type}});
   if(url.pathname==='/api/events'&&request.method==='POST') {
    if(!request.headers.get('content-type')?.includes('application/json'))return json({message:'JSON required.'},415);
    let body:unknown;try {body=await request.json();}catch{return json({message:'Invalid event.'},400);}
    if(!body||typeof body!=='object'||Array.isArray(body))return json({message:'Invalid event.'},400);
    const event=body as Record<string,unknown>;
    if(Object.keys(event).sort().join(',')!=='asin,search_id'||typeof event.search_id!=='string'||! /^[A-Za-z0-9_-]{12,80}$/.test(event.search_id)||typeof event.asin!=='string'||! /^[A-Z0-9]{10}$/.test(event.asin))return json({message:'Invalid event.'},400);
    const service=adapter(env);
    const list=await service.core.publicList(event.search_id);
    if(list.status!=='active'||!list.items.some(item=>item&&typeof item==='object'&&!Array.isArray(item)&&item.asin===event.asin&&typeof item.amazonUrl==='string'))return json({message:'Invalid event.'},400);
    await recordMetric(env,'amazon_click');
    return new Response(null,{status:204,headers:SECURITY});
   }
   if(url.pathname.startsWith('/amzn/')&&['GET','HEAD'].includes(request.method)) {
    const slug=url.pathname.slice(6);if(!/^[A-Za-z0-9_-]{12,80}$/.test(slug))return json({detail:'List not found'},404);
    const service=adapter(env),list=await service.core.publicList(slug);
    if(request.method==='GET'&&list.status==='active')await recordMetric(env,'list_view');
    return new Response(request.method==='HEAD'?null:renderList(list,slug,env.AMAZON_ASSOCIATES_TAG),{status:list.status==='expired'?410:200,headers:{...SECURITY,'Content-Type':'text/html; charset=utf-8'}});
   }
   const asset=url.pathname==='/privacy'?privacyAsset:assets[url.pathname];
   if(asset&&['GET','HEAD'].includes(request.method)) {
    const bytes=Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0));
    return new Response(request.method==='HEAD'?null:bytes,{headers:{...SECURITY,'Content-Type':asset.type,'Cache-Control':url.pathname.startsWith('/static/')?'public,max-age=300':'no-cache'}});
   }
   return json({detail:'Not found'},404);
  } catch(error) {
   if(error instanceof Error&&error.message==='body_too_large')return json({status:'invalid_input',message:'Request too large.'},413);
   const code=fault(error);
   return json({status:code,message:code==='unknown_reference'?'List not found.':'The request could not be completed.'},code==='unknown_reference'?404:code==='throttled'?429:503);
  }
 },
 async scheduled(_controller:ScheduledController,env:Env,_ctx:ExecutionContext) {
  const now=Date.now();
  await new CoreStore<Product|StoredCatalogProduct>(env.DB).sweep(now,product=>
   'data' in product && 'observations' in product && Array.isArray(product.observations) ? pruneCatalogEvidence(product,now) : product);
  await env.DB.batch([
   env.DB.prepare('DELETE FROM runtime_admission WHERE expires_at<=?').bind(now),
   env.DB.prepare('DELETE FROM runtime_access WHERE expires_at<=?').bind(now),
   env.DB.prepare(`UPDATE runtime_workspaces SET state_json='{"products":{},"batches":[],"draft":[],"label":"","activeList":null}',version=version+1 WHERE updated_at<=?`).bind(now-86_400_000),
   env.DB.prepare("INSERT INTO runtime_maintenance(name,completed_at) VALUES ('cleanup',?) ON CONFLICT(name) DO UPDATE SET completed_at=excluded.completed_at").bind(now),
  ]);
 }
};
const oauth=createOAuth(application);
export default {
 async fetch(request:Request,env:Env,ctx:ExecutionContext):Promise<Response> {
  try {
   const url=new URL(request.url);
   if(!['aislemarker.xyz','localhost','127.0.0.1','example.com'].includes(url.hostname)&&!url.hostname.endsWith('.workers.dev'))return json({message:'Host rejected'},403);
   if(request.headers.get('origin')&&request.headers.get('origin')!==url.origin)return json({message:'Origin rejected'},403);
   if(request.method==='POST')request=await bounded(request);
   if(url.pathname==='/authorize'||url.pathname.startsWith('/oauth/')||url.pathname==='/mcp'||url.pathname==='/mcp/v4')await adapter(env).access.throttle(request.headers.get('cf-connecting-ip')??'local');
   const response=await oauth.fetch(request,env,ctx);
   const headers=new Headers(response.headers);
   for(const [key,value]of Object.entries(SECURITY))if(!headers.has(key))headers.set(key,value);
   return new Response(response.body,{status:response.status,headers});
  } catch(error) {
   return json({message:error instanceof Error&&error.message==='body_too_large'?'Request too large.':'Request unavailable.'},error instanceof Error&&error.message==='body_too_large'?413:fault(error)==='throttled'?429:503);
  }
 },
 async scheduled(controller:ScheduledController,env:Env,ctx:ExecutionContext) {
  await application.scheduled(controller,env,ctx);
  await oauth.purgeExpiredData(env,{batchSize:50});
 },
};
