import { env } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, expect, it } from 'vitest';
import { beginAuthorization, exchangeCode, issueToken, registerClient, request, rpc, submitConsent } from './oauth-fixture';
import { toolDefinitions } from '../src/contracts/tools';

const db = Reflect.get(env, 'DB') as D1Database;
beforeAll(async () => { await applyD1Migrations(db, Reflect.get(env, 'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1]); });
beforeEach(async () => {
  const tables = await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'runtime_%'").all<{ name: string }>();
  await db.batch(tables.results.map(({ name }) => db.prepare(`DELETE FROM ${name}`)));
});

const quietCounts = async () => ({
  workspaces: (await db.prepare('SELECT count(*) AS n FROM runtime_workspaces').first<{ n: number }>())!.n,
  providerRequests: (await db.prepare('SELECT count(*) AS n FROM runtime_provider_requests').first<{ n: number }>())!.n,
});

it('rejects absent and forged bearer tokens before workspace or provider effects; valid tokens reach MCP', async () => {
  const before = await quietCounts();
  const missing = await rpc('tools/list');
  expect(missing.response.status).toBe(401);
  const forged = await rpc('tools/list', {}, 'TEST_FIXTURE_FORGED_ACCESS_TOKEN');
  expect(forged.response.status).toBe(401);
  expect(await quietCounts()).toEqual(before);

  const issued = await issueToken('valid-rpc');
  const valid = await rpc('tools/list', {}, issued.accessToken);
  expect(valid.response.status, JSON.stringify(valid.body)).toBe(200);
  expect((valid.body as any).result.tools).toEqual(toolDefinitions());
  const protectedResource = await request('/.well-known/oauth-protected-resource/mcp');
  expect(protectedResource.status).toBe(200);
  expect(await protectedResource.json()).toMatchObject({
    resource: 'https://aislemarker.xyz/mcp', authorization_servers: ['https://aislemarker.xyz'],
    scopes_supported: ['aislemarker:workspace'],
  });
  const metadata = await request('/.well-known/oauth-authorization-server');
  const discovery = await metadata.json() as { revocation_endpoint: string };
  expect(metadata.status).toBe(200);
  expect(discovery).toMatchObject({
    issuer: 'https://aislemarker.xyz', code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: expect.arrayContaining(['none']),
  });
  const revoked = await request(new URL(discovery.revocation_endpoint).pathname, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ token: issued.accessToken, token_type_hint: 'access_token', client_id: issued.clientId }),
  });
  expect(revoked.status).toBe(200);
  expect((await rpc('tools/list', {}, issued.accessToken)).response.status).toBe(401);
});

it('requires exact resource, registered redirect, PKCE S256, and a browser-bound consent cookie', async () => {
  const client = await registerClient('bad-requests');
  const foreignResource = await beginAuthorization(client, { resource: 'https://attacker.example/mcp' });
  expect(foreignResource.response.status).toBe(400);
  expect(foreignResource.response.headers.get('location')).toBeNull();

  const invalidRedirect = await beginAuthorization(client, { redirect_uri: 'https://attacker.example/callback' });
  expect(invalidRedirect.response.status).toBe(400);
  expect(invalidRedirect.response.headers.get('location')).toBeNull();

  const start = await beginAuthorization(client);
  expect(start.response.status).toBe(200);
  expect(start.response.headers.get('Referrer-Policy')).toBe('same-origin');
  const csp = start.response.headers.get('Content-Security-Policy')!;
  const registeredRedirectOrigin = new URL(start.url.searchParams.get('redirect_uri')!).origin;
  expect(csp).toContain("default-src 'none'");
  expect(csp).toContain(`form-action 'self' ${registeredRedirectOrigin}`);
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).not.toContain('attacker.example');
  expect(start.handle).toBeTruthy();
  const noCookie = await submitConsent(start, 'approve', false);
  expect(noCookie.status).toBe(400);

  const consent = await submitConsent(start);
  const location = new URL(consent.headers.get('location')!);
  const code = location.searchParams.get('code')!;
  const wrongVerifier = await exchangeCode(start, code, `${start.verifier}wrong`);
  expect(wrongVerifier.status).toBe(400);
});

it('denial creates no authorization code; consent safely escapes a DCR-controlled client name', async () => {
  const client = await registerClient('escape', '<img src=x onerror=alert(1)> TEST FIXTURE');
  const start = await beginAuthorization(client);
  expect(start.response.status).toBe(200);
  expect(start.html).toContain('&#60;img src=x onerror=alert(1)&#62; TEST FIXTURE');
  expect(start.html).not.toContain('<img src=x onerror=alert(1)>');
  const kv = Reflect.get(env, 'OAUTH_KV') as KVNamespace;
  const before = await kv.list({ prefix: 'grant:' });
  const denied = await submitConsent(start, 'deny');
  expect(denied.status).toBe(302);
  expect(new URL(denied.headers.get('location')!).searchParams.get('error')).toBe('access_denied');
  expect((await kv.list({ prefix: 'grant:' })).keys.map((key) => key.name)).toEqual(before.keys.map((key) => key.name));
});

it('exchanges each authorization code once and rejects replay', async () => {
  const client = await registerClient('code-replay');
  const start = await beginAuthorization(client);
  const consent = await submitConsent(start);
  expect(consent.status).toBe(302);
  const code = new URL(consent.headers.get('location')!).searchParams.get('code')!;
  const wrongAudience = await exchangeCode(start, code, start.verifier, 'https://attacker.example/mcp');
  expect(wrongAudience.status).toBe(400);
  const first = await exchangeCode(start, code);
  expect(first.status).toBe(200);
  const replay = await exchangeCode(start, code);
  expect(replay.status).toBe(400);
});
