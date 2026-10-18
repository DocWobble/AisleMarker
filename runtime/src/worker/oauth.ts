import OAuthProvider, { AuthorizationError, CimdFetchError, type ConsentDescription, type OAuthHelpers } from '@cloudflare/workers-oauth-provider';
import type { Env } from './index';

export const WORKSPACE_SCOPE='aislemarker:workspace';
export const RESOURCE='https://aislemarker.xyz/mcp';
const escape=(value:string)=>value.replace(/[&<>"']/g,char=>`&#${char.charCodeAt(0)};`);
function consentPage(details:ConsentDescription,handle:string) {
 const publisher=details.clientDomain?`Published by ${escape(details.clientDomain)}.`:'This client registered itself; its name is not verified.';
 return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Connect AisleMarker</title><h1>Connect ${escape(details.clientName)} to AisleMarker?</h1><p>${publisher}</p><p>Access returns to <strong>${escape(details.redirectHost)}</strong>.</p>${details.redirectIsLoopback?'<p>This grants access to an app on your computer. Continue only if you started this connection.</p>':''}<p>Create and manage temporary shopping drafts, run catalog searches within the shared allowance, and publish selected products only when requested. No shopper account, profile, Amazon account, payment details or checkout access is requested.</p><p>Permission: ${details.scope.map(escape).join(', ')}. This anonymous connection expires within 24 hours. Catalog data retains its original expiry.</p><form method="post"><input type="hidden" name="handle" value="${escape(handle)}"><button name="decision" value="approve">Allow temporary access</button><button name="decision" value="deny">Deny</button></form></html>`;
}
export function createOAuth(application:{fetch(request:Request,env:Env,ctx:ExecutionContext):Promise<Response>}) {
 return new OAuthProvider<Env>({
  apiRoute:'/mcp',apiHandler:application,
  authorizeEndpoint:'/authorize',tokenEndpoint:'/oauth/token',clientRegistrationEndpoint:'/oauth/register',
  accessTokenTTL:900,refreshTokenTTL:86400,clientRegistrationTTL:86400,
  scopesSupported:[WORKSPACE_SCOPE],requiredScopes:[WORKSPACE_SCOPE],
  resourceMetadata:{resource:RESOURCE,authorization_servers:['https://aislemarker.xyz']},
  clientIdMetadataDocumentEnabled:true,
  defaultHandler:{async fetch(request,env,ctx) {
   if(new URL(request.url).pathname!=='/authorize')return application.fetch(request,env,ctx);
   const oauth=env.OAUTH_PROVIDER as OAuthHelpers;
   try {
    if(request.method==='GET') {
     const authRequest=await oauth.parseAuthRequest(request);
     if(authRequest.scope.length!==1||authRequest.scope[0]!==WORKSPACE_SCOPE)return new Response('Unsupported scope.',{status:400});
     const details=await oauth.describeConsent(authRequest),consent=await oauth.beginConsent(authRequest);
     consent.headers.set('Content-Type','text/html; charset=utf-8');
     // Browsers apply form-action to the POST's OAuth redirect as well. The
     // provider has validated this exact redirect URI before describing consent.
     const redirectOrigin=new URL(authRequest.redirectUri).origin;
     consent.headers.set('Content-Security-Policy',`default-src 'none'; form-action 'self' ${redirectOrigin}; frame-ancestors 'none'; base-uri 'none'`);
     // Preserve the same-origin POST Origin while suppressing cross-origin referrers.
     consent.headers.set('Referrer-Policy','same-origin');
     return new Response(consentPage(details,consent.handle),{headers:consent.headers});
    }
    if(request.method!=='POST')return new Response('Method not allowed.',{status:405,headers:{Allow:'GET, POST'}});
    const form=await request.formData(),handle=String(form.get('handle')??'');
    if(form.get('decision')!=='approve') {
     const denied=await oauth.denyConsent(request,handle);return new Response(null,{status:302,headers:denied.headers});
    }
    const approved=await oauth.approveConsent(request,handle,{scope:[WORKSPACE_SCOPE]});
    const subject=crypto.randomUUID();
    const {redirectTo}=await oauth.completeAuthorization({request:approved.request,userId:subject,metadata:{label:'Anonymous temporary shopping connection'},scope:[WORKSPACE_SCOPE],props:{subject}});
    approved.headers.set('Location',redirectTo);
    return new Response(null,{status:302,headers:approved.headers});
   } catch(error) {
    if(error instanceof AuthorizationError||error instanceof CimdFetchError)return new Response('Authorization request unavailable or invalid. Restart the connection.',{status:400,headers:{'Cache-Control':'no-store','Content-Type':'text/plain; charset=utf-8','Referrer-Policy':'no-referrer'}});
    return new Response('Authorization is temporarily unavailable.',{status:503,headers:{'Cache-Control':'no-store'}});
   }
  }},
 });
}
