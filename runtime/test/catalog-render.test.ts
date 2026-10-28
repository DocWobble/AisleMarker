import { describe,expect,it } from 'vitest';
import type { PublicListResult } from '../src/core/local-workspace';
import { catalogListAssets,renderCatalogList } from '../src/worker/catalog-render';

const retrieved='2026-10-26T08:00:00.000Z',expires='2026-10-27T08:00:00.000Z';
const ident=(n:number)=>String(n).padStart(32,'0');
function product(n:number,origin='https://images.example') : PublicListResult['items'][number]['product'] {
 const offer=(index:number,merchant:string,title:string,price:number|null,currency:string)=>({
  offer_ref:ident(n*10+index),merchant_id:merchant,native_id:`native-${n}-${index}`,price,currency,
  available:index===1,sponsored:index===2,signals:[{key:'snap_ebt',value:index===1},{key:'small_business',value:null}],
  source:{source_id:merchant,retrieved_at:retrieved,expires_at:expires},
  facts:{title,description:`Offer detail ${title}`,attributes:[{name:'offer feature',value:`fact ${index}`}],rating:index===1?4.5:null,
   review_count:index===1?12:null,reviews:[{text:`Review ${index}`,rating:4,verified_purchase:true}],
   thumbnail:{url:`${origin}/offer-${n}-${index}.jpg`,alt:`Offer ${index} photo`,expires_at:expires}},
 });
 return {product_ref:ident(n+1000),identity:{canonical_id:`TEST-CANONICAL-${n}`,manufacturer:'Fixture Co',model:`Model ${n}`,variant:null,gtin:null,basis:'provider_scoped'},
  title:'<script>product injection</script>',description:'Description <img src=x onerror=alert(1)>',attributes:[{name:'Material',value:'Steel & safe'}],
  rating:4.25,review_count:23,reviews:[{text:'Review <script>bad()</script>',rating:5,verified_purchase:true}],
  thumbnail:{url:`${origin}/product-${n}.jpg`,alt:'Product <photo>',expires_at:expires},signals:[{key:'prime',value:true}],
  offers:[offer(1,'merchant_one','Offer one',0,'USD'),offer(2,'merchant_two','Offer two',null,'EUR')],
  retrieved_at:retrieved,expires_at:expires,
  freshness:['identity','title','description','attributes','rating','reviews','images','signals'].map(field=>({field,source_id:'fixture',retrieved_at:retrieved,expires_at:expires})),
  match_reasons:['Fixture match'],unverified_requirements:[] } as PublicListResult['items'][number]['product'];
}
function active(overrides:Partial<PublicListResult>={}):PublicListResult {
 return {status:'active',label:'Family list',publishedAt:retrieved,expiresAt:expires,items:[{product:product(1),links:[
  {offer_ref:ident(11),merchant_id:'merchant_one',label:'Shop One',url:'https://shop.example/item/one?x=1&y=2',affiliate:false,disclosure:'Links may earn a referral fee.'},
  {offer_ref:ident(12),merchant_id:'merchant_two',label:'Shop Two',url:'javascript:alert(1)',affiliate:false,disclosure:'Links may earn a referral fee.'},
 ]}],...overrides};
}

