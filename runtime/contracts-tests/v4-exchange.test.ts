import { describe, expect, it } from 'vitest';
import { EXCHANGE_RULES, validateExchange } from '../src/contracts/v4/exchange.ts';

const id = (n: number) => `reference_${String(n).padStart(4, '0')}`;
const now = '2026-01-01T00:00:00.000Z';
const later = '2026-01-01T01:00:00.000Z';
const accounting = (reserved = 0, dispatched = 0) => ({ reserved_calls: reserved, dispatched_calls: dispatched,
  confirmed_consumed_calls: dispatched, possibly_consumed_calls: 0, confirmed_free_calls: 0,
  cache_hits: 0, coalesced_calls: 0, quota_remaining: { workspace_remaining: 10, global_remaining: 10, resets_at: later } });
const workspace = (draftRefs: string[] = [], draftVersion = 0) => ({ workspace_id: id(1), created_at: now,
  expires_at: later, draft_version: draftVersion, draft_product_refs: draftRefs, label: null,
  latest_search_batch_id: null, active_list_id: null, replacement_warning: null });
const meta = { contract_version: '4.0.0', request_id: id(2), data_mode: 'fixture' as const };
const mutation = { contract_version: '4.0.0', workspace_id: id(1), client_request_id: id(3) };
const query = { query_id: id(4), query: 'coffee', pages: 1, max_results: 2 };
const successfulOutcome = (queryId = id(4), refs: string[] = [], pagesRequested = 1) => ({
  query_id: queryId, product_refs: refs, matches: refs.map(ref => ({product_ref:ref,offer_refs:[`offer_${ref}`]})), pages_requested: pagesRequested, pages_completed: 1,
  sources: [{ source_id: 'shop', merchant_ids: [], exhausted: false, coverage: [], status: 'success', pages_completed: 1, error: null }],
  error: null, status: 'success',
});
const errorOutcome = (queryId = id(4)) => ({ query_id: queryId, product_refs: [], matches: [], pages_requested: 1, pages_completed: 0,
  sources: [], error: { code: 'provider_unavailable', message: 'Unavailable', retry: 'never' }, status: 'error' });
const partialOutcome = (queryId = id(4), refs: string[] = []) => ({ query_id: queryId, product_refs: refs, matches: refs.map(ref => ({product_ref:ref,offer_refs:[`offer_${ref}`]})),
  pages_requested: 1, pages_completed: 1,
  sources: [{ source_id: 'shop', merchant_ids: [], exhausted: false, coverage: [], status: 'partial', pages_completed: 1,
    error: { code: 'provider_unavailable', message: 'Unavailable', retry: 'never' } }],
  error: { code: 'provider_unavailable', message: 'Unavailable', retry: 'never' }, status: 'partial' });
const product = (ref = id(5), canonicalId = 'shop:coffee') => ({
  product_ref: ref, identity: { basis: 'provider_scoped', canonical_id: canonicalId, gtin: null, manufacturer: null, model: null, variant: null },
  title: null, description: null, attributes: [], rating: null, review_count: null, reviews: [], thumbnail: null,
  signals: [], offers: [{ offer_ref: `offer_${ref}`, merchant_id: 'shop', native_id: 'coffee-1', price: 5, currency: 'USD',
    available: true, sponsored: false, signals: [], facts: {title:null,description:null,attributes:[],rating:null as number|null,review_count:null,reviews:[],thumbnail:null}, source: { source_id: 'shop', retrieved_at: now, expires_at: later } }],
  retrieved_at: now, expires_at: later, freshness: [{ field: 'identity', source_id: 'shop', retrieved_at: now, expires_at: later }],
  match_reasons: [], unverified_requirements: [],
});
const searchOutput = (overrides: Record<string, unknown> = {}) => ({ ...meta, accounting: accounting(1, 1), status: 'success',
  workspace: workspace(), search_batch_id: id(7), results: [successfulOutcome()], products: [], expires_at: null, ...overrides });
const errorOutput = (reserved = 0, dispatched = 0) => ({ ...meta, accounting: accounting(reserved, dispatched), status: 'error',
  error: { code: 'provider_unavailable', message: 'Unavailable', retry: 'never' } });

