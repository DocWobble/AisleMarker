import { z } from 'zod';
import { contracts, type ToolName } from './operations.ts';
import { CONTRACT_VERSION, errorResult, publication, type accounting } from './common.ts';

const local = 'Uses cached workspace state and makes zero provider requests. Expired source data is unavailable. ';
const metered = 'Provider attempts, including ambiguous failures, are counted against the server budget. '
  + 'max_upstream_calls bounds new attempts; pagination, per-product detail lookups and retries are not automatic. ';
export const instructions = 'AisleMarker compiles temporary shopping lists. Batch related queries. '
  + 'US is the default marketplace. Delivery ZIP is optional for general catalog searches. Ask for a five-digit user-supplied ZIP only when delivery eligibility, Prime delivery, Fresh or Whole Foods availability matters; reuse an explicit ZIP from this conversation. '
  + 'Do not infer location from IP, language, account, browser or device. Only Amazon US is supported; do not silently substitute it for another country. '
  + 'Use search_products with marketplace US; include delivery_zip when supplied or needed for delivery-related constraints; legacy search cannot express delivery location. '
  + 'Prime eligibility must have returned evidence: a boolean or explicit product-specific Prime delivery offer. Disclose text-based inference and membership requirements; free shipping alone is not Prime. '
  + 'The SerpApi version provides catalog-level facts only; no product-detail tool is available. '
  + 'For additional specifications or product information, use your own Google/web search with the exact product name, model and ASIN. '
  + 'Prefer manufacturer documentation, cite external sources, and distinguish researched claims from AisleMarker catalog facts. '
  + 'Do not claim web research was performed unless your host web-search tool is available and actually used. '
  + 'Grocery-list assembly is a primary use case. Ask for store preference (Fresh, Whole Foods or any), SNAP/EBT eligibility needs, quantities and substitutions when relevant. '
  + 'Use store any/fresh/whole_foods, snap_ebt_only and the dedicated badge/featured-offer filters. They require explicit returned product booleans within the retrieved subset; missing evidence is excluded, never inferred from names. Store and EBT are independent of Prime. No basket, local-stock, fee or delivery-slot guarantee is made. '
  + 'Supported badge filters are amazon_brand_only, top_rated_only, featured_offer_only, climate_pledge_friendly_only, small_business_only and works_with_alexa_only. Category is keyword assistance; department_id accepts a verified numeric US department from provider or documented category evidence, never a guessed ID. Numeric sorts apply across requested pages; newest is provider ordering. Known ads remain excluded by default; explicit inclusion is labeled. '
  + 'Combine selected products across searches into one named shopping-list URL; track unresolved grocery lines and never claim partial coverage is a complete list. '
  + 'Multiple queries in one interaction still consume multiple provider requests. Keep SerpApi limits; future Creators access must be confirmed by runtime capability and remains accounted. '
  + 'Provider switches and raw refinement syntax are backend-owned, not model-facing options. '
  + 'Search replaces the private draft by default. '
  + 'Every explicit publish creates a new immutable URL; retries of the same request return the original URL. '
  + 'Return rich facts and thumbnails but never Amazon destination links. '
  + 'No shopper profile is required. Connect through the anonymous OAuth consent flow. The host sends its bearer token automatically; never request tokens in conversation. Session metadata only correlates calls within that authenticated connection and never proves ownership by itself. '
  + 'Optional fallback capabilities belong only in private transport metadata, never prose or model-visible arguments/results. '
  + 'Fixtures are development-only and must be labeled TEST FIXTURES. Source deadlines never restart on publication.';

