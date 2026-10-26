import { z } from 'zod';
import {
  accounting as legacyAccounting, count, errorCode, fault as legacyFault, id,
  localAccounting as legacyLocalAccounting, privateResultMeta,
  requestMeta, retry, timestamp, workspace as legacyWorkspace,
} from '../common.ts';

export { count, errorCode, id, privateResultMeta, requestMeta, retry, timestamp };

export const CONTRACT_VERSION = '4.0.0' as const;
export const version = z.literal(CONTRACT_VERSION);
const urlLike = /^(?![\s\S]*(?:[Hh][Tt][Tt][Pp][Ss]?:\/\/|[Ww][Ww][Ww]\.|\.(?:[A-Za-z]{2,}|[Xx][Nn]--[A-Za-z0-9-]{2,})(?![A-Za-z0-9-])))[\s\S]*$/u;
export const text = (max = 1000) => z.string().min(1).max(max)
  .regex(/\S/u)
  .regex(/^[^\u0000-\u001f\u007f-\u009f]*$/u)
  .regex(urlLike, 'Text must not contain URL or bare-domain data')
  .meta({
    'x-aislemarker-runtime-rules': ['v4.text.nonblank-no-control-no-url'],
    description: 'Safe scalar text: nonblank, bounded, control-free, and excludes HTTP(S), WWW, and bare-domain URL text.',
  });
export const fault = legacyFault.safeExtend({ message: text(500) });
export const workspace = z.strictObject({
  ...legacyWorkspace.shape, label: text(120).nullable(), replacement_warning: text(500).nullable(),
}).refine(value => Date.parse(value.expires_at) > Date.parse(value.created_at) &&
  Date.parse(value.expires_at) <= Date.parse(value.created_at) + 86400000,
'Workspace lifetime must not exceed 24 hours').meta({
  'x-aislemarker-runtime-rules': ['v4.workspace.positive-at-most-24h'],
  description: 'Runtime Zod requires workspace expiry after creation and no later than 24 hours after creation.',
});

const accountingRules = {
  'x-aislemarker-runtime-rules': [
    'v4.accounting.reserved-at-least-dispatched', 'v4.accounting.dispatched-equals-outcomes',
  ],
  description: 'Runtime Zod requires reserved_calls >= dispatched_calls and dispatched_calls to equal confirmed_consumed_calls + possibly_consumed_calls + confirmed_free_calls.',
};
export const accounting = legacyAccounting.meta(accountingRules);
export const localAccounting = legacyLocalAccounting.meta({
  'x-aislemarker-runtime-rules': [
    'v4.accounting.reserved-at-least-dispatched', 'v4.accounting.dispatched-equals-outcomes',
    'v4.accounting.local-zero-calls',
  ],
  description: 'Runtime Zod enforces accounting outcome equality and all local-operation call counters being zero.',
});

export const key = z.string().regex(/^[a-z][a-z0-9_.:-]{0,79}$/);
export const currency = z.string().regex(/^[A-Z]{3}$/);
export const country = z.string().regex(/^[A-Z]{2}$/);
export const scalar = z.union([z.boolean(), z.number().finite(), text(200)]);

function intervalIsValid(value: { retrieved_at: string; expires_at: string }) {
  const retrieved = Date.parse(value.retrieved_at);
  const expires = Date.parse(value.expires_at);
  return expires > retrieved && expires <= retrieved + 86400000;
}
const intervalFields = { retrieved_at: timestamp, expires_at: timestamp };
export const interval = z.strictObject(intervalFields).refine(intervalIsValid,
  'Interval must have a positive lifetime no longer than 24 hours').meta({
    'x-aislemarker-runtime-rules': ['v4.interval.positive-at-most-24h'],
    description: 'Runtime Zod requires expires_at > retrieved_at and expires_at <= retrieved_at + 86400000 milliseconds.',
  });
