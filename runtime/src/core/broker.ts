import { RuntimeFault, type CoreSettings, type Json, type Usage } from './model';
import { CoreStore } from './store';
import type { StoredCatalogProduct } from './catalog';
import { approvedUrl } from '../providers/urls';
import type { ProviderRegistration, ProviderReply, ProviderRequest } from '../providers/types';

export interface BrokerBudget { maximum: number; owner: string; usage: Usage; }
const pending = new WeakMap<BrokerBudget, number>();
const credentialKey = /api.?key|token|secret|authorization|password/i;
const forbiddenHeader = /^(?:host|connection|transfer-encoding|content-length|cookie|set-cookie|proxy-authorization|proxy-connection|upgrade|trailer|te)$/i;
const headerName = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const unavailable = () => new RuntimeFault('PROVIDER_UNAVAILABLE');
const maxRedactionTextLength = 2_000_000;

function decodeValidPercentRuns(value: string): string {
  return value.replace(/(?:%[0-9a-f]{2})+/gi, run => {
    try { return decodeURIComponent(run); }
    catch { return run; }
  });
}

function decodeJsonEscapes(value: string): string {
  const output: string[] = [];
  for (let index = 0; index < value.length;) {
    if (value[index] !== '\\' || index + 1 >= value.length) {
      output.push(value[index]!);
      index++;
      continue;
    }
    const escape = value[index + 1]!;
    if (escape === 'u' && /^[0-9a-f]{4}$/i.test(value.slice(index + 2, index + 6))) {
      const first = Number.parseInt(value.slice(index + 2, index + 6), 16);
      if (first >= 0xd800 && first <= 0xdbff && value.slice(index + 6, index + 8) === '\\u' &&
        /^[0-9a-f]{4}$/i.test(value.slice(index + 8, index + 12))) {
        const second = Number.parseInt(value.slice(index + 8, index + 12), 16);
        if (second >= 0xdc00 && second <= 0xdfff) {
          output.push(String.fromCodePoint(0x10000 + ((first - 0xd800) << 10) + (second - 0xdc00)));
          index += 12;
          continue;
        }
      }
      output.push(String.fromCharCode(first));
      index += 6;
      continue;
    }
    const decoded: Record<string, string> = {
      '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t',
    };
    if (Object.hasOwn(decoded, escape)) {
      output.push(decoded[escape]!);
      index += 2;
      continue;
    }
    output.push('\\');
    index++;
  }
  return output.join('');
}

