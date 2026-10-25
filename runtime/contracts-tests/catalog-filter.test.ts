import { beforeAll, describe, expect, it } from 'vitest';
import { text as safeText } from '../src/contracts/v4/common.ts';
import { coverage as coverageSchema, query as querySchema } from '../src/contracts/v4/operations.ts';
import type { CatalogQuery } from '../src/providers/types.ts';
import { normalizeObservation, type NativeCatalogItem, type NormalizedObservation, type ObservationContext } from '../src/providers/observation.ts';
import { filterObservations } from '../src/core/catalog-filter.ts';

const now = Date.parse('2026-10-25T00:00:00Z');
const context: ObservationContext = {
  providerId: 'fixture_source', merchantId: 'fixture_shop', currency: 'USD', now, ttlMs: 3_600_000,
  imagePolicy: { hosts: [], pathPrefixes: [], queryKeys: [] },
  destinationPolicy: { hosts: ['shop.example.test'], pathPrefixes: ['/item/'], queryKeys: [] },
};
const nativeBase: NativeCatalogItem = {
  nativeId: 'fixture-item-001', identity: { gtin: '036000291452' },
  title: 'TEST fixture pump', description: 'Compact TEST fixture device',
  attributes: { ports: 'USB Ethernet', connectivity: 'Ethernet supported' },
  price: 12, currency: 'USD', rating: 4, reviewCount: 10, sponsored: false,
  signals: { color: 'blue', rating_band: 4 },
  destination: 'https://shop.example.test/item/fixture-item-001',
};
let base: NormalizedObservation;

beforeAll(async () => {
  const normalized = await normalizeObservation(nativeBase, context);
  if (!normalized) throw new Error('TEST FIXTURE normalization failed');
  base = normalized;
});

function observation(patch: Partial<NormalizedObservation> = {}): NormalizedObservation {
  return {
    ...base,
    attributes: base.attributes.map(attribute => ({ ...attribute })),
    signals: base.signals.map(signal => ({ ...signal })),
    reviews: base.reviews.map(review => ({ ...review })),
    warnings: [...base.warnings],
    ...patch,
  };
}

function query(patch: Partial<CatalogQuery> = {}): CatalogQuery {
  const value: CatalogQuery = {
    query_id: 'query_filter_0001', query: 'TEST fixture query', country: 'US', currency: 'USD',
    merchant_filter: [], rating_comparison: 'gte', sort: 'relevance', exclude_sponsored: true,
    unknown_sponsorship: 'include_flagged', required_features: [], preferred_features: [],
    excluded_terms: [], constraints: [], pages: 1, max_results: 20, ...patch,
  };
  return querySchema.parse(value);
}

function coverageRow(rows: ReturnType<typeof filterObservations>['coverage'], criterion: string) {
  return rows.find(row => row.criterion === criterion);
}

