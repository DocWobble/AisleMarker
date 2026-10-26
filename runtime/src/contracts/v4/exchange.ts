import {
  contracts, type ToolName, type ToolOutput,
} from './operations.ts';

/** Semantic exchange rules that require both a parsed request and response. */
export const EXCHANGE_RULES = {
  'v4.exchange.call-ceiling': 'When max_upstream_calls is present, reserved_calls and dispatched_calls do not exceed it, including error responses.',
  'v4.exchange.search-correlation': 'Structured search result rows preserve request query order and IDs, requested page counts, and per-query max_results bounds.',
  'v4.exchange.search-membership': 'Search products exactly match the unique product references retained by non-error query outcomes, with unique product references and canonical identities.',
  'v4.exchange.search-offer-matches': 'Each search match references only offers of its matched product; offer references are unique across returned products and their union exactly covers all returned offers.',
  'v4.exchange.search-status': 'Search batch status reflects whether all, some, or none of its query outcomes succeeded or partially succeeded.',
  'v4.exchange.edit-selection': 'A successful edit returns the exact ordered requested draft references and increments draft_version by one.',
  'v4.exchange.publication': 'A successful publish creates revision one, does not replace an existing snapshot, increments draft_version by one, and keeps preview and expiry facts consistent with the selection.',
  'v4.exchange.state-page': 'A successful state page respects page_size and contains unique product references and canonical identities.',
  'v4.exchange.state-match-scope': 'State-page offer references are unique; current saved matches are checked against their product when it appears on the page, while absent or historical products are not attested by this page.',
} as const;

