import { contracts, detailInput, detailOutput, searchInput, searchOutput, type ToolName } from './operations.ts';
import { modelResult, parseInput } from './tools.ts';

/** Pure wire-level consistency checks. Persistence/authorization stay in the future handlers. */
export function validateExchange<N extends ToolName>(name: N, input: unknown, output: unknown) {
  const request = parseInput(name, input);
  const response = modelResult(name, output);
  const data = response.structuredContent;
  if ('max_upstream_calls' in request && data.accounting.reserved_calls > request.max_upstream_calls) {
    throw new Error('Provider reservations exceed the explicit ceiling');
  }
  if (data.status === 'error') return response;
  if (name === 'search_products') {
    const req = searchInput.parse(input);
    const out = searchOutput.parse(output);
    if (out.status === 'error') return response;
    if (out.results.length !== req.queries.length || out.results.some((v, i) => v.query_id !== req.queries[i].query_id)) {
      throw new Error('A batch needs one ordered outcome per query');
    }
    const returned = out.products.map(v => v.product_ref);
    const referenced = new Set(out.results.flatMap(v => v.status === 'error' ? [] : v.product_refs));
    const identities = out.products.map(v => `${v.marketplace}:${v.asin}`);
    if (new Set(returned).size !== returned.length || new Set(identities).size !== identities.length ||
      returned.length !== referenced.size || returned.some(v => !referenced.has(v))) {
      throw new Error('Batch products must exactly match deduplicated query references');
    }
    for (const [i, outcome] of out.results.entries()) {
      if (outcome.status === 'error') continue;
      if (new Set(outcome.product_refs).size !== outcome.product_refs.length ||
        outcome.product_refs.length > req.queries[i].max_results ||
        outcome.pages_requested !== req.queries[i].pages || outcome.pages_completed > outcome.pages_requested) {
        throw new Error('Query membership or page coverage is inconsistent');
      }
    }
    if ((out.status === 'partial') !== out.results.some(v => v.status !== 'success')) {
      throw new Error('Batch status does not match its outcomes');
    }
  }
  if (name === 'get_product_details') {
    const req = detailInput.parse(input);
    const out = detailOutput.parse(output);
    if (out.status === 'error') return response;
    if (out.results.length !== req.product_refs.length || out.results.some((v, i) =>
      v.product_ref !== req.product_refs[i] || (v.status === 'success' && v.product.product_ref !== v.product_ref))) {
      throw new Error('Details need one matching outcome per requested product');
    }
    if ((out.status === 'partial') !== out.results.some(v => v.status === 'error')) {
      throw new Error('Detail status does not match its outcomes');
    }
  }
  if (name === 'publish_list') {
    const out = contracts.publish_list.output.parse(output);
    if (out.status !== 'error' && Date.parse(out.publication.expires_at) > Date.parse(out.workspace.expires_at)) {
      throw new Error('Publication outlives its workspace');
    }
  }
  return response;
}
