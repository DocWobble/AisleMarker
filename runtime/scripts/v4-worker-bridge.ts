import { readFile } from 'node:fs/promises';

/** Local harness modules only. Production bytes are loaded verbatim as a separate module. */
export async function v4WorkerModules(bundle:string){
 return [{type:'ESModule' as const,path:'bridge.mjs',contents:`
import worker from './production.mjs';
const realNow=Date.now.bind(Date);let offset=0,frozen=null;Date.now=()=>frozen??realNow()+offset;
export default {async fetch(request,env,ctx){
 const url=new URL(request.url);
 if(url.pathname==='/__fixture/clock'&&request.method==='POST'){
  const value=await request.json();if(!Number.isSafeInteger(value.now)||(value.freeze!==undefined&&typeof value.freeze!=='boolean'))return new Response(null,{status:400});
  frozen=value.freeze===true?value.now:null;offset=value.now-realNow();return Response.json({now:Date.now()});
 }
 return worker.fetch(request,env,ctx);
}};`},{type:'ESModule' as const,path:'production.mjs',contents:await readFile(bundle,'utf8')}];
}