function invalidExchange(): never {
  throw new Error('invalid_exchange');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sameOrderedStrings(actual: unknown, expected: readonly string[]): boolean {
  return Array.isArray(actual) && actual.length === expected.length &&
    actual.every((value, index) => value === expected[index]);
}

function unique(values: readonly unknown[]): boolean {
  return new Set(values).size === values.length;
}

function indexOffers(products: readonly unknown[]): { byProduct: Map<string, Set<string>>; all: Set<string> } {
  const byProduct = new Map<string, Set<string>>();
  const all = new Set<string>();
  for (const product of products) {
    if (!isRecord(product) || typeof product.product_ref !== 'string' || !Array.isArray(product.offers) ||
      byProduct.has(product.product_ref)) invalidExchange();
    const ownOffers = new Set<string>();
    for (const offer of product.offers) {
      if (!isRecord(offer) || typeof offer.offer_ref !== 'string' || ownOffers.has(offer.offer_ref) || all.has(offer.offer_ref)) {
        invalidExchange();
      }
      ownOffers.add(offer.offer_ref);
      all.add(offer.offer_ref);
    }
    byProduct.set(product.product_ref, ownOffers);
  }
  return { byProduct, all };
}

function validateSemantics(name: ToolName, input: Record<string, unknown>, output: Record<string, unknown>): void {
  const accounting = output.accounting;
  if (!isRecord(accounting)) invalidExchange();
  const ceiling = input.max_upstream_calls;
  if (typeof ceiling === 'number' &&
    (Number(accounting.reserved_calls) > ceiling || Number(accounting.dispatched_calls) > ceiling)) invalidExchange();

  // Request-level errors have no operation result to correlate. Search structured errors do.
  if (output.status !== 'success' && !(name === 'search_products' && Array.isArray(output.results))) return;

  if (name === 'search_products') {
    const queries = input.queries;
    const results = output.results;
    const products = output.products;
    if (!Array.isArray(queries) || !Array.isArray(results) || !Array.isArray(products) || results.length !== queries.length) invalidExchange();
    const refs = new Set<string>();
    const statuses: string[] = [];
    for (let index = 0; index < queries.length; index += 1) {
      const query = queries[index];
      const result = results[index];
      if (!isRecord(query) || !isRecord(result) || result.query_id !== query.query_id ||
        result.pages_requested !== query.pages || !Array.isArray(result.product_refs) ||
        result.product_refs.length > Number(query.max_results)) invalidExchange();
      statuses.push(String(result.status));
      if (result.status !== 'error') for (const ref of result.product_refs) {
        if (typeof ref !== 'string') invalidExchange();
        refs.add(ref);
      }
    }
    const productRefs: string[] = [];
    const canonicalIds: string[] = [];
    for (const item of products) {
      if (!isRecord(item) || typeof item.product_ref !== 'string' || !isRecord(item.identity) ||
        typeof item.identity.canonical_id !== 'string') invalidExchange();
      productRefs.push(item.product_ref);
      canonicalIds.push(item.identity.canonical_id);
    }
    const offers = indexOffers(products);
    const matchedOfferRefs = new Set<string>();
    for (const result of results) {
      if (!isRecord(result) || result.status === 'error') continue;
      if (!Array.isArray(result.matches)) invalidExchange();
      for (const match of result.matches) {
        if (!isRecord(match) || typeof match.product_ref !== 'string' || !Array.isArray(match.offer_refs)) invalidExchange();
        const productOffers = offers.byProduct.get(match.product_ref);
        if (!productOffers) invalidExchange();
        for (const offerRef of match.offer_refs) {
          if (typeof offerRef !== 'string' || !productOffers.has(offerRef)) invalidExchange();
          matchedOfferRefs.add(offerRef);
        }
      }
    }
    if (!unique(productRefs) || !unique(canonicalIds) || productRefs.length !== refs.size ||
      productRefs.some(ref => !refs.has(ref)) || [...refs].some(ref => !productRefs.includes(ref)) ||
      matchedOfferRefs.size !== offers.all.size || [...offers.all].some(ref => !matchedOfferRefs.has(ref))) invalidExchange();
    const anySuccess = statuses.some(status => status === 'success' || status === 'partial');
    const allSuccess = statuses.every(status => status === 'success');
    const expectedStatus = allSuccess ? 'success' : anySuccess ? 'partial' : 'error';
    if (output.status !== expectedStatus) invalidExchange();
    return;
  }

  if (name === 'edit_list') {
    const expectedVersion = input.expected_draft_version;
    const refs = input.product_refs;
    const workspace = output.workspace;
    if (typeof expectedVersion !== 'number' || !Array.isArray(refs) || !isRecord(workspace) ||
      workspace.draft_version !== expectedVersion + 1 || !sameOrderedStrings(workspace.draft_product_refs, refs)) invalidExchange();
    return;
  }

  if (name === 'publish_list') {
    const expectedVersion = input.expected_draft_version;
    const selection = input.selection;
    const workspace = output.workspace;
    const publication = output.publication;
    if (typeof expectedVersion !== 'number' || !isRecord(selection) || !isRecord(workspace) || !isRecord(publication) ||
      workspace.draft_version !== expectedVersion + 1 || publication.revision !== 1 || publication.replaced_existing !== false ||
      Date.parse(String(publication.expires_at)) > Date.parse(String(workspace.expires_at))) invalidExchange();
    const previews = publication.preview;
    if (!Array.isArray(previews)) invalidExchange();
    for (const preview of previews) if (isRecord(preview) && preview.thumbnail !== null) {
      if (!isRecord(preview.thumbnail) || Date.parse(String(preview.thumbnail.expires_at)) < Date.parse(String(publication.expires_at))) invalidExchange();
    }
    let selected: string[];
    if (selection.kind === 'products') {
      if (!Array.isArray(selection.product_refs) || publication.item_count !== selection.product_refs.length) invalidExchange();
      selected = selection.product_refs as string[];
    } else if (selection.kind === 'draft') {
      if (!Array.isArray(workspace.draft_product_refs) || publication.item_count !== workspace.draft_product_refs.length) invalidExchange();
      selected = workspace.draft_product_refs as string[];
    } else {
      // Batch membership requires persisted batch contents and cannot be established from this exchange.
      return;
    }
    const expectedPreview = selected.slice(0, previews.length);
    if (!sameOrderedStrings(previews.map(preview => isRecord(preview) ? preview.product_ref : undefined), expectedPreview) ||
      publication.preview_truncated !== (previews.length < selected.length)) invalidExchange();
    return;
  }

  if (name === 'get_list_state') {
    const pageSize = input.page_size;
    const workspace = output.workspace;
    const products = output.products;
    const batches = output.search_batches;
    const publications = output.publications;
    if (typeof pageSize !== 'number' || !isRecord(workspace) || !Array.isArray(products) || !Array.isArray(batches) ||
      !Array.isArray(publications) || products.length > pageSize || batches.length > pageSize || publications.length > pageSize) invalidExchange();
    const refs: string[] = [];
    const canonicalIds: string[] = [];
    for (const product of products) {
      if (!isRecord(product) || typeof product.product_ref !== 'string' || !isRecord(product.identity) ||
        typeof product.identity.canonical_id !== 'string') invalidExchange();
      refs.push(product.product_ref);
      canonicalIds.push(product.identity.canonical_id);
    }
    if (!unique(refs) || !unique(canonicalIds)) invalidExchange();
    const offers = indexOffers(products);
    for (const batch of batches) {
      if (!isRecord(batch) || !Array.isArray(batch.query_matches)) invalidExchange();
      for (const queryMatch of batch.query_matches) {
        if (!isRecord(queryMatch)) invalidExchange();
        if (queryMatch.evidence_current !== true) continue;
        if (!Array.isArray(queryMatch.matches)) invalidExchange();
        for (const match of queryMatch.matches) {
          if (!isRecord(match) || typeof match.product_ref !== 'string' || !Array.isArray(match.offer_refs)) invalidExchange();
          const productOffers = offers.byProduct.get(match.product_ref);
          if (productOffers === undefined) continue;
          if (match.offer_refs.some(offerRef => typeof offerRef !== 'string' || !productOffers.has(offerRef))) invalidExchange();
        }
      }
    }
  }
}

/** Parse and check one request/response pair without performing or persisting an operation. */
export function validateExchange<N extends ToolName>(name: N, input: unknown, output: unknown): ToolOutput<N> {
  try {
    if (typeof name !== 'string' || !Object.hasOwn(contracts, name)) invalidExchange();
    const contract = contracts[name as ToolName];
    const parsedInput = contract.input.parse(input);
    const parsedOutput = contract.output.parse(output);
    if (!isRecord(parsedInput) || !isRecord(parsedOutput)) invalidExchange();
    validateSemantics(name as ToolName, parsedInput, parsedOutput);
    return parsedOutput as ToolOutput<N>;
  } catch {
    return invalidExchange();
  }
}
