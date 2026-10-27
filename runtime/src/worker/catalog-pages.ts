import { z } from 'zod';
import { id as ref } from '../contracts/v4/common';
import { LocalWorkspaceOperations,type PublicListResult } from '../core/local-workspace';
import { CoreStore } from '../core/store';
import type { StoredCatalogProduct } from '../core/catalog';
import { settings } from '../core/model';
import { ProviderRegistry } from '../providers/registry';
import { Access } from './access';

export type CatalogRenderer=(list:PublicListResult,slug:string)=>{html:string;imageOrigins:string[]};
const slugPattern=/^[a-f0-9]{32}$/;
const eventInput=z.strictObject({event:z.literal('merchant_click'),slug:z.string().regex(slugPattern),offer_ref:ref});
const secure={
 'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin',
 'Strict-Transport-Security':'max-age=31536000',
};
function csp(origins:string[]){
 const allowed=new Set<string>();
 for(const value of origins.slice(0,32)){
  try{const url=new URL(value);if(value.length<=300&&url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&url.origin===value)allowed.add(value);}catch{/* Invalid image origins get no permission. */}
 }
 return `default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' ${[...allowed].join(' ')}; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`;
}
const json=(status:number,message:string)=>new Response(JSON.stringify({status:message}),{status,headers:{...secure,'Content-Type':'application/json','Content-Security-Policy':csp([])}});
async function body(request:Request):Promise<unknown>{
 if(Number(request.headers.get('content-length')??0)>32768)throw new Error('body_too_large');
 const reader=request.body?.getReader();if(!reader)return null;
 const chunks:Uint8Array[]=[];let size=0;
 for(;;){const next=await reader.read();if(next.done)break;size+=next.value.byteLength;if(size>32768){await reader.cancel();throw new Error('body_too_large');}chunks.push(next.value);}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 try{return JSON.parse(new TextDecoder().decode(bytes));}catch{return null;}
}

/** Anonymous immutable snapshot consumer. It needs no provider, API credential or affiliate configuration. */
export class CatalogPages {
 readonly local:LocalWorkspaceOperations;readonly access:Access;
 constructor(readonly db:D1Database,secret:string,readonly render:CatalogRenderer,readonly clock:()=>number=Date.now){
  const store=new CoreStore<StoredCatalogProduct>(db);
  this.local=new LocalWorkspaceOperations(store,new ProviderRegistry([]),settings(),clock);
  this.access=new Access({store,clock,createWorkspace:async()=>{throw new Error('Public snapshot reader cannot create workspaces');}},secret);
 }
 private origin(request:Request){return !request.headers.get('origin')||request.headers.get('origin')===new URL(request.url).origin;}
 private async publicSnapshot(slug:string){
  if(!slugPattern.test(slug))return null;
  // Public URLs accept the 128-bit slug, never CoreStore.list's private list-ID alias.
  const exists=await this.db.prepare('SELECT slug FROM runtime_lists WHERE slug=?').bind(slug).first<{slug:string}>();
  return exists?this.local.publicList(exists.slug):null;
 }
 async page(request:Request,slug:string):Promise<Response>{
  const head=request.method==='HEAD';
  const failure=(status:number,message:string)=>new Response(head?null:`<!doctype html><html lang="en"><meta charset="utf-8"><title>AisleMarker</title><h1>${message}</h1></html>`,{status,headers:{...secure,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':csp([])}});
  if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{...secure,Allow:'GET, HEAD'}});
  if(!this.origin(request))return failure(403,'Request rejected');
  if(!slugPattern.test(slug))return failure(404,'List not found');
  try{
   await this.access.throttle(request.headers.get('cf-connecting-ip')??'local',120);
   let page=await this.publicSnapshot(slug);if(!page)return failure(404,'List not found');
   const expires=Date.parse(page.expiresAt);
   const expired=()=>({...page!,status:'expired' as const,label:'',items:[]});
   if(expires<=this.clock())page=expired();
   let rendered=this.render(structuredClone(page),slug);
   if(page.status==='active'&&expires<=this.clock()){page=expired();rendered=this.render(page,slug);}
   if(!head&&page.status==='active')await this.db.prepare("INSERT INTO runtime_site_metrics(day,event,count) VALUES (?,'list_view',1) ON CONFLICT(day,event) DO UPDATE SET count=count+1")
    .bind(new Date(this.clock()).toISOString().slice(0,10)).run();
   if(page.status==='active'&&expires<=this.clock()){page=expired();rendered=this.render(page,slug);}
   return new Response(head?null:rendered.html,{status:page.status==='active'?200:410,headers:{...secure,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':csp(rendered.imageOrigins)}});
  }catch(error){return failure(error&&typeof error==='object'&&'code' in error&&error.code==='throttled'?429:503,'List unavailable');}
 }
 async event(request:Request):Promise<Response>{
  if(request.method!=='POST')return new Response(null,{status:405,headers:{...secure,Allow:'POST'}});
  if(!this.origin(request))return json(403,'rejected');
  if(request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()!=='application/json')return json(415,'json_required');
  try{
   const parsed=eventInput.safeParse(await body(request));if(!parsed.success)return json(400,'invalid_event');
   await this.access.throttle(request.headers.get('cf-connecting-ip')??'local',120);
   const page=await this.publicSnapshot(parsed.data.slug);if(!page)return json(400,'invalid_event');
   if(page.status!=='active'||Date.parse(page.expiresAt)<=this.clock())return json(410,'expired');
   if(!page.items.some(item=>item.links.some(link=>link.offer_ref===parsed.data.offer_ref)))return json(400,'invalid_event');
   if(Date.parse(page.expiresAt)<=this.clock())return json(410,'expired');
   await this.db.prepare('INSERT INTO runtime_catalog_clicks(day,count) VALUES (?,1) ON CONFLICT(day) DO UPDATE SET count=count+1')
    .bind(new Date(this.clock()).toISOString().slice(0,10)).run();
   return json(200,'counted');
  }catch(error){
   if(error instanceof Error&&error.message==='body_too_large')return json(413,'request_too_large');
   return json(error&&typeof error==='object'&&'code' in error&&error.code==='throttled'?429:503,'unavailable');
  }
 }
}
