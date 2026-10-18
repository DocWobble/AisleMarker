import { z } from 'zod';

export const CONTRACT_VERSION = '3.0.0' as const;
export const version = z.literal(CONTRACT_VERSION);
export const id = z.string().regex(/^[A-Za-z0-9_-]{12,80}$/);
export const timestamp = z.iso.datetime();
export const count = z.number().int().nonnegative();
// Text fields are data, never destinations or a channel for arbitrary provider JSON.
export const text = (max = 1000) => z.string().min(1).max(max)
  .regex(/\S/u)
  .regex(/^(?!.*(?:https?:|www\.|amazon\.[a-z.]+\/|amzn\.(?:to|eu)\/|[\u0000-\u001f])).*$/isu);
export const label = text(120);
export const refs = z.array(id).min(1).max(100).refine(v => new Set(v).size === v.length,
  'Duplicate references are not allowed');
export const publicUrl = z.string().regex(/^https:\/\/aislemarker\.xyz\/amzn\/[A-Za-z0-9_-]{12,80}$/);
export const imageUrl = z.string().max(2048).regex(
  /^https:\/\/(?:m\.media-amazon\.com|images(?:-[a-z0-9]+)?\.ssl-images-amazon\.com)\/images\/I\/[A-Za-z0-9%+_,.!~()-]+\.(?:jpg|jpeg|png|webp)$/i,
);
export const thumbnail = z.strictObject({
  url: imageUrl, alt: text(500), expires_at: timestamp,
  width: z.number().int().min(1).max(4096).optional(),
  height: z.number().int().min(1).max(4096).optional(),
});
export const detailFields = z.enum(['description', 'attributes', 'offers', 'rating', 'reviews', 'images', 'delivery']);
export const freshness = z.strictObject({
  field: z.enum(['identity', 'description', 'attributes', 'offers', 'rating', 'reviews', 'images', 'delivery', 'browse_node']),
  retrieved_at: timestamp, expires_at: timestamp,
});
export const product = z.strictObject({
  product_ref: id, asin: z.string().regex(/^[A-Z0-9]{10}$/), marketplace: z.literal('US'),
  title: text(500).nullable(), brand: text(200).nullable(), description: text(12000).nullable(),
  attributes: z.array(z.strictObject({ name: text(120), value: text(2000) })).max(100),
  price: z.number().nonnegative().nullable(), currency: z.literal('USD'),
  rating: z.number().min(0).max(5).nullable(), review_count: count.nullable(),
  reviews: z.array(z.strictObject({
    text: text(6000), rating: z.number().min(0).max(5).nullable(), verified_purchase: z.boolean().nullable(),
  })).max(10),
  amazon_fresh:z.boolean().nullable().default(null), whole_foods_market:z.boolean().nullable().default(null),
  snap_ebt_eligible:z.boolean().nullable().default(null), amazon_brand:z.boolean().nullable().default(null),
  top_rated:z.boolean().nullable().default(null), no_featured_offers_available:z.boolean().nullable().default(null),
  climate_pledge_friendly:z.boolean().nullable().default(null), small_business:z.boolean().nullable().default(null),
  works_with_alexa:z.boolean().nullable().default(null),
  prime: z.boolean().nullable(), delivery: text(1000).nullable(), sponsored: z.boolean().nullable(),
  thumbnail: thumbnail.nullable(), source: z.enum(['serpapi', 'amazon_creators', 'fixture']),
  retrieved_at: timestamp, expires_at: timestamp, freshness: z.array(freshness).min(1).max(10),
  detail_fields: z.array(detailFields).max(7), match_reasons: z.array(text(1000)).max(20),
  unverified_requirements: z.array(text(1000)).max(30),
}).refine(v => {
  const retrieved = Date.parse(v.retrieved_at);
  return Date.parse(v.expires_at) > retrieved && Date.parse(v.expires_at) <= retrieved + 86400000 &&
    (v.price === null || v.freshness.some(f => f.field === 'offers')) &&
    (v.rating === null && v.review_count === null || v.freshness.some(f => f.field === 'rating')) &&
    (!v.thumbnail || v.freshness.some(f => f.field === 'images')) &&
    v.freshness.every(f => {
      const ttl = 86400000;
      return Date.parse(f.expires_at) > Date.parse(f.retrieved_at) &&
        Date.parse(f.expires_at) <= Date.parse(f.retrieved_at) + ttl;
    }) && (!v.thumbnail || Date.parse(v.thumbnail.expires_at) <= retrieved + 86400000);
}, 'Returned fields need source deadlines within the allowed lifetime');
export const quota = z.strictObject({
  workspace_remaining: count, global_remaining: count, resets_at: timestamp,
});
export const accounting = z.strictObject({
  reserved_calls: count, dispatched_calls: count, confirmed_consumed_calls: count,
  possibly_consumed_calls: count, confirmed_free_calls: count, cache_hits: count,
  coalesced_calls: count, quota_remaining: quota,
}).refine(v => v.reserved_calls >= v.dispatched_calls &&
  v.dispatched_calls === v.confirmed_consumed_calls + v.possibly_consumed_calls + v.confirmed_free_calls,
  'Every dispatched call must have one accounting outcome');
