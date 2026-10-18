// DEVELOPMENT ONLY: validates local MCP/D1 tooling. Never deploy this probe.
import { McpServer } from '@modelcontextprotocol/server';
import { createMcpHandler } from 'agents/mcp/server';
export default { async fetch(request: Request, env: { DB: D1Database }, ctx: ExecutionContext) {
 const handler = createMcpHandler(() => {
  const server = new McpServer({ name: 'aislemarker-toolchain-probe', version: '0.0.0' });
  server.registerTool('local_database_probe', { description: 'Disposable local D1 probe; no provider access', inputSchema: {} }, async () => {
   await env.DB.exec('CREATE TABLE IF NOT EXISTS probes (id INTEGER PRIMARY KEY, value TEXT);');
   await env.DB.prepare('INSERT INTO probes(value) VALUES (?)').bind('local-only').run();
   const row = await env.DB.prepare('SELECT count(*) AS n FROM probes').first<{n:number}>();
   return { content: [{ type: 'text', text: 'Local D1 ready' }], structuredContent: { rows: row?.n } };
  });
  return server;
 }, { responseMode: 'json', allowedHostnames: ['example.com'], allowedOriginHostnames: ['example.com'] });
 return handler(request, env, ctx);
} };
