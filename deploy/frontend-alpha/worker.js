const SECURITY = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' https://m.media-amazon.com https://*.ssl-images-amazon.com; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000',
};
function json(body,status=200,extra={}) {
  return new Response(JSON.stringify(body), {status,headers:{...SECURITY,'Content-Type':'application/json','Cache-Control':'no-store',...extra}});
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol !== 'https:' && url.hostname !== 'localhost') {
      url.protocol = 'https:'; return Response.redirect(url.href,308);
    }
    const dynamic = url.pathname.startsWith('/api/') || url.pathname.startsWith('/amzn/') || url.pathname === '/mcp' || url.pathname === '/healthz' || url.pathname.startsWith('/.well-known/');
    if (env.BACKEND_ORIGIN) {
      // All pages proxy too: live analytics and database results share one Python authority.
      const upstream = new URL(env.BACKEND_ORIGIN);
      if (upstream.protocol !== 'https:' || upstream.hostname === url.hostname) return json({message:'Backend configuration error'},503);
      upstream.pathname = url.pathname; upstream.search = url.search;
      return fetch(new Request(upstream, request), {redirect:'manual'});
    }
    if (dynamic) {
      if (request.method === 'POST') {
        if (request.headers.get('Origin') && request.headers.get('Origin') !== url.origin) return json({status:'invalid_input',message:'Origin rejected'},403);
        let size=0;
        if (request.body) {
          const reader=request.body.getReader();
          for (;;) { const {done,value}=await reader.read(); if(done) break; size+=value.byteLength; if(size>16384) { await reader.cancel(); return json({status:'invalid_input',message:'Request too large'},413); } }
        }
      }
      if (url.pathname === '/healthz') return json({status:'degraded',frontend:'ready',catalog_configured:false,backend_connected:false},503);
      if (url.pathname.startsWith('/amzn/') || url.pathname.startsWith('/.well-known/')) return json({detail:'Search not found'},404);
      return json({status:'provider_unavailable',message:'The live alpha catalog is not connected yet. Please check back soon.'},503,{'Retry-After':'3600'});
    }
    const asset=ASSETS[url.pathname];
    if (!asset) return json({detail:'Not found'},404);
    if (!['GET','HEAD'].includes(request.method)) return json({detail:'Method not allowed'},405,{'Allow':'GET, HEAD'});
    const bytes=Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0));
    return new Response(request.method==='HEAD'?null:bytes,{headers:{...SECURITY,'Content-Type':asset.type,'Cache-Control':url.pathname.startsWith('/static/')?'public,max-age=300':'no-cache'}});
  }
};
