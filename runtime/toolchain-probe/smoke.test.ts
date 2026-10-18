import { exports } from 'cloudflare:workers';
import { describe, it, expect } from 'vitest';
async function rpc(method: string, params = {}, id = 1) {
 const response = await exports.default.fetch('https://example.com/mcp', { method: 'POST', headers: { host: 'example.com', 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-03-26' }, body: JSON.stringify({ jsonrpc: '2.0', id, method, params }) });
 const body = await response.text();
 return { status: response.status, body, parsed: (() => {try{return JSON.parse(body)}catch{const messages=body.split('\n').filter(line=>line.startsWith('data:')).map(line=>JSON.parse(line.slice(5).trim()));return messages.findLast(message=>message.id===id)||null}})() };
}
describe('Disposable MCP and D1 toolchain', () => {
 it('initializes a legacy Streamable HTTP client', async () => {
  const r = await rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'local-toolchain-check', version: '0.0.0' } });
  expect(r.status, r.body).toBe(200);
  expect(r.parsed?.result?.serverInfo?.name, r.body).toBe('aislemarker-toolchain-probe');
 });
 it('discovers the registered tool', async () => {
  const r = await rpc('tools/list');
  expect(r.status, r.body).toBe(200);
  expect(r.parsed?.result?.tools?.map((t: {name:string})=>t.name), r.body).toEqual(['local_database_probe']);
 });
 it('executes a tool backed by a real local D1 binding', async () => {
  const r = await rpc('tools/call', { name: 'local_database_probe', arguments: {} });
  expect(r.status, r.body).toBe(200);
  expect(r.parsed?.result?.isError, r.body).not.toBe(true);
  expect(r.parsed?.result?.structuredContent?.rows, r.body).toBe(1);
 });
});