const identityBase = {
  canonical_id: text(256), manufacturer: text(200).nullable(), model: text(200).nullable(),
  variant: text(200).nullable(),
};
export const identity = z.discriminatedUnion('basis', [
  z.strictObject({ ...identityBase, gtin: z.string().regex(/^\d{14}$/), basis: z.literal('gtin') }),
  z.strictObject({ ...identityBase, gtin: z.string().regex(/^\d{14}$/).nullable(), basis: z.literal('manufacturer_model_variant'),
    manufacturer: text(200), model: text(200), variant: text(200) }),
  z.strictObject({ ...identityBase, gtin: z.string().regex(/^\d{14}$/).nullable(), basis: z.literal('provider_scoped') }),
]);
export const signal = z.strictObject({ key, value: scalar.nullable() });
export const source = z.strictObject({ source_id: key, ...intervalFields }).refine(intervalIsValid,
  'Source interval must have a positive lifetime no longer than 24 hours').meta({
    'x-aislemarker-runtime-rules': ['v4.source.positive-at-most-24h'],
    description: 'Runtime Zod requires source expires_at > retrieved_at and no later than retrieved_at + 86400000 milliseconds.',
  });
function urlIsSafe(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.username === '' && url.password === '' &&
      url.port === '' && url.hash === '' && url.hostname !== '';
  } catch {
    return false;
  }
}
const thumbnailUrl = z.string().max(2048)
  .regex(/^https:\/\/(?:\[[0-9a-f:.]+\]|[^/?#@:\s]+)(?:[/?][^#]*)?$/i)
  .refine(urlIsSafe, 'Thumbnail must be a valid HTTPS URL without credentials, port, or fragment');
export const thumbnail = z.strictObject({
  url: thumbnailUrl, alt: text(500), expires_at: timestamp,
}).meta({
  'x-aislemarker-runtime-rules': ['v4.thumbnail.valid-https-without-credentials-port-fragment'],
  description: 'Runtime Zod parses the URL and requires HTTPS, a nonempty hostname, no credentials, no explicit port, and no fragment.',
});
const uniqueSignals = z.array(signal).max(30).refine(values =>
  new Set(values.map(value => value.key)).size === values.length, 'Signal keys must be unique').meta({
    'x-aislemarker-runtime-rules': ['v4.signals.unique-keys-per-array'],
    description: 'Runtime Zod requires unique signal.key values within each signals array.',
  });
export const listingFacts = z.strictObject({
  title: text(500).nullable(), description: text(12000).nullable(),
  attributes: z.array(z.strictObject({ name: text(120), value: text(2000) })).max(100),
  rating: z.number().finite().min(0).max(5).nullable(), review_count: count.nullable(),
  reviews: z.array(z.strictObject({
    text: text(6000), rating: z.number().finite().min(0).max(5).nullable(), verified_purchase: z.boolean().nullable(),
  })).max(10),
  thumbnail: thumbnail.nullable(),
});
export const offer = z.strictObject({
  offer_ref: id, merchant_id: key, native_id: text(160), price: z.number().finite().nonnegative().nullable(),
  currency, available: z.boolean().nullable(), sponsored: z.boolean().nullable(),
  signals: uniqueSignals, source, facts: listingFacts,
}).refine(value => value.facts.thumbnail === null ||
  Date.parse(value.facts.thumbnail.expires_at) > Date.parse(value.source.retrieved_at),
'Offer-fact thumbnail must expire after its source retrieval').meta({
  'x-aislemarker-runtime-rules': ['v4.offer.thumbnail-after-source-retrieval'],
  description: 'Runtime Zod requires a non-null offer facts thumbnail to expire strictly after the offer source retrieved_at; JSON Schema cannot express this date comparison.',
});
export const freshness = z.strictObject({
  field: z.enum(['identity', 'title', 'description', 'attributes', 'rating', 'reviews', 'images', 'signals']),
  source_id: key, ...intervalFields,
}).refine(intervalIsValid, 'Freshness interval must have a positive lifetime no longer than 24 hours').meta({
  'x-aislemarker-runtime-rules': ['v4.freshness.positive-at-most-24h'],
  description: 'Runtime Zod requires freshness expires_at > retrieved_at and no later than retrieved_at + 86400000 milliseconds.',
});
export const product = z.strictObject({
  product_ref: id, identity, ...listingFacts.shape, signals: uniqueSignals, offers: z.array(offer).min(1).max(16),
  retrieved_at: timestamp, expires_at: timestamp, freshness: z.array(freshness).min(1).max(64),
  match_reasons: z.array(text(1000)).max(20), unverified_requirements: z.array(text(1000)).max(30),
}).refine(value => {
  const retrieved = Date.parse(value.retrieved_at);
  const expiry = Date.parse(value.expires_at);
  const observations = [
    ...value.offers.map(item => item.source),
    ...value.freshness,
  ];
  const freshnessFields = new Set(value.freshness.map(item => item.field));
  const freshnessMatchesContent = freshnessFields.has('identity') &&
    (value.title === null || freshnessFields.has('title')) &&
    (value.description === null || freshnessFields.has('description')) &&
    (value.attributes.length === 0 || freshnessFields.has('attributes')) &&
    (value.rating === null || freshnessFields.has('rating')) &&
    (value.review_count === null && value.reviews.length === 0 || freshnessFields.has('reviews')) &&
    (value.thumbnail === null || freshnessFields.has('images')) &&
    (value.signals.length === 0 || freshnessFields.has('signals'));
  const offerRefsUnique = new Set(value.offers.map(item => item.offer_ref)).size === value.offers.length;
  const merchantListingsUnique = new Set(value.offers.map(item => `${item.merchant_id}\u0000${item.native_id}`)).size === value.offers.length;
  return expiry > retrieved && expiry <= retrieved + 86400000 && freshnessMatchesContent &&
    offerRefsUnique && merchantListingsUnique &&
    observations.every(item => retrieved <= Date.parse(item.retrieved_at) && expiry <= Date.parse(item.expires_at)) &&
    (value.thumbnail === null || expiry <= Date.parse(value.thumbnail.expires_at)) &&
    value.offers.every(item => item.facts.thumbnail === null || expiry <= Date.parse(item.facts.thumbnail.expires_at));
}, 'Product fields require fresh observations and the product deadline cannot outlive included source data').meta({
  'x-aislemarker-runtime-rules': [
    'v4.product.positive-at-most-24h', 'v4.product.observation-containment',
    'v4.product.required-field-freshness', 'v4.product.unique-offers-and-listings',
    'v4.product.offer-thumbnail-expiry-containment',
  ],
  description: 'Runtime Zod requires a positive product lifetime <= 24 hours; product retrieved_at <= each offer-source and freshness retrieved_at; product expires_at <= every offer-source, freshness, product thumbnail, and included offer-fact thumbnail expiry; every offer-fact thumbnail expires after its source retrieval; identity freshness and freshness for each populated displayed product summary fact; unique offer_ref and merchant_id/native_id pairs.',
});

export const publication = z.strictObject({
  list_id: id, revision: z.number().int().min(1),
  results_url: z.string().regex(/^https:\/\/aislemarker\.xyz\/(?:list|amzn)\/[A-Za-z0-9_-]{12,80}$/), label: text(120),
  item_count: z.number().int().min(1).max(100), published_at: timestamp,
  source_expires_at: timestamp, expires_at: timestamp, replaced_existing: z.boolean(),
  affiliate_status: z.enum(['configured', 'partial', 'unmonetized']),
  preview: z.array(z.strictObject({ product_ref: id, title: text(500).nullable(), thumbnail: thumbnail.nullable() })).max(12),
  preview_truncated: z.boolean(),
}).refine(value => value.preview.length <= value.item_count &&
  value.preview_truncated === (value.preview.length < value.item_count),
'Preview count and truncation must reflect the full list')
  .refine(value => Date.parse(value.expires_at) > Date.parse(value.published_at) &&
    Date.parse(value.expires_at) <= Math.min(Date.parse(value.source_expires_at), Date.parse(value.published_at) + 86400000),
  'Publication cannot extend source deadlines').meta({
    'x-aislemarker-runtime-rules': [
      'v4.publication.preview-count-consistency', 'v4.publication.source-and-24h-deadline',
    ],
    description: 'Runtime Zod requires preview length <= item_count, preview_truncated exactly when preview is shorter than item_count, expires_at > published_at, and expires_at <= min(source_expires_at, published_at + 86400000 milliseconds).',
  });

export const baseInput = { contract_version: version, workspace_id: id.optional() };
export const mutationInput = { ...baseInput, client_request_id: id };
export const resultBase = { contract_version: version, request_id: id, data_mode: z.enum(['live', 'fixture']), accounting };
export const errorResult = z.strictObject({ ...resultBase, status: z.literal('error'), error: fault });
export function result<T extends z.ZodRawShape>(data: T) {
  return z.union([
    z.strictObject({ ...resultBase, accounting: localAccounting, status: z.literal('success'), ...data }),
    errorResult.extend({ accounting: localAccounting }),
  ]);
}
