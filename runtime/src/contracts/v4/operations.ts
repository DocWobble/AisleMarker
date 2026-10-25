import { z } from 'zod';
import {
  baseInput, count, errorResult, fault, id, mutationInput, product, publication, result, resultBase,
  text, timestamp, version, workspace, key, currency, country, scalar,
} from './common.ts';

const uniqueKeys = (max: number) => z.array(key).max(max)
  .refine(values => new Set(values).size === values.length, 'Keys must be unique')
  .meta({ uniqueItems: true });
const uniqueIds = (min: number, max: number) => z.array(id).min(min).max(max)
  .refine(values => new Set(values).size === values.length, 'References must be unique')
  .meta({ uniqueItems: true });
export const queryMatch = z.strictObject({
  product_ref: id, offer_refs: uniqueIds(1, 16),
}).meta({
  'x-aislemarker-runtime-rules': ['v4.query-match.nonempty-distinct-offer-refs'],
  description: 'Each query match maps one product to 1..16 distinct offer references; global offer membership is validated by the exchange layer.',
});
const operators = z.enum(['eq', 'gte', 'gt', 'lte', 'lt', 'contains']);
export const constraint = z.strictObject({
  key, operator: operators, value: scalar, required: z.boolean().default(true),
}).meta({
  'x-aislemarker-runtime-rules': ['v4.constraint.unique-key-operator-pairs'],
  description: 'When multiple constraints occur in one query, Runtime Zod requires each (key, operator) pair to be unique.',
});

const constraints = z.array(constraint).max(20).refine(values => {
  const pairs = values.map(value => `${value.key}\u0000${value.operator}`);
  return new Set(pairs).size === pairs.length;
}, 'Constraint key/operator pairs must be unique').meta({
  'x-aislemarker-runtime-rules': ['v4.constraint.unique-key-operator-pairs'],
  description: 'Runtime Zod requires unique (key, operator) pairs within each query constraints array.',
}).default([]);
const featureTerms = z.array(text(80)).max(12).default([]);
const merchantFilter = uniqueKeys(8).default([]).meta({
  'x-aislemarker-runtime-rules': ['v4.query.unique-merchant-filter'],
  description: 'Runtime Zod requires distinct merchant keys in each query merchant_filter.',
});

export const query = z.strictObject({
  query_id: id,
  query: text(160).min(2),
  country: country.default('US'),
  currency: currency.default('USD'),
  merchant_filter: merchantFilter,
  category: text(60).optional(),
  budget_min: z.number().finite().nonnegative().max(100000).optional(),
  budget_max: z.number().finite().positive().max(100000).optional(),
  min_rating: z.number().finite().min(0).max(5).optional(),
  rating_comparison: z.enum(['gte', 'gt']).default('gte'),
  min_review_count: count.optional(),
  delivery_zip: z.string().regex(/^\d{5}$/).optional(),
  sort: z.enum(['relevance', 'price_asc', 'price_desc', 'rating_desc', 'newest']).default('relevance'),
  exclude_sponsored: z.boolean().default(true),
  unknown_sponsorship: z.enum(['include_flagged', 'exclude']).default('include_flagged'),
  required_features: featureTerms,
  preferred_features: featureTerms,
  excluded_terms: featureTerms,
  constraints,
  pages: z.number().int().min(1).max(3).default(1),
  max_results: z.number().int().min(1).max(100).default(20),
}).refine(value => value.budget_min === undefined || value.budget_max === undefined || value.budget_min <= value.budget_max,
  'budget_min must not exceed budget_max')
  .refine(value => value.country === 'US' || value.delivery_zip === undefined,
    'delivery_zip is supported only for country US')
  .meta({
    allOf: [{
      if: { properties: { country: { not: { const: 'US' } } }, required: ['country'] },
      then: { not: { required: ['delivery_zip'] } },
    }],
    'x-aislemarker-runtime-rules': [
      'v4.query.budget-zip-and-constraints', 'v4.query.unique-merchant-filter',
    ],
    description: 'Runtime Zod requires budget_min <= budget_max when both are present, delivery_zip only with country US, unique merchant_filter keys, and unique constraint (key, operator) pairs.',
  });

