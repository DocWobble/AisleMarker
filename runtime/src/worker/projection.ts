import { signals } from '../catalog-options';
import { imageUrl as imageSchema, product as productSchema } from '../contracts/common';
import { DAY, object, stripUrls, type Json, type JsonObject, type Usage } from '../core/model';
import type { CatalogCore } from '../core/service';
import type { AccessRow } from './access';
export const iso=(n:number)=>new Date(n).toISOString();
export function clean(value:unknown, maximum=500):string|null {
 if(value===null||value===undefined)return null;
 const s=String(stripUrls(String(value))).replace(/https?:|www\.|amazon\.[a-z.]+\/|amzn\.(?:to|eu)\/|[\x00-\x1f]/gi,' ').trim().slice(0,maximum);
 return s || null;
}
export function product(p:JsonObject, selectedFields?:string[]) {
 const retrieved=Number(p.fetchedAt), expires=Number(p.expiresAt);
 const details=object(p.details), src=object(p.sourceData);
 const specs={...object(src.specs),...object(details.product_details),...object(details.item_specifications),...object(details.product_specifications)};
 const fields=selectedFields ?? ['description','attributes','offers','rating','reviews','images','delivery'];
 const has=(s:string)=>fields.includes(s);
 const thumbnail=has('images') && imageSchema.safeParse(p.imageUrl).success ? {url:p.imageUrl,alt:clean(p.title) ?? 'Product image',expires_at:iso(expires)}:null;
 const attributes=has('attributes') ? Object.entries(specs).flatMap(([k,v])=> {
  const name=clean(k,120), value=typeof v==='string'||typeof v==='number' ? clean(v,2000):null;
  return name&&value ? [{name,value}]:[];
 }).slice(0,100):[];
 const reviewInfo=object(details.reviews_information);
 const reviewRecords=[...(Array.isArray(reviewInfo.authors_reviews)?reviewInfo.authors_reviews:[]),...(Array.isArray(reviewInfo.other_countries_reviews)?reviewInfo.other_countries_reviews:[])];
 const reviews=has('reviews')?reviewRecords.map(object).flatMap(r=>{const text=clean(r.text,6000);return text?[{text,rating:typeof r.rating==='number'&&r.rating>=0&&r.rating<=5?r.rating:null,verified_purchase:typeof r.verified_purchase==='boolean'?r.verified_purchase:null}]:[];}).slice(0,10):[];
 const description=p.description ?? details.product_description ?? (Array.isArray(details.about_item)?details.about_item.map(v=>clean(v,2000)).filter(Boolean).join(' · '):null);
 const freshness=['identity',...fields].filter((v,i,a)=>a.indexOf(v)===i).map(field=>({field,retrieved_at:iso(retrieved),expires_at:iso(Math.min(expires,retrieved+DAY))}));
 return productSchema.parse({...signals(src),product_ref:p.ref,asin:p.asin,marketplace:'US',title:clean(p.title),brand:clean(src.brand,200),
  description:has('description')?clean(description,12000):null, attributes,
  price:has('offers')?p.price:null,currency:'USD',rating:has('rating')?p.rating:null,review_count:has('rating')?p.reviewCount:null,
  reviews,prime:has('delivery')?p.prime:null,delivery:has('delivery')?clean(src.delivery,1000):null,sponsored:p.sponsored,
  thumbnail,source:'serpapi',retrieved_at:iso(retrieved),expires_at:iso(expires),freshness,
  detail_fields:Object.keys(details).length?fields:[],match_reasons:['Returned by the catalog provider.'],
  unverified_requirements:(Array.isArray(p.warnings)?p.warnings:[]).map(v=>clean(v,1000)).filter(Boolean).slice(0,30)});
}
export async function workspace(core:CatalogCore, access:AccessRow) {
 const row=await core.store.workspace(access.workspace_id);
 return {workspace_id:row.id,created_at:iso(access.created_at),expires_at:iso(access.expires_at),draft_version:row.version,
  draft_product_refs:row.state.draft.filter(ref=>(row.state.products[ref]?.expiresAt ?? 0)>core.clock()).slice(0,100),
  label:clean(row.state.label,120),latest_search_batch_id:row.state.batches.at(-1)?.id ?? null,active_list_id:row.state.activeList,
  replacement_warning:null};
}
export async function accounting(core:CatalogCore, usage:Usage=core.meter, local=false) {
 const stamp=iso(core.clock());
 const rows=await core.store.db.prepare(`SELECT sum(day=?) AS d,sum(month=?) AS m,count(*) AS n FROM runtime_provider_requests WHERE provider='serpapi'`).bind(stamp.slice(0,10),stamp.slice(0,7)).first<{d:number;m:number;n:number}>();
 const remaining=Math.max(0,Math.min(core.config.dailyCap-(rows?.d??0),core.config.monthlyCap-(rows?.m??0),core.config.lifetimeCap-(rows?.n??0)));
 const used=core.budgetWorkspaceId ? await core.store.db.prepare("SELECT count(*) AS n FROM runtime_provider_requests WHERE provider='serpapi' AND workspace_id=?").bind(core.budgetWorkspaceId).first<{n:number}>() : null;
 const workspaceRemaining=Math.max(0,Math.min(remaining,core.config.workspaceCap-(used?.n??0)));
 return {reserved_calls:local?0:usage.attempted,dispatched_calls:local?0:usage.attempted,
  confirmed_consumed_calls:local?0:usage.confirmed??0,possibly_consumed_calls:local?0:usage.possible??0,confirmed_free_calls:0,
  cache_hits:local?0:usage.cacheHits,coalesced_calls:0,
  quota_remaining:{workspace_remaining:workspaceRemaining,global_remaining:remaining,resets_at:iso(Date.parse(stamp.slice(0,10))+86_400_000)}};
}
export async function publication(core:CatalogCore,listId:string,replaced=false) {
 const row=await core.store.list(listId); if(!row)throw new Error('missing_publication');
 const items=JSON.parse(row.items_json) as JsonObject[];
 const preview=items.slice(0,6).map(p=>{const v=product(p);return {product_ref:v.product_ref,title:v.title,thumbnail:v.thumbnail};});
 return {list_id:row.id,revision:row.revision,results_url:`${core.config.baseUrl}/amzn/${row.slug}`,label:clean(row.name,120)??'Shopping list',
  item_count:items.length,published_at:iso(row.published_at),source_expires_at:iso(row.expires_at),expires_at:iso(row.expires_at),
  replaced_existing:replaced,affiliate_status:items.every(p=>p.amazonUrl)?'configured':'unmonetized',preview,preview_truncated:preview.length<items.length};
}