describe('visual contract regression',()=>{
 it('keeps secondary product metadata collapsed, shows the segmented rating and every offer CTA',()=>{
  const value=active();
  value.items[0]!.product.attributes=[
   {name:'Material',value:'Steel'}, {name:'Color',value:'Blue'}, {name:'Size',value:'Large'},
   {name:'Shipping terms',value:'A long source-specific shipping condition that belongs in expanded product details.'},
  ];
  value.items[0]!.links[1]!.url='https://shop-two.example/item';
  const {html}=renderCatalogList(value,'TESTslug_123456789012');
  expect(html).toContain('class="product-source-details"');
  expect(html).toContain('class="rating-meter"');expect(html).toContain('class="rating-value"');
  expect(html).toContain('fill-5');expect(html).toContain('fill-10');
  expect(html).toContain('class="merchant-option"');expect(html).toContain('View on Shop Two ↗');expect(html).toContain('EUR');
  expect(html).toContain('href="/#query"');expect(html).toContain('href="/#top-lists"');expect(html).toContain('href="/about"');
  expect(html).toContain('href="/privacy"');expect(html).toContain('href="/terms"');expect(html).toContain('href="/support"');
  const productInfo=html.slice(html.indexOf('<article class="product-info"'),html.indexOf('</article>'));
  const detailsAt=productInfo.indexOf('<details class="product-source-details"');
  const visibleProduct=productInfo.slice(0,detailsAt);
  expect(visibleProduct).not.toContain('Product reference');expect(visibleProduct).not.toContain('Shipping terms');
  expect(productInfo).toContain('Product source &amp; details');
  const offerAt=html.indexOf('class="merchant-option"'), offerDetailsAt=html.indexOf('<details',offerAt);
  expect(html.slice(offerAt,offerDetailsAt)).toContain('View on Shop Two ↗');
 });
 it('preserves raw compact specs, full description, canonical reviews, and distinct offer images',()=>{
  const value=active(), item=value.items[0]!.product;
  item.attributes=[{name:'Finish',value:'A&B <tool>'}];
  item.description=`Short intro. ${'Long detail '.repeat(35)}UNTRUNCATED_DESCRIPTION_END`;
  item.review_count=23;
  item.offers[0]!.facts.thumbnail={url:'https://images.example/alternate-main-offer.jpg',alt:'Different offer photo',expires_at:expires};
  const {html,imageOrigins}=renderCatalogList(value,'TESTslug_123456789012');
  expect(html).toContain('A&amp;B &lt;tool&gt;');expect(html).not.toContain('A&amp;amp;B');
  expect(html).toContain('UNTRUNCATED_DESCRIPTION_END');expect(html).toContain('Product reviews:</strong> 23');
  expect(html).toContain('alternate-main-offer.jpg');expect(imageOrigins).toEqual(['https://images.example']);
 });
 it('suppresses a primary offer photo only when it exactly matches the product photo',()=>{
  const value=active(), item=value.items[0]!.product;
  item.offers[0]!.facts.thumbnail={url:'https://images.example/product-1.jpg',alt:'Same canonical photo',expires_at:expires};
  const {html}=renderCatalogList(value,'TESTslug_123456789012');
  expect(html.match(/src="https:\/\/images\.example\/product-1\.jpg"/g)).toHaveLength(1);
  expect(html).toContain('Same canonical photo');
 });
 it('uses the approved site shell and a prominent single-card merchant action',()=>{
  const {html}=renderCatalogList(active(),'TESTslug_123456789012');
  expect(html).toContain('href="/static/base.css"');
  expect(html).toContain('/static/wordmark.svg');expect(html).toContain('/static/horizon.svg');
  expect(html).toContain('class="product-row"');expect(html).toContain('View on Shop One ↗');
  expect(html.match(/<h2>/g)).toHaveLength(2);expect(html.match(/&lt;script&gt;product injection&lt;\/script&gt;/g)).toHaveLength(1);
  expect(html).not.toContain('<h3>Offer one</h3>');
  expect(html).toContain('offer-1-1.jpg');expect(html).toContain('offer-1-2.jpg');
  expect(html).toContain('class="offer-details"');
 });
});

