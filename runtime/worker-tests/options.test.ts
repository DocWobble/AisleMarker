// TEST FIXTURES ONLY: every provider response is synthetic; outbound network is disabled.
import { env } from 'cloudflare:workers';
import { applyD1Migrations } from 'cloudflare:test';
import { beforeAll, beforeEach, expect, it } from 'vitest';
import { CatalogCore } from '../src/core/service';
import { CoreStore } from '../src/core/store';
import { id } from '../src/core/model';
import { ToolAdapter } from '../src/worker/tools';
import { toolDefinitions } from '../src/contracts/tools';
const db=Reflect.get(env,'DB') as D1Database;
beforeAll(async()=>applyD1Migrations(db,Reflect.get(env,'TEST_MIGRATIONS') as Parameters<typeof applyD1Migrations>[1]));
beforeEach(async()=>{const tables=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'runtime_%'").all<{name:string}>();await db.batch(tables.results.map(t=>db.prepare(`DELETE FROM ${t.name}`)));});
const meta={'openai/session':'TEST_FIXTURE_OPTIONS_SESSION'};
const request=(options:Record<string,unknown>={})=>({contract_version:'3.0.0',client_request_id:id(),expected_draft_version:0,max_upstream_calls:1,queries:[{query_id:id(),query:'TEST FIXTURE groceries',delivery_zip:'90042',...options}]});
const record=(n:number,patch:Record<string,unknown>={})=>({asin:`B${String(n).padStart(9,'0')}`,title:`TEST FIXTURE product ${n}`,sponsored:false,prime:true,extracted_price:n*10,rating:4+n/10,reviews:n,specs:{feature:'HDMI'},...patch});
function harness(records:Record<string,unknown>[],page2?:Record<string,unknown>[]) {
 const urls:URL[]=[];const create=()=>{const core=new CatalogCore(new CoreStore(db),{apiKey:'TEST_FIXTURE_KEY',associatesTag:'aislemarker-20',liveRequests:true,ttlMs:3_600_000},Date.now,async(url)=>{const u=new URL(url);urls.push(u);return Response.json({organic_results:u.searchParams.get('page')==='2'&&page2?page2:records});});
 return new ToolAdapter(core,'TEST_FIXTURE_OPTIONS_SIGNING_SECRET_32','local',true);}; // Authenticated fixture context; production boundary tested separately.
 return {tool:create(),create,urls};
}
const flags=[['snap_ebt_only','snap_ebt_eligible'],['amazon_brand_only','amazon_brand'],['top_rated_only','top_rated'],['climate_pledge_friendly_only','climate_pledge_friendly'],['small_business_only','small_business'],['works_with_alexa_only','works_with_alexa']] as const;
it.each(flags)('enforces %s using explicit %s evidence and exposes the boolean',async(input,field)=>{
 const h=harness([record(1,{[field]:true}),record(2,{[field]:false}),record(3)]);
 const out=await h.tool.call('search_products',request({[input]:true}),meta) as any;
 expect(out.structuredContent.status,JSON.stringify(out)).toBe('success');expect(out.structuredContent.products.map((p:any)=>p.asin)).toEqual(['B000000001']);expect(out.structuredContent.products[0][field]).toBe(true);expect(h.urls).toHaveLength(1);
});
it.each([['fresh','amazon_fresh'],['whole_foods','whole_foods_market']] as const)('enforces store %s independently of Prime',async(store,field)=>{
 const h=harness([record(1,{[field]:true,prime:false}),record(2,{[field]:false}),record(3,{title:'TEST FIXTURE Amazon Fresh brand'})]);
 const out=await h.tool.call('search_products',request({store}),meta) as any;expect(out.structuredContent.status,JSON.stringify(out)).toBe('success');expect(out.structuredContent.products.map((p:any)=>p.asin)).toEqual(['B000000001']);expect(out.structuredContent.products[0].prime).toBe(false);expect(out.structuredContent.products[0][field]).toBe(true);
});
it('requires an explicitly present featured offer and preserves unknown booleans as null',async()=>{
 const h=harness([record(1,{no_featured_offers_available:false}),record(2,{no_featured_offers_available:true}),record(3)]);
 const out=await h.tool.call('search_products',request({featured_offer_only:true}),meta) as any;expect(out.structuredContent.status,JSON.stringify(out)).toBe('success');expect(out.structuredContent.products.map((p:any)=>p.asin)).toEqual(['B000000001']);expect(out.structuredContent.products[0].snap_ebt_eligible).toBeNull();expect(out.structuredContent.products[0].no_featured_offers_available).toBe(false);
});
it('translates newest and explicit department without mixing node and keywords',async()=>{
 const h=harness([record(1)]);const out=await h.tool.call('search_products',request({sort:'newest',department_id:'16318031',prime_only:true}),meta) as any;
 expect(out.structuredContent.status,JSON.stringify(out)).toBe('success');expect(h.urls[0].searchParams.get('s')).toBe('date-desc-rank');expect(h.urls[0].searchParams.get('rh')).toBe('n:16318031,p_85:2470955011');expect(h.urls[0].searchParams.has('node')).toBe(false);
});
it('honors explicit inclusion of validated sponsored products and labels them',async()=>{
 const h=harness([record(1,{sponsored:true}),record(2)]);const out=await h.tool.call('search_products',request({exclude_sponsored:false}),meta) as any;
 expect(out.structuredContent.status,JSON.stringify(out)).toBe('success');expect(out.structuredContent.products).toHaveLength(2);const ad=out.structuredContent.products.find((p:any)=>p.sponsored===true);expect(ad).toBeTruthy();expect(ad.unverified_requirements).toContain('Sponsored listing');
});
it.each([['price_asc',[2,1,3]],['price_desc',[1,2,3]],['rating_desc',[2,1,3]]] as const)('sorts the full requested multipage subset for %s before limiting',async(sort,order)=>{
 const h=harness([record(1,{extracted_price:50,rating:4}),record(3,{extracted_price:null,rating:null})],[record(2,{extracted_price:0,rating:5})]);
 const args=request({sort,pages:2,max_results:3});args.max_upstream_calls=2;const out=await h.tool.call('search_products',args,meta) as any;
 expect(out.structuredContent.status,JSON.stringify(out)).toBe('success');expect(out.structuredContent.products.map((p:any)=>Number(p.asin.slice(1)))).toEqual(order);expect(h.urls).toHaveLength(2);
});
it('publishes every plugin preference in discoverable schemas with no raw switches',()=>{
 const search=toolDefinitions().find(t=>t.name==='search_products')!;const s=JSON.stringify(search.inputSchema);
 for(const field of ['store','department_id','snap_ebt_only','amazon_brand_only','top_rated_only','featured_offer_only','climate_pledge_friendly_only','small_business_only','works_with_alexa_only'])expect(s).toContain(`"${field}"`);
 for(const field of ['no_cache','async','zero_trace','api_key','rh'])expect(s).not.toContain(`"${field}"`);
});
it('supports combined constraints with truthful missing-evidence counts and no feature-key loss',async()=>{
 const positive=Object.fromEntries(flags.map(([,field])=>[field,true]));
 const base={...positive,amazon_fresh:true,no_featured_offers_available:false,prime:true,extracted_price:0,rating:4.1,reviews:5,specs:{HDMI:'yes',Ethernet:'yes'}};
 const missing={...base} as Record<string,unknown>;delete missing.snap_ebt_eligible;
 const h=harness([record(1,base),record(2,{...base,rating:4}),record(3,missing)]);
 const out=await h.tool.call('search_products',request({store:'fresh',snap_ebt_only:true,amazon_brand_only:true,top_rated_only:true,featured_offer_only:true,climate_pledge_friendly_only:true,small_business_only:true,works_with_alexa_only:true,department_id:'16318031',category:'grocery',budget_min:0,budget_max:5,min_rating:4,rating_comparison:'gt',min_review_count:5,prime_only:true,required_features:['HDMI'],preferred_features:['Ethernet'],excluded_terms:['wireless'],sort:'price_asc'}),meta) as any;
 expect(out.structuredContent.status,JSON.stringify(out)).toBe('success');expect(out.structuredContent.products.map((p:any)=>p.asin)).toEqual(['B000000001']);
 expect(out.structuredContent.products[0].unverified_requirements).not.toContain('Required feature unverified: HDMI');
 const coverage=out.structuredContent.results[0].coverage;
 expect(coverage.find((c:any)=>c.criterion==='snap_ebt')).toMatchObject({enforcement:'local',unknown_count:1,excluded_count:1});
 expect(coverage.find((c:any)=>c.criterion==='rating')).toMatchObject({excluded_count:1});
 expect(coverage.length).toBeGreaterThan(12);expect(h.urls).toHaveLength(1);
});
it('reuses the catalog cache for different flag constraints without spending again',async()=>{
 const h=harness([record(1,{amazon_fresh:true,snap_ebt_eligible:true}),record(2,{whole_foods_market:true})]);
 const first=await h.tool.call('search_products',request({store:'fresh'}),meta) as any;
 const secondArgs=request({store:'whole_foods'});secondArgs.expected_draft_version=first.structuredContent.workspace.draft_version;secondArgs.max_upstream_calls=0;
 const second=await h.create().call('search_products',secondArgs,meta) as any;
 expect(second.structuredContent.status,JSON.stringify(second)).toBe('success');expect(second.structuredContent.products.map((p:any)=>p.asin)).toEqual(['B000000002']);expect(second.structuredContent.accounting.cache_hits).toBe(1);expect(h.urls).toHaveLength(1);
});
it('enforces review count, inclusive ratings, word exclusions, negative and preferred specification evidence',async()=>{
 const h=harness([record(1,{rating:4,reviews:6,specs:{HDMI:'yes',Ethernet:'yes'}}),record(2,{rating:4,reviews:5,specs:{HDMI:'yes'}}),record(3,{rating:4,reviews:7,title:'TEST FIXTURE wireless',specs:{HDMI:'yes'}}),record(4,{rating:4,reviews:8,specs:{HDMI:'no'}}),record(5,{rating:4,reviews:1,specs:{HDMI:'yes'}})]);
 const out=await h.tool.call('search_products',request({min_rating:4,rating_comparison:'gte',min_review_count:5,required_features:['HDMI'],preferred_features:['Ethernet'],excluded_terms:['wireless']}),meta) as any;
 expect(out.structuredContent.status,JSON.stringify(out)).toBe('success');expect(out.structuredContent.products.map((p:any)=>p.asin)).toEqual(['B000000001','B000000002']);
});
it.each([{department_id:'1,api_key:bad'},{store:'amazon'},{snap_ebt_only:'true'},{no_cache:true},{async:true},{rh:'n:123'}])('rejects malformed or raw-provider options %# without spending',async(patch)=>{
 const h=harness([record(1)]);const out=await h.tool.call('search_products',request(patch),meta) as any;expect(out.structuredContent.error.code).toBe('invalid_input');expect(h.urls).toHaveLength(0);
});
it('does not boost an explicitly negated preferred feature',async()=>{
 const h=harness([record(1,{specs:{Ethernet:'not supported'}}),record(2,{specs:{}}),record(3,{specs:{Ethernet:'yes'}})]);
 const out=await h.tool.call('search_products',request({preferred_features:['Ethernet']}),meta) as any;
 expect(out.structuredContent.status,JSON.stringify(out)).toBe('success');expect(out.structuredContent.products.map((p:any)=>p.asin)).toEqual(['B000000003','B000000001','B000000002']);
});

// SerpApi's documented organic-result ad format wraps a canonical ASIN URL.
// URL structure matches https://serpapi.com/amazon-organic-results; content is a fixture.
const wrappedAd=(patch:Record<string,unknown>={})=>record(1,{sponsored:true,
 link:'https://www.amazon.com/sspa/click?ie=UTF8&url=%2Ffixture%2Fdp%2FB000000001%2Fref%3Dsr_1_1_sspa',
 link_clean:'https://www.amazon.com/dp/B000000001/',...patch});
it('includes the documented sponsored redirect format only when requested and publishes canonical links',async()=>{
 const h=harness([wrappedAd(),record(2)]);
 const out=await h.tool.call('search_products',request({exclude_sponsored:false,sort:'price_asc'}),meta) as any;
 expect(out.structuredContent.products.map((p:any)=>p.asin)).toEqual(['B000000001','B000000002']);
 expect(out.structuredContent.products[0].sponsored).toBe(true);
 expect(JSON.stringify(out.structuredContent)).not.toContain('/sspa/');
 const published=await h.create().call('publish_list',{contract_version:'3.0.0',client_request_id:id(),expected_draft_version:out.structuredContent.workspace.draft_version,expected_revision:0},meta) as any;
 expect(published.structuredContent.status).toBe('success');
 const row=await h.tool.core.store.list(published.structuredContent.publication.list_id);
 const items=JSON.parse(row!.items_json);
 expect(items[0].amazonUrl).toBe('https://www.amazon.com/dp/B000000001?tag=aislemarker-20');
 expect(h.urls).toHaveLength(1);
});
it('still excludes documented wrapped ads by default',async()=>{
 const h=harness([wrappedAd(),record(2)]);
 const out=await h.tool.call('search_products',request(),meta) as any;
 expect(out.structuredContent.products.map((p:any)=>p.asin)).toEqual(['B000000002']);
 const coverage=out.structuredContent.results[0].coverage.find((c:any)=>c.criterion==='sponsored');
 expect(coverage.excluded_count).toBe(1);
});
it.each([
 {link:'https://www.amazon.com/sspa/click?url=https%3A%2F%2Fevil.example%2Fdp%2FB000000001'},
 {link:'https://www.amazon.com/sspa/click?url=%2Fdp%2FB000000002'},
 {link:'https://www.amazon.com/sspa/click?url=%2Fdp%2FB000000001&url=%2Fdp%2FB000000002'},
 {link_clean:'https://www.amazon.com/dp/B000000002/'},
 {sponsored:false},
 {sponsored:null},
])('rejects invalid or contradictory sponsored redirect %#',async(patch)=>{
 const h=harness([wrappedAd(patch),record(2)]);
 const out=await h.tool.call('search_products',request({exclude_sponsored:false}),meta) as any;
 expect(out.structuredContent.products.map((p:any)=>p.asin)).toEqual(['B000000002']);
});

it.each([['relevance',null],['price_asc','price-asc-rank'],['price_desc','price-desc-rank'],['rating_desc','review-rank'],['newest','date-desc-rank']] as const)('serializes %s with SerpApi names and encodes keyword/refinement values once',async(sort,providerSort)=>{
 const h=harness([record(1)]);
 const out=await h.tool.call('search_products',request({query:'TEST FIXTURE milk & honey',category:'grocery',sort,department_id:'16318031',prime_only:true,store:'fresh',snap_ebt_only:true,budget_min:1,budget_max:50,min_rating:4}),meta) as any;
 expect(out.structuredContent.status).toBe('success');
 const params=Object.fromEntries(h.urls[0].searchParams);
 expect(params).toEqual({api_key:'TEST_FIXTURE_KEY',engine:'amazon',amazon_domain:'amazon.com',language:'en_US',shipping_location:'US',delivery_zip:'90042',k:'TEST FIXTURE milk & honey grocery',page:'1',rh:'n:16318031,p_85:2470955011',...(providerSort?{s:providerSort}:{})});
});
