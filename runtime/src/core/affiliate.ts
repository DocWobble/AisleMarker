import { RuntimeFault } from './model';

/** Pure US link construction. Call only for selected website publication items. */
export function directAffiliateLink(asin: string, tag?: string): string | null {
  if (!tag) return null;
  if (asin.length !== 10 || !/^[A-Z0-9]{10}$/.test(asin) ||
      tag.trim() !== tag || !/^[A-Za-z0-9_-]{1,64}-20$/.test(tag)) {
    throw new RuntimeFault('INVALID_INPUT');
  }
  // Never reuse a provider destination or its attribution. No network calls.
  return `https://www.amazon.com/dp/${asin}?tag=${encodeURIComponent(tag)}`;
}
