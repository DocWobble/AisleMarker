import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { CONTRACT_VERSION, offer, product } from '../src/contracts/v4/common.ts';
import { queryMatch, queryOutcome, stateOutput } from '../src/contracts/v4/operations.ts';

const retrieved = '2026-01-01T00:00:00Z';
const noon = '2026-01-01T12:00:00Z';
const expires = '2026-01-02T00:00:00Z';
const facts = {
  title: 'TEST listing title', description: null, attributes: [], rating: 4.5,
  review_count: 12, reviews: [], thumbnail: null,
};
const source = { source_id: 'provider_one', retrieved_at: retrieved, expires_at: expires };
const productValue = {
  product_ref: 'product_test_001',
  identity: { canonical_id: 'test.item-1', manufacturer: null, model: null, variant: null, gtin: null, basis: 'provider_scoped' },
  title: 'TEST consolidated title', description: null, attributes: [], rating: 4.8, review_count: 40,
  reviews: [], thumbnail: null, signals: [],
  offers: [
    { offer_ref: 'offer_test_0001', merchant_id: 'market_one', native_id: 'listing 1', price: 10,
      currency: 'USD', available: true, sponsored: false, signals: [], source, facts: { ...facts, rating: 3.5 } },
    { offer_ref: 'offer_test_0002', merchant_id: 'market_two', native_id: 'listing 2', price: 12,
      currency: 'USD', available: true, sponsored: false, signals: [], source: { ...source, expires_at: noon },
      facts: { ...facts, title: 'TEST second merchant listing', rating: 4.9 } },
  ],
  retrieved_at: retrieved, expires_at: noon,
  freshness: [
    { field: 'identity', source_id: 'provider_one', retrieved_at: retrieved, expires_at: expires },
    { field: 'title', source_id: 'provider_one', retrieved_at: retrieved, expires_at: expires },
    { field: 'rating', source_id: 'provider_one', retrieved_at: retrieved, expires_at: expires },
    { field: 'reviews', source_id: 'provider_one', retrieved_at: retrieved, expires_at: expires },
  ],
  match_reasons: [], unverified_requirements: [],
};

const fault = { code: 'provider_unavailable', message: 'TEST provider unavailable', retry: 'never' };
const sourceError = { source_id: 'provider_one', merchant_ids: [], exhausted: false, coverage: [],
  status: 'error', pages_completed: 0, error: fault };
const sourceSuccess = { source_id: 'provider_one', merchant_ids: ['market_one'], exhausted: false,
  coverage: [], status: 'success', pages_completed: 1, error: null };
const outcome = {
  query_id: 'query_test_0001', product_refs: ['product_test_001'], pages_requested: 1,
  pages_completed: 1, sources: [sourceSuccess], error: null, status: 'success',
  matches: [{ product_ref: 'product_test_001', offer_refs: ['offer_test_0001'] }],
};