describe('v4 pure exchange consistency', () => {
  it('exports stable semantic rule mappings', () => {
    expect(EXCHANGE_RULES).toMatchObject({
      'v4.exchange.call-ceiling': expect.any(String),
      'v4.exchange.search-correlation': expect.any(String),
      'v4.exchange.search-membership': expect.any(String),
      'v4.exchange.search-offer-matches': expect.any(String),
      'v4.exchange.search-status': expect.any(String),
      'v4.exchange.edit-selection': expect.any(String),
      'v4.exchange.publication': expect.any(String),
      'v4.exchange.state-page': expect.any(String),
      'v4.exchange.state-match-scope': expect.any(String),
    });
  });

  it('parses defaults and permits schema-valid open workspace success', () => {
    const input = { contract_version: '4.0.0', client_request_id: id(3), action: 'create' };
    const output = { ...meta, accounting: accounting(), status: 'success', workspace: workspace(), access_delivery: 'private_meta' };
    expect(validateExchange('open_workspace', input, output)).toMatchObject({ status: 'success' });
    expect(validateExchange('get_list_state', { contract_version: '4.0.0' }, {
      ...meta, accounting: accounting(), status: 'success', workspace: workspace(), products: [], next_cursor: null,
      search_batches: [], publications: [],
    })).toMatchObject({ status: 'success' });
  });

  it('checks structured search correlation, membership and batch status truth', () => {
    const input = { ...mutation, expected_draft_version: 0, queries: [query], max_upstream_calls: 1 };
    expect(validateExchange('search_products', input, searchOutput())).toMatchObject({ status: 'success' });
    expect(() => validateExchange('search_products', input, searchOutput({ results: [successfulOutcome(id(8))] })))
      .toThrowError(new Error('invalid_exchange'));
    expect(() => validateExchange('search_products', input, searchOutput({ results: [successfulOutcome(id(4), [], 2)] })))
      .toThrowError(new Error('invalid_exchange'));
    expect(() => validateExchange('search_products', input, searchOutput({ status: 'partial' }))).toThrowError('invalid_exchange');
    expect(() => validateExchange('search_products', input, searchOutput({ products: [product()], expires_at: later })))
      .toThrowError('invalid_exchange');
    expect(validateExchange('search_products', input, errorOutput())).toMatchObject({ status: 'error' });

    const twoQueries = { ...input, queries: [query, { ...query, query_id: id(8), query: 'tea' }] };
    const twoResults = [successfulOutcome(id(4), [id(5)]), successfulOutcome(id(8), [id(8)])];
    const twoProducts = [product(id(5), 'shop:coffee'), product(id(8), 'shop:tea')];
    expect(validateExchange('search_products', twoQueries, searchOutput({ results: twoResults, products: twoProducts,
      expires_at: later }))).toMatchObject({ status: 'success' });
    expect(() => validateExchange('search_products', twoQueries, searchOutput({ results: [...twoResults].reverse(), products: twoProducts,
      expires_at: later }))).toThrowError('invalid_exchange');
    expect(() => validateExchange('search_products', twoQueries, searchOutput({ results: [twoResults[0]], products: [twoProducts[0], twoProducts[1]],
      expires_at: later }))).toThrowError('invalid_exchange');
    expect(() => validateExchange('search_products', input, searchOutput({ results: [successfulOutcome(id(4), [id(5)])],
      products: [], expires_at: null }))).toThrowError('invalid_exchange');
    expect(() => validateExchange('search_products', input, searchOutput({ results: [successfulOutcome()],
      products: [product(id(5))], expires_at: later }))).toThrowError('invalid_exchange');
    expect(() => validateExchange('search_products', twoQueries, searchOutput({ results: twoResults,
      products: [product(id(5), 'same:coffee'), product(id(8), 'same:coffee')], expires_at: later })))
      .toThrowError('invalid_exchange');
    expect(() => validateExchange('search_products', input, searchOutput({ results: [successfulOutcome(id(4), [id(5)])],
      products: [product(id(5)), product(id(5))], expires_at: later }))).toThrowError('invalid_exchange');
    expect(validateExchange('search_products', input, searchOutput({ results: [partialOutcome()], status: 'partial' })))
      .toMatchObject({ status: 'partial' });
    expect(() => validateExchange('search_products', input, searchOutput({ results: [partialOutcome()], status: 'success' })))
      .toThrowError('invalid_exchange');
    expect(validateExchange('search_products', input, { ...searchOutput({ results: [errorOutcome()], status: 'error',
      search_batch_id: null }), products: [], expires_at: null })).toMatchObject({ status: 'error' });
    expect(() => validateExchange('search_products', input, { ...searchOutput({ results: [errorOutcome()], status: 'partial',
      search_batch_id: id(7) }), products: [], expires_at: null })).toThrowError('invalid_exchange');
  });

  it('keeps strict and broad matched offer subsets exact within the shared product pool', () => {
    const shared = product();
    const extra = {...shared.offers[0]!,offer_ref:id(40),merchant_id:'other_shop',native_id:'other-coffee',
      facts:{...shared.offers[0]!.facts,rating:2}};
    shared.offers[0]!.facts.rating=5;
    shared.offers.push(extra);
    const strict=successfulOutcome(id(4),[id(5)]);
    const broad={...successfulOutcome(id(8),[id(5)]),matches:[{product_ref:id(5),offer_refs:[`offer_${id(5)}`,id(40)]}]};
    const input={...mutation,expected_draft_version:0,queries:[{...query,min_rating:4},{...query,query_id:id(8)}],max_upstream_calls:1};
    const output=searchOutput({results:[strict,broad],products:[shared],expires_at:later});
    expect(validateExchange('search_products',input,output)).toMatchObject({status:'success'});
    const unknown={...strict,matches:[{product_ref:id(5),offer_refs:[id(99)]}]};
    expect(()=>validateExchange('search_products',input,{...output,results:[unknown,broad]})).toThrowError('invalid_exchange');
    expect(()=>validateExchange('search_products',input,{...output,results:[strict,{...broad,matches:strict.matches}]})).toThrowError('invalid_exchange');
    const other=product(id(9),'shop:other');
    const otherQuery={...query,query_id:id(8)};
    const foreign={...strict,matches:[{product_ref:id(5),offer_refs:[other.offers[0]!.offer_ref]}]};
    expect(()=>validateExchange('search_products',{...input,queries:[query,otherQuery]},searchOutput({
      results:[foreign,successfulOutcome(id(8),[id(9)])],products:[product(),other],expires_at:later,
    }))).toThrowError('invalid_exchange');

    const unqualified=product();
    unqualified.offers.push({...unqualified.offers[0]!,offer_ref:id(41),native_id:'another-coffee'});
    expect(()=>validateExchange('search_products',{...mutation,expected_draft_version:0,queries:[query],max_upstream_calls:1},
      searchOutput({results:[successfulOutcome(id(4),[id(5)])],products:[unqualified],expires_at:later})))
      .toThrowError('invalid_exchange');

    const duplicateAcrossProducts=product(id(9),'shop:other');
    duplicateAcrossProducts.offers.push({...product().offers[0]!,merchant_id:'other_shop',native_id:'coffee-copy'});
    expect(()=>validateExchange('search_products',{...input,queries:[query,otherQuery]},searchOutput({
      results:[successfulOutcome(id(4),[id(5)]),successfulOutcome(id(8),[id(9)])],
      products:[product(),duplicateAcrossProducts],expires_at:later,
    }))).toThrowError('invalid_exchange');
  });

  it('enforces explicit call ceilings on successes and errors', () => {
    const input = { ...mutation, expected_draft_version: 0, queries: [query], max_upstream_calls: 0 };
    expect(() => validateExchange('search_products', input, searchOutput())).toThrowError('invalid_exchange');
    expect(() => validateExchange('search_products', input, errorOutput(1, 1))).toThrowError('invalid_exchange');
  });

  it('checks edit order, clear and exact version increment', () => {
    const refs = [id(5), id(6)];
    const input = { ...mutation, expected_draft_version: 4, product_refs: refs };
    const output = { ...meta, accounting: accounting(), status: 'success', workspace: workspace(refs, 5) };
    expect(validateExchange('edit_list', input, output)).toMatchObject({ status: 'success' });
    expect(() => validateExchange('edit_list', input, { ...output, workspace: workspace([...refs].reverse(), 5) }))
      .toThrowError('invalid_exchange');
    expect(() => validateExchange('edit_list', input, { ...output, workspace: workspace(refs, 4) })).toThrowError('invalid_exchange');
    expect(validateExchange('edit_list', { ...mutation, expected_draft_version: 4, product_refs: [] },
      { ...output, workspace: workspace([], 5) })).toMatchObject({ status: 'success' });
  });

  it('checks publication snapshot facts while leaving batch selection to persistence evidence', () => {
    const input = { ...mutation, expected_draft_version: 4, selection: { kind: 'products', product_refs: [id(5), id(6)] } };
    const pub = { list_id: id(9), revision: 1, results_url: 'https://aislemarker.xyz/list/abcdefghijkm', label: 'List',
      item_count: 2, published_at: now, source_expires_at: later, expires_at: '2026-01-01T00:30:00.000Z',
      replaced_existing: false, affiliate_status: 'unmonetized', preview: [
        { product_ref: id(5), title: 'Coffee', thumbnail: null },
      ], preview_truncated: true };
    const output = { ...meta, accounting: accounting(), status: 'success', workspace: workspace([id(5), id(6)], 5), publication: pub };
    expect(validateExchange('publish_list', input, output)).toMatchObject({ status: 'success' });
    expect(() => validateExchange('publish_list', input, { ...output, publication: { ...pub, revision: 2 } }))
      .toThrowError('invalid_exchange');
    expect(() => validateExchange('publish_list', input, { ...output, publication: { ...pub, replaced_existing: true } }))
      .toThrowError('invalid_exchange');
    expect(() => validateExchange('publish_list', input, { ...output, publication: { ...pub, item_count: 1,
      preview: [{ product_ref: id(6), title: 'Tea', thumbnail: null }], preview_truncated: false } })).toThrowError('invalid_exchange');
    expect(() => validateExchange('publish_list', input, { ...output, publication: { ...pub,
      expires_at: '2026-01-01T00:45:00.000Z', preview: [{ product_ref: id(5), title: 'Coffee',
        thumbnail: { url: 'https://images.example.test/a', alt: 'Cup', expires_at: '2026-01-01T00:40:00.000Z' } }] } }))
      .toThrowError('invalid_exchange');
    expect(() => validateExchange('publish_list', input, { ...output, workspace: workspace([id(5), id(6)], 4) }))
      .toThrowError('invalid_exchange');

    const batchInput = { ...mutation, expected_draft_version: 4, selection: { kind: 'batches', search_batch_ids: [id(20)] } };
    expect(validateExchange('publish_list', batchInput, output)).toMatchObject({ status: 'success' });
  });

  it('enforces state page sizes without requiring complete draft membership on a page', () => {
    const input = { contract_version: '4.0.0', workspace_id: id(1), page_size: 1 };
    const base = { ...meta, accounting: accounting(), status: 'success', workspace: workspace([id(5), id(6)]),
      products: [], next_cursor: id(30), search_batches: [], publications: [] };
    expect(validateExchange('get_list_state', input, base)).toMatchObject({ status: 'success' });
    expect(() => validateExchange('get_list_state', input, { ...base, products: [product(id(5)), product(id(8))] }))
      .toThrowError('invalid_exchange');
  });

  it('checks current saved-match offer scope only when the product appears on this state page', () => {
    const input={contract_version:'4.0.0',page_size:10};
    const batch={search_batch_id:id(20),query_labels:['coffee'],product_refs:[id(5)],expires_at:later,
      query_matches:[{query,matches:[{product_ref:id(5),offer_refs:[id(99)]}],evidence_current:true}]};
    const output={...meta,accounting:accounting(),status:'success',workspace:workspace(),products:[product()],
      next_cursor:null,search_batches:[batch],publications:[]};
    expect(()=>validateExchange('get_list_state',input,output)).toThrowError('invalid_exchange');
    expect(validateExchange('get_list_state',input,{...output,search_batches:[{...batch,
      query_matches:[{...batch.query_matches[0]!,evidence_current:false}]}]})).toMatchObject({status:'success'});
    expect(validateExchange('get_list_state',input,{...output,products:[]})).toMatchObject({status:'success'});

    const foreignPageProduct=product(id(9),'shop:tea');
    const foreignCurrentBatch={...batch,query_matches:[{query,matches:[{product_ref:id(5),offer_refs:[foreignPageProduct.offers[0]!.offer_ref]}],evidence_current:true}]};
    expect(()=>validateExchange('get_list_state',input,{...output,products:[product(),foreignPageProduct],
      search_batches:[foreignCurrentBatch]})).toThrowError('invalid_exchange');

    const duplicatePageProduct=product(id(9),'shop:tea');
    duplicatePageProduct.offers[0]!.offer_ref=product().offers[0]!.offer_ref;
    expect(()=>validateExchange('get_list_state',input,{...output,products:[product(),duplicatePageProduct],
      search_batches:[]})).toThrowError('invalid_exchange');
  });

  it('rejects unknown names and malformed objects with one closed error', () => {
    expect(() => validateExchange('unknown' as never, {}, {})).toThrowError(new Error('invalid_exchange'));
    expect(() => validateExchange('edit_list', {}, {})).toThrowError(new Error('invalid_exchange'));
  });
});
