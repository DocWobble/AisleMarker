import { CONTRACT_VERSION } from './common.ts';
import { type ToolName } from './operations.ts';

const retrievedAt = '2026-10-24T12:00:00Z';
const expiresAt = '2026-10-25T12:00:00Z';
const workspaceId = 'workspace_fixture_0001';
const productOneRef = 'product_fixture_0001';
const productTwoRef = 'product_fixture_0002';
const searchBatchId = 'batch_fixture_0001';
const queryId = 'query_fixture_0001';
const error = {
  code: 'provider_unavailable',
  message: 'No fixture catalog source is configured for this request.',
  retry: 'new_request_after_review',
} as const;
const capabilityError = {
  code: 'capability_invalid',
  message: 'Workspace access was denied.',
  retry: 'never',
} as const;
const emptyAccounting = {
  reserved_calls: 0,
  dispatched_calls: 0,
  confirmed_consumed_calls: 0,
  possibly_consumed_calls: 0,
  confirmed_free_calls: 0,
  cache_hits: 0,
  coalesced_calls: 0,
  quota_remaining: { workspace_remaining: 5, global_remaining: 50, resets_at: expiresAt },
};
const successfulSearchAccounting = {
  ...emptyAccounting,
  reserved_calls: 1,
  dispatched_calls: 1,
  confirmed_consumed_calls: 1,
};
const partialSearchAccounting = {
  ...emptyAccounting,
  reserved_calls: 2,
  dispatched_calls: 2,
  confirmed_consumed_calls: 1,
  possibly_consumed_calls: 1,
};
const fixtureProduct = (productRef: string, sku: string, title: string) => ({
  product_ref: productRef,
  identity: {
    canonical_id: `fixture_catalog.${sku}`,
    manufacturer: null,
    model: null,
    variant: null,
    gtin: null,
    basis: 'provider_scoped' as const,
  },
  title,
  description: null,
  attributes: [{ name: 'TEST fixture wattage', value: '1200 W' }],
  rating: null,
  review_count: null,
  reviews: [],
  thumbnail: null,
  signals: [{ key: 'compatibility.example', value: 'fixture fact' }],
  offers: [{
    offer_ref: `offer_fixture_${sku}`,
    merchant_id: 'fixture_market',
    native_id: sku,
    price: 120,
    currency: 'USD',
    available: true,
    sponsored: false,
    signals: [],
    source: { source_id: 'fixture_catalog', retrieved_at: retrievedAt, expires_at: expiresAt },
    facts: {
      title, description: null, attributes: [{ name: 'TEST fixture wattage', value: '1200 W' }],
      rating: null, review_count: null, reviews: [], thumbnail: null,
    },
  }],
  retrieved_at: retrievedAt,
  expires_at: expiresAt,
  freshness: [
    { field: 'identity', source_id: 'fixture_catalog', retrieved_at: retrievedAt, expires_at: expiresAt },
    { field: 'title', source_id: 'fixture_catalog', retrieved_at: retrievedAt, expires_at: expiresAt },
    { field: 'attributes', source_id: 'fixture_catalog', retrieved_at: retrievedAt, expires_at: expiresAt },
    { field: 'signals', source_id: 'fixture_catalog', retrieved_at: retrievedAt, expires_at: expiresAt },
  ],
  match_reasons: ['TEST fixture category match'],
  unverified_requirements: [],
});
const productOne = fixtureProduct(productOneRef, 'fixture-sku-001', 'TEST fixture neutral pump, item one');
const productTwo = fixtureProduct(productTwoRef, 'fixture-sku-002', 'TEST fixture neutral pump, item two');
const initialWorkspace = {
  workspace_id: workspaceId,
  created_at: retrievedAt,
  expires_at: expiresAt,
  draft_version: 0,
  draft_product_refs: [],
  label: null,
  latest_search_batch_id: null,
  active_list_id: null,
  replacement_warning: null,
};
const searchedWorkspace = {
  ...initialWorkspace,
  draft_version: 1,
  draft_product_refs: [productOneRef, productTwoRef],
  latest_search_batch_id: searchBatchId,
};
const editedWorkspace = {
  ...searchedWorkspace,
  draft_version: 2,
  draft_product_refs: [productTwoRef, productOneRef],
  label: 'TEST fixture combined list',
};
const publishedWorkspace = {
  ...editedWorkspace,
  draft_version: 3,
  active_list_id: 'list_fixture_0001',
};
const fullQuery = (id: string, text: string) => ({
  query_id: id, query: text, country: 'US', currency: 'USD', merchant_filter: [],
  rating_comparison: 'gte', sort: 'relevance', exclude_sponsored: true,
  unknown_sponsorship: 'include_flagged', required_features: [], preferred_features: [],
  excluded_terms: [], constraints: [], pages: 1, max_results: 20,
});
const query = fullQuery(queryId, 'TEST fixture neutral pump');
const strictQuery = fullQuery('query_fixture_strict_0001', 'TEST fixture neutral pump, item one');
const successfulSource = {
  source_id: 'fixture_catalog',
  merchant_ids: ['fixture_market'],
  status: 'success',
  pages_completed: 1,
  exhausted: true,
  coverage: [],
  error: null,
};
const successfulOutcome = {
  query_id: queryId,
  status: 'success',
  product_refs: [productOneRef, productTwoRef],
  matches: [
    { product_ref: productOneRef, offer_refs: ['offer_fixture_fixture-sku-001'] },
    { product_ref: productTwoRef, offer_refs: ['offer_fixture_fixture-sku-002'] },
  ],
  pages_requested: 1,
  pages_completed: 1,
  sources: [successfulSource],
  error: null,
};
const strictOutcome = {
  query_id: strictQuery.query_id, status: 'success', product_refs: [productOneRef],
  matches: [{ product_ref: productOneRef, offer_refs: ['offer_fixture_fixture-sku-001'] }],
  pages_requested: 1, pages_completed: 1, sources: [successfulSource], error: null,
};
const partialFault = {
  code: 'provider_unavailable',
  message: 'TEST fixture source failed while requesting page two.',
  retry: 'new_request_after_review',
};
const partialSource = {
  source_id: 'fixture_catalog',
  merchant_ids: ['fixture_market'],
  status: 'partial',
  pages_completed: 1,
  exhausted: false,
  coverage: [],
  error: partialFault,
};
const partialOutcome = {
  query_id: 'query_fixture_partial_0001',
  status: 'partial',
  product_refs: [productOneRef],
  matches: [{ product_ref: productOneRef, offer_refs: ['offer_fixture_fixture-sku-001'] }],
  pages_requested: 2,
  pages_completed: 1,
  sources: [partialSource],
  error: partialFault,
};
const zeroSourceOutcome = {
  query_id: 'query_fixture_empty_0001',
  status: 'error',
  product_refs: [],
  matches: [],
  pages_requested: 1,
  pages_completed: 0,
  sources: [],
  error,
};
const resultHeader = (requestId: string, accounting: typeof emptyAccounting | typeof successfulSearchAccounting | typeof partialSearchAccounting) => ({
  contract_version: CONTRACT_VERSION,
  request_id: requestId,
  data_mode: 'fixture' as const,
  accounting,
});
const capabilityResult = (requestId: string) => ({
  ...resultHeader(requestId, emptyAccounting),
  status: 'error' as const,
  error: capabilityError,
});

