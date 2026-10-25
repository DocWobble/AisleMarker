import { describe, expect, it } from 'vitest';
import { normalizeObservation } from '../src/providers/observation.ts';
import { product } from '../src/contracts/v4/common.ts';
import { consolidateProduct } from '../src/core/catalog.ts';
const now=Date.parse('2026-10-25T00:00:00Z');
const ref='product_fixture_0001';
async function observation(sourceId='source_a',merchantId='shop_a',nativeId='native_a',age=0,ttl=3600000,rating=4) {
 const value=await normalizeObservation({nativeId,identity:{gtin:'036000291452'},title:'TEST fixture item',price:12,currency:'USD',rating,
 destination:`https://shop.example.test/item/${nativeId}`,sponsored:false},
 {providerId:sourceId,merchantId,currency:'USD',now:now-age,ttlMs:ttl,imagePolicy:{hosts:[],pathPrefixes:[],queryKeys:[]},
 destinationPolicy:{hosts:['shop.example.test'],pathPrefixes:['/item/'],queryKeys:[]}});
 if(!value)throw new Error('invalid fixture');return value;
}
describe('neutral product consolidation',()=>{
 it('keeps merchant offers separate under exact physical identity and removes private destinations',async()=>{
  const a=await observation(),b=await observation('source_b','shop_b','native_b',1000,600000,2);
  const before=JSON.stringify([a,b]);
  const result=await consolidateProduct(ref,[a,b],now,now+86400000);
  expect(result).not.toBeNull();expect(product.safeParse(result!.data).success).toBe(true);
  expect(result!.data.offers.map(x=>x.merchant_id)).toEqual(['shop_a','shop_b']);
  expect(new Set(result!.data.offers.map(x=>x.offer_ref)).size).toBe(2);
  expect(result!.data.identity.canonical_id).toBe(a.identity.canonical_id);
  expect(result!.data.rating).toBe(4);expect(result!.data.offers.map(x=>x.facts.rating)).toEqual([4,2]);
  expect(result!.data.offers.map(x=>x.facts.title)).toEqual(['TEST fixture item','TEST fixture item']);expect(result!.expiresAt).toBe(b.expiresAt);
  expect(JSON.stringify(result!.data)).not.toContain('shop.example.test');
  expect(JSON.stringify(result!.data)).not.toContain('destination');
  expect(JSON.stringify([a,b])).toBe(before);
  const reversed=await consolidateProduct(ref,[b,a],now,now+86400000);
  expect(reversed!.data).toEqual(result!.data);
 });
 it('selects one newest observation per merchant listing without fabricating a second merchant',async()=>{
  const old=await observation('source_a','shop_a','native_a',1000,3600000,1);
  const recent=await observation('source_b','shop_a','native_a',0,3600000,5);
  const result=await consolidateProduct(ref,[old,recent],now,now+100000);
  expect(result!.observations).toHaveLength(2);expect(result!.data.offers).toHaveLength(1);
  expect(result!.data.offers[0]!.source.source_id).toBe('source_b');expect(result!.data.rating).toBe(5);
  expect(result!.data.offers[0]!.facts.rating).toBe(5);
  expect(result!.expiresAt).toBe(now+100000);
  const previous=await consolidateProduct(ref,[old],now,now+100000);
  expect(previous!.data.offers[0]!.offer_ref).toBe(result!.data.offers[0]!.offer_ref);
 });
 it('rejects mixed identities and overflow, ignores expired/future facts, and never renews source age',async()=>{
  const valid=await observation();const expired=await observation('source_b','shop_b','native_b',7200000,1000);
  const future={...valid,retrievedAt:now+100000};
  expect(await consolidateProduct(ref,[expired,future],now,now+100000)).toBeNull();
  const result=await consolidateProduct(ref,[valid,expired,future],now+10000,now+86400000);
  expect(result!.observations).toHaveLength(1);expect(result!.expiresAt).toBe(valid.expiresAt);
  expect(result!.data.retrieved_at).toBe(new Date(valid.retrievedAt).toISOString());
  const other={...valid,identity:{...valid.identity,canonical_id:'gtin:00012345678905'}};
  await expect(consolidateProduct(ref,[valid,other],now,now+86400000)).rejects.toThrow();
  await expect(consolidateProduct(ref,Array(129).fill(valid),now,now+86400000)).rejects.toThrow();
  const offers=await Promise.all(Array.from({length:17},(_,i)=>observation('source_a','shop_a',`native_${i}`)));
  await expect(consolidateProduct(ref,offers,now,now+86400000)).rejects.toThrow();
 });
});
