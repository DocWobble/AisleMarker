import { describe, expect, it } from 'vitest';
import { CONTRACT_VERSION } from '../src/contracts/v4/common.ts';
import { contracts, stateOutput, type ToolName } from '../src/contracts/v4/operations.ts';
import { validateExchange } from '../src/contracts/v4/exchange.ts';
import { examples } from '../src/contracts/v4/examples.ts';

const toolNames = Object.keys(contracts) as ToolName[];

describe('provider-neutral v4 deterministic examples', () => {
  it('clearly labels all examples as synthetic fixtures without production/provider claims', () => {
    expect(examples.notice).toMatch(/TEST FIXTURES/i);
    expect(examples.notice).toMatch(/synthetic/i);
    expect(examples.notice).toMatch(/no actual provider calls/i);
    expect(examples.notice).toMatch(/no usable merchant links/i);
    expect(examples.notice).toMatch(/no host acceptance/i);
  });

  it('includes exactly one valid success and one valid request-error pair per operation', () => {
    const successes = examples.calls.filter(call => (call.output as { status?: string }).status === 'success');
    const errors = examples.calls.filter(call => (call.output as { status?: string }).status === 'error' &&
      !('results' in (call.output as object)));
    expect(successes.map(call => call.tool).sort()).toEqual([...toolNames].sort());
    expect(errors.map(call => call.tool).sort()).toEqual([...toolNames].sort());
    for (const call of examples.calls) {
      expect(contracts[call.tool].input.safeParse(call.input).success).toBe(true);
      expect(contracts[call.tool].output.safeParse(call.output).success).toBe(true);
      expect(call.input).toMatchObject({ contract_version: CONTRACT_VERSION });
      expect(call.output).toMatchObject({ contract_version: CONTRACT_VERSION, data_mode: 'fixture' });
    }
  });

  it('satisfies the accepted exchange validator for every success and error pair', () => {
    const failures: string[] = [];
    for (const call of examples.calls) {
      try {
        validateExchange(call.tool, call.input, call.output);
      } catch (error) {
        failures.push(`${call.tool}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    expect(failures).toEqual([]);
  });

  it('shows an all-query failure with ordered zero-source outcomes and no fabricated source', () => {
    const call = examples.calls.find(item => item.tool === 'search_products' &&
      (item.output as { status?: string }).status === 'error' && 'results' in (item.output as object))!;
    const output = call.output as { search_batch_id: unknown; products: unknown[]; expires_at: unknown;
      results: Array<{ status: string; pages_completed: number; sources: unknown[]; error: unknown }> };
    expect(call.input).toMatchObject({ max_upstream_calls: 0 });
    expect(output.search_batch_id).toBeNull();
    expect(output.products).toEqual([]);
    expect(output.expires_at).toBeNull();
    expect(output.results).toHaveLength(1);
    expect(output.results[0]).toMatchObject({ status: 'error', pages_completed: 0, sources: [] });
    expect(output.results[0].error).not.toBeNull();
  });

  it('retains a valid page-one product when one source fails page two', () => {
    const call = examples.calls.find(item => item.tool === 'search_products' &&
      (item.output as { status?: string }).status === 'partial')!;
    const output = call.output as { status: string; results: Array<{ status: string; pages_requested: number;
      pages_completed: number; product_refs: string[]; sources: Array<{ status: string; pages_completed: number; error: unknown }> }>;
      products: Array<{ product_ref: string }> };
    expect(output.status).toBe('partial');
    expect(output.results[0]).toMatchObject({ status: 'partial', pages_requested: 2, pages_completed: 1 });
    expect(output.results[0].sources).toHaveLength(1);
    expect(output.results[0].sources[0]).toMatchObject({ status: 'partial', pages_completed: 1 });
    expect(output.results[0].sources[0].error).not.toBeNull();
    expect(output.products.map(product => product.product_ref)).toEqual(output.results[0].product_refs);
    expect(output.products.length).toBeGreaterThan(0);
  });

  it('shows strict query matches as a subset of broad matches and round-trips saved criteria', () => {
    const search = examples.calls.find(call => call.tool === 'search_products' &&
      (call.output as { status?: string }).status === 'success')!;
    const input = search.input as { queries: Array<{ query_id: string; query: string }> };
    const output = search.output as { results: Array<{ query_id: string; product_refs: string[];
      matches: Array<{ product_ref: string; offer_refs: string[] }> }> };
    const [strict, broad] = output.results;
    expect(input.queries.map(query => query.query_id)).toEqual(output.results.map(result => result.query_id));
    expect(strict.product_refs).toEqual(['product_fixture_0001']);
    expect(broad.product_refs).toEqual(['product_fixture_0001', 'product_fixture_0002']);
    expect(strict.product_refs.every(ref => broad.product_refs.includes(ref))).toBe(true);
    expect(strict.matches[0].offer_refs).toEqual(['offer_fixture_fixture-sku-001']);
    expect(broad.matches.map(match => match.product_ref)).toEqual(broad.product_refs);
    expect(strict.matches[0].offer_refs.every(ref => broad.matches.some(match => match.offer_refs.includes(ref)))).toBe(true);

    const state = examples.calls.find(call => call.tool === 'get_list_state' &&
      (call.output as { status?: string }).status === 'success')!.output as Record<string, any>;
    const batch = state.search_batches[0];
    expect(batch.query_matches.map((entry: any) => entry.query)).toEqual(input.queries);
    expect(batch.query_matches.map((entry: any) => entry.matches)).toEqual(output.results.map(result => result.matches));
    expect(batch.query_matches.every((entry: any) => entry.evidence_current === true)).toBe(true);
    expect(stateOutput.safeParse(state).success).toBe(true);

    // This copy represents original dated history whose facts no longer match current records.
    const historical = { ...state, search_batches: state.search_batches.map((item: any) => ({ ...item,
      query_matches: item.query_matches.map((entry: any) => ({ ...entry, evidence_current: false })) })) };
    expect(stateOutput.safeParse(historical).success).toBe(true);
    expect(historical.search_batches[0].expires_at).toBe(batch.expires_at);
    expect(historical.search_batches[0].query_matches.every((entry: any) => entry.evidence_current === false)).toBe(true);
  });

  it('keeps edit and publication selections in the exact shopper order', () => {
    const edit = examples.calls.find(call => call.tool === 'edit_list' &&
      (call.output as { status?: string }).status === 'success')!;
    const publish = examples.calls.find(call => call.tool === 'publish_list' &&
      (call.output as { status?: string }).status === 'success')!;
    const expected = ['product_fixture_0002', 'product_fixture_0001'];
    expect((edit.input as { product_refs: string[] }).product_refs).toEqual(expected);
    expect((edit.output as { workspace: { draft_product_refs: string[] } }).workspace.draft_product_refs).toEqual(expected);
    expect((publish.input as { selection: { product_refs: string[] } }).selection.product_refs).toEqual(expected);
    expect((publish.input as { expected_draft_version: number }).expected_draft_version).toBe(2);
    expect((publish.output as { workspace: { draft_version: number } }).workspace.draft_version).toBe(3);
    expect((publish.output as { publication: { preview: Array<{ product_ref: string }> } }).publication.preview
      .map(item => item.product_ref)).toEqual(expected);
  });

  it('marks and rejects at least one invalid input for every operation', () => {
    expect(examples.invalid_inputs.length).toBeGreaterThanOrEqual(5);
    for (const invalid of examples.invalid_inputs) {
      expect(invalid.reason.length).toBeGreaterThan(0);
      expect(contracts[invalid.tool].input.safeParse(invalid.input).success).toBe(false);
    }
    expect(new Set(examples.invalid_inputs.map(invalid => invalid.tool))).toEqual(new Set(toolNames));
  });

  it('uses fixture provenance and contains no credentials or retailer destinations', () => {
    const serialized = JSON.stringify(examples);
    expect(serialized).not.toMatch(/api[_-]?key|access[_-]?token|bearer\s|merchant_url|purchase_url|destination_url/i);
    expect(serialized).not.toMatch(/amazon|serpapi|asin/i);
    const products: Array<Record<string, any>> = [];
    for (const call of examples.calls) {
      const output = call.output as Record<string, any>;
      products.push(...(Array.isArray(output.products) ? output.products : []));
      for (const query of output.results ?? []) products.push(...(query.products ?? []));
    }
    expect(products.length).toBeGreaterThan(0);
    for (const product of products) {
      expect(product.offers.every((offer: any) => offer.source.source_id === 'fixture_catalog')).toBe(true);
      expect(product.freshness.every((item: any) => item.source_id === 'fixture_catalog')).toBe(true);
      expect(product.offers.every((offer: any) => offer.available === true && offer.sponsored === false)).toBe(true);
      expect(product.offers.every((offer: any) => offer.currency === 'USD' && offer.price === 120)).toBe(true);
    }
  });
});