describe('v4 offer-level evidence and query matching', () => {
  it('keeps merchant listing facts and conflicting offer ratings attached to each offer', () => {
    const parsed = product.safeParse(productValue);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.offers.map(offer => offer.facts.rating)).toEqual([3.5, 4.9]);
      expect(parsed.data.expires_at).toBe(noon);
    }
  });

  it('requires bounded safe listing facts and limits product lifetime by every offer thumbnail', () => {
    expect(product.safeParse({ ...productValue, offers: productValue.offers.map(offer => ({ ...offer,
      facts: { ...offer.facts, title: 'https://bad.example/item' } })) }).success).toBe(false);
    expect(product.safeParse({ ...productValue, offers: productValue.offers.map(offer => ({ ...offer,
      facts: { ...offer.facts, attributes: Array(101).fill({ name: 'TEST name', value: 'TEST value' }) } })) }).success).toBe(false);
    const thumbnail = { url: 'https://images.example.test/item.png', alt: 'TEST image', expires_at: noon };
    const withEarlyImage = { ...productValue, expires_at: expires,
      offers: productValue.offers.map((offer, index) => ({ ...offer, source,
        facts: { ...offer.facts, thumbnail: index === 1 ? thumbnail : null } })) };
    expect(product.safeParse(withEarlyImage).success).toBe(false);
    expect(product.safeParse({ ...withEarlyImage, expires_at: noon }).success).toBe(true);
    expect(product.safeParse({ ...withEarlyImage, expires_at: noon, offers: withEarlyImage.offers.map((offer, index) => ({
      ...offer, facts: { ...offer.facts, thumbnail: index === 1 ? { ...thumbnail, expires_at: retrieved } : null },
    })) }).success).toBe(false);
    expect(product.safeParse({ ...productValue, offers: productValue.offers.map(offer => ({ ...offer,
      facts: { ...offer.facts, description: null, attributes: [], rating: null, review_count: null, reviews: [], thumbnail: null },
    })) }).success).toBe(true);
    expect(product.safeParse({ ...productValue, offers: productValue.offers.map(offer => ({ ...offer,
      facts: { ...offer.facts, rating: 5.1 } })) }).success).toBe(false);
    expect(product.safeParse({ ...productValue, offers: productValue.offers.map(offer => ({ ...offer,
      facts: { ...offer.facts, description: 'bad.example/item' } })) }).success).toBe(false);
    expect(product.safeParse({ ...productValue, offers: productValue.offers.map(offer => ({ ...offer,
      facts: { ...offer.facts, secret: 'TEST hidden payload' } })) }).success).toBe(false);
    expect(offer.safeParse({ ...productValue.offers[0], facts: { ...facts,
      thumbnail: { url: 'https://images.example.test/item.png', alt: 'TEST image', expires_at: retrieved } } }).success).toBe(false);
  });

  it('requires query matches to map exactly and in order to product_refs with unique offer refs', () => {
    expect(queryOutcome.safeParse(outcome).success).toBe(true);
    const emptySuccess = { ...outcome, product_refs: [], matches: [] };
    expect(queryOutcome.safeParse(emptySuccess).success).toBe(true);
    expect(queryOutcome.safeParse({ ...outcome, matches: [] }).success).toBe(false);
    expect(queryOutcome.safeParse({ ...outcome, matches: [{ ...outcome.matches[0], product_ref: 'product_test_002' }] }).success).toBe(false);
    expect(queryOutcome.safeParse({ ...outcome, matches: [outcome.matches[0], outcome.matches[0]] }).success).toBe(false);
    const secondMatch = { product_ref: 'product_test_002', offer_refs: ['offer_test_0002'] };
    expect(queryOutcome.safeParse({ ...outcome, product_refs: ['product_test_001', 'product_test_002'],
      matches: [...outcome.matches, secondMatch] }).success).toBe(true);
    expect(queryOutcome.safeParse({ ...outcome, product_refs: ['product_test_001', 'product_test_002'],
      matches: [secondMatch, ...outcome.matches] }).success).toBe(false);
    expect(queryOutcome.safeParse({ ...outcome, matches: [{ ...outcome.matches[0], offer_refs: ['offer_test_0001', 'offer_test_0001'] }] }).success).toBe(false);
    expect(queryOutcome.safeParse({ ...outcome, status: 'error', product_refs: [], pages_completed: 0,
      sources: [sourceError], error: fault, matches: [] }).success).toBe(true);
  });

  it('retains full saved query criteria and dated query matches in state, including stale evidence', () => {
    const state = {
      contract_version: CONTRACT_VERSION, request_id: 'request_test_0001', data_mode: 'fixture',
      accounting: { reserved_calls: 0, dispatched_calls: 0, confirmed_consumed_calls: 0,
        possibly_consumed_calls: 0, confirmed_free_calls: 0, cache_hits: 0, coalesced_calls: 0,
        quota_remaining: { workspace_remaining: 5, global_remaining: 50, resets_at: expires } },
      status: 'success', workspace: { workspace_id: 'workspace_test_01', created_at: retrieved,
        expires_at: expires, draft_version: 0, draft_product_refs: [], label: null,
        latest_search_batch_id: null, active_list_id: null, replacement_warning: null },
      products: [], next_cursor: null, publications: [],
      search_batches: [{ search_batch_id: 'batch_test_00001', query_labels: ['TEST item'],
        product_refs: ['product_test_001'], expires_at: expires,
        query_matches: [{ query: { query_id: 'query_test_0001', query: 'TEST strict request', country: 'US',
          currency: 'USD', merchant_filter: ['market_one'], rating_comparison: 'gte', sort: 'relevance',
          exclude_sponsored: true, unknown_sponsorship: 'include_flagged', required_features: [],
          preferred_features: [], excluded_terms: [], constraints: [], pages: 1, max_results: 20 },
          matches: outcome.matches, evidence_current: false }] }],
    };
    expect(stateOutput.safeParse(state).success).toBe(true);
    expect(queryMatch.safeParse({ product_ref: 'product_test_001', offer_refs: ['offer_test_0001'] }).success).toBe(true);
    expect(queryMatch.safeParse({ product_ref: 'product_test_001', offer_refs: [] }).success).toBe(false);
    expect(stateOutput.safeParse({ ...state, search_batches: state.search_batches.map(batch => ({ ...batch,
      query_matches: [{ ...batch.query_matches[0], matches: [...batch.query_matches[0].matches,
        batch.query_matches[0].matches[0]] }] })) }).success).toBe(false);
    expect(stateOutput.safeParse({ ...state, search_batches: state.search_batches.map(batch => ({ ...batch,
      query_matches: [batch.query_matches[0], batch.query_matches[0]] })) }).success).toBe(false);
    expect(stateOutput.safeParse({ ...state, search_batches: state.search_batches.map(batch => ({ ...batch,
      query_matches: [{ ...batch.query_matches[0], matches: [batch.query_matches[0].matches[0],
        batch.query_matches[0].matches[0]] }] })) }).success).toBe(false);
  });

  it('exports required strict listing facts and matches in JSON Schema with runtime semantic rules', () => {
    const productSchema = z.toJSONSchema(product) as any;
    const offerSchema = productSchema.properties.offers.items;
    const factsSchema = offerSchema.properties.facts;
    expect(offerSchema.required).toContain('facts');
    expect(factsSchema.additionalProperties).toBe(false);
    expect(factsSchema.required).toEqual(expect.arrayContaining([
      'title', 'description', 'attributes', 'rating', 'review_count', 'reviews', 'thumbnail',
    ]));
    expect(offerSchema['x-aislemarker-runtime-rules']).toContain('v4.offer.thumbnail-after-source-retrieval');
    expect(productSchema['x-aislemarker-runtime-rules']).toContain('v4.product.offer-thumbnail-expiry-containment');
    const outcomeSchema = z.toJSONSchema(queryOutcome) as any;
    expect(outcomeSchema.oneOf.every((branch: any) => branch.required.includes('matches'))).toBe(true);
    expect(outcomeSchema.oneOf.every((branch: any) => branch.properties.matches.maxItems === 100)).toBe(true);
    expect(outcomeSchema.oneOf.every((branch: any) => branch.properties.matches.items.additionalProperties === false)).toBe(true);
    expect(outcomeSchema.allOf).toEqual(expect.arrayContaining([
      expect.objectContaining({
        if: expect.objectContaining({ properties: expect.objectContaining({
          product_refs: expect.objectContaining({ maxItems: 0 }),
        }) }),
        then: expect.objectContaining({ properties: expect.objectContaining({
          matches: expect.objectContaining({ maxItems: 0 }),
        }) }),
      }),
      expect.objectContaining({
        if: expect.objectContaining({ properties: expect.objectContaining({
          matches: expect.objectContaining({ maxItems: 0 }),
        }) }),
        then: expect.objectContaining({ properties: expect.objectContaining({
          product_refs: expect.objectContaining({ maxItems: 0 }),
        }) }),
      }),
      expect.objectContaining({
        if: expect.objectContaining({ properties: expect.objectContaining({
          status: expect.objectContaining({ const: 'error' }),
        }) }),
        then: expect.objectContaining({ properties: expect.objectContaining({
          matches: expect.objectContaining({ maxItems: 0 }),
        }) }),
      }),
    ]));
    expect(outcomeSchema['x-aislemarker-runtime-rules']).toContain('v4.query-outcome.matches-equal-ordered-product-refs');
    const stateSchema = z.toJSONSchema(stateOutput) as any;
    expect(JSON.stringify(stateSchema)).toContain('query_matches');
    expect(JSON.stringify(stateSchema)).toContain('v4.state.unique-query-ids-and-match-product-refs');
  });
});
