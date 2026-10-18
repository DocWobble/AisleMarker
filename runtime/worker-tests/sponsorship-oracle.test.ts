// TEST FIXTURES ONLY: synthetic provider payloads; outbound network is disabled by Miniflare.
import { env } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, expect, it } from 'vitest';
import { CatalogCore } from '../src/core/service';
import { CoreStore } from '../src/core/store';
import { id } from '../src/core/model';
import { ToolAdapter } from '../src/worker/tools';

const db = Reflect.get(env, 'DB') as D1Database;
beforeAll(async () => applyD1Migrations(db, Reflect.get(env, 'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1]));
beforeEach(async () => {
  const tables = await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'runtime_%'").all<{name: string}>();
  await db.batch(tables.results.map(table => db.prepare(`DELETE FROM ${table.name}`)));
});

const meta = {'openai/session': 'TEST_FIXTURE_SPONSORSHIP_ORACLE'};
const asin = (n: number) => `B${String(n).padStart(9, '0')}`;
const record = (n: number, patch: Record<string, unknown> = {}) => ({
  asin: asin(n), title: `TEST FIXTURE ordinary product ${n}`, extracted_price: n,
  ...patch,
});
const request = (options: Record<string, unknown> = {}) => ({
  contract_version: '3.0.0', client_request_id: id(), expected_draft_version: 0,
  max_upstream_calls: 1,
  queries: [{query_id: id(), query: 'TEST FIXTURE sponsorship oracle', delivery_zip: '90042', ...options}],
});

const direct = (n: number) => `https://www.amazon.com/dp/${asin(n)}`;
const sponsoredRedirect = (n: number) => `https://www.amazon.com/sspa/click?ie=UTF8&url=%2Ffixture%2Fdp%2F${asin(n)}%2Fref%3Dsr_1_1_sspa`;

// Both orders of contradictory duplicate evidence must retain the conservative
// known-sponsored classification; a duplicate may not launder an ad into organic.
const fixtures = [
  record(1, {sponsored: true}),
  record(2, {title: 'TEST FIXTURE Sponsored-style title, organic evidence', sponsored: false, link: direct(2)}),
  record(3, {sponsored: null}),
  record(4),
  record(5, {sponsored: 'true'}),
  record(6, {sponsored: 'false'}),
  record(7, {sponsored: 0}),
  record(8, {sponsored: false, link: direct(8)}),
  record(9, {sponsored: true, link: sponsoredRedirect(9), link_clean: direct(9)}),
  record(10, {sponsored: false, link: sponsoredRedirect(10), link_clean: direct(10)}),
  record(11, {sponsored: null, link: sponsoredRedirect(11), link_clean: direct(11)}),
];
const duplicateFixtures = [
  record(12, {title: 'TEST FIXTURE first false row', sponsored: false}), record(12, {title: 'TEST FIXTURE later true row', sponsored: true}),
  record(13, {sponsored: true}), record(13, {sponsored: false}),
  record(14, {sponsored: true}), record(14, {sponsored: null}),
  record(15, {sponsored: null}), record(15, {sponsored: true}),
  record(16, {sponsored: false}), record(16, {sponsored: null}),
  record(17, {sponsored: null}), record(17, {sponsored: false}),
  record(18, {sponsored: null}), record(18),
  record(19), record(19, {sponsored: null}),
];

function harness(records = fixtures) {
  const urls: URL[] = [];
  const create = () => {
    const core = new CatalogCore(new CoreStore(db), {
      apiKey: 'TEST_FIXTURE_SPONSORSHIP_KEY', associatesTag: 'aislemarker-20', liveRequests: true, ttlMs: 3_600_000,
    }, Date.now, async url => {
      const parsed = new URL(url);
      urls.push(parsed);
      return Response.json({organic_results: records});
    });
    // Explicitly trusted synthetic context; this does not prove the deployed host-auth boundary.
    return new ToolAdapter(core, 'TEST_FIXTURE_SPONSORSHIP_SIGNING_SECRET_32', 'local', true);
  };
  return {create, urls};
}

const asins = (result: any) => result.structuredContent.products.map((product: any) => product.asin).sort();
const product = (result: any, n: number) => result.structuredContent.products.find((item: any) => item.asin === asin(n));

it('excludes only known sponsored products by default and preserves unknown evidence', async () => {
  const h = harness();
  const out = await h.create().call('search_products', request(), meta) as any;

  expect(out.structuredContent.status).toBe('success');
  expect(asins(out)).toEqual([asin(2), asin(3), asin(4), asin(8)]);
  expect(out.structuredContent.results[0]).toMatchObject({status: 'success', pages_requested: 1, pages_completed: 1});
  expect(out.structuredContent.results[0].coverage.find((entry: any) => entry.criterion === 'sponsored'))
    .toMatchObject({unknown_count: 2, excluded_count: 2});
  expect(product(out, 2)).toMatchObject({sponsored: false, unverified_requirements: []});
  expect(product(out, 2).title).toContain('Sponsored-style title');
  expect(product(out, 3)).toMatchObject({sponsored: null, unverified_requirements: ['Sponsorship status unverified']});
  expect(product(out, 4)).toMatchObject({sponsored: null, unverified_requirements: ['Sponsorship status unverified']});
  expect(product(out, 8)).toMatchObject({sponsored: false, unverified_requirements: []});
  expect(out.structuredContent.products).toHaveLength(4);
  expect(h.urls).toHaveLength(1);
});

it('unknown_sponsorship=exclude removes null and missing signals only', async () => {
  const h = harness();
  const out = await h.create().call('search_products', request({unknown_sponsorship: 'exclude'}), meta) as any;

  expect(out.structuredContent.status).toBe('success');
  expect(asins(out)).toEqual([asin(2), asin(8)]);
  expect(out.structuredContent.results[0].coverage.find((entry: any) => entry.criterion === 'sponsored'))
    .toMatchObject({unknown_count: 2, excluded_count: 4});
  expect(h.urls).toHaveLength(1);
});

it('exclude_sponsored=false includes all valid normalized products without inferring status', async () => {
  const h = harness();
  const out = await h.create().call('search_products', request({exclude_sponsored: false}), meta) as any;

  expect(out.structuredContent.status).toBe('success');
  expect(asins(out)).toEqual([asin(1), asin(2), asin(3), asin(4), asin(8), asin(9)]);
  expect(out.structuredContent.products).toHaveLength(6);
  expect(product(out, 1)).toMatchObject({sponsored: true, unverified_requirements: ['Sponsored listing']});
  expect(product(out, 2)).toMatchObject({sponsored: false, unverified_requirements: []});
  expect(product(out, 3)).toMatchObject({sponsored: null, unverified_requirements: ['Sponsorship status unverified']});
  expect(product(out, 4)).toMatchObject({sponsored: null, unverified_requirements: ['Sponsorship status unverified']});
  expect(product(out, 8)).toMatchObject({sponsored: false, unverified_requirements: []});
  expect(product(out, 9)).toMatchObject({sponsored: true, unverified_requirements: ['Sponsored listing']});
  expect(h.urls).toHaveLength(1);
});

it('replays the one provider snapshot for each sponsorship policy without another provider call', async () => {
  const h = harness();
  const first = await h.create().call('search_products', request(), meta) as any;
  expect(asins(first)).toEqual([asin(2), asin(3), asin(4), asin(8)]);
  expect(h.urls).toHaveLength(1);

  const includedInput = request({exclude_sponsored: false});
  includedInput.expected_draft_version = first.structuredContent.workspace.draft_version;
  includedInput.max_upstream_calls = 0;
  const included = await h.create().call('search_products', includedInput, meta) as any;
  expect(included.structuredContent.status).toBe('success');
  expect(asins(included)).toEqual([asin(1), asin(2), asin(3), asin(4), asin(8), asin(9)]);
  expect(included.structuredContent.accounting).toMatchObject({reserved_calls: 0, dispatched_calls: 0, cache_hits: 1});
  expect(h.urls).toHaveLength(1);

  const strictInput = request({unknown_sponsorship: 'exclude'});
  strictInput.expected_draft_version = included.structuredContent.workspace.draft_version;
  strictInput.max_upstream_calls = 0;
  const strict = await h.create().call('search_products', strictInput, meta) as any;
  expect(strict.structuredContent.status).toBe('success');
  expect(asins(strict)).toEqual([asin(2), asin(8)]);
  expect(strict.structuredContent.accounting).toMatchObject({reserved_calls: 0, dispatched_calls: 0, cache_hits: 1});
  expect(h.urls).toHaveLength(1);
});

it('merges only sponsorship evidence across duplicate ASINs using the approved precedence', async () => {
  const h = harness(duplicateFixtures);
  const out = await h.create().call('search_products', request({exclude_sponsored: false}), meta) as any;
  expect(out.structuredContent.status).toBe('success');
  expect(asins(out)).toEqual([12, 13, 14, 15, 16, 17, 18, 19].map(asin));
  const byAsin = Object.fromEntries(out.structuredContent.products.map((item: any) => [item.asin, item]));
  for (const n of [12, 13, 14, 15]) {
    expect(byAsin[asin(n)]).toMatchObject({sponsored: true, unverified_requirements: ['Sponsored listing']});
  }
  for (const n of [16, 17]) {
    expect(byAsin[asin(n)]).toMatchObject({sponsored: false, unverified_requirements: []});
  }
  for (const n of [18, 19]) {
    expect(byAsin[asin(n)]).toMatchObject({sponsored: null, unverified_requirements: ['Sponsorship status unverified']});
  }
  expect(byAsin[asin(12)].title).toBe('TEST FIXTURE first false row');
  expect(h.urls).toHaveLength(1);

  const defaultInput = request();
  defaultInput.expected_draft_version = out.structuredContent.workspace.draft_version;
  defaultInput.max_upstream_calls = 0;
  const defaultPolicy = await h.create().call('search_products', defaultInput, meta) as any;
  expect(asins(defaultPolicy)).toEqual([16, 17, 18, 19].map(asin));
  expect(defaultPolicy.structuredContent.accounting).toMatchObject({reserved_calls: 0, dispatched_calls: 0, cache_hits: 1});
  expect(h.urls).toHaveLength(1);
});
