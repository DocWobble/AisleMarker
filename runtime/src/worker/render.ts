import { object, type Json, type JsonObject } from '../core/model';
import { directAffiliateLink } from '../core/affiliate';
import { clean } from './projection';
import { imageUrl } from '../core/model';
import compiled from '../../../dist/runtime/assets.json';
export const assets:Record<string,{type:string;body:string}>=compiled.assets;
export const escape=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const safe=(v:unknown)=>escape(clean(v,12000));
function rating(value:number) {
 const tenth=Math.round(Math.max(0,Math.min(5,value))*10);
 return `<span class="rating-meter" role="img" aria-label="${(tenth/10).toFixed(1)} out of 5 stars">${Array.from({length:5},(_,i)=>`<span class="rating-cell"><span class="rating-fill fill-${Math.min(10,Math.max(0,tenth-i*10))}"></span></span>`).join('')}</span>`;
}
function row(p:JsonObject,index:number,slug:string,tag?:string) {
 const src=object(p.sourceData),details=object(p.details),specs={...object(src.specs),...object(details.product_details),...object(details.item_specifications),...object(details.product_specifications)},warnings=Array.isArray(p.warnings)?p.warnings:[];
 const title=clean(p.title)??`Product ${p.asin}`, image=imageUrl(p.imageUrl);
 // Only the generated destination saved in this publication is ever linked.
 const expected=directAffiliateLink(String(p.asin),tag),link=expected&&p.amazonUrl===expected?expected:null;
 const price=typeof p.price==='number'?p.price:null, rate=typeof p.rating==='number'?p.rating:null;
 const entries=Object.entries(specs).filter(([,v])=>typeof v==='string'||typeof v==='number');
 const specHtml=entries.map(([k,v])=>`<li>${safe(k)}: ${safe(v)}</li>`).join('')||'<li>Specifications unavailable</li>';
 return `<li class="product-row" data-rank="${index+1}"${price!==null?` data-price="${price}"`:''}><span class="rank">${String(index+1).padStart(2,'0')}</span><article class="product-info"><div class="product-image">${image?`<img src="${escape(image)}" alt="" loading="lazy" width="100" height="100">`:'<svg aria-hidden="true" viewBox="0 0 48 40"><use href="/static/icons.svg#usb"/></svg><span>Image unavailable</span>'}</div><div><h2>${escape(title)}</h2><p>${safe(p.description) || 'Returned by the catalog provider.'}</p>${entries.length?`<p class="mobile-specs">${entries.map(([k,v])=>`${safe(k)}: ${safe(v)}`).join(' · ')}</p>`:''}${warnings.length?`<p class="unverified">Unverified requirements: ${warnings.map(safe).join('; ')}</p>`:''}<details class="source-detail"><summary>Source &amp; details</summary><p>ASIN: ${escape(p.asin)} · serpapi · Catalog retrieved: ${escape(new Date(Number(p.fetchedAt)).toISOString())}</p></details><details class="source-detail"><summary>All returned product data</summary><pre>${escape(JSON.stringify({listing:src,details},null,2))}</pre></details></div></article><div class="rating">${rate!==null?`${rating(rate)}<span class="rating-value">${rate.toFixed(1)}</span>${typeof p.reviewCount==='number'?`<span class="review-count">(${p.reviewCount.toLocaleString('en-US')})</span>`:''}`:'<span class="muted">Not rated</span>'}</div><div class="specs"><ul>${specHtml}</ul></div><div class="price">${price!==null?`$${price.toFixed(2)}`:'<span class="muted">Price unavailable</span>'}</div><div class="product-link">${link?`<a href="${escape(link)}" rel="sponsored" data-search-id="${escape(slug)}" data-asin="${escape(p.asin)}">View on Amazon ↗</a>`:'<span class="muted">Link pending</span>'}</div></li>`;
}
export function renderList(list:{status:'active'|'expired';label:string;items:Json[]},slug:string,tag?:string) {
 const items=list.items.map(object);
 let html=compiled.resultsShell.replaceAll('__AM_LABEL__',safe(list.label)).replaceAll('__AM_SLUG__',escape(slug)).replaceAll('__AM_MESSAGE__',list.status==='expired'?'Product content expired. Start a new search to request fresh results.':`${items.length} saved products. Prices and availability may change; confirm on Amazon before purchasing.`);
 if(items.some(p=>p.sponsored===true))html=html.replace('Known sponsored listings excluded; unknown status marked.','Sponsored listings included and labeled; unknown status marked.');
 html=html.replace('0 matches ·',`${items.length} matches ·`);
 if(items.length) {
  html=html.replace(/<ol class="products">[\s\S]*?<\/ol>/,`<ol class="products">${items.map((p,i)=>row(p,i,slug,tag)).join('')}</ol>`);
  if(items.some(p=>typeof p.price==='number'))html=html.replace('disabled title="Price data unavailable"','');
 }
 if(!tag)html=html.replace('<p>As an Amazon Associate, I earn from qualifying purchases.</p>','');
 return html;
}
