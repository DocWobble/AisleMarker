import { z } from 'zod';
import { shopperOptions } from '../catalog-options.ts';
import { accounting, baseInput, count, detailFields, fault, id, label, mutationInput,
  product, publication, refs, result, resultBase, errorResult, text, timestamp, version, workspace } from './common.ts';

const terms = z.array(text(80)).max(12);
export const query = z.strictObject({
  query_id: id, query: text(160).min(2), marketplace: z.literal('US').default('US'),
  ...shopperOptions,
  category: text(60).describe('Additional category keywords; does not enforce department membership. Use a verified department_id for a department restriction.').optional(), budget_min: z.number().nonnegative().max(100000).optional(),
  budget_max: z.number().positive().max(100000).optional(),
  min_rating: z.number().min(0).max(5).optional(), rating_comparison: z.enum(['gte', 'gt']).default('gte'),
  min_review_count: count.optional(), prime_only: z.boolean().default(false),
  delivery_zip: z.string().regex(/^[0-9]{5}$/).describe('Optional user-supplied US delivery ZIP. Ask only when delivery eligibility or local availability matters; never infer it.').optional(),
  sort: z.enum(['relevance', 'price_asc', 'price_desc', 'rating_desc', 'newest']).default('relevance'),
  exclude_sponsored: z.boolean().default(true),
  unknown_sponsorship: z.enum(['include_flagged', 'exclude']).default('include_flagged'),
  required_features: terms.default([]), preferred_features: terms.default([]), excluded_terms: terms.default([]),
  pages: z.number().int().min(1).max(3).default(1), max_results: z.number().int().min(1).max(100).default(20),
}).refine(v => v.budget_min === undefined || v.budget_max === undefined || v.budget_min <= v.budget_max,
  'Minimum budget exceeds maximum');
export const selection = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('draft') }),
  z.strictObject({ kind: z.literal('products'), product_refs: refs }),
  z.strictObject({ kind: z.literal('batches'), search_batch_ids: refs }),
]);
export const openWorkspaceInput = z.strictObject({
  ...mutationInput, action: z.enum(['create', 'rotate_capability']),
}).refine(v => v.action === 'create' ? v.workspace_id === undefined : v.workspace_id !== undefined,
  'Create has no workspace selector; rotation requires one');
export const openWorkspaceOutput = result({ workspace,
  access_delivery: z.enum(['session_metadata', 'private_meta']) });
export const searchInput = z.strictObject({
  ...mutationInput, expected_draft_version: count,
  queries: z.array(query).min(1).max(5),
  max_upstream_calls: z.number().int().min(0).max(10),
  draft_mode: z.enum(['replace', 'append', 'keep']).default('replace'),
}).refine(v => new Set(v.queries.map(q => q.query_id)).size === v.queries.length,
  'query_id must be unique within a batch')
  .refine(v => v.queries.reduce((n, q) => n + q.max_results, 0) <= 100,
    'A batch may request at most 100 results across its queries');
export const coverage = z.strictObject({
  criterion: z.enum(['query', 'category', 'budget', 'rating', 'review_count', 'prime', 'delivery',
    'sort', 'sponsored', 'required_features', 'preferred_features', 'excluded_terms', 'department', 'store', 'snap_ebt', 'product_flags']),
  enforcement: z.enum(['provider', 'local', 'both', 'unsupported']),
  unknown_count: count, excluded_count: count, note: text(500),
});
export const queryOutcome = z.discriminatedUnion('status', [
  z.strictObject({ query_id: id, status: z.literal('success'), product_refs: z.array(id).max(100),
    pages_requested: z.number().int().min(1).max(3), pages_completed: z.number().int().min(1).max(3),
    coverage: z.array(coverage).max(20) }),
  z.strictObject({ query_id: id, status: z.literal('partial'), product_refs: z.array(id).max(100),
    pages_requested: z.number().int().min(1).max(3), pages_completed: z.number().int().min(1).max(3),
    coverage: z.array(coverage).max(20), error: fault }),
  z.strictObject({ query_id: id, status: z.literal('error'), error: fault }),
]);
export const searchOutput = z.union([
  z.strictObject({ ...resultBase, status: z.enum(['success', 'partial']), workspace,
    search_batch_id: id, results: z.array(queryOutcome).min(1).max(5),
    products: z.array(product).max(100), expires_at: timestamp }), errorResult,
]);
export const detailInput = z.strictObject({
  ...mutationInput, product_refs: z.array(id).min(1).max(10),
  fields: z.array(detailFields).min(1).max(7).default(['description', 'attributes']),
  max_upstream_calls: z.number().int().min(0).max(10),
}).refine(v => new Set(v.product_refs).size === v.product_refs.length &&
  new Set(v.fields).size === v.fields.length, 'Duplicate references or fields');
export const detailOutcome = z.discriminatedUnion('status', [
  z.strictObject({ product_ref: id, status: z.literal('success'), product,
    unavailable_fields: z.array(detailFields).max(7) }),
  z.strictObject({ product_ref: id, status: z.literal('error'), error: fault }),
]);
export const detailOutput = z.union([
  z.strictObject({ ...resultBase, status: z.enum(['success', 'partial']), workspace,
    results: z.array(detailOutcome).min(1).max(10) }), errorResult,
]);
export const stateInput = z.strictObject({
  ...baseInput, cursor: id.optional(), page_size: z.number().int().min(1).max(30).default(30),
});
export const stateOutput = result({
  workspace, products: z.array(product).max(30), next_cursor: id.nullable(),
  search_batches: z.array(z.strictObject({ search_batch_id: id, query_labels: z.array(text(160)).max(5),
    product_refs: z.array(id).max(100), expires_at: timestamp })).max(30),
  publications: z.array(publication).max(30),
});
export const editInput = z.strictObject({
  ...mutationInput, expected_draft_version: count,
  // One complete ordered selection replaces draft membership atomically.
  product_refs: z.array(id).max(100), label: label.nullable().optional(),
}).refine(v => new Set(v.product_refs).size === v.product_refs.length, 'Duplicate references');
export const editOutput = result({ workspace });
export const publishInput = z.strictObject({
  ...mutationInput, expected_draft_version: count,
  expected_revision: count, selection: selection.default({ kind: 'draft' }),
  label: label.optional(), create_new: z.boolean().default(false).describe('Deprecated compatibility flag; every explicit publish creates a fresh immutable URL.'), list_id: id.optional(),
  affiliate_mode: z.enum(['required', 'allow_unmonetized']).default('required'),
}).refine(v => !v.create_new || v.list_id === undefined,
  'The compatibility flag cannot target an existing list.');
export const publishOutput = result({ workspace, publication });

export const contracts = {
  open_workspace: { input: openWorkspaceInput, output: openWorkspaceOutput },
  search_products: { input: searchInput, output: searchOutput },
  get_product_details: { input: detailInput, output: detailOutput },
  get_list_state: { input: stateInput, output: stateOutput },
  edit_list: { input: editInput, output: editOutput },
  publish_list: { input: publishInput, output: publishOutput },
} as const;
export type ToolName = keyof typeof contracts;
export type ToolInput<N extends ToolName> = z.infer<(typeof contracts)[N]['input']>;
export type ToolOutput<N extends ToolName> = z.infer<(typeof contracts)[N]['output']>;
export { accounting };
