export type CanonicalIdentityInput = {
  providerId: string;
  merchantId: string;
  nativeId: string;
  gtin?: unknown;
  manufacturer?: string | null;
  model?: string | null;
  variant?: string | null;
  authority?: string | null;
};

export type CanonicalIdentity = {
  canonical_id: string;
  manufacturer: string | null;
  model: string | null;
  variant: string | null;
  gtin: string | null;
  basis: 'gtin' | 'manufacturer_model_variant' | 'provider_scoped';
};

const scopedKeyPattern = /^[a-z][a-z0-9_.:-]{0,79}$/;
const controlPattern = /[\u0000-\u001f\u007f-\u009f]/u;
const urlPattern = /(?:^[a-z][a-z0-9+.-]*:\/\/|^\/\/|^www\.|\b(?:https?|ftp):\/\/|\bwww\.)/iu;
const domainUrlPattern = /(?:^|\s)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}(?::\d+)?(?:[/?#][^\s]*)?(?:$|\s)/iu;

/** Validate a GTIN-8/12/13/14 and return its canonical, zero-padded GTIN-14. */
export function normalizeGtin(value: unknown): string | null {
  if (typeof value !== 'string' || !/^[0-9]{8}$|^[0-9]{12}$|^[0-9]{13}$|^[0-9]{14}$/u.test(value)) {
    return null;
  }
  if (/^0+$/u.test(value)) return null;

  const data = value.slice(0, -1);
  let sum = 0;
  for (let index = data.length - 1, position = 0; index >= 0; index -= 1, position += 1) {
    sum += Number(data[index]) * (position % 2 === 0 ? 3 : 1);
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  if (checkDigit !== Number(value.at(-1))) return null;
  return value.padStart(14, '0');
}

function isSafePlainText(value: unknown, limit: number): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > limit) return false;
  if (!value.trim() || controlPattern.test(value)) return false;
  return !urlPattern.test(value) && !domainUrlPattern.test(value);
}

function optionalText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.normalize('NFC').trim();
  return isSafePlainText(normalized, 200) ? normalized : null;
}

async function sha256Json(value: readonly string[]): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value)));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

/** Build a deterministic product identity using only explicit, bounded evidence. */
export async function canonicalIdentity(input: CanonicalIdentityInput): Promise<CanonicalIdentity> {
  if (!input || typeof input !== 'object'
    || typeof input.providerId !== 'string' || !scopedKeyPattern.test(input.providerId)
    || typeof input.merchantId !== 'string' || !scopedKeyPattern.test(input.merchantId)
    || !isSafePlainText(input.nativeId, 160)) {
    throw new Error('INVALID_IDENTITY');
  }

  const manufacturer = optionalText(input.manufacturer);
  const model = optionalText(input.model);
  const variant = optionalText(input.variant);
  const authority = optionalText(input.authority);
  const normalizedGtin = normalizeGtin(input.gtin);
  const suppliedGtin = input.gtin !== undefined && input.gtin !== null && input.gtin !== '';

  if (normalizedGtin) {
    return { canonical_id: `gtin:${normalizedGtin}`, manufacturer, model, variant,
      gtin: normalizedGtin, basis: 'gtin' };
  }

  if (!suppliedGtin && manufacturer && model && variant && authority) {
    const key = await sha256Json([authority, manufacturer, model, variant]);
    return { canonical_id: `mpn:${key}`, manufacturer, model, variant, gtin: null,
      basis: 'manufacturer_model_variant' };
  }

  const key = await sha256Json([input.providerId, input.merchantId, input.nativeId]);
  return { canonical_id: `scoped:${key}`, manufacturer, model, variant, gtin: null,
    basis: 'provider_scoped' };
}