export const localAccounting = accounting.safeExtend({
  reserved_calls: z.literal(0), dispatched_calls: z.literal(0), confirmed_consumed_calls: z.literal(0),
  possibly_consumed_calls: z.literal(0), confirmed_free_calls: z.literal(0),
  cache_hits: z.literal(0), coalesced_calls: z.literal(0),
});
export const errorCode = z.enum([
  'invalid_input', 'capability_required', 'capability_invalid', 'capability_expired',
  'admission_denied', 'workspace_not_found', 'workspace_expired', 'unknown_reference',
  'source_expired', 'quota_exhausted', 'call_limit_reached', 'throttled', 'conflict',
  'idempotency_mismatch', 'request_in_progress', 'outcome_unknown', 'provider_unavailable',
  'unsupported_filter', 'affiliate_not_configured', 'empty_selection', 'response_too_large', 'internal_error',
]);
export const retry = z.enum(['never', 'same_request_id', 'new_request_after_review']);
export const fault = z.strictObject({
  code: errorCode, message: text(500), retry,
  retry_after_seconds: z.number().int().min(1).max(86400).optional(),
  current_draft_version: count.optional(), current_revision: count.optional(),
});
export const workspace = z.strictObject({
  workspace_id: id, created_at: timestamp, expires_at: timestamp, draft_version: count,
  draft_product_refs: z.array(id).max(100), label: label.nullable(),
  latest_search_batch_id: id.nullable(), active_list_id: id.nullable(),
  replacement_warning: z.literal('Each explicit publication creates a new immutable URL.').nullable(),
}).refine(v => Date.parse(v.expires_at) > Date.parse(v.created_at) &&
  Date.parse(v.expires_at) <= Date.parse(v.created_at) + 86400000,
  'Workspace lifetime must not exceed 24 hours');
export const publication = z.strictObject({
  list_id: id, revision: z.number().int().min(1), results_url: publicUrl, label,
  item_count: z.number().int().min(1).max(100), published_at: timestamp,
  source_expires_at: timestamp, expires_at: timestamp,
  replaced_existing: z.boolean(), affiliate_status: z.enum(['configured', 'unmonetized']),
  preview: z.array(z.strictObject({ product_ref: id, title: text(500).nullable(), thumbnail: thumbnail.nullable() })).max(12),
  preview_truncated: z.boolean(),
}).refine(v => v.preview.length <= v.item_count && v.preview_truncated === (v.preview.length < v.item_count),
  'Preview count and truncation must reflect the full list')
  .refine(v => Date.parse(v.expires_at) > Date.parse(v.published_at) &&
    Date.parse(v.expires_at) <= Math.min(Date.parse(v.source_expires_at), Date.parse(v.published_at) + 86400000),
  'Publication cannot extend source deadlines');
// Normally resolved automatically from ChatGPT session metadata; explicit IDs are optional selectors.
export const baseInput = { contract_version: version, workspace_id: id.optional() };
export const mutationInput = { ...baseInput, client_request_id: id };
export const resultBase = {
  contract_version: version, request_id: id, data_mode: z.enum(['live', 'fixture']), accounting,
};
export const errorResult = z.strictObject({ ...resultBase, status: z.literal('error'), error: fault });
export function result<T extends z.ZodRawShape>(data: T) {
  return z.union([
    z.strictObject({ ...resultBase, accounting: localAccounting, status: z.literal('success'), ...data }),
    errorResult.extend({ accounting: localAccounting }),
  ]);
}

// Private transport metadata; NEVER copy into content/structuredContent, URLs or logs.
export const capability = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const requestMeta = z.object({
  'openai/session': z.string().min(1).max(256).optional(),
  'aislemarker/workspace_capability': capability.optional(),
});
export const privateAccess = z.strictObject({
  workspace_id: id, capability, expires_at: timestamp,
});
export const privateResultMeta = z.strictObject({ 'aislemarker/access': privateAccess });
