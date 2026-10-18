// DEVELOPMENT ONLY: synthetic exchanges; never live catalog or monetization evidence.
import { CONTRACT_VERSION } from './common.ts';

const now = '2026-10-17T00:00:00Z';
const expiry = '2026-10-18T00:00:00Z';
const productRef = 'fixture_product_01';
const workspaceId = 'fixture_workspace_01';
const batchId = 'fixture_batch_001';
const requestId = 'fixture_request_01';
const listId = 'fixture_list_0001';
const localLedger = { reserved_calls: 0, dispatched_calls: 0, confirmed_consumed_calls: 0,
  possibly_consumed_calls: 0, confirmed_free_calls: 0, cache_hits: 0, coalesced_calls: 0,
  quota_remaining: { workspace_remaining: 9, global_remaining: 99, resets_at: expiry } };
const workspace = { workspace_id: workspaceId, created_at: now, expires_at: expiry, draft_version: 1,
  draft_product_refs: [productRef], label: null, latest_search_batch_id: batchId,
  active_list_id: null, replacement_warning: null };
const product = { product_ref: productRef, asin: 'B000000001', marketplace: 'US',
  title: 'TEST FIXTURE sump pump', brand: null, description: 'TEST FIXTURE description; not a live listing.',
  attributes: [{ name: 'Power', value: 'TEST FIXTURE specification' }], price: 49.99, currency: 'USD',
  rating: 4.5, review_count: 12, reviews: [], prime: null, delivery: null, sponsored: null,
  thumbnail: { url: 'https://m.media-amazon.com/images/I/TEST-FIXTURE.jpg',
    alt: 'TEST FIXTURE thumbnail; never fetched', expires_at: expiry },
  source: 'fixture', retrieved_at: now, expires_at: expiry,
  freshness: [{ field: 'identity', retrieved_at: now, expires_at: expiry },
    { field: 'offers', retrieved_at: now, expires_at: '2026-10-17T01:00:00Z' },
    { field: 'rating', retrieved_at: now, expires_at: expiry },
    { field: 'images', retrieved_at: now, expires_at: expiry }],
  detail_fields: ['description', 'attributes'], match_reasons: ['TEST FIXTURE rating exceeds four'],
  unverified_requirements: ['Sponsorship status unknown'] };
const input = { contract_version: CONTRACT_VERSION, workspace_id: workspaceId, client_request_id: requestId };
const output = { contract_version: CONTRACT_VERSION, request_id: requestId, data_mode: 'fixture',
  status: 'success', accounting: localLedger };
const publication = { list_id: listId, revision: 1, results_url: `https://aislemarker.xyz/amzn/${listId}`,
  label: 'TEST FIXTURE pump shortlist', item_count: 1, published_at: now, source_expires_at: expiry,
  expires_at: expiry, replaced_existing: false, affiliate_status: 'unmonetized',
  preview: [{ product_ref: productRef, title: product.title, thumbnail: product.thumbnail }], preview_truncated: false };
export const examples = {
  notice: 'TEST FIXTURES: synthetic exchanges only. No live products, usable affiliate links or provider calls.',
  calls: [
    { tool: 'open_workspace', input: { contract_version: CONTRACT_VERSION, action: 'create', client_request_id: requestId },
      output: { ...output, workspace: { ...workspace, draft_version: 0, draft_product_refs: [], latest_search_batch_id: null }, access_delivery: 'session_metadata' } },
    { tool: 'search_products', input: { contract_version: CONTRACT_VERSION, client_request_id: requestId,
      expected_draft_version: 0, queries: [{ query_id: 'fixture_query_01', query: 'sump pumps',
        min_rating: 4, rating_comparison: 'gt', sort: 'price_asc' }], max_upstream_calls: 1 },
      output: { ...output, accounting: { ...localLedger, reserved_calls: 1, dispatched_calls: 1, confirmed_consumed_calls: 1 },
        workspace, search_batch_id: batchId, products: [product], expires_at: expiry,
        results: [{ query_id: 'fixture_query_01', status: 'success', product_refs: [productRef],
          pages_requested: 1, pages_completed: 1, coverage: [{ criterion: 'rating', enforcement: 'local',
            unknown_count: 0, excluded_count: 0, note: 'TEST FIXTURE: numeric rating strictly above four.' }] }] } },
    { tool: 'get_product_details', input: { ...input, product_refs: [productRef], fields: ['description', 'attributes'], max_upstream_calls: 0 },
      output: { ...output, accounting: { ...localLedger, cache_hits: 1 }, workspace,
        results: [{ product_ref: productRef, status: 'success', product, unavailable_fields: [] }] } },
    { tool: 'get_list_state', input: { contract_version: CONTRACT_VERSION, workspace_id: workspaceId },
      output: { ...output, workspace, products: [product], next_cursor: null,
        search_batches: [{ search_batch_id: batchId, query_labels: ['sump pumps'], product_refs: [productRef], expires_at: expiry }], publications: [] } },
    { tool: 'edit_list', input: { ...input, expected_draft_version: 1, product_refs: [productRef], label: 'TEST FIXTURE pump shortlist' },
      output: { ...output, workspace: { ...workspace, draft_version: 2, label: publication.label } } },
    { tool: 'publish_list', input: { ...input, expected_draft_version: 2, expected_revision: 0, affiliate_mode: 'allow_unmonetized' },
      output: { ...output, workspace: { ...workspace, draft_version: 2, active_list_id: listId,
        replacement_warning: null }, publication } },
    { tool: 'search_products', input: { ...input, expected_draft_version: 2,
      queries: [{ query_id: 'fixture_query_02', query: 'sump pumps' }], max_upstream_calls: 1 },
      output: { ...output, status: 'error', accounting: { ...localLedger, reserved_calls: 1, dispatched_calls: 1,
        possibly_consumed_calls: 1 }, error: { code: 'outcome_unknown',
          message: 'A provider outcome is unknown. Its reservation remains counted; do not retry blindly.',
          retry: 'new_request_after_review' } } },
  ],
};
