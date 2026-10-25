export interface UrlPolicy {
  hosts: readonly string[];
  pathPrefixes: readonly string[];
  queryKeys: readonly string[];
  maxLength?: number;
}

const controlOrSpace = /[\s\u0000-\u001f\u007f-\u009f]/u;
const backslashOrControl = /[\\\u0000-\u001f\u007f-\u009f]/u;
const authorityPattern = /^[A-Za-z0-9.-]+$/u;
const dnsLabelPattern = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/u;
const ipv4Pattern = /^(?:0|[1-9][0-9]{0,2})(?:\.(?:0|[1-9][0-9]{0,2})){3}$/u;
const encodedPathSeparatorOrControl = /%(?:2f|5c|25|0[0-9a-f]|1[0-9a-f]|7f|8[0-9a-f]|9[0-9a-f])/iu;

function isCanonicalIpv4(host: string): boolean {
  if (!ipv4Pattern.test(host)) return false;
  return host.split('.').every(part => Number(part) <= 255);
}

function isDnsHost(host: unknown): host is string {
  if (typeof host !== 'string' || host.length > 253 || !host.includes('.') || host.endsWith('.')) return false;
  if (!authorityPattern.test(host) || host.toLowerCase() === 'localhost' || host.toLowerCase().endsWith('.localhost')) return false;
  if (isCanonicalIpv4(host)) return false;
  const labels = host.split('.');
  if (labels.some(label => label.length < 1 || label.length > 63 || !dnsLabelPattern.test(label))) return false;

  try {
    const parsedHost = new URL(`https://${host}/`).hostname;
    return parsedHost.toLowerCase() === host.toLowerCase() && !isCanonicalIpv4(parsedHost);
  } catch {
    return false;
  }
}

function validPolicy(policy: UrlPolicy): { hosts: Set<string>; pathPrefixes: readonly string[]; queryKeys: Set<string>; maxLength: number } | null {
  if (!policy || typeof policy !== 'object') return null;
  const { hosts, pathPrefixes, queryKeys, maxLength } = policy;
  if (!Array.isArray(hosts) || hosts.length === 0 || !hosts.every(isDnsHost)) return null;
  if (!Array.isArray(pathPrefixes) || pathPrefixes.length === 0 || !pathPrefixes.every(prefix =>
    typeof prefix === 'string' && prefix.startsWith('/') && !/[?#\\\u0000-\u001f\u007f-\u009f]/u.test(prefix))) return null;
  if (!Array.isArray(queryKeys) || !queryKeys.every(key => typeof key === 'string')) return null;
  if (maxLength !== undefined && (!Number.isInteger(maxLength) || maxLength < 1 || maxLength > 8192)) return null;

  return {
    hosts: new Set(hosts.map(host => host.toLowerCase())),
    pathPrefixes,
    queryKeys: new Set(queryKeys),
    maxLength: maxLength ?? 2048,
  };
}

/** Return a canonical HTTPS URL only when its exact destination is allowed by policy. */
export function approvedUrl(value: unknown, policy: UrlPolicy): string | null {
  try {
    const checkedPolicy = validPolicy(policy);
    if (!checkedPolicy || typeof value !== 'string'
      || value.length < 1 || value.length > checkedPolicy.maxLength
      || !value.startsWith('https://') || controlOrSpace.test(value) || backslashOrControl.test(value)) {
      return null;
    }

    const remainder = value.slice('https://'.length);
    const authorityEnd = remainder.search(/[/?#]/u);
    const rawAuthority = authorityEnd === -1 ? remainder : remainder.slice(0, authorityEnd);
    if (!rawAuthority || !authorityPattern.test(rawAuthority) || rawAuthority.endsWith('.')) return null;
    if (!isDnsHost(rawAuthority)) return null;

    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' || parsed.username !== '' || parsed.password !== ''
      || parsed.port !== '' || parsed.hash !== '' || value.includes('#')) return null;
    if (parsed.hostname.toLowerCase() !== rawAuthority.toLowerCase()
      || !checkedPolicy.hosts.has(parsed.hostname.toLowerCase())) return null;
    if (encodedPathSeparatorOrControl.test(parsed.pathname)) return null;
    if (!checkedPolicy.pathPrefixes.some(prefix => parsed.pathname.startsWith(prefix))) return null;

    const hasQueryDelimiter = value.includes('?');
    if (checkedPolicy.queryKeys.size === 0 && hasQueryDelimiter) return null;
    const seen = new Set<string>();
    for (const [key] of parsed.searchParams) {
      if (!checkedPolicy.queryKeys.has(key) || seen.has(key)) return null;
      seen.add(key);
    }
    return parsed.href;
  } catch {
    return null;
  }
}