/** Broker-owned transport. Installed adapters are trusted code, not a network sandbox. */
export class ProviderBroker {
  readonly #secrets = new Set<string>();
  constructor(readonly store: CoreStore<StoredCatalogProduct>, readonly config: CoreSettings,
    readonly clock: () => number = Date.now,
    readonly fetcher: (url: string, init: RequestInit) => Promise<Response> = (url, init) => fetch(url, init),
    configuredSecrets: readonly string[] = []) {
    for (const secret of [...configuredSecrets, config.apiKey ?? '']) this.remember(secret);
  }
  private remember(value: string): void {
    if (!value) return;
    if (value.length > 8192 || this.#secrets.size >= 2048 && !this.#secrets.has(value)) throw unavailable();
    this.#secrets.add(value);
  }
  clean(value: unknown): Json {
    let nodes = 0;
    const text = (s: string) => {
      // Replace the whole affected field: never repeatedly substitute into a redaction marker.
      if (s.length > maxRedactionTextLength) return '[omitted]';
      const containsSecret = (candidate: string) => {
        for (const secret of this.#secrets) if (candidate.includes(secret)) return true;
        return false;
      };
      if (containsSecret(s)) return '[redacted]';
      let decoded = s;
      for (let pass = 0; pass < 3; pass++) {
        const percentDecoded = decodeValidPercentRuns(decoded);
        if (containsSecret(percentDecoded)) return '[redacted]';
        const jsonDecoded = decodeJsonEscapes(percentDecoded);
        if (containsSecret(jsonDecoded)) return '[redacted]';
        const formDecoded = percentDecoded.replace(/\+/g, ' ');
        if (containsSecret(formDecoded)) return '[redacted]';
        const formJsonDecoded = decodeJsonEscapes(formDecoded);
        if (containsSecret(formJsonDecoded)) return '[redacted]';
        if (formJsonDecoded === decoded) break;
        decoded = formJsonDecoded;
      }
      return s;
    };
    const walk = (v: unknown, depth: number): Json => {
      if (++nodes > 20000 || depth > 32) return '[omitted]';
      if (typeof v === 'string') return text(v);
      if (v === null || typeof v === 'boolean') return v;
      if (typeof v === 'number') return Number.isFinite(v) ? v : null;
      if (Array.isArray(v)) {
        const out: Json[] = [];
        for (const child of v) { if (nodes >= 20000) { out.push('[omitted]'); break; } out.push(walk(child, depth + 1)); }
        return out;
      }
      if (v && typeof v === 'object') {
        const out: Array<[string, Json]> = [];
        for (const [key, child] of Object.entries(v)) {
          if (nodes >= 20000) { out.push(['omitted', true]); break; }
          out.push([text(key), credentialKey.test(key) ? '[redacted]' : walk(child, depth + 1)]);
        }
        return Object.fromEntries(out);
      }
      return null;
    };
    return walk(value, 0);
  }
  private collect(value: unknown, depth = 0): void {
    if (!value || typeof value !== 'object' || depth > 16) return;
    for (const [key, child] of Object.entries(value).slice(0, 1000)) {
      if (credentialKey.test(key) && typeof child === 'string') this.remember(child);
      else if (child && typeof child === 'object') this.collect(child, depth + 1);
    }
  }
  async request(registration: ProviderRegistration, request: ProviderRequest, budget: BrokerBudget): Promise<ProviderReply> {
    // Validate everything that can be rejected locally before claiming any paid attempt.
    let url: string;
    let headers: Headers;
    try {
      for (const secret of registration.secrets) this.remember(secret);
      if (!request || Object.keys(request).some(key => !['operation', 'responseFormat', 'url', 'method', 'headers', 'body'].includes(key)) ||
        !['catalog', 'auth'].includes(request.operation) || !['GET', 'POST'].includes(request.method) ||
        request.responseFormat !== undefined && !['json', 'text'].includes(request.responseFormat)) throw unavailable();
      const approved = approvedUrl(request.url, registration.adapter.descriptor.apiPolicy);
      if (!approved) throw unavailable();
      url = approved;
      if (request.body !== undefined && (typeof request.body !== 'string' || request.method === 'GET' ||
        new TextEncoder().encode(request.body).byteLength > 65536)) throw unavailable();
      if (request.headers !== undefined && (request.headers === null || typeof request.headers !== 'object' || Array.isArray(request.headers))) throw unavailable();
      const entries = Object.entries(request.headers ?? {});
      if (entries.length > 32) throw unavailable();
      headers = new Headers();
      let headerBytes = 0;
      for (const [name, value] of entries) {
        if (!headerName.test(name) || forbiddenHeader.test(name) || typeof value !== 'string' ||
          /[^\t\x20-\x7e]/.test(value) || value.length > 8192) throw unavailable();
        headerBytes += name.length + value.length;
        if (headerBytes > 16384) throw unavailable();
        headers.set(name, value);
        if (credentialKey.test(name)) {
          this.remember(value);
          this.remember(value.replace(/^(?:Bearer|Basic)\s+/i, ''));
        }
      }
      for (const [key, value] of new URL(url).searchParams) if (credentialKey.test(key)) this.remember(value);
      if (request.body) {
        try { this.collect(JSON.parse(request.body)); }
        catch (error) { if (error instanceof RuntimeFault) throw error; this.collect(Object.fromEntries(new URLSearchParams(request.body))); }
      }
      if (!registration.enabled || !this.config.liveRequests) throw unavailable();
      if (!Number.isInteger(budget.maximum) || budget.maximum < 0 || budget.maximum > 10 ||
        !budget.owner || budget.owner.length > 160 || !Number.isInteger(budget.usage.attempted) || budget.usage.attempted < 0) {
        throw new RuntimeFault('INVALID_INPUT');
      }
    } catch (error) { throw error instanceof RuntimeFault ? error : unavailable(); }

    if (budget.usage.attempted + (pending.get(budget) ?? 0) >= budget.maximum) throw new RuntimeFault('CALL_LIMIT_REACHED');
    pending.set(budget, (pending.get(budget) ?? 0) + 1);
    let reservation: string;
    try {
      reservation = await this.store.reserve(request.operation, this.clock(), this.config.dailyCap, this.config.monthlyCap,
        budget.owner, this.config.workspaceCap, this.config.lifetimeCap, registration.adapter.descriptor.id);
      budget.usage.attempted++;
    } catch (error) { throw error instanceof RuntimeFault ? error : unavailable(); } finally { pending.set(budget, (pending.get(budget) ?? 1) - 1); }

    const signal = AbortSignal.timeout(Math.min(this.config.timeoutMs, 15000));
    let onAbort: () => void = () => {};
    const aborted = new Promise<never>((_resolve, reject) => {
      onAbort = () => reject(unavailable());
      signal.addEventListener('abort', onAbort, { once: true });
    });
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    let settled = false;
    try {
      const response = await Promise.race([this.fetcher(url, {
        method: request.method, headers, ...(request.body === undefined ? {} : { body: request.body }),
        redirect: 'manual', signal,
      }), aborted]);
      const chunks: Uint8Array[] = [];
      let size = 0;
      reader = response.body?.getReader();
      if (Number(response.headers.get('content-length')) > 2_000_000) throw unavailable();
      if (reader) for (;;) {
        const read = await Promise.race([reader.read(), aborted]);
        if (read.done) break;
        size += read.value.byteLength;
        if (size > 2_000_000) throw unavailable();
        chunks.push(read.value);
      }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      const body = new TextDecoder().decode(bytes);
      let payload: unknown;
      if (request.responseFormat === 'text') payload = body;
      else {
        try { payload = body === '' && response.status >= 300 ? null : JSON.parse(body); }
        catch { throw unavailable(); }
      }
      const responseHeaders: Record<string, string> = {};
      let responseHeaderBytes = 0;
      for (const [name, value] of response.headers) {
        if (/^set-cookie2?$/i.test(name)) continue;
        if (Object.keys(responseHeaders).length >= 32) throw unavailable();
        responseHeaderBytes += name.length + value.length;
        if (responseHeaderBytes > 16384) throw unavailable();
        responseHeaders[name] = value;
        if (request.operation === 'auth' && credentialKey.test(name)) {
          this.remember(value);
          this.remember(value.replace(/^(?:Bearer|Basic)\s+/i, ''));
        }
      }
      if (request.operation === 'auth') this.collect(payload);
      const now = this.clock();
      const expiresAt = now + Math.min(this.config.ttlMs, registration.adapter.descriptor.ttlMs, 86400000);
      const endpoint = new URL(url);
      let path: string;
      try { path = decodeURIComponent(endpoint.pathname); } catch { path = '[omitted]'; }
      // Capture structure rather than reversible serialized credential envelopes.
      // Raw request bodies are never persisted, including non-JSON authentication formats.
      const parameters = this.clean({ operation: request.operation, method: request.method,
        endpoint: { origin: endpoint.origin, path }, query: Object.fromEntries(endpoint.searchParams),
        headers: Object.fromEntries(headers), body_present: request.body !== undefined,
        body_bytes: request.body === undefined ? 0 : new TextEncoder().encode(request.body).byteLength });
      await this.store.snapshot(request.operation, parameters,
        request.operation === 'auth' ? { auth_response_omitted: true } : this.clean(payload), response.status, now, expiresAt);
      const successful = response.status >= 200 && response.status < 300;
      await this.store.settle(reservation, successful ? 'completed' : 'possibly_consumed');
      settled = true;
      if (successful) budget.usage.confirmed = (budget.usage.confirmed ?? 0) + 1;
      else budget.usage.possible = (budget.usage.possible ?? 0) + 1;
      return { status: response.status, headers: responseHeaders, payload };
    } catch {
      if (!settled) {
        budget.usage.possible = (budget.usage.possible ?? 0) + 1;
        try { await this.store.settle(reservation, 'possibly_consumed'); } catch { /* The reserved row remains consumed. */ }
      }
      throw unavailable();
    } finally {
      signal.removeEventListener('abort', onAbort);
      // Do not await an untrusted stream's cancellation callback after timeout/failure.
      if (reader) void reader.cancel().catch(() => {});
    }
  }
}