const openInput = { contract_version: CONTRACT_VERSION, client_request_id: 'request_fixture_open_0001', action: 'create' };
const searchInput = {
  contract_version: CONTRACT_VERSION,
  workspace_id: workspaceId,
  client_request_id: 'request_fixture_search_0001',
  expected_draft_version: 0,
  queries: [strictQuery, query],
  max_upstream_calls: 1,
};
const stateInput = { contract_version: CONTRACT_VERSION, workspace_id: workspaceId, page_size: 30 };
const editInput = {
  contract_version: CONTRACT_VERSION,
  workspace_id: workspaceId,
  client_request_id: 'request_fixture_edit_0001',
  expected_draft_version: 1,
  product_refs: [productTwoRef, productOneRef],
  label: 'TEST fixture combined list',
};
const publishInput = {
  contract_version: CONTRACT_VERSION,
  workspace_id: workspaceId,
  client_request_id: 'request_fixture_publish_0001',
  expected_draft_version: 2,
  selection: { kind: 'products', product_refs: [productTwoRef, productOneRef] },
  label: 'TEST fixture combined list',
  affiliate_mode: 'allow_unmonetized',
};
const publication = {
  list_id: 'list_fixture_0001',
  revision: 1,
  results_url: 'https://aislemarker.xyz/list/fixture-publication-0001',
  label: 'TEST fixture combined list',
  item_count: 2,
  published_at: retrievedAt,
  source_expires_at: expiresAt,
  expires_at: expiresAt,
  replaced_existing: false,
  affiliate_status: 'unmonetized',
  preview: [
    { product_ref: productTwoRef, title: productTwo.title, thumbnail: null },
    { product_ref: productOneRef, title: productOne.title, thumbnail: null },
  ],
  preview_truncated: false,
};

