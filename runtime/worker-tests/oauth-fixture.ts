import { env, exports } from 'cloudflare:workers';
import type { Env } from '../src/worker/index';

const worker = exports.default as { fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> };
const resource = 'https://aislemarker.xyz/mcp';
const redirectUri = 'https://client.example/callback';
const base = 'https://aislemarker.xyz';
let sequence = 0;

function verifier() {
  sequence++;
  return `${crypto.randomUUID()}_${crypto.randomUUID()}_${sequence}`;
}

async function challengeFor(value: string) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
  let binary = '';
  for (const byte of digest) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export interface OAuthClient { clientId: string; name: string }
export interface AuthorizationStart { response: Response; html: string; handle: string; cookie: string; url: URL; client: OAuthClient; verifier: string; state: string }

export async function request(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (!headers.has('host')) headers.set('host', 'aislemarker.xyz');
  return worker.fetch(new Request(`${base}${path}`, { ...init, headers, redirect: 'manual' }), env as Env, {} as ExecutionContext);
}

export async function registerClient(label = `fixture-${++sequence}`, name = `TEST FIXTURE ${label}`): Promise<OAuthClient> {
  const response = await request('/oauth/register', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ client_name: name, redirect_uris: [redirectUri], token_endpoint_auth_method: 'none', grant_types: ['authorization_code'], response_types: ['code'] }),
  });
  if (!response.ok) throw new Error(`Fixture DCR failed (${response.status}): ${await response.text()}`);
  const body = await response.json() as { client_id: string };
  return { clientId: body.client_id, name };
}

export async function beginAuthorization(client: OAuthClient, overrides: Record<string, string> = {}): Promise<AuthorizationStart> {
  const verifierValue = verifier(), state = `test-state-${++sequence}`;
  const url = new URL('/authorize', base);
  for (const [key, value] of Object.entries({
    client_id: client.clientId, redirect_uri: redirectUri, response_type: 'code',
    scope: 'aislemarker:workspace', state, resource, code_challenge: await challengeFor(verifierValue),
    code_challenge_method: 'S256', ...overrides,
  })) url.searchParams.set(key, value);
  const response = await request(`${url.pathname}${url.search}`);
  const html = await response.text();
  const handle = html.match(/name="handle" value="([^"]+)"/)?.[1] ?? '';
  const cookie = response.headers.get('set-cookie')?.split(';', 1)[0] ?? '';
  return { response, html, handle, cookie, url, client, verifier: verifierValue, state };
}

export async function submitConsent(start: AuthorizationStart, decision: 'approve' | 'deny' = 'approve', withCookie = true) {
  const headers: Record<string, string> = { 'content-type': 'application/x-www-form-urlencoded' };
  if (withCookie && start.cookie) headers.cookie = start.cookie;
  return request('/authorize', { method: 'POST', headers, body: new URLSearchParams({ handle: start.handle, decision }) });
}

export async function exchangeCode(start: AuthorizationStart, code: string, verifierValue = start.verifier, resourceValue = resource) {
  return request('/oauth/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', client_id: start.client.clientId, code, redirect_uri: redirectUri, code_verifier: verifierValue, resource: resourceValue }),
  });
}

export async function issueToken(label = `fixture-${++sequence}`) {
  const client = await registerClient(label);
  const start = await beginAuthorization(client);
  if (start.response.status !== 200 || !start.handle || !start.cookie) throw new Error(`Fixture authorization start failed (${start.response.status})`);
  const consent = await submitConsent(start);
  if (consent.status !== 302) throw new Error(`Fixture consent failed (${consent.status}): ${await consent.text()}`);
  const location = consent.headers.get('location');
  if (!location) throw new Error('Fixture consent had no redirect');
  const code = new URL(location).searchParams.get('code');
  if (!code) throw new Error('Fixture consent had no authorization code');
  const tokenResponse = await exchangeCode(start, code);
  if (!tokenResponse.ok) throw new Error(`Fixture token exchange failed (${tokenResponse.status}): ${await tokenResponse.text()}`);
  const token = await tokenResponse.json() as { access_token: string; refresh_token: string };
  return { accessToken: token.access_token, refreshToken: token.refresh_token, clientId: client.clientId, token, client, code, start };
}

export async function rpc(method: string, params: Record<string, unknown> = {}, accessToken?: string) {
  const response = await request('/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-03-26', ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}) },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const text = await response.text();
  let body: unknown;
  try { body = JSON.parse(text); } catch {
    const data = text.split('\n').find((line) => line.startsWith('data:'))?.slice(5).trim();
    try { body = data ? JSON.parse(data) : text; } catch { body = text; }
  }
  return { response, body };
}