const selectionProducts = uniqueIds(1, 100).meta({
  'x-aislemarker-runtime-rules': ['v4.selection.unique-product-refs'],
  description: 'Runtime Zod requires distinct product references in a products selection.',
});
const selectionBatches = uniqueIds(1, 100).meta({
  'x-aislemarker-runtime-rules': ['v4.selection.unique-search-batch-ids'],
  description: 'Runtime Zod requires distinct search batch references in a batches selection.',
});
export const selection = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('draft') }),
  z.strictObject({ kind: z.literal('products'), product_refs: selectionProducts }),
  z.strictObject({ kind: z.literal('batches'), search_batch_ids: selectionBatches }),
]);

export const coverage = z.strictObject({
  criterion: key,
  enforcement: z.enum(['provider', 'local', 'both', 'unsupported']),
  unknown_count: count,
  excluded_count: count,
  note: text(500),
});

const outcomeError = fault.nullable();
const sourceMerchantIds = uniqueKeys(8).meta({
  'x-aislemarker-runtime-rules': ['v4.source-outcome.unique-merchant-ids'],
  description: 'Runtime Zod requires distinct merchant IDs in each source outcome merchant_ids array.',
});
const sourceOutcomeShape = {
  source_id: key,
  merchant_ids: sourceMerchantIds,
  exhausted: z.boolean(),
  coverage: z.array(coverage).max(30),
};
const sourcePageCount = z.number().int().min(0).max(3);
export const sourceOutcome = z.discriminatedUnion('status', [
  z.strictObject({ ...sourceOutcomeShape, status: z.literal('success'), pages_completed: sourcePageCount.min(1), error: z.null() }),
  z.strictObject({ ...sourceOutcomeShape, status: z.literal('partial'), pages_completed: sourcePageCount.min(1), error: fault }),
  z.strictObject({ ...sourceOutcomeShape, status: z.literal('error'), pages_completed: z.literal(0), error: fault }),
  z.strictObject({ ...sourceOutcomeShape, status: z.literal('not_dispatched'), pages_completed: z.literal(0), error: fault }),
]).meta({
  'x-aislemarker-runtime-rules': ['v4.source-outcome.error-status-and-bounds'],
  description: 'Runtime Zod requires success=(error null, pages_completed >= 1), partial=(error nonnull, pages_completed >= 1), error/not_dispatched=(error nonnull, pages_completed=0).',
});