export const descriptions: Record<ToolName, string> = {
  open_workspace: 'Create a temporary shopping workspace within the authenticated connection, or rotate its private access capability. '
    + 'Makes zero catalog requests and collects no shopper profile. The first search can also create a workspace.',
  search_products: metered + 'Retrieves one to five explicit Amazon US searches sequentially using the required delivery ZIP. '
    + 'Returns deduplicated catalog facts without Amazon destination links. max_results defaults to 20 per query, with a combined maximum of 100. '
    + 'Known sponsored listings are excluded by default and unknown sponsorship is flagged. Prime, price, rating and feature predicates use returned evidence. '
    + 'draft_mode controls replacement, append or preservation of the private draft. Existing public snapshots are unchanged. No publication is created by this tool.',
  get_product_details: metered + 'Returns requested fields for up to ten selected product_refs already '
    + 'in this workspace. SerpApi can require one request per product.',
  get_list_state: local + 'Returns paginated products, search batches, draft and public-list state. '
    + 'A non-null next_cursor identifies the next page.',
  edit_list: local + 'Replaces the private draft with the complete ordered selection of previously retrieved products. '
    + 'An empty selection clears it. Previously retrieved products remain available for restoration or recombination. '
    + 'An omitted label preserves it; null resets the automatic label. Public snapshots are unchanged.',
  publish_list: local + 'Creates a public immutable snapshot from the edited draft or explicit products/batches. '
    + 'Returns a fresh AisleMarker URL and bounded thumbnail preview. Later edits or publications leave earlier URLs unchanged. '
    + 'create_new is accepted for compatibility. Repeating the same request ID and body returns the same URL, with the original source expiry. '
    + 'Affiliate destinations appear only on the website; missing affiliate configuration fails by default.',
};
export function toolDefinitions() {
  // Detail schemas/core remain development-only for a future official-provider migration.
  return Object.entries(contracts).filter(([name]) => name !== 'get_product_details').map(([name, schemas]) => ({
    name, description: descriptions[name as ToolName],
    inputSchema: z.toJSONSchema(schemas.input, { io: 'input' }),
    outputSchema: { ...z.toJSONSchema(schemas.output, { io: 'output' }), type: 'object' as const },
    annotations: {
      // Publication appends an immutable snapshot; no tool destroys prior data.
      readOnlyHint: name === 'get_list_state', destructiveHint: false,
      // True is a contract obligation for injected handlers, not implemented persistence.
      idempotentHint: true, openWorldHint: ['search_products', 'get_product_details', 'publish_list'].includes(name),
    },
    securitySchemes: [{type:'oauth2',scopes:['aislemarker:workspace']}],
  }));
}
export const errorMessages = {
  invalid_input: 'The request does not match the tool contract.',
  capability_required: 'A private workspace capability is required.',
  capability_invalid: 'Workspace access was denied.',
  capability_expired: 'Workspace access has expired.',
  admission_denied: 'Workspace admission was denied.',
  workspace_not_found: 'Workspace access was denied.',
  workspace_expired: 'The workspace has expired.',
  unknown_reference: 'A selected reference is unavailable in this workspace.',
  source_expired: 'Selected source data has expired. Request a new search explicitly.',
  quota_exhausted: 'The provider request allowance is exhausted.',
  call_limit_reached: 'The request reached its provider call ceiling.',
  throttled: 'Requests are temporarily throttled.',
  conflict: 'The draft or publication changed. Read state before retrying.',
  idempotency_mismatch: 'This request identifier was already used with different arguments.',
  request_in_progress: 'This request is still being processed. Resume with the same request identifier.',
  outcome_unknown: 'A provider outcome is unknown. Its reservation remains counted; do not retry blindly.',
  provider_unavailable: 'The catalog provider is unavailable.',
  unsupported_filter: 'A requested filter cannot be enforced.',
  affiliate_not_configured: 'Affiliate publication is not configured.',
  empty_selection: 'There are no products selected for publication.',
  response_too_large: 'The result exceeds the response limit. Request a smaller selection.',
  internal_error: 'The operation could not be completed.',
} as const;
export type ErrorCode = keyof typeof errorMessages;
const neverRetry = new Set<ErrorCode>(['invalid_input', 'capability_required', 'capability_invalid',
  'capability_expired', 'admission_denied', 'workspace_not_found', 'workspace_expired',
  'unknown_reference', 'source_expired', 'idempotency_mismatch', 'unsupported_filter',
  'affiliate_not_configured', 'empty_selection', 'response_too_large']);
export function makeError(code: ErrorCode, requestId: string, ledger: z.infer<typeof accounting>,
  dataMode: 'live' | 'fixture' = 'live') {
  return errorResult.parse({ contract_version: CONTRACT_VERSION, request_id: requestId,
    status: 'error', data_mode: dataMode, accounting: ledger, error: { code, message: errorMessages[code],
      retry: neverRetry.has(code) ? 'never' : ['request_in_progress', 'throttled'].includes(code)
        ? 'same_request_id' : 'new_request_after_review' } });
}

/** Validate at the application boundary. Do not return Zod issues or raw exceptions to callers. */
export function parseInput<N extends ToolName>(name: N, value: unknown) {
  if (new TextEncoder().encode(JSON.stringify(value)).length > 32768) throw new Error('invalid_input');
  return contracts[name].input.parse(value);
}
export function modelResult<N extends ToolName>(name: N, value: unknown) {
  const data = contracts[name].output.parse(value);
  if (new TextEncoder().encode(JSON.stringify(data)).length > 524288) throw new Error('response_too_large');
  const fixture = data.data_mode === 'fixture' ? ' TEST FIXTURES, not live listings.' : '';
  let message = data.status === 'error' ? errorMessages[data.error.code] : `AisleMarker ${name}: ${data.status}.`;
  if (name === 'publish_list' && data.status !== 'error' && 'publication' in data) {
    const published = publication.parse(data.publication);
    message = `${published.label} (${published.item_count} items). ${published.results_url}`;
  }
  // Error prose is a closed vocabulary, including partial query/product failures.
  function checkFaults(value: unknown): void {
    if (!value || typeof value !== 'object') return;
    const record = value as Record<string, unknown>;
    if ('code' in record && 'retry' in record && 'message' in record &&
      record.message !== errorMessages[record.code as ErrorCode]) throw new Error('internal_error');
    for (const child of Object.values(record)) checkFaults(child);
  }
  checkFaults(data);
  if (data.data_mode === 'live' && JSON.stringify(data).includes('"source":"fixture"')) throw new Error('internal_error');
  return { content: [{ type: 'text' as const, text: message + fixture }], structuredContent: data,
    isError: data.status === 'error' };
}
