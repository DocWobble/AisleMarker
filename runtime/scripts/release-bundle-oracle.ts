// Black-box checks of the exact deployed bundle. All outbound traffic is intercepted.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, rm, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { parseBundleOptions } from './bundle-options.ts';

const root = resolve(import.meta.dirname, '../..');
const { bundlePath: bundle, reportPath: report } = parseBundleOptions(process.argv.slice(2), root);
await mkdir(dirname(report), { recursive: true });
let calls = 0;
const checks: string[] = [];
const persistence = await mkdtemp('/tmp/aislemarker-bundle-oracle-');
const options = convertV4MiniflareOptions({ resourcePersistencePath: persistence, workers: [{
  name: 'fixture-entry', modules: true, compatibilityDate: '2026-10-18',
  script: `export default {fetch(request, env) { const url = new URL(request.url); url.protocol = 'https:'; url.host = 'aislemarker.xyz'; const headers = new Headers(request.headers); headers.set('host', 'aislemarker.xyz'); return env.COMPILED.fetch(new Request(url, {method: request.method, headers, body: request.body, redirect: 'manual'})); }}`,
  serviceBindings: { COMPILED: 'compiled-release' },
}, { name: 'compiled-release',
  scriptPath: bundle, modules: true, compatibilityDate: '2026-10-18',
  compatibilityFlags: ['nodejs_compat', 'global_fetch_strictly_public'],
  d1Databases: {DB: 'fixture-database'}, kvNamespaces: {OAUTH_KV: 'fixture-oauth'},
  bindings: { SESSION_SECRET: 'TEST_FIXTURE_ONLY_SESSION_SECRET_32_BYTES',
    SERPAPI_API_KEY: 'TEST_FIXTURE_ONLY_KEY', AMAZON_ASSOCIATES_TAG: 'testfixture-20',
    LIVE_REQUESTS: 'true', DAILY_CAP: '4', MONTHLY_CAP: '4', LIFETIME_CAP: '4', WORKSPACE_CAP: '3' },
  outboundService: async (request) => {
    const url = new URL(request.url);
    assert.equal(url.hostname, 'serpapi.com', 'unexpected outbound destination');
    calls++;
    if (url.searchParams.get('k')?.includes('RATE429')) return new Response('fixture throttled', {status: 429});
    if (url.searchParams.get('k')?.includes('INTERRUPT')) throw new Error('TEST FIXTURE interrupted provider connection');
    if (url.searchParams.get('k')?.includes('TIMEOUT')) return await new Promise<Response>(resolve => setTimeout(() => resolve(Response.json({organic_results: []})), 16000));
    if (url.searchParams.get('k')?.includes('FAIL')) return new Response('fixture failure', { status: 500 });
    if (url.searchParams.get('k')?.includes('MALFORMED')) return new Response('{bad');
    const n = url.searchParams.get('k')?.includes('SECOND') ? 2 : 1;
    return Response.json({ organic_results: [{ asin: `B00000000${n}`, title: `TEST FIXTURE product ${n}`,
      sponsored: false, extracted_price: n * 10, rating: 4.5,
      link: `https://www.amazon.com/dp/B00000000${n}` }] });
  },
}] });
let mf = new Miniflare(options);
let db = await mf.getD1Database('DB', 'compiled-release');
let compiled = await mf.getWorker('fixture-entry');
const request = (path: string, init: RequestInit = {}) => compiled.fetch(`http://127.0.0.1${path}`, {
  ...init, headers: { host: 'aislemarker.xyz', ...Object.fromEntries(new Headers(init.headers)) }, redirect: 'manual',
});
const mutation = () => ({ contract_version: '3.0.0', client_request_id: crypto.randomUUID() });
async function token(label: string) {
  const redirect = 'https://client.example/callback';
  const reg = await request('/oauth/register', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ client_name: `TEST FIXTURE ${label}`, redirect_uris: [redirect], token_endpoint_auth_method: 'none' }) });
  assert.equal(reg.status, 201);
  const client = await reg.json() as any;
  const verifier = `${crypto.randomUUID()}_${crypto.randomUUID()}`;
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const query = new URLSearchParams({ client_id: client.client_id, redirect_uri: redirect, response_type: 'code',
    scope: 'aislemarker:workspace', resource: 'https://aislemarker.xyz/mcp', state: label,
    code_challenge: challenge, code_challenge_method: 'S256' });
  const start = await request(`/authorize?${query}`);
  assert.equal(start.status, 200);
  const handle = (await start.text()).match(/name="handle" value="([^"]+)"/)![1];
  const consent = await request('/authorize', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded',
    cookie: start.headers.get('set-cookie')!.split(';')[0] }, body: new URLSearchParams({ handle, decision: 'approve' }) });
  assert.equal(consent.status, 302);
  const code = new URL(consent.headers.get('location')!).searchParams.get('code')!;
  const issued = await request('/oauth/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: client.client_id, grant_type: 'authorization_code', code, redirect_uri: redirect,
      code_verifier: verifier, resource: 'https://aislemarker.xyz/mcp' }) });
  assert.equal(issued.status, 200);
  return (await issued.json() as any).access_token as string;
}
async function rpc(method: string, params: any, bearer?: string) {
  const response = await request('/mcp', { method: 'POST', headers: { 'content-type': 'application/json',
    accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-03-26',
    ...(bearer ? { authorization: `Bearer ${bearer}` } : {}) },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const text = await response.text();
  let body: any;
  try { body = JSON.parse(text); } catch { body = text.split('\n').filter(x => x.startsWith('data:')).map(x => JSON.parse(x.slice(5))).findLast(x => x.id === 1); }
  return { status: response.status, body };
}
const tool = async (name: string, args: any, bearer: string, session = 'TEST_FIXTURE_SESSION') => {
  const r = await rpc('tools/call', { name, arguments: args, _meta: { 'openai/session': session } }, bearer);
  assert.ok(r.body?.result?.structuredContent, JSON.stringify(r));
  return r.body.result.structuredContent;
};
const ok = (result: any) => { assert.equal(result.status, 'success', JSON.stringify(result)); return result; };
const ledger = () => db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<number>('n');
try {
  for (const file of (await readdir(resolve(root, 'runtime/migrations'))).filter(x => x.endsWith('.sql')).sort()) {
    const sql = (await readFile(resolve(root, 'runtime/migrations', file), 'utf8')).replace(/^\s*--.*$/gm, '');
    for (const part of sql.split(';').map(x => x.trim()).filter(Boolean)) await db.prepare(part).run();
  }
  assert.equal((await rpc('tools/list', {})).status, 401);
  assert.equal((await rpc('tools/list', {}, 'TEST_FORGED')).status, 401);
  const owner = await token('owner'), attacker = await token('attacker');
  const discovery = await rpc('tools/list', {}, owner);
  assert.ok(discovery.body?.result, JSON.stringify(discovery));
  assert.deepEqual(discovery.body.result.tools.map((t: any) => t.name),
    ['open_workspace', 'search_products', 'get_list_state', 'edit_list', 'publish_list']);
  const opened = ok(await tool('open_workspace', { ...mutation(), action: 'create' }, owner));
  const workspace_id = opened.workspace.workspace_id;
  for (const [name, args] of [
    ['get_list_state', { contract_version: '3.0.0', workspace_id }],
    ['edit_list', { ...mutation(), workspace_id, expected_draft_version: 0, product_refs: [] }],
    ['publish_list', { ...mutation(), workspace_id, expected_draft_version: 0, expected_revision: 0 }],
  ] as const) assert.equal((await tool(name, args, attacker)).status, 'error');
  assert.equal(calls, 0); assert.equal(await ledger(), 0);
  checks.push('OAuth absent/forged bearer rejected; exact five tools; cross-grant read/edit/publish denied with zero spend');
  const searched = ok(await tool('search_products', { ...mutation(), expected_draft_version: 0, draft_mode: 'keep',
    queries: ['FIRST', 'SECOND'].map(query => ({ query_id: crypto.randomUUID(), query: `TEST FIXTURE ${query}`, max_results: 1 })),
    max_upstream_calls: 2 }, owner));
  assert.equal(searched.products.length, 2); assert.equal(calls, 2); assert.equal(await ledger(), 2);
  const refs = searched.products.map((p: any) => p.product_ref).reverse();
  const edited = ok(await tool('edit_list', { ...mutation(), expected_draft_version: searched.workspace.draft_version,
    product_refs: refs, label: 'TEST FIXTURE immutable' }, owner));
  const publishArgs = { ...mutation(), expected_draft_version: edited.workspace.draft_version, expected_revision: 0 };
  const first = ok(await tool('publish_list', publishArgs, owner));
  const oldPath = new URL(first.publication.results_url).pathname;
  const oldResponse = await request(oldPath); assert.equal(oldResponse.status, 200);
  const oldBody = await oldResponse.text();
  assert.ok(oldBody.indexOf('TEST FIXTURE product 2') < oldBody.indexOf('TEST FIXTURE product 1'));
  assert.equal(ok(await tool('publish_list', publishArgs, owner)).publication.results_url, first.publication.results_url);
  const edit2 = ok(await tool('edit_list', { ...mutation(), expected_draft_version: first.workspace.draft_version, product_refs: [refs[1]] }, owner));
  const second = ok(await tool('publish_list', { ...mutation(), expected_draft_version: edit2.workspace.draft_version, expected_revision: 1 }, owner));
  assert.notEqual(second.publication.results_url, first.publication.results_url);
  assert.equal(second.publication.expires_at, first.publication.expires_at);
  assert.equal(await (await request(oldPath)).text(), oldBody); assert.equal(calls, 2);
  checks.push('Two-query cross-selection, ordered publication, replay, edit/republish immutability and original expiry');
  // A failed dispatched request consumes the final owner allowance.
  const failure = await tool('search_products', { ...mutation(), expected_draft_version: second.workspace.draft_version,
    queries: [{ query_id: crypto.randomUUID(), query: 'TEST FIXTURE FAIL', max_results: 1 }], max_upstream_calls: 1 }, owner);
  assert.notEqual(failure.status, 'success'); assert.equal(calls, 3); assert.equal(await ledger(), 3);
  // New conversations under the same grant cannot reset its cap.
  await Promise.all(Array.from({ length: 6 }, async (_, i) => {
    const session = `TEST_FIXTURE_FLOOD_${i}`;
    ok(await tool('open_workspace', { ...mutation(), action: 'create' }, owner, session));
    const r = await tool('search_products', { ...mutation(), expected_draft_version: 0,
      queries: [{ query_id: crypto.randomUUID(), query: `TEST FIXTURE OWNER FLOOD ${i}`, max_results: 1 }], max_upstream_calls: 1 }, owner, session);
    assert.notEqual(r.status, 'success');
  }));
  assert.equal(calls, 3); assert.equal(await ledger(), 3);
  // Reset only the fixture HTTP admission window so the next wave tests provider reservations.
  await db.prepare('DELETE FROM runtime_admission').run();
  // Another grant can consume only the final global reservation, even concurrently.
  await Promise.all(Array.from({ length: 6 }, async (_, i) => {
    const session = `TEST_FIXTURE_GLOBAL_${i}`;
    ok(await tool('open_workspace', { ...mutation(), action: 'create' }, attacker, session));
    const r = await tool('search_products', { ...mutation(), expected_draft_version: 0,
      queries: [{ query_id: crypto.randomUUID(), query: `TEST FIXTURE MALFORMED ${i}`, max_results: 1 }], max_upstream_calls: 1 }, attacker, session);
    assert.notEqual(r.status, 'success');
  }));
  assert.equal(calls, 4); assert.equal(await ledger(), 4);
  assert.equal(await (await request(oldPath)).text(), oldBody);
  checks.push('HTTP 500 and malformed responses charged; six-session owner/global floods bounded at 3/4; old page unchanged');
  await db.prepare('DELETE FROM runtime_admission').run();
  const state = ok(await tool('get_list_state', {contract_version: '3.0.0'}, owner));
  const writes = [
    tool('edit_list', {...mutation(), expected_draft_version: state.workspace.draft_version, product_refs: refs}, owner),
    tool('edit_list', {...mutation(), expected_draft_version: state.workspace.draft_version, product_refs: [refs[0]]}, owner),
    tool('publish_list', {...mutation(), expected_draft_version: state.workspace.draft_version, expected_revision: 1}, owner),
  ];
  const [writeResults] = await Promise.all([Promise.all(writes), Promise.all(Array.from({length: 8}, async () => {
    const response = await request(oldPath); assert.equal(response.status, 200); assert.equal(await response.text(), oldBody);
    ok(await tool('get_list_state', {contract_version: '3.0.0'}, owner));
  }))]);
  assert.equal(writeResults.filter(x => x.status === 'success').length, 1);
  assert.equal(calls, 4); assert.equal(await ledger(), 4);
  checks.push('Mixed concurrent edits/publication/private reads/public reads: exactly one versioned writer succeeds; old snapshot and spend unchanged');
  const stableState = ok(await tool('get_list_state', {contract_version: '3.0.0'}, owner));
  const partialArgs = {...mutation(), expected_draft_version: stableState.workspace.draft_version, expected_revision: 1};
  const listsBefore = await db.prepare('SELECT count(*) AS n FROM runtime_lists').first<number>('n');
  await db.prepare("CREATE TRIGGER fixture_finish_failure BEFORE UPDATE ON runtime_operations WHEN NEW.operation='publish' AND NEW.state='done' BEGIN SELECT RAISE(ABORT,'TEST FIXTURE finish failure'); END").run();
  const partial = await tool('publish_list', partialArgs, owner); assert.notEqual(partial.status, 'success');
  await db.prepare('DROP TRIGGER fixture_finish_failure').run();
  assert.equal(await db.prepare('SELECT count(*) AS n FROM runtime_lists').first<number>('n'), listsBefore! + 1);
  const retry = await tool('publish_list', partialArgs, owner); assert.notEqual(retry.status, 'success');
  assert.equal(await db.prepare('SELECT count(*) AS n FROM runtime_lists').first<number>('n'), listsBefore! + 1);
  assert.equal(await (await request(oldPath)).text(), oldBody);
  checks.push('Injected D1 operation-finish failure after publication commit returns no false success; retry adds no snapshot and old page survives');
  await mf.dispose(); mf = new Miniflare(options);
  db = await mf.getD1Database('DB', 'compiled-release'); compiled = await mf.getWorker('fixture-entry');
  assert.equal(await ledger(), 4, 'persisted ledger after restart');
  assert.equal(await (await request(oldPath)).text(), oldBody);
  ok(await tool('get_list_state', {contract_version: '3.0.0'}, owner));
  assert.equal(await ledger(), 4); assert.equal(calls, 4);
  checks.push('Actual workerd restart with persisted D1/KV retains OAuth access, workspace, old page and counted budget');
  // A separate failure matrix starts with a clean fixture ledger, after the cap assertions above.
  await db.prepare('DELETE FROM runtime_provider_requests').run();
  await db.prepare('DELETE FROM runtime_admission').run();
  const failures: Record<string, number> = {};
  for (const fault of ['RATE429', 'INTERRUPT', 'TIMEOUT']) {
    const current = ok(await tool('get_list_state', {contract_version: '3.0.0'}, owner));
    const started = Date.now(), before = calls;
    const result = await tool('search_products', {...mutation(), expected_draft_version: current.workspace.draft_version,
      queries: [{query_id: crypto.randomUUID(), query: `TEST FIXTURE ${fault}`, max_results: 1}], max_upstream_calls: 1}, owner);
    failures[fault] = Date.now() - started;
    assert.notEqual(result.status, 'success'); assert.equal(calls, before + 1);
    assert.ok(failures[fault] < 20000, 'provider failure must be bounded');
    assert.equal(await (await request(oldPath)).text(), oldBody);
  }
  assert.equal(calls, 7); assert.equal(await ledger(), 3);
  checks.push('Independent 429/interrupted-connection/15-second timeout matrix: one charged dispatch each, no retry, old publication unchanged');
  await db.prepare('UPDATE runtime_revisions SET expires_at=0 WHERE list_id=(SELECT id FROM runtime_lists WHERE slug=?)').bind(oldPath.slice(6)).run();
  const expired = await request(oldPath); assert.equal(expired.status, 410);
  assert.ok(!(await expired.text()).includes('TEST FIXTURE product'));
  checks.push('Expired public snapshot returns HTTP 410 without product content');
  const result = { observed_at: new Date().toISOString(), bundle_sha256: createHash('sha256').update(await readFile(bundle)).digest('hex'),
    checks, fixture_notes: ['Entry shim preserves production URL and Host across the local transport; release bundle is unmodified.', 'Local admission windows are reset between waves. Budget-phase reservations survive concurrency and restart; only the independent failure matrix starts with an explicitly cleared fixture ledger.'], fake_provider_dispatches: calls, budget_phase_ledger_rows: 4, failure_phase_ledger_rows: await ledger(), failure_durations_ms: failures, real_provider_requests: 0, passed: true };
  await writeFile(report, JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
} finally { await mf.dispose(); await rm(persistence, {recursive: true, force: true}); }