describe('pure returned-evidence catalog filtering', () => {
  it('accepts zero values and treats missing numeric evidence as unknown and excluded', () => {
    const zero = observation({ price: 0, rating: 0, reviewCount: 0 });
    const missing = observation({ nativeId: 'fixture-item-002', price: null, rating: null, reviewCount: null });
    const result = filterObservations([zero, missing], query({ budget_min: 0, min_rating: 0, min_review_count: 0 }));
    expect(result.items.map(item => item.nativeId)).toEqual(['fixture-item-001']);
    expect(coverageRow(result.coverage, 'budget')).toMatchObject({ enforcement: 'local', unknown_count: 1, excluded_count: 1 });
    expect(coverageRow(result.coverage, 'rating')).toMatchObject({ unknown_count: 1, excluded_count: 1 });
    expect(coverageRow(result.coverage, 'review_count')).toMatchObject({ unknown_count: 1, excluded_count: 1 });
  });

  it('enforces inclusive lower and upper price bounds on returned currency values', () => {
    const lower = observation({ nativeId: 'fixture-price-zero', price: 0 });
    const upper = observation({ nativeId: 'fixture-price-upper', price: 10 });
    const over = observation({ nativeId: 'fixture-price-over', price: 10.01 });
    const missing = observation({ nativeId: 'fixture-price-missing', price: null });
    const result = filterObservations([lower, upper, over, missing], query({ budget_min: 0, budget_max: 10 }));
    expect(result.items.map(item => item.nativeId)).toEqual(['fixture-price-zero', 'fixture-price-upper']);
    expect(coverageRow(result.coverage, 'budget')).toMatchObject({ unknown_count: 1, excluded_count: 2 });
  });

  it('enforces strict rating comparison, finite numeric evidence, and matching currency', () => {
    const equal = observation({ nativeId: 'fixture-equal', rating: 4 });
    const greater = observation({ nativeId: 'fixture-greater', rating: 4.1 });
    const missing = observation({ nativeId: 'fixture-missing', rating: null });
    const wrongCurrency = observation({ nativeId: 'fixture-eur', currency: 'EUR', rating: 5 });
    const result = filterObservations([equal, greater, missing, wrongCurrency], query({ budget_min: 0, min_rating: 4, rating_comparison: 'gt' }));
    expect(result.items.map(item => item.nativeId)).toEqual(['fixture-greater']);
    expect(coverageRow(result.coverage, 'rating')).toMatchObject({ unknown_count: 2, excluded_count: 3 });
    expect(coverageRow(result.coverage, 'budget')?.note.toLowerCase()).toContain('usd');
  });

  it('handles known sponsored and unknown sponsorship policies separately', () => {
    const sponsored = observation({ nativeId: 'fixture-sponsored', sponsored: true, warnings: ['Sponsored listing'] });
    const unknown = observation({ nativeId: 'fixture-unknown-sponsored', sponsored: null, warnings: ['Sponsorship status unknown'] });
    const unsponsored = observation({ nativeId: 'fixture-unsponsored', sponsored: false, warnings: [] });
    const defaults = filterObservations([sponsored, unknown, unsponsored], query());
    expect(defaults.items.map(item => item.nativeId)).toEqual(['fixture-unknown-sponsored', 'fixture-unsponsored']);
    const includeKnown = filterObservations([sponsored, unknown, unsponsored], query({ exclude_sponsored: false }));
    expect(includeKnown.items.map(item => item.nativeId)).toEqual(['fixture-sponsored', 'fixture-unknown-sponsored', 'fixture-unsponsored']);
    const excludeUnknown = filterObservations([sponsored, unknown, unsponsored], query({ exclude_sponsored: false, unknown_sponsorship: 'exclude' }));
    expect(excludeUnknown.items.map(item => item.nativeId)).toEqual(['fixture-sponsored', 'fixture-unsponsored']);
    expect(coverageRow(defaults.coverage, 'sponsored')).toMatchObject({ enforcement: 'local', unknown_count: 1, excluded_count: 1 });
  });

  it('applies every generic constraint operator with strict types and literal case-insensitive contains', () => {
    const row = observation({ signals: [
      { key: 'scalar_text', value: 'Blue pump.* series' }, { key: 'rank', value: 4 },
      { key: 'constructor', value: 'own-value' }, { key: 'nullable', value: null },
    ] });
    const constraints = [
      { key: 'scalar_text', operator: 'eq', value: 'Blue pump.* series', required: true },
      { key: 'rank', operator: 'gte', value: 4, required: true },
      { key: 'rank', operator: 'gt', value: 3, required: true },
      { key: 'rank', operator: 'lte', value: 4, required: true },
      { key: 'rank', operator: 'lt', value: 5, required: true },
      { key: 'scalar_text', operator: 'contains', value: 'PUMP.*', required: true },
      { key: 'constructor', operator: 'eq', value: 'own-value', required: true },
    ] as const;
    const result = filterObservations([row], query({ constraints: [...constraints] }));
    expect(result.items.map(item => item.nativeId)).toEqual([row.nativeId]);
    expect(coverageSchema.array().max(30).safeParse(result.coverage).success).toBe(true);
  });

  it('treats missing, null, incompatible, and inherited-looking signals as unknown without coercion', () => {
    const hasConstructor = observation({ signals: [{ key: 'constructor', value: 'present' }] });
    const missingConstructor = observation({ nativeId: 'fixture-no-constructor', signals: [] });
    const nullSignal = observation({ nativeId: 'fixture-null', signals: [{ key: 'custom', value: null }] });
    const wrongType = observation({ nativeId: 'fixture-wrong-type', signals: [{ key: 'custom', value: '4' }] });
    const result = filterObservations([hasConstructor, missingConstructor, nullSignal, wrongType], query({ constraints: [
      { key: 'constructor', operator: 'eq', value: 'present', required: true },
      { key: 'custom', operator: 'eq', value: 4, required: true },
      { key: 'custom', operator: 'gte', value: 4, required: true },
    ] }));
    expect(result.items).toHaveLength(0);
    expect(coverageRow(result.coverage, 'constructor')).toMatchObject({ unknown_count: 3, excluded_count: 3 });
    expect(coverageRow(result.coverage, 'custom')).toMatchObject({ unknown_count: 4, excluded_count: 4 });
  });

  it('counts known required-constraint failures as exclusions, not unknowns', () => {
    const row = observation({ signals: [{ key: 'stock', value: 2 }] });
    const result = filterObservations([row], query({ constraints: [
      { key: 'stock', operator: 'gte', value: 5, required: true },
    ] }));
    expect(result.items).toHaveLength(0);
    expect(coverageRow(result.coverage, 'stock')).toMatchObject({ unknown_count: 0, excluded_count: 1 });
  });

  it('treats a non-string value for contains as unknown, not as coerced text', () => {
    const row = observation({ signals: [{ key: 'quantity', value: 4 }] });
    const result = filterObservations([row], query({ constraints: [
      { key: 'quantity', operator: 'contains', value: '4', required: true },
    ] }));
    expect(result.items).toHaveLength(0);
    expect(coverageRow(result.coverage, 'quantity')).toMatchObject({ unknown_count: 1, excluded_count: 1 });
  });

  it('retains optional constraint mismatches with bounded unverified warnings', () => {
    const row = observation({ signals: [{ key: 'condition', value: 'used' }] });
    const result = filterObservations([row], query({ constraints: [
      { key: 'condition', operator: 'contains', value: 'us', required: true },
      { key: 'condition', operator: 'eq', value: 'new', required: false },
    ] }));
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.warnings.some(warning => /unverified|condition/i.test(warning))).toBe(true);
    expect(coverageRow(result.coverage, 'condition')).toMatchObject({ enforcement: 'local', unknown_count: 1, excluded_count: 0 });
  });

  it('keeps dotted optional keys structured while all warnings remain safe public text', () => {
    const row = observation({ signals: [{ key: 'eligibility.snap', value: 'unknown' }] });
    const result = filterObservations([row], query({ constraints: [
      { key: 'eligibility.snap', operator: 'eq', value: 'eligible', required: false },
    ] }));
    expect(result.items).toHaveLength(1);
    expect(coverageRow(result.coverage, 'eligibility.snap')).toMatchObject({ criterion: 'eligibility.snap', excluded_count: 0 });
    expect(result.items[0]?.warnings.length).toBeGreaterThan(base.warnings.length);
    expect(result.items[0]?.warnings.every(warning => safeText(1000).safeParse(warning).success)).toBe(true);
  });

  it('deduplicates retained warnings and caps additions at 30', () => {
    const existing = Array.from({ length: 35 }, (_, index) => `TEST fixture warning ${index}`);
    const row = observation({ warnings: [...existing, existing[0]!] , signals: [] });
    const result = filterObservations([row], query({ constraints: [
      { key: 'condition', operator: 'eq', value: 'new', required: false },
    ] }));
    expect(result.items[0]?.warnings.length).toBeLessThanOrEqual(30);
    expect(new Set(result.items[0]?.warnings).size).toBe(result.items[0]?.warnings.length);
    expect(result.items[0]?.warnings[0]).toBe(existing[0]);
  });

  it('requires positive whole-term attribute evidence and rejects explicit negative or title-only claims', () => {
    const positive = observation({ nativeId: 'fixture-positive', title: 'Ethernet product', attributes: [{ name: 'Ports', value: 'USB Ethernet port' }] });
    const titleOnly = observation({ nativeId: 'fixture-title', title: 'Ethernet included', attributes: [] });
    const negative = observation({ nativeId: 'fixture-negative', attributes: [{ name: 'Ports', value: 'no Ethernet' }] });
    const unsupported = observation({ nativeId: 'fixture-unsupported', attributes: [{ name: 'Ethernet', value: 'not supported' }] });
    const result = filterObservations([positive, titleOnly, negative, unsupported], query({ required_features: ['Ethernet'] }));
    expect(result.items.map(item => item.nativeId)).toEqual(['fixture-positive']);
    expect(coverageRow(result.coverage, 'features')).toMatchObject({ unknown_count: 1, excluded_count: 3 });
  });

  it.each(['no Ethernet', 'not Ethernet', 'without Ethernet', 'unsupported Ethernet',
    'Ethernet: no', 'Ethernet: not supported', 'Ethernet: unsupported', 'Ethernet: absent'])
    ('treats explicit attribute negation as a failed strict requirement: %s', phrase => {
      const row = observation({ attributes: [{ name: 'Capabilities', value: phrase }] });
      expect(filterObservations([row], query({ required_features: ['Ethernet'] })).items).toHaveLength(0);
    });

  it('escapes feature and excluded terms literally while preserving ASCII whole-term boundaries', () => {
    const positive = observation({ nativeId: 'fixture-literal-positive', attributes: [{ name: 'Port', value: 'USB-C+ enabled' }] });
    const nearMatch = observation({ nativeId: 'fixture-literal-near', attributes: [{ name: 'Port', value: 'USB-C enabled' }] });
    const result = filterObservations([positive, nearMatch], query({ required_features: ['USB-C+'] }));
    expect(result.items.map(item => item.nativeId)).toEqual(['fixture-literal-positive']);

    const literalTerm = observation({ nativeId: 'fixture-literal-term', title: 'TEST fixture wireless+ edition' });
    const nearTerm = observation({ nativeId: 'fixture-near-term', title: 'TEST fixture wireless edition' });
    expect(filterObservations([literalTerm, nearTerm], query({ excluded_terms: ['wireless+'] })).items.map(item => item.nativeId))
      .toEqual(['fixture-near-term']);
  });

  it('matches excluded terms on title, description, and attributes as whole terms only', () => {
    const titleMatch = observation({ nativeId: 'fixture-title-match', title: 'TEST fixture wireless device' });
    const descriptionMatch = observation({ nativeId: 'fixture-description-match', description: 'contains wireless interface' });
    const attributeMatch = observation({ nativeId: 'fixture-attribute-match', attributes: [{ name: 'Connectivity', value: 'wireless' }] });
    const substring = observation({ nativeId: 'fixture-substring', title: 'TEST fixture wirelessness device' });
    const result = filterObservations([titleMatch, descriptionMatch, attributeMatch, substring], query({ excluded_terms: ['wireless'] }));
    expect(result.items.map(item => item.nativeId)).toEqual(['fixture-substring']);
    expect(coverageRow(result.coverage, 'excluded_terms')).toMatchObject({ unknown_count: 0, excluded_count: 3 });
  });

  it('orders relevance by positive preferences stably and leaves unmatched preferences visible', () => {
    const first = observation({ nativeId: 'fixture-first', attributes: [{ name: 'Ports', value: 'USB' }] });
    const second = observation({ nativeId: 'fixture-second', attributes: [{ name: 'Ports', value: 'USB Ethernet' }] });
    const third = observation({ nativeId: 'fixture-third', attributes: [{ name: 'Ports', value: 'USB' }] });
    const result = filterObservations([first, second, third], query({ preferred_features: ['Ethernet'] }));
    expect(result.items.map(item => item.nativeId)).toEqual(['fixture-second', 'fixture-first', 'fixture-third']);
    expect(result.items[1]?.warnings.length).toBeGreaterThan(base.warnings.length);
    expect(result.items[2]?.warnings.length).toBeGreaterThan(base.warnings.length);
  });

  it('keeps numeric sorting ahead of preferences, missing values last, and newest in input order', () => {
    const expensive = observation({ nativeId: 'fixture-expensive', retrievedAt: now - 300, price: 50, rating: 4.2,
      attributes: [{ name: 'Ports', value: 'Ethernet' }] });
    const cheap = observation({ nativeId: 'fixture-cheap', retrievedAt: now - 200, price: 0, rating: 4.9,
      attributes: [{ name: 'Ports', value: 'USB' }] });
    const missing = observation({ nativeId: 'fixture-missing-sort', retrievedAt: now - 100, price: null, rating: null,
      attributes: [{ name: 'Ports', value: 'Ethernet USB' }] });
    const rows = [expensive, cheap, missing];
    expect(filterObservations(rows, query({ sort: 'price_asc', preferred_features: ['Ethernet'] })).items.map(item => item.nativeId))
      .toEqual(['fixture-cheap', 'fixture-expensive', 'fixture-missing-sort']);
    expect(filterObservations(rows, query({ sort: 'price_desc' })).items.map(item => item.nativeId))
      .toEqual(['fixture-expensive', 'fixture-cheap', 'fixture-missing-sort']);
    expect(filterObservations(rows, query({ sort: 'rating_desc' })).items.map(item => item.nativeId))
      .toEqual(['fixture-cheap', 'fixture-expensive', 'fixture-missing-sort']);
    expect(filterObservations(rows, query({ sort: 'newest' })).items.map(item => item.nativeId))
      .toEqual(['fixture-expensive', 'fixture-cheap', 'fixture-missing-sort']);
  });

  it('counts overlapping exclusions against all rows and combines operations once per unique key', () => {
    const weak = observation({ nativeId: 'fixture-weak', price: null, rating: 2, reviewCount: null,
      sponsored: true, signals: [{ key: 'stock', value: 'none' }], title: 'TEST fixture wireless pump' });
    const valid = observation({ nativeId: 'fixture-valid', price: 1, rating: 5, reviewCount: 1,
      sponsored: false, signals: [{ key: 'stock', value: 5 }], title: 'TEST fixture wired pump' });
    const result = filterObservations([weak, valid], query({
      budget_min: 0, min_rating: 4, min_review_count: 1, required_features: ['Ethernet'],
      preferred_features: ['USB'], excluded_terms: ['wireless'],
      constraints: [
        { key: 'stock', operator: 'gte', value: 1, required: true },
        { key: 'stock', operator: 'lte', value: 10, required: true },
      ],
    }));
    expect(result.items.map(item => item.nativeId)).toEqual(['fixture-valid']);
    expect(coverageSchema.array().max(30).safeParse(result.coverage).success).toBe(true);
    expect(result.coverage.filter(row => row.criterion === 'stock')).toHaveLength(1);
    expect(coverageRow(result.coverage, 'stock')).toMatchObject({ unknown_count: 1, excluded_count: 1 });
    expect(coverageRow(result.coverage, 'budget')).toMatchObject({ unknown_count: 1, excluded_count: 1 });
    expect(coverageRow(result.coverage, 'rating')).toMatchObject({ excluded_count: 1 });
    expect(coverageRow(result.coverage, 'review_count')).toMatchObject({ unknown_count: 1, excluded_count: 1 });
    expect(coverageRow(result.coverage, 'sponsored')).toMatchObject({ unknown_count: 0, excluded_count: 1 });
  });

  it('stays within the combined 26-row local coverage maximum', () => {
    const constraints = Array.from({ length: 20 }, (_, index) => ({
      key: `signal_${index}`, operator: 'eq' as const, value: true, required: false,
    }));
    const result = filterObservations([observation()], query({
      budget_min: 0, min_rating: 1, min_review_count: 0, required_features: ['Ethernet'],
      preferred_features: ['USB'], excluded_terms: ['wireless'], constraints,
    }));
    expect(result.coverage).toHaveLength(26);
    expect(coverageSchema.array().max(30).safeParse(result.coverage).success).toBe(true);
  });

  it('does not impose result limits, mutate input, or invent private identity and destination fields', () => {
    const rows = [observation(), observation({ nativeId: 'fixture-second' }), observation({ nativeId: 'fixture-third' })];
    const before = JSON.stringify(rows);
    const result = filterObservations(rows, query({ max_results: 1 }));
    expect(result.items).toHaveLength(3);
    expect(JSON.stringify(rows)).toBe(before);
    expect(result.items.map(item => [item.sourceId, item.nativeId, item.destination])).toEqual(
      rows.map(item => [item.sourceId, item.nativeId, item.destination]));
    expect(JSON.stringify(result.coverage)).not.toContain('shop.example.test');
    for (const row of result.coverage) expect(coverageSchema.safeParse(row).success).toBe(true);
  });

  it('rejects more than 800 observations without partial results', () => {
    const tooMany = Array.from({ length: 801 }, () => observation());
    expect(() => filterObservations(tooMany, query())).toThrow();
  });
});