const queryOutcomeShape = {
  query_id: id,
  product_refs: uniqueIds(0, 100).meta({
    'x-aislemarker-runtime-rules': ['v4.query-outcome.unique-product-refs'],
    description: 'Runtime Zod requires distinct product_refs within each query outcome.',
  }),
  matches: z.array(queryMatch).max(100),
  pages_requested: z.number().int().min(1).max(3),
  pages_completed: z.number().int().min(0).max(3),
  sources: z.array(sourceOutcome).max(8),
  error: outcomeError,
};
const queryOutcomeVariant = z.discriminatedUnion('status', [
  z.strictObject({ ...queryOutcomeShape, status: z.literal('success') }),
  z.strictObject({ ...queryOutcomeShape, status: z.literal('partial') }),
  z.strictObject({ ...queryOutcomeShape, status: z.literal('error') }),
]);
export const queryOutcome = queryOutcomeVariant.refine(value => {
  if (value.matches.length !== value.product_refs.length ||
    value.matches.some((match, index) => match.product_ref !== value.product_refs[index])) return false;
  const sourceIds = value.sources.map(source => source.source_id);
  if (new Set(sourceIds).size !== sourceIds.length) return false;
  if (value.pages_completed > value.pages_requested) return false;
  if (value.sources.some(source => source.pages_completed > value.pages_requested)) return false;
  const maxSourcePages = Math.max(0, ...value.sources.map(source => source.pages_completed));
  if (value.pages_completed !== maxSourcePages) return false;
  if (value.sources.some(source => source.status === 'success' &&
    source.pages_completed < value.pages_requested && !source.exhausted)) return false;

  const statuses = value.sources.map(source => source.status);
  const anySuccessful = statuses.some(status => status === 'success' || status === 'partial');
  if (value.status === 'success') {
    return statuses.length > 0 && statuses.every(status => status === 'success') &&
      value.error === null && value.pages_completed >= 1;
  }
  if (value.status === 'partial') {
    return statuses.length > 0 && anySuccessful && !statuses.every(status => status === 'success') &&
      value.error !== null && value.pages_completed >= 1;
  }
  return !anySuccessful && value.product_refs.length === 0 && value.error !== null && value.pages_completed === 0;
}, 'Query status, source outcomes, page counts, retained products, and matched offers must agree').meta({
  allOf: [
    {
      if: { properties: { status: { const: 'success' } }, required: ['status'] },
      then: { properties: { error: { const: null }, pages_completed: { minimum: 1 },
        sources: { minItems: 1, items: { properties: { status: { const: 'success' } } } } } },
    },
    {
      if: { properties: { status: { const: 'partial' } }, required: ['status'] },
      then: { properties: { error: { not: { const: null } }, pages_completed: { minimum: 1 },
        sources: { minItems: 1, contains: { properties: { status: { enum: ['success', 'partial'] } }, required: ['status'] } } },
        not: { properties: { sources: { items: { properties: { status: { const: 'success' } } } } } } },
    },
    {
      if: { properties: { status: { const: 'error' } }, required: ['status'] },
      then: { properties: { error: { not: { const: null } }, pages_completed: { const: 0 }, product_refs: { maxItems: 0 } },
        not: { properties: { sources: { contains: { properties: { status: { enum: ['success', 'partial'] } }, required: ['status'] } } } } },
    },
    {
      if: { properties: { product_refs: { maxItems: 0 } }, required: ['product_refs'] },
      then: { properties: { matches: { maxItems: 0 } } },
    },
    {
      if: { properties: { matches: { maxItems: 0 } }, required: ['matches'] },
      then: { properties: { product_refs: { maxItems: 0 } } },
    },
    {
      if: { properties: { status: { const: 'error' } }, required: ['status'] },
      then: { properties: { matches: { maxItems: 0 } } },
    },
  ],
  'x-aislemarker-runtime-rules': [
    'v4.query-outcome.status-source-truth', 'v4.query-outcome.unique-source-ids',
    'v4.query-outcome.unique-product-refs', 'v4.query-outcome.maximum-pages-and-exhaustion',
    'v4.query-outcome.error-empty-results', 'v4.query-outcome.matches-equal-ordered-product-refs',
  ],
  description: 'Runtime Zod requires unique source IDs and product_refs; matches must have exactly one entry per product_ref in identical order, with unique product refs by that equality and distinct nonempty offer_refs; query pages_completed equals the maximum source pages_completed and does not exceed pages_requested; successful sources stopped early must be exhausted. Success requires all sources successful, null error, and >=1 page. Partial requires some success/partial source, not all-success, nonnull error, and >=1 page. Error requires no success/partial sources, empty product_refs and matches, nonnull error, and zero pages; zero sources are allowed only for this error state.',
});

export const openWorkspaceInput = z.discriminatedUnion('action', [
  z.strictObject({ ...mutationInput, action: z.literal('create'), workspace_id: z.never().optional() }),
  z.strictObject({ ...mutationInput, action: z.literal('rotate_capability'), workspace_id: id }),
]).meta({
    'x-aislemarker-runtime-rules': ['v4.open-workspace.action-selector'],
    description: 'Runtime Zod permits no workspace_id for create and requires workspace_id for rotate_capability.',
  });
export const openWorkspaceOutput = result({ workspace, access_delivery: z.enum(['session_metadata', 'private_meta']) });

export const searchInput = z.strictObject({
  ...mutationInput,
  expected_draft_version: count,
  queries: z.array(query).min(1).max(5),
  max_upstream_calls: z.number().int().min(0).max(10),
  draft_mode: z.enum(['replace', 'append', 'keep']).default('replace'),
}).refine(value => new Set(value.queries.map(query => query.query_id)).size === value.queries.length,
  'query_id values must be unique within a search batch')
  .refine(value => value.queries.reduce((total, query) => total + query.max_results, 0) <= 100,
    'Combined max_results must not exceed 100').meta({
      'x-aislemarker-runtime-rules': ['v4.search-input.unique-query-ids-and-total-results'],
      description: 'Runtime Zod requires distinct query_id values and the sum of all query max_results values <= 100.',
    });