describe('generic public catalog renderer',()=>{
 it('renders ordered rich safe facts with each offer’s own evidence, links, dates and disclosures',()=>{
  const {html,imageOrigins}=renderCatalogList(active(),'TESTslug_123456789012');
  expect(html).toContain('<ol');expect(html).toContain('Description &lt;img src=x onerror=alert(1)&gt;');
  expect(html).toContain('Material');expect(html).toContain('Steel &amp; safe');expect(html).toContain('Review &lt;script&gt;bad()&lt;/script&gt;');
  expect(html).toContain('Offer one');expect(html).toContain('Offer two');expect(html.indexOf('Offer one')).toBeLessThan(html.indexOf('Offer two'));expect(html).toContain('4.5');expect(html).toContain('12');
  expect(html).toMatch(/USD\s0\.00/);expect(html).toContain('Price unavailable');expect(html).toContain('EUR');
  expect(html).toContain('merchant_one');expect(html).toContain('native-1-1');expect(html).toContain(retrieved);expect(html).toContain(expires);
  expect(html).toContain('Shop One');expect(html).toContain('href="https://shop.example/item/one?x=1&amp;y=2"');
  expect(html).toContain('rel="sponsored noopener noreferrer"');expect(html).toContain('data-offer-ref="00000000000000000000000000000011"');
  expect(html.match(/Links may earn a referral fee\./g)).toHaveLength(1);expect(html).not.toContain('javascript:');
  expect(html).not.toContain('<script>product injection');expect(html).not.toContain('<img src=x onerror');expect(html).not.toContain('sourceData');
  expect(html.toLowerCase()).not.toContain('amazon');
  expect(html).toContain('/static/v4-list.css');expect(html).toContain('/static/v4-list.js');
  expect(html).toContain('data-catalog-expires="1793088000000"');
  expect(html).not.toMatch(/<script(?![^>]*\bsrc=)/i);expect(html).not.toContain('<img src=x onerror');
  expect(imageOrigins).toEqual(['https://images.example']);
 });

 it('blocks unsafe links and thumbnails while accepting safe non-Amazon destinations',()=>{
  const value=active();value.items[0]!.product.thumbnail={url:'https://user:pass@images.example/a.jpg',alt:'bad image',expires_at:expires};
  value.items[0]!.product.offers[0]!.facts.thumbnail={url:'https://images.example:444/b.jpg',alt:'bad port',expires_at:expires};
  value.items[0]!.links[0]!.url='https://shop.example/#fragment';
  const {html,imageOrigins}=renderCatalogList(value,'TESTslug_123456789012');
  expect(html).not.toContain('user:pass');expect(html).not.toContain(':444');expect(html).not.toContain('#fragment');
  expect(html).not.toContain('href="https://shop.example/');expect(html).toContain('Shop One');expect(imageOrigins).toEqual(['https://images.example']);
 });

 it('caps rendered image origins at 32 distinct origins in stable order',()=>{
  const value=active({items:Array.from({length:33},(_,index)=>({product:product(index+1,`https://image-${index}.example`),links:[]}))});
  const {html,imageOrigins}=renderCatalogList(value,'TESTslug_123456789012');
  expect(imageOrigins).toHaveLength(32);expect(imageOrigins[0]).toBe('https://image-0.example');expect(imageOrigins.at(-1)).toBe('https://image-31.example');
  expect(html).not.toContain('image-32.example');
 });

 it('renders an expired page without stale labels, products, prices, links, images, or source text',()=>{
  const stale=active({status:'expired',label:'PRIVATE stale label',items:[{product:product(99),links:[
   {offer_ref:ident(991),merchant_id:'merchant_one',label:'PRIVATE retailer',url:'https://private.example/item',affiliate:true,disclosure:'PRIVATE disclosure'},
  ]}]});
  const {html,imageOrigins}=renderCatalogList(stale,'TESTslug_123456789012');
  expect(html).toContain('This list has expired.');expect(html).not.toContain('PRIVATE');expect(html).not.toContain('TEST-CANONICAL');
  expect(html).not.toContain('https://private.example');expect(html).not.toContain('$0.00');expect(html).not.toContain('https://images.example');expect(imageOrigins).toEqual([]);
  const fixedImages=[...html.matchAll(/<img[^>]+src="([^"]+)"/g)].map(match=>match[1]);
  expect(fixedImages).toEqual(['/static/wordmark.svg','/static/horizon.svg']);
 });

 it('fails malformed dates and numeric values into unavailable text and keeps expiry click handling local',()=>{
  const value=active(),row=value.items[0]!.product as any;
  row.retrieved_at='invalid date';row.offers[0].price=Number.NaN;row.offers[0].source.expires_at='bad';row.offers[0].facts.rating=Infinity;
  const {html}=renderCatalogList(value,'TESTslug_123456789012');
  expect(html).toContain('Source expires:</strong> Unavailable');expect(html).toContain('Rating: Unavailable');
  expect(html).toContain('Price unavailable');expect(html).not.toContain('NaN');expect(html).not.toContain('Infinity');
  const js=catalogListAssets['/static/v4-list.js']!.body;
  expect(js).toContain('Date.now()>=deadline');expect(js).toContain('setTimeout(clearCatalog');expect(js).toContain('content.remove()');
  expect(js).toContain('event.preventDefault()');expect(js).toContain("'/api/catalog-events'");expect(js).toContain('navigator.sendBeacon');
  expect(js).not.toContain('window.open');expect(js).not.toContain('location.href');expect(js).not.toContain('prefetch');
  expect(js).toContain('!event.isTrusted');expect(js).toContain('offer_ref:link.getAttribute');
 });
});
