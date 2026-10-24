import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import * as legacy from '../src/contracts/common.ts';
import {
  CONTRACT_VERSION, accounting, baseInput, country, currency, errorResult, fault, freshness,
  count, errorCode, id, identity, interval, key, localAccounting, mutationInput, offer, privateResultMeta, product,
  publication, requestMeta, result, resultBase, retry, scalar, signal, source, text, thumbnail,
  timestamp, version, workspace,
} from '../src/contracts/v4/common.ts';

const retrieved = '2026-01-01T00:00:00Z';
const expires = '2026-01-02T00:00:00Z';
const productRef = 'product_test_001';
const offerRef = 'offer_test_0001';
const identityValue = {
  canonical_id: 'pump.model-1', manufacturer: null, model: null, variant: null,
  gtin: null, basis: 'provider_scoped',
};
const sourceValue = { source_id: 'provider_eu', retrieved_at: retrieved, expires_at: expires };
const offerValue = {
  offer_ref: offerRef, merchant_id: 'market_eu', native_id: 'listing 42', price: 12.5,
  currency: 'EUR', available: true, sponsored: false, signals: [], source: sourceValue,
};
const productValue = {
  product_ref: productRef, identity: identityValue, title: 'TEST neutral product', description: null,
  attributes: [], rating: null, review_count: null, reviews: [], thumbnail: null, signals: [],
  offers: [offerValue], retrieved_at: retrieved, expires_at: expires,
  freshness: [
    { field: 'identity', source_id: 'provider_eu', retrieved_at: retrieved, expires_at: expires },
    { field: 'title', source_id: 'provider_eu', retrieved_at: retrieved, expires_at: expires },
  ],
  match_reasons: [], unverified_requirements: [],
};
const thumbnailValue = {
  url: 'https://images.example.test/items/42.png', alt: 'TEST image', expires_at: expires,
};
const publicationValue = {
  list_id: 'list_test_0001', revision: 1, results_url: 'https://aislemarker.xyz/amzn/list_test_0001',
  label: 'TEST neutral list', item_count: 1, published_at: retrieved,
  source_expires_at: expires, expires_at: expires, replaced_existing: false,
  affiliate_status: 'configured',
  preview: [{ product_ref: productRef, title: productValue.title, thumbnail: thumbnailValue }],
  preview_truncated: false,
};

