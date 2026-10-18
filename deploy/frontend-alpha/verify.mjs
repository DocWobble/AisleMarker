import assert from 'node:assert/strict';
import worker from '../../dist/frontend-alpha/worker.mjs';
const origin='https://aislemarker.xyz';
for (const path of ['/', '/about', '/privacy', '/terms', '/support', '/static/base.css', '/static/app.js', '/static/wordmark.svg', '/static/fonts/ShareTechMono-Regular.ttf']) {
 const response=await worker.fetch(new Request(origin+path),{});
 assert.equal(response.status,200,path);
 assert.ok(response.headers.get('Content-Security-Policy'));
 if(path==='/') {const body=await response.text(); assert.ok(body.includes('Top 10 Desk Accessories')); assert.ok(!body.includes('As an Amazon Associate')); assert.ok(!body.includes('Development fixture'));}
}
let response=await worker.fetch(new Request(origin+'/api/search',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({query:'dock'})}),{});
assert.equal(response.status,503);assert.equal((await response.json()).status,'provider_unavailable');
response=await worker.fetch(new Request(origin+'/api/search',{method:'POST',headers:{Origin:'https://other.invalid'},body:'{}'}),{});assert.equal(response.status,403);
response=await worker.fetch(new Request(origin+'/api/search',{method:'POST',body:'x'.repeat(17000)}),{});assert.equal(response.status,413);
response=await worker.fetch(new Request(origin+'/amzn/abcdefgh1234'),{});assert.equal(response.status,404);
response=await worker.fetch(new Request(origin+'/api/events',{method:'POST',body:'{}'}),{});assert.equal(response.status,503);
console.log('Alpha routes, security headers, unavailable states, origin rejection and body limits passed.');