const calls: Array<{ tool: ToolName; input: unknown; output: unknown }> = [
  {
    tool: 'open_workspace', input: openInput,
    output: { ...resultHeader(openInput.client_request_id, emptyAccounting), status: 'success',
      workspace: initialWorkspace, access_delivery: 'session_metadata' },
  },
  {
    tool: 'search_products', input: searchInput,
    output: { ...resultHeader(searchInput.client_request_id, successfulSearchAccounting), status: 'success',
      workspace: searchedWorkspace, search_batch_id: searchBatchId, results: [strictOutcome, successfulOutcome],
      products: [productOne, productTwo], expires_at: expiresAt },
  },
  {
    tool: 'get_list_state', input: stateInput,
    output: { ...resultHeader('request_fixture_state_0001', emptyAccounting), status: 'success',
      workspace: searchedWorkspace, products: [productOne, productTwo], next_cursor: null,
      search_batches: [{ search_batch_id: searchBatchId, query_labels: [strictQuery.query, query.query],
        product_refs: [productOneRef, productTwoRef], expires_at: expiresAt,
        query_matches: [
          { query: strictQuery, matches: strictOutcome.matches, evidence_current: true },
          { query, matches: successfulOutcome.matches, evidence_current: true },
        ] }], publications: [] },
  },
  {
    tool: 'edit_list', input: editInput,
    output: { ...resultHeader(editInput.client_request_id, emptyAccounting), status: 'success', workspace: editedWorkspace },
  },
  {
    tool: 'publish_list', input: publishInput,
    output: { ...resultHeader(publishInput.client_request_id, emptyAccounting), status: 'success',
      workspace: publishedWorkspace, publication },
  },
  { tool: 'open_workspace', input: { ...openInput, client_request_id: 'request_fixture_open_error_01' },
    output: capabilityResult('request_fixture_open_error_01') },
  { tool: 'search_products', input: { ...searchInput, client_request_id: 'request_fixture_search_error_01' },
    output: capabilityResult('request_fixture_search_error_01') },
  { tool: 'get_list_state', input: { ...stateInput },
    output: capabilityResult('request_fixture_state_error_01') },
  { tool: 'edit_list', input: { ...editInput, client_request_id: 'request_fixture_edit_error_01' },
    output: capabilityResult('request_fixture_edit_error_01') },
  { tool: 'publish_list', input: { ...publishInput, client_request_id: 'request_fixture_publish_error_01' },
    output: capabilityResult('request_fixture_publish_error_01') },
  {
    tool: 'search_products',
    input: { ...searchInput, client_request_id: 'request_fixture_total_failure_01',
      queries: [{ query_id: zeroSourceOutcome.query_id, query: 'TEST fixture no source' }], max_upstream_calls: 0 },
    output: { ...resultHeader('request_fixture_total_failure_01', emptyAccounting), status: 'error',
      workspace: initialWorkspace, search_batch_id: null, results: [zeroSourceOutcome], products: [], expires_at: null },
  },
  {
    tool: 'search_products',
    input: { ...searchInput, client_request_id: 'request_fixture_partial_page_01',
      queries: [{ query_id: partialOutcome.query_id, query: 'TEST fixture page one retained', pages: 2 }], max_upstream_calls: 2 },
    output: { ...resultHeader('request_fixture_partial_page_01', partialSearchAccounting), status: 'partial',
      workspace: searchedWorkspace, search_batch_id: 'batch_fixture_partial_0001', results: [partialOutcome],
      products: [productOne], expires_at: expiresAt },
  },
];

export const examples = {
  notice: 'TEST FIXTURES — all examples are synthetic illustrations only. They represent no actual provider calls or products, contain no usable merchant links, and show no host acceptance or production behavior.',
  calls,
  invalid_inputs: [
    { tool: 'open_workspace', input: { contract_version: CONTRACT_VERSION,
      client_request_id: 'request_fixture_invalid_open_0001', action: 'rotate_capability' },
      reason: 'INVALID: rotate_capability requires a workspace_id selector.' },
    { tool: 'search_products', input: { ...searchInput, client_request_id: 'request_fixture_invalid_search_01',
      max_upstream_calls: 11 }, reason: 'INVALID: max_upstream_calls exceeds the contract maximum of 10.' },
    { tool: 'get_list_state', input: { ...stateInput, page_size: 31 },
      reason: 'INVALID: page_size exceeds the contract maximum of 30.' },
    { tool: 'edit_list', input: { contract_version: CONTRACT_VERSION, workspace_id: workspaceId,
      client_request_id: 'request_fixture_invalid_edit_0001', product_refs: [productTwoRef, productOneRef],
      label: 'TEST fixture combined list' }, reason: 'INVALID: expected_draft_version is required.' },
    { tool: 'publish_list', input: { ...publishInput, client_request_id: 'request_fixture_invalid_publish_01',
      expected_revision: 1 }, reason: 'INVALID: expected_revision is not an accepted publish_list field.' },
  ],
} satisfies {
  notice: string;
  calls: Array<{ tool: ToolName; input: unknown; output: unknown }>;
  invalid_inputs: Array<{ tool: ToolName; input: unknown; reason: string }>;
};
