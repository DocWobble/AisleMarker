import { z } from 'zod';
import {
  accounting, count, errorCode, fault as legacyFault, id, localAccounting, privateResultMeta,
  requestMeta, retry, timestamp, workspace as legacyWorkspace,
} from '../common.ts';

export { accounting, count, errorCode, id, localAccounting, privateResultMeta, requestMeta, retry, timestamp };

export const CONTRACT_VERSION = '4.0.0' as const;
export const version = z.literal(CONTRACT_VERSION);
const urlLike = /(?:https?:\/\/|www\.|(?:^|[^a-z0-9])(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?::\d+)?(?:[/?#][^\s]*)?(?![a-z0-9-]))/iu;
export const text = (max = 1000) => z.string().min(1).max(max)
  .regex(/\S/u)
  .regex(/^[^\u0000-\u001f\u007f-\u009f]*$/u)
  .refine(value => !urlLike.test(value), 'Text must not contain URL or bare-domain data');
export const fault = legacyFault.safeExtend({ message: text(500) });
export const workspace = legacyWorkspace.safeExtend({ label: text(120).nullable() });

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
  'Interval must have a positive lifetime no longer than 24 hours');
export const identity = z.strictObject({
  canonical_id: text(256), manufacturer: text(200).nullable(), model: text(200).nullable(),
  variant: text(200).nullable(), gtin: z.string().regex(/^\d{14}$/).nullable(),
  basis: z.enum(['gtin', 'manufacturer_model_variant', 'provider_scoped']),
}).refine(value => value.basis === 'provider_scoped' ||
  (value.basis === 'gtin' ? value.gtin !== null :
    value.manufacturer !== null && value.model !== null && value.variant !== null),
'Identity basis requires its defining fields');
export const signal = z.strictObject({ key, value: scalar.nullable() });
export const source = z.strictObject({ source_id: key, ...intervalFields }).refine(intervalIsValid,
  'Source interval must have a positive lifetime no longer than 24 hours');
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
});
const uniqueSignals = z.array(signal).max(30).refine(values =>
  new Set(values.map(value => value.key)).size === values.length, 'Signal keys must be unique');
export const offer = z.strictObject({
  offer_ref: id, merchant_id: key, native_id: text(160), price: z.number().finite().nonnegative().nullable(),
  currency, available: z.boolean().nullable(), sponsored: z.boolean().nullable(),
  signals: uniqueSignals, source,
});
export const freshness = z.strictObject({
  field: z.enum(['identity', 'title', 'description', 'attributes', 'rating', 'reviews', 'images', 'signals']),
  source_id: key, ...intervalFields,
}).refine(intervalIsValid, 'Freshness interval must have a positive lifetime no longer than 24 hours');
export const product = z.strictObject({
  product_ref: id, identity, title: text(500).nullable(), description: text(12000).nullable(),
  attributes: z.array(z.strictObject({ name: text(120), value: text(2000) })).max(100),
  rating: z.number().finite().min(0).max(5).nullable(), review_count: count.nullable(),
  reviews: z.array(z.strictObject({
    text: text(6000), rating: z.number().finite().min(0).max(5).nullable(), verified_purchase: z.boolean().nullable(),
  })).max(10),
  thumbnail: thumbnail.nullable(), signals: uniqueSignals, offers: z.array(offer).min(1).max(16),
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
    (value.thumbnail === null || expiry <= Date.parse(value.thumbnail.expires_at));
}, 'Product fields require fresh observations and the product deadline cannot outlive included source data');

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
  'Publication cannot extend source deadlines');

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