describe('provider-neutral v4 common contract', () => {
  it('exports v4 version and reuses only the neutral legacy primitives', () => {
    expect(CONTRACT_VERSION).toBe('4.0.0');
    expect(version.safeParse('4.0.0').success).toBe(true);
    expect(version.safeParse('3.0.0').success).toBe(false);
    for (const name of [
      'id', 'timestamp', 'count', 'accounting', 'localAccounting', 'errorCode', 'retry',
      'requestMeta', 'privateResultMeta',
    ] as const) {
      const current = { id, timestamp, count, accounting, localAccounting,
        errorCode, retry, requestMeta, privateResultMeta }[name];
      expect(current).toBe(legacy[name]);
    }
    expect(text(3).safeParse('OK').success).toBe(true);
    expect(text(3).safeParse('four').success).toBe(false);
    expect(z.strictObject(baseInput).safeParse({ contract_version: '3.0.0' }).success).toBe(false);
    expect(z.strictObject(baseInput).safeParse({ contract_version: '4.0.0' }).success).toBe(true);
    expect(z.strictObject(baseInput).safeParse({ contract_version: '4.0.0', workspace_id: productRef }).success).toBe(true);
    expect(z.strictObject(baseInput).safeParse({ contract_version: '4.0.0', extra: true }).success).toBe(false);
    expect(z.strictObject(mutationInput).safeParse({ contract_version: '4.0.0', client_request_id: productRef }).success).toBe(true);
    expect(z.strictObject(mutationInput).safeParse({ contract_version: '4.0.0' }).success).toBe(false);
  });

  it('accepts extensible provider and merchant keys and a non-USD offer without an ASIN', () => {
    expect(key.safeParse('provider.new:revision-2').success).toBe(true);
    expect(key.safeParse('Uppercase').success).toBe(false);
    expect(key.safeParse(`a${'x'.repeat(79)}`).success).toBe(true);
    expect(key.safeParse(`a${'x'.repeat(80)}`).success).toBe(false);
    expect(currency.safeParse('EUR').success).toBe(true);
    expect(currency.safeParse('eu').success).toBe(false);
    expect(country.safeParse('DE').success).toBe(true);
    expect(country.safeParse('DEU').success).toBe(false);
    expect(scalar.safeParse({ value: 'no objects' }).success).toBe(false);
    expect(scalar.safeParse(Number.POSITIVE_INFINITY).success).toBe(false);
    expect(scalar.safeParse('x'.repeat(200)).success).toBe(true);
    expect(scalar.safeParse('x'.repeat(201)).success).toBe(false);
    expect(scalar.safeParse('https://merchant.example/').success).toBe(false);
    expect(offer.parse(offerValue)).toMatchObject({ merchant_id: 'market_eu', native_id: 'listing 42', currency: 'EUR' });
    expect(product.parse(productValue)).not.toHaveProperty('asin');
  });

  it('rejects destination fields and unknown product, offer, and identity keys', () => {
    expect(offer.safeParse({ ...offerValue, purchase_url: 'https://merchant.example/buy' }).success).toBe(false);
    expect(product.safeParse({ ...productValue, destination_url: 'https://merchant.example/buy' }).success).toBe(false);
    expect(product.safeParse({ ...productValue, unknown_field: true }).success).toBe(false);
    expect(identity.safeParse({ ...identityValue, raw_provider_id: 'x' }).success).toBe(false);
    expect(source.safeParse({ ...sourceValue, unknown: true }).success).toBe(false);
    expect(freshness.safeParse({ field: 'identity', source_id: 'provider_eu', retrieved_at: retrieved,
      expires_at: expires, unknown: true }).success).toBe(false);
    expect(thumbnail.safeParse({ ...thumbnailValue, unknown: true }).success).toBe(false);
    expect(publication.safeParse({ ...publicationValue, unknown: true }).success).toBe(false);
  });

  it('rejects a bare retailer domain path in product title text', () => {
    expect(product.safeParse({ ...productValue, title: 'homedepot.com/p/123456' }).success).toBe(false);
  });

  it('rejects a bare retailer domain query in provider signal text', () => {
    const value = { ...productValue, signals: [{ key: 'merchant.note', value: 'shop.example.org?item=123' }],
      freshness: [...productValue.freshness, { field: 'signals', source_id: 'provider_eu', retrieved_at: retrieved, expires_at: expires }] };
    expect(product.safeParse(value).success).toBe(false);
  });

  it('rejects a bare retailer domain query in native merchant listing IDs', () => {
    expect(offer.safeParse({ ...offerValue, native_id: 'shop.example.org?item=123' }).success).toBe(false);
  });

  it('rejects a bare retailer domain path in a fault message', () => {
    expect(fault.safeParse({ code: 'internal_error', message: 'homedepot.com/p/123456', retry: 'never' }).success).toBe(false);
  });

  it('rejects a bare retailer domain query in a workspace label', () => {
    expect(workspace.safeParse({ workspace_id: productRef, created_at: retrieved, expires_at: expires,
      draft_version: 0, draft_product_refs: [], label: 'shop.example.org?item=123',
      latest_search_batch_id: null, active_list_id: null,
      replacement_warning: 'Each explicit publication creates a new immutable URL.' }).success).toBe(false);
  });

  it('preserves legacy fault and workspace shape while replacing only unsafe text fields', () => {
    expect(fault.safeParse({ code: 'internal_error', message: 'TEST safe message', retry: 'never' }).success).toBe(true);
    expect(fault.safeParse({ code: 'unknown_error', message: 'TEST message', retry: 'never' }).success).toBe(false);
    expect(workspace.safeParse({ workspace_id: productRef, created_at: retrieved, expires_at: expires,
      draft_version: 0, draft_product_refs: [], label: 'TEST label',
      latest_search_batch_id: null, active_list_id: null,
      replacement_warning: 'Each explicit publication creates a new immutable URL.' }).success).toBe(true);
    expect(workspace.safeParse({ workspace_id: productRef, created_at: retrieved, expires_at: '2026-01-03T00:00:00Z',
      draft_version: 0, draft_product_refs: [], label: null,
      latest_search_batch_id: null, active_list_id: null,
      replacement_warning: 'Each explicit publication creates a new immutable URL.' }).success).toBe(false);
  });

  it('validates identity bases and exact freshness for identity and displayed facts', () => {
    expect(identity.safeParse({ ...identityValue, basis: 'gtin' }).success).toBe(false);
    expect(identity.safeParse({ ...identityValue, basis: 'gtin', gtin: '12345678901234' }).success).toBe(true);
    expect(identity.safeParse({ ...identityValue, basis: 'gtin', gtin: '1234567890123' }).success).toBe(false);
    expect(identity.safeParse({ ...identityValue, basis: 'manufacturer_model_variant', manufacturer: 'TEST maker' }).success).toBe(false);
    expect(identity.safeParse({ ...identityValue, basis: 'manufacturer_model_variant', manufacturer: 'TEST maker', model: 'MODEL 1', variant: 'BLUE' }).success).toBe(true);
    expect(product.safeParse({ ...productValue, freshness: productValue.freshness.filter(f => f.field !== 'identity') }).success).toBe(false);
    expect(product.safeParse({ ...productValue, freshness: productValue.freshness.filter(f => f.field !== 'title') }).success).toBe(false);
    expect(product.safeParse({ ...productValue, description: 'TEST description', freshness: productValue.freshness }).success).toBe(false);
    expect(product.safeParse({ ...productValue, attributes: [{ name: 'color', value: 'blue' }], freshness: productValue.freshness }).success).toBe(false);
    expect(product.safeParse({ ...productValue, rating: 4, freshness: productValue.freshness }).success).toBe(false);
    expect(product.safeParse({ ...productValue, reviews: [{ text: 'TEST review', rating: null, verified_purchase: null }], freshness: productValue.freshness }).success).toBe(false);
    expect(product.safeParse({ ...productValue, thumbnail: thumbnailValue, freshness: productValue.freshness }).success).toBe(false);
    expect(product.safeParse({ ...productValue, signals: [{ key: 'new.flag', value: true }], freshness: productValue.freshness }).success).toBe(false);
  });

  it('rejects product deadlines that outlive any source, freshness fact, or thumbnail', () => {
    const early = '2026-01-01T12:00:00Z';
    expect(product.safeParse({ ...productValue, offers: [{ ...offerValue, source: { ...sourceValue, expires_at: early } }] }).success).toBe(false);
    expect(product.safeParse({ ...productValue, freshness: productValue.freshness.map(f => f.field === 'title' ? { ...f, expires_at: early } : f) }).success).toBe(false);
    expect(product.safeParse({ ...productValue, thumbnail: { ...thumbnailValue, expires_at: early }, freshness: [...productValue.freshness, { field: 'images', source_id: 'provider_eu', retrieved_at: retrieved, expires_at: early }] }).success).toBe(false);
    expect(product.safeParse({ ...productValue, retrieved_at: '2026-01-01T01:00:00Z' }).success).toBe(false);
  });

  it('rejects duplicate signals, offer references, and merchant listing identities', () => {
    const duplicateSignal = [{ key: 'new.flag', value: true }, { key: 'new.flag', value: false }];
    expect(signal.safeParse(duplicateSignal[0]).success).toBe(true);
    expect(product.safeParse({ ...productValue, signals: duplicateSignal }).success).toBe(false);
    expect(offer.safeParse({ ...offerValue, signals: duplicateSignal }).success).toBe(false);
    expect(product.safeParse({ ...productValue, offers: [offerValue, { ...offerValue, native_id: 'other' }] }).success).toBe(false);
    expect(product.safeParse({ ...productValue, offers: [offerValue, { ...offerValue, offer_ref: 'offer_test_0002' }] }).success).toBe(false);
  });

  it('enforces offer, product, and observation collection bounds', () => {
    const makeSignal = (n: number) => ({ key: `flag.${n}`, value: n });
    const signals = Array.from({ length: 30 }, (_, n) => makeSignal(n));
    const facts = ['identity', 'title', 'description', 'attributes', 'rating', 'reviews', 'images', 'signals']
      .map(field => ({ field, source_id: 'provider_eu', retrieved_at: retrieved, expires_at: expires }));
    const offers = Array.from({ length: 16 }, (_, n) => ({
      ...offerValue, offer_ref: `offer_test_${String(n).padStart(4, '0')}`, native_id: `listing ${n}`,
    }));
    const fullProduct = {
      ...productValue, title: 'T'.repeat(500), description: 'D'.repeat(12000),
      attributes: Array.from({ length: 100 }, (_, n) => ({ name: `n${n}`, value: `v${n}` })),
      rating: 5, review_count: 0,
      reviews: Array.from({ length: 10 }, () => ({ text: 'R'.repeat(6000), rating: 5, verified_purchase: true })),
      thumbnail: thumbnailValue, signals, offers, freshness: facts,
      match_reasons: Array.from({ length: 20 }, () => 'TEST'),
      unverified_requirements: Array.from({ length: 30 }, () => 'TEST'),
    };
    expect(product.safeParse(fullProduct).success).toBe(true);
    expect(offer.safeParse({ ...offerValue, price: 0, signals }).success).toBe(true);
    expect(offer.safeParse({ ...offerValue, price: -0.01 }).success).toBe(false);
    expect(offer.safeParse({ ...offerValue, currency: 'EURO' }).success).toBe(false);
    expect(offer.safeParse({ ...offerValue, native_id: 'N'.repeat(160) }).success).toBe(true);
    expect(offer.safeParse({ ...offerValue, native_id: 'N'.repeat(161) }).success).toBe(false);
    expect(offer.safeParse({ ...offerValue, price: Number.POSITIVE_INFINITY }).success).toBe(false);
    expect(offer.safeParse({ ...offerValue, available: 'yes' }).success).toBe(false);
    expect(offer.safeParse({ ...offerValue, signals: [...signals, makeSignal(30)] }).success).toBe(false);
    expect(product.safeParse({ ...fullProduct, title: 'T'.repeat(501) }).success).toBe(false);
    expect(product.safeParse({ ...fullProduct, description: 'D'.repeat(12001) }).success).toBe(false);
    expect(product.safeParse({ ...fullProduct, attributes: [...fullProduct.attributes, { name: 'extra', value: 'extra' }] }).success).toBe(false);
    expect(product.safeParse({ ...fullProduct, attributes: [{ name: 'N'.repeat(121), value: 'v' }] }).success).toBe(false);
    expect(product.safeParse({ ...fullProduct, attributes: [{ name: 'n', value: 'V'.repeat(2001) }] }).success).toBe(false);
    expect(product.safeParse({ ...fullProduct, rating: 5.01 }).success).toBe(false);
    expect(product.safeParse({ ...fullProduct, review_count: -1 }).success).toBe(false);
    expect(product.safeParse({ ...fullProduct, reviews: [...fullProduct.reviews, fullProduct.reviews[0]] }).success).toBe(false);
    expect(product.safeParse({ ...fullProduct, reviews: [{ ...fullProduct.reviews[0], text: 'R'.repeat(6001) }] }).success).toBe(false);
    expect(product.safeParse({ ...fullProduct, signals: [...signals, makeSignal(30)] }).success).toBe(false);
    expect(product.safeParse({ ...fullProduct, offers: [...offers, { ...offerValue, offer_ref: 'offer_test_9999', native_id: 'listing 99' }] }).success).toBe(false);
    expect(product.safeParse({ ...fullProduct, freshness: Array.from({ length: 65 }, (_, n) => ({
      ...facts[0], source_id: `provider_${n}`,
    })) }).success).toBe(false);
    expect(product.safeParse({ ...fullProduct, match_reasons: [...fullProduct.match_reasons, 'extra'] }).success).toBe(false);
    expect(product.safeParse({ ...fullProduct, unverified_requirements: [...fullProduct.unverified_requirements, 'extra'] }).success).toBe(false);
    expect(product.safeParse({ ...productValue, offers: [] }).success).toBe(false);
    expect(product.safeParse({ ...productValue, freshness: [] }).success).toBe(false);
  });

  it('rejects invalid timestamps, intervals, and unsafe thumbnail URLs', () => {
    expect(interval.safeParse({ retrieved_at: retrieved, expires_at: expires }).success).toBe(true);
    expect(interval.safeParse({ retrieved_at: '2026-01-01', expires_at: expires }).success).toBe(false);
    expect(interval.safeParse({ retrieved_at: expires, expires_at: retrieved }).success).toBe(false);
    expect(interval.safeParse({ retrieved_at: retrieved, expires_at: '2026-01-03T00:00:00Z' }).success).toBe(false);
    expect(source.safeParse({ ...sourceValue, expires_at: 'invalid' }).success).toBe(false);
    expect(thumbnail.safeParse({ ...thumbnailValue, url: 'http://images.example.test/a.png' }).success).toBe(false);
    expect(thumbnail.safeParse({ ...thumbnailValue, url: 'https://user:pass@images.example.test/a.png' }).success).toBe(false);
    expect(thumbnail.safeParse({ ...thumbnailValue, url: 'https://images.example.test:443/a.png' }).success).toBe(false);
    expect(thumbnail.safeParse({ ...thumbnailValue, url: 'https://images.example.test/a.png#fragment' }).success).toBe(false);
    expect(thumbnail.safeParse({ ...thumbnailValue, url: `https://images.example.test/${'a'.repeat(2048)}` }).success).toBe(false);
    expect(thumbnail.safeParse({ ...thumbnailValue, alt: 'A'.repeat(500) }).success).toBe(true);
    expect(thumbnail.safeParse({ ...thumbnailValue, alt: 'A'.repeat(501) }).success).toBe(false);
  });

  it('keeps publication host, affiliate status, preview, and expiry rules', () => {
    expect(publication.parse(publicationValue).results_url).toBe(publicationValue.results_url);
    expect(publication.safeParse({ ...publicationValue, results_url: 'https://aislemarker.xyz/list/list_test_0001', affiliate_status: 'partial' }).success).toBe(true);
    expect(publication.safeParse({ ...publicationValue, results_url: 'https://foreign.example/list_test_0001' }).success).toBe(false);
    expect(publication.safeParse({ ...publicationValue, results_url: `https://aislemarker.xyz/list/${'x'.repeat(11)}` }).success).toBe(false);
    expect(publication.safeParse({ ...publicationValue, results_url: `https://aislemarker.xyz/list/${'x'.repeat(81)}` }).success).toBe(false);
    expect(publication.safeParse({ ...publicationValue, expires_at: '2026-01-03T00:00:00Z' }).success).toBe(false);
    expect(publication.safeParse({ ...publicationValue, purchase_url: 'https://merchant.example/buy' }).success).toBe(false);
    expect(publication.safeParse({ ...publicationValue, item_count: 2, preview_truncated: false }).success).toBe(false);
    expect(publication.safeParse({ ...publicationValue, preview: Array(13).fill(publicationValue.preview[0]), item_count: 13, preview_truncated: true }).success).toBe(false);
  });

  it('builds strict v4 result schemas and JSON Schema for every public schema', () => {
    expect(errorResult.safeParse({ contract_version: '3.0.0' }).success).toBe(false);
    const localLedger = {
      reserved_calls: 0, dispatched_calls: 0, confirmed_consumed_calls: 0, possibly_consumed_calls: 0,
      confirmed_free_calls: 0, cache_hits: 0, coalesced_calls: 0,
      quota_remaining: { workspace_remaining: 0, global_remaining: 0, resets_at: expires },
    };
    const productResult = result({ product });
    expect(productResult.safeParse({ contract_version: '3.0.0' }).success).toBe(false);
    expect(productResult.safeParse({ contract_version: '4.0.0', request_id: 'request_test_001', data_mode: 'fixture',
      accounting: localLedger, status: 'success', product: productValue }).success).toBe(true);
    expect(productResult.safeParse({ contract_version: '4.0.0', request_id: 'request_test_001', data_mode: 'fixture',
      accounting: localLedger, status: 'success', product: productValue, extra: true }).success).toBe(false);
    expect(productResult.safeParse({ contract_version: '4.0.0', request_id: 'request_test_001', data_mode: 'fixture',
      accounting: localLedger, status: 'error', error: { code: 'internal_error', message: 'TEST failure', retry: 'never' } }).success).toBe(true);
    expect(productResult.safeParse({ contract_version: '4.0.0', request_id: 'request_test_001', data_mode: 'fixture',
      accounting: { ...localLedger, reserved_calls: 1 }, status: 'success', product: productValue }).success).toBe(false);
    const schemas = [version, key, currency, country, scalar, interval, identity, signal, source,
      thumbnail, offer, freshness, product, workspace, publication, errorResult,
      z.strictObject(baseInput), z.strictObject(mutationInput), z.strictObject(resultBase), productResult];
    for (const schema of schemas) expect(z.toJSONSchema(schema)).toBeTruthy();
  });
});