const searchOutputStructured = z.strictObject({
  ...resultBase,
  status: z.enum(['success', 'partial', 'error']),
  workspace,
  search_batch_id: id.nullable(),
  results: z.array(queryOutcome).min(1).max(5),
  products: z.array(product).max(100),
  expires_at: timestamp.nullable(),
}).refine(value => {
  if (value.products.length === 0) {
    if (value.expires_at !== null) return false;
  } else {
    const earliestExpiry = Math.min(...value.products.map(item => Date.parse(item.expires_at)));
    if (value.expires_at === null || Date.parse(value.expires_at) !== earliestExpiry) return false;
  }
  if (value.status === 'error') return value.search_batch_id === null && value.products.length === 0;
  return value.search_batch_id !== null;
}, 'Search batch ID and expiry must agree with structured results and products').meta({
  allOf: [
    {
      if: { properties: { status: { const: 'error' } }, required: ['status'] },
      then: { properties: { search_batch_id: { const: null }, products: { maxItems: 0 } } },
    },
    {
      if: { properties: { status: { enum: ['success', 'partial'] } }, required: ['status'] },
      then: { properties: { search_batch_id: { type: 'string' } } },
    },
    {
      if: { properties: { products: { maxItems: 0 } }, required: ['products'] },
      then: { properties: { expires_at: { const: null } } },
    },
    {
      if: { properties: { products: { minItems: 1 } }, required: ['products'] },
      then: { properties: { expires_at: { type: 'string' } } },
    },
  ],
});
export const searchOutput = z.union([searchOutputStructured, errorResult]).meta({
  'x-aislemarker-runtime-rules': ['v4.search-output.products-expiry-and-batch-status'],
  description: 'For structured search results, expires_at is null iff products is empty; otherwise it equals the earliest product expires_at. Structured error batches have null search_batch_id and no products; success/partial batches have a nonnull search_batch_id. Request-level errors use errorResult.',
});

export const stateInput = z.strictObject({
  ...baseInput,
  cursor: id.optional(),
  page_size: z.number().int().min(1).max(30).default(30),
});
export const stateOutput = result({
  workspace,
  products: z.array(product).max(30),
  next_cursor: id.nullable(),
  search_batches: z.array(z.strictObject({
    search_batch_id: id, query_labels: z.array(text(160)).max(5), product_refs: z.array(id).max(100), expires_at: timestamp,
    query_matches: z.array(z.strictObject({
      query, matches: z.array(queryMatch).max(100), evidence_current: z.boolean(),
    })).max(5).refine(entries => {
      const queryIds = entries.map(entry => entry.query.query_id);
      return new Set(queryIds).size === queryIds.length && entries.every(entry =>
        new Set(entry.matches.map(match => match.product_ref)).size === entry.matches.length);
    }, 'Saved query IDs and matched product references must be unique within a batch').meta({
      'x-aislemarker-runtime-rules': ['v4.state.unique-query-ids-and-match-product-refs'],
      description: 'Runtime Zod requires unique query.query_id values within each saved batch and unique product_ref values within each query match list; evidence_current is retained metadata and does not itself prove fingerprints.',
    }),
  })).max(30),
  publications: z.array(publication).max(30),
});

const editProductRefs = uniqueIds(0, 100).meta({
  'x-aislemarker-runtime-rules': ['v4.edit.unique-product-refs'],
  description: 'Runtime Zod requires distinct product_refs; an empty array clears draft membership.',
});
export const editInput = z.strictObject({
  ...mutationInput,
  expected_draft_version: count,
  product_refs: editProductRefs,
  label: text(120).nullable().optional(),
});
export const editOutput = result({ workspace });

export const publishInput = z.strictObject({
  ...mutationInput,
  expected_draft_version: count,
  selection: selection.default({ kind: 'draft' }),
  label: text(120).optional(),
  affiliate_mode: z.enum(['required', 'allow_unmonetized']).default('allow_unmonetized'),
});
export const publishOutput = result({ workspace, publication });

export const contracts = {
  open_workspace: { input: openWorkspaceInput, output: openWorkspaceOutput },
  search_products: { input: searchInput, output: searchOutput },
  get_list_state: { input: stateInput, output: stateOutput },
  edit_list: { input: editInput, output: editOutput },
  publish_list: { input: publishInput, output: publishOutput },
} as const;

export type ToolName = keyof typeof contracts;
export type ToolInput<N extends ToolName> = z.infer<(typeof contracts)[N]['input']>;
export type ToolOutput<N extends ToolName> = z.infer<(typeof contracts)[N]['output']>;
