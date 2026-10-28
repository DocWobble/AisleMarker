import type { PublicListResult } from '../core/local-workspace';

type AnyRecord = Record<string, unknown>;
const record = (value: unknown): AnyRecord => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as AnyRecord : {};
const values = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const escapeHtml = (value: unknown): string => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
}[char]!));
const scalar = (value: unknown): string | null => typeof value === 'string' || typeof value === 'boolean' ||
  typeof value === 'number' && Number.isFinite(value) ? String(value) : null;
function safeHttps(value: unknown): URL | null {
  if (typeof value !== 'string' || value.length > 4096 || /[\u0000-\u0020\u007f]/.test(value) || value.includes('#')) return null;
  if (!/^https:\/\//i.test(value)) return null;
  const authority = value.slice(8).split(/[/?#]/, 1)[0] ?? '';
  if (!authority || authority.includes('@') || authority.startsWith('[') && /\]:\d+$/.test(authority) ||
    !authority.startsWith('[') && authority.includes(':')) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname && !url.username && !url.password && !url.port && !url.hash ? url : null;
  } catch { return null; }
}
function dateText(value: unknown): string {
  if (typeof value !== 'string') return 'Unavailable';
  const time = Date.parse(value);
  return Number.isFinite(time) ? value : 'Unavailable';
}
function countText(value: unknown): string {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value.toLocaleString('en-US') : 'Unavailable';
}
function ratingText(value: unknown): string {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 5 ? `${value.toFixed(1)} out of 5` : 'Unavailable';
}
function ratingMarkup(value: unknown): string {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 5) return '';
  const tenth = Math.round(value * 10);
  return `<span class="rating-meter" role="img" aria-label="${(tenth / 10).toFixed(1)} out of 5 stars">${Array.from({length: 5}, (_, i) => `<span class="rating-cell"><span class="rating-fill fill-${Math.min(10, Math.max(0, tenth - i * 10))}"></span></span>`).join('')}</span>`;
}
function moneyText(price: unknown, currency: unknown): string {
  if (typeof price !== 'number' || !Number.isFinite(price) || price < 0 || typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) return 'Price unavailable';
  try { return new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'code' }).format(price); }
  catch { return 'Price unavailable'; }
}
function paragraph(label: string, value: unknown): string {
  const text = scalar(value);
  return text === null || text === '' ? '' : `<p><strong>${escapeHtml(label)}:</strong> ${escapeHtml(text)}</p>`;
}
function imageTag(value: unknown, origins: Set<string>): string {
  const image = record(value), url = safeHttps(image.url);
  if (!url) return '';
  if (!origins.has(url.origin) && origins.size >= 32) return '';
  origins.add(url.origin);
  const alt = typeof image.alt === 'string' ? image.alt : 'Product image';
  return `<img src="${escapeHtml(url.href)}" alt="${escapeHtml(alt)}" loading="lazy">`;
}
function factsMarkup(value: unknown): string {
  const facts = record(value), parts: string[] = [];
  const description = scalar(facts.description);
  if (description) parts.push(`<p>${escapeHtml(description)}</p>`);
  const attributes = values(facts.attributes).flatMap(value => {
    const item = record(value), name = scalar(item.name), text = scalar(item.value);
    return name !== null && text !== null ? [`<li><strong>${escapeHtml(name)}:</strong> ${escapeHtml(text)}</li>`] : [];
  });
  if (attributes.length) parts.push(`<ul class="attributes">${attributes.join('')}</ul>`);
  const reviews = values(facts.reviews).flatMap(value => {
    const item = record(value), text = scalar(item.text);
    if (text === null) return [];
    const verified = typeof item.verified_purchase === 'boolean' ? ` · ${item.verified_purchase ? 'Verified purchase' : 'Not verified'}` : '';
    return [`<li>${escapeHtml(text)} <span class="muted">(${escapeHtml(ratingText(item.rating))}${verified})</span></li>`];
  });
  if (reviews.length) parts.push(`<details><summary>Reviews (${reviews.length})</summary><ul>${reviews.join('')}</ul></details>`);
  return parts.join('');
}
function signalMarkup(value: unknown): string {
  const signals = values(value).flatMap(entry => {
    const signal = record(entry), key = scalar(signal.key), content = scalar(signal.value);
    return key !== null && content !== null ? [`<li><strong>${escapeHtml(key)}:</strong> ${escapeHtml(content)}</li>`] : [];
  });
  return signals.length ? `<ul class="signals">${signals.join('')}</ul>` : '';
}
function offerEvidence(offer: AnyRecord): string {
  const facts = record(offer.facts), source = record(offer.source);
  const available = typeof offer.available === 'boolean' ? offer.available ? 'Available' : 'Unavailable' : 'Availability unknown';
  const sponsored = typeof offer.sponsored === 'boolean' ? offer.sponsored ? 'Sponsored' : 'Not marked sponsored' : 'Sponsorship unknown';
  const currency = typeof offer.currency === 'string' && /^[A-Z]{3}$/.test(offer.currency) ? offer.currency : 'Unavailable';
  return `${paragraph('Offer title', facts.title)}${paragraph('Source ID', source.source_id)}${paragraph('Thumbnail alternative text', record(facts.thumbnail).alt)}${paragraph('Thumbnail expires', dateText(record(facts.thumbnail).expires_at))}<p>Rating: ${escapeHtml(ratingText(facts.rating))} · Reviews: ${escapeHtml(countText(facts.review_count))}</p><p>${escapeHtml(available)} · ${escapeHtml(sponsored)} · Currency ${escapeHtml(currency)}</p>${paragraph('Merchant reference', offer.merchant_id)}${paragraph('Native reference', offer.native_id)}${paragraph('Source checked', dateText(source.retrieved_at))}${paragraph('Source expires', dateText(source.expires_at))}${signalMarkup(offer.signals)}${factsMarkup(facts)}`;
}
function renderOffer(offerValue: unknown, links: unknown[], primary: boolean, origins: Set<string>, canonicalImageUrl?: unknown): string {
  const offer = record(offerValue), offerRef = scalar(offer.offer_ref) ?? '', merchantId = scalar(offer.merchant_id) ?? '';
  const link = links.map(record).find(value => value.offer_ref === offerRef && value.merchant_id === merchantId);
  const merchantLabel = typeof link?.label === 'string' && link.label.trim() ? link.label : 'Merchant unavailable';
  const href = safeHttps(link?.url), price = moneyText(offer.price, offer.currency);
  const destination = href ? `<a class="product-link" href="${escapeHtml(href.href)}" rel="sponsored noopener noreferrer" data-offer-ref="${escapeHtml(offerRef)}">View on ${escapeHtml(merchantLabel)} ↗</a>` : `<span class="muted">${escapeHtml(merchantLabel)} — destination unavailable</span>`;
  const evidence = offerEvidence(offer);
  const offerImage = record(record(offer.facts).thumbnail);
  const sameCanonicalImage = typeof offerImage.url === 'string' && typeof canonicalImageUrl === 'string' && offerImage.url === canonicalImageUrl;
  const alternateImage = primary && sameCanonicalImage ? '' : imageTag(offerImage, origins);
  if (primary) {
    const ratingValue = record(offer.facts).rating, rating = ratingMarkup(ratingValue);
    const ratingDisplay = rating ? `${rating}<span class="rating-value">${(ratingValue as number).toFixed(1)}</span><span class="review-count">(${escapeHtml(countText(record(offer.facts).review_count))})</span>` : '<span class="muted">Not rated</span>';
    return `<div class="rating">${ratingDisplay}</div><div class="price">${escapeHtml(price)}</div><div class="product-link-cell">${destination}</div><details class="offer-details"><summary>${escapeHtml(merchantLabel)} offer evidence</summary>${alternateImage ? `<div class="offer-image">${alternateImage}</div>` : ''}${evidence}<p>Merchant: ${escapeHtml(scalar(offer.merchant_id) ?? 'Unavailable')}</p><p>Offer reference: <code>${escapeHtml(offerRef || 'Unavailable')}</code></p></details>`;
  }
  return `<div class="merchant-option"><strong>${escapeHtml(merchantLabel)}</strong><span class="price">${escapeHtml(price)}</span><span class="currency">${escapeHtml(typeof offer.currency === 'string' && /^[A-Z]{3}$/.test(offer.currency) ? offer.currency : 'Currency unavailable')}</span>${destination}<details class="offer-details"><summary>Offer details</summary>${alternateImage ? `<div class="offer-image">${alternateImage}</div>` : ''}${evidence}<p>Offer reference: <code>${escapeHtml(offerRef || 'Unavailable')}</code></p></details></div>`;
}

function identityMarkup(value: unknown): string {
  const identity = record(value), fields = ['canonical_id', 'basis', 'gtin', 'manufacturer', 'model', 'variant'] as const;
  const rows = fields.flatMap(key => {
    const text = scalar(identity[key]);
    return text !== null && text !== '' ? [`<li><strong>${escapeHtml(key.replaceAll('_', ' '))}:</strong> ${escapeHtml(text)}</li>`] : [];
  });
  return rows.length ? `<details><summary>Product identity</summary><ul>${rows.join('')}</ul></details>` : '';
}
function notesMarkup(label: string, value: unknown): string {
  const notes = values(value).flatMap(item => {
    const text = scalar(item);
    return text !== null && text.trim() ? [`<li>${escapeHtml(text)}</li>`] : [];
  });
  return notes.length ? `<details><summary>${escapeHtml(label)} (${notes.length})</summary><ul>${notes.join('')}</ul></details>` : '';
}
function freshnessMarkup(value: unknown): string {
  const rows = values(value).flatMap(entry => {
    const item = record(entry), field = scalar(item.field), source = scalar(item.source_id);
    if (field === null) return [];
    return [`<li><strong>${escapeHtml(field)}:</strong> ${source === null ? 'Source unavailable' : `source ${escapeHtml(source)}`} · checked ${escapeHtml(dateText(item.retrieved_at))} · expires ${escapeHtml(dateText(item.expires_at))}</li>`];
  });
  return rows.length ? `<section><h3>Field sources &amp; freshness</h3><ul>${rows.join('')}</ul></section>` : '';
}
function renderedProduct(itemValue: unknown, origins: Set<string>, index: number): string {
  const item = record(itemValue), product = record(item.product), links = values(item.links), offers = values(product.offers);
  const title = scalar(product.title) ?? 'Product title unavailable';
  const image = imageTag(product.thumbnail, origins);
  const primaryOffer = offers[0];
  const canonicalImageUrl = record(product.thumbnail).url;
  const offersMarkup = offers.slice(1).map(offer => renderOffer(offer, links, false, origins, canonicalImageUrl)).join('');
  const attributes = values(product.attributes).flatMap(value => {
    const item = record(value), name = scalar(item.name), text = scalar(item.value);
    return name !== null && text !== null ? [{name, text}] : [];
  });
  const compactSpecs = attributes.slice(0, 3).map(({name, text}) => {
    const plain = `${name}: ${text}`, short = plain.length > 84 ? `${plain.slice(0, 81).trimEnd()}…` : plain;
    return escapeHtml(short);
  });
  const keySpecs = compactSpecs.length ? `<div class="specs"><ul>${compactSpecs.map(text => `<li>${text}</li>`).join('')}</ul></div>` : `<div class="specs"><span class="muted">Specifications unavailable</span></div>`;
  const unverified = values(product.unverified_requirements).flatMap(value => { const text = scalar(value); return text?.trim() ? [text] : []; });
  const description = scalar(product.description)?.trim() ?? '';
  const shortDescription = description.length > 220 ? `${description.slice(0, 217).trimEnd()}…` : description;
  const productDetails = `${paragraph('Product rating', ratingText(product.rating))}${paragraph('Product reviews', countText(product.review_count))}${paragraph('Full product description', product.description)}${paragraph('Product reference', product.product_ref)}${paragraph('Product image expires', dateText(record(product.thumbnail).expires_at))}${freshnessMarkup(product.freshness)}${identityMarkup(product.identity)}${signalMarkup(product.signals)}${factsMarkup({ attributes: product.attributes, reviews: product.reviews })}${notesMarkup('Match reasons', product.match_reasons)}${notesMarkup('Unverified requirements', product.unverified_requirements)}<p>Product checked: ${escapeHtml(dateText(product.retrieved_at))} · Product expires: ${escapeHtml(dateText(product.expires_at))}</p>`;
  const otherOffers = offersMarkup ? `<div class="offer-list" aria-label="Other merchant offers">${offersMarkup}</div>` : '';
  return `<li class="product-row" data-rank="${index + 1}"><span class="rank">${String(index + 1).padStart(2, '0')}</span><article class="product-info"><div class="product-image">${image || '<span class="muted">Image unavailable</span>'}</div><div class="product-copy"><h2>${escapeHtml(title)}</h2>${shortDescription ? `<p>${escapeHtml(shortDescription)}</p>` : ''}<p class="mobile-specs">${compactSpecs.join(' · ') || 'Specifications unavailable'}</p>${unverified.length ? `<p class="unverified">Unverified: ${unverified.slice(0, 2).map(escapeHtml).join('; ')}${unverified.length > 2 ? ` · +${unverified.length - 2} more` : ''}</p>` : ''}<details class="product-source-details"><summary>Product source &amp; details</summary>${productDetails}</details></div></article>${primaryOffer ? renderOffer(primaryOffer, links, true, origins, canonicalImageUrl) : '<div class="rating muted">Not rated</div><div class="price muted">Price unavailable</div><div class="product-link-cell muted">Merchant unavailable</div>'}${keySpecs}${otherOffers}</li>`;
}

const css = `:root{--results-line:#4d7774}.page{max-width:1440px;margin:22px auto;padding:28px 28px 20px}.masthead{position:relative;display:grid;grid-template-columns:minmax(300px,46%) 1fr;gap:42px;align-items:center;margin-bottom:24px;padding-top:12px;min-height:144px}.brand{display:block;max-width:580px;filter:drop-shadow(0 0 3px #4aff75) drop-shadow(0 0 10px #26ec5799)}.brand img{width:100%;height:auto;display:block}.tagline p{font-size:30px;margin:0}.tagline span{display:block;color:var(--dim)}.horizon{position:absolute;right:0;bottom:0;max-width:45%;height:auto;z-index:-1}.results-heading{position:relative;padding:0 0 14px}.results-heading h1{font-size:34px;color:var(--mint);margin-bottom:8px}.results-heading p,.muted{color:var(--dim)}.products-table{border:1px solid var(--line);border-radius:12px;overflow:hidden}.table-head,.product-row{display:grid;grid-template-columns:42px minmax(240px,2fr) 155px minmax(130px,1.2fr) 115px 160px;align-items:stretch}.table-head{background:#072127;color:var(--mint);font-size:15px;text-align:center}.table-head span{padding:12px 5px;border-right:1px solid var(--line)}.products{list-style:none;margin:0;padding:0}.product-row{border-top:1px solid var(--line)}.product-row>*{padding:12px 9px;border-right:1px solid var(--line);min-width:0}.rank{text-align:center;color:var(--mint);font-size:23px}.product-info{grid-column:2;grid-row:1;display:flex;gap:14px}.product-image{width:100px;min-width:70px;min-height:90px;display:grid;place-items:center}.product-image img{max-width:100%;height:90px;object-fit:contain}.product-info h2{font-size:20px;color:var(--mint);overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}.product-info p{font-size:14px;color:var(--dim);margin-top:6px;overflow-wrap:anywhere}.rating,.price,.product-link-cell{display:flex;align-items:center;justify-content:center;text-align:center}.rating{grid-column:3;grid-row:1;font-size:13px;display:grid;grid-template-columns:22px auto;gap:0 9px;justify-content:center;align-content:center}.price{grid-column:5;grid-row:1;font-size:20px;color:var(--mint);overflow-wrap:anywhere}.product-link-cell{grid-column:6;grid-row:1;border-right:0}.product-row>.offer-details{grid-column:2/-1;grid-row:2}.product-row>.specs{grid-column:4;grid-row:1}.product-link{display:inline-block;border:1px solid var(--mint);border-radius:7px;padding:9px 10px;text-align:center;color:var(--mint);font-size:14px;line-height:1.3}.product-link:focus-visible,summary:focus-visible{outline:2px solid var(--mint);outline-offset:4px}.specs{font-size:13px;color:var(--dim);border-top:1px solid var(--results-line)}.specs ul{margin:0;padding-left:18px}.offer-list{grid-column:2/-1;border-top:1px solid var(--results-line);display:flex;flex-wrap:wrap;gap:8px;padding:8px 10px}.merchant-option{display:flex;align-items:center;gap:10px;flex-wrap:wrap;border:1px solid var(--results-line);border-radius:7px;padding:6px 8px;font-size:13px}.merchant-option .price{font-size:15px}.merchant-option .product-link{padding:6px 8px;font-size:12px}.merchant-option .offer-details{flex-basis:100%}.offer-details{border-top:1px solid var(--results-line);padding:8px 10px;font-size:13px;overflow-wrap:anywhere}.offer-details:first-child{border-top:0}.offer-details summary{color:var(--mint);cursor:pointer}.offer-details p{margin:6px 0}.offer-details .attributes,.offer-details .signals{padding-left:20px}.offer-details .offer-summary{margin-top:8px}.offer-details .product-link{margin:4px 0}.source-detail,.product-info details{font-size:12px;margin-top:8px}.product-source-details{max-width:100%;overflow-wrap:anywhere}.product-source-details>summary{color:var(--mint);cursor:pointer}.product-source-details h3{font-size:13px;color:var(--mint);margin:10px 0 4px}.product-source-details section{font-size:12px}.product-source-details ul{padding-left:18px}.product-copy{min-width:0}.unverified{color:var(--dim)}footer{display:flex;justify-content:space-between;gap:20px;padding:24px 0 8px;color:var(--dim);font-size:13px}footer nav{display:flex;gap:18px}#main-nav{position:absolute;right:0;top:-12px;display:flex;gap:32px}#main-nav a{color:#9be3df}.source-detail summary,.product-info summary{cursor:pointer;color:var(--mint)}.mobile-specs{display:none}.items{padding:0}.page header,.product-row{background:transparent;border-radius:0}.price,.rank{border-radius:0}.primary-merchant{font-weight:bold}@media(max-width:1100px) and (min-width:701px){.page{padding:20px}.table-head,.product-row{grid-template-columns:36px minmax(190px,2fr) 120px minmax(100px,1.2fr) 100px 140px}.product-info{gap:8px}.product-info h2{font-size:17px}.product-link{font-size:12px;padding:8px 4px}}@media(max-width:700px){.page{margin:0 auto;padding:20px 14px;max-width:650px}.masthead{display:flex;flex-wrap:wrap;justify-content:center;gap:0;padding:24px 0 0;margin-bottom:18px;min-height:0}.brand{width:calc(100% - 65px);max-width:400px}.tagline{display:none}.masthead:after{content:'';display:block;position:absolute;right:0;bottom:0;width:48%;height:45px;background:url('/static/horizon.svg') right bottom/contain no-repeat;z-index:-1}.masthead>.horizon{display:none}.results-heading h1{font-size:24px}.table-head{display:none}.products-table{border:0;overflow:visible}.products{display:grid;gap:10px}.product-row{position:relative;border:1.5px solid var(--line);border-radius:12px;display:grid;grid-template-columns:minmax(0,1fr) 85px 120px;gap:0 6px;padding:8px 9px;overflow:hidden}.product-row>*{border:0;padding:6px 2px}.rank{position:absolute;top:7px;left:9px;font-size:20px}.product-info{grid-column:1/-1;padding-left:34px;gap:9px;border-bottom:1px solid var(--results-line)}.product-image{width:76px;min-width:76px;min-height:84px}.product-image img{height:84px}.product-info h2{font-size:16px}.product-info p{font-size:12px}.product-info .mobile-specs{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}.product-info .product-rating{display:none}.rating{grid-column:1;grid-row:2;justify-content:start;font-size:11px;display:flex;gap:5px;justify-content:flex-start}.rating-value,.review-count{align-self:center}.price{grid-column:2;grid-row:2;font-size:16px;border-left:1px solid var(--results-line);border-right:1px solid var(--results-line)}.product-link-cell{grid-column:3;grid-row:2}.product-link{font-size:11px;padding:7px 4px}.specs{display:none}.offer-list{grid-column:1/-1}.offer-details{font-size:11px}.offer-details .product-link{font-size:11px}.product-row>.offer-details{grid-column:1/-1;grid-row:3}.product-row>.specs{display:none}.product-row .offer-list{grid-row:4}.product-row .offer-details[open]{padding:8px 2px}.offer-list{padding:6px 2px}.merchant-option{width:100%;gap:8px}footer{display:flex;flex-direction:column}footer nav{margin-left:0;gap:18px}#main-nav{gap:11px;font-size:12px}}@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}`;

const js = `(function(){var root=document.querySelector('[data-catalog-slug]');if(!root)return;var deadline=Number(root.getAttribute('data-catalog-expires'));function expired(){return !Number.isFinite(deadline)||Date.now()>=deadline}function clearCatalog(){var content=root.querySelector('[data-catalog-content]'),message=root.querySelector('[data-catalog-expired]');if(content)content.remove();if(message)message.hidden=false}function expireIfNeeded(){if(!expired())return false;clearCatalog();return true}if(expireIfNeeded())return;var delay=deadline-Date.now();setTimeout(clearCatalog,Math.min(delay,86400000));document.addEventListener('click',function(event){var target=event.target;if(!(target instanceof Element))return;var link=target.closest('a[href][data-offer-ref]');if(!link||!event.isTrusted)return;if(expireIfNeeded()){event.preventDefault();return}var payload=JSON.stringify({event:'merchant_click',slug:root.getAttribute('data-catalog-slug'),offer_ref:link.getAttribute('data-offer-ref')});var body=new Blob([payload],{type:'application/json'});if(!navigator.sendBeacon||!navigator.sendBeacon('/api/catalog-events',body)){fetch('/api/catalog-events',{method:'POST',headers:{'content-type':'application/json'},body:payload,keepalive:true,credentials:'same-origin'}).catch(function(){})}})}());`;

export const catalogListAssets: Record<string, { type: string; body: string }> = {
  '/static/v4-list.css': { type: 'text/css; charset=utf-8', body: css },
  '/static/v4-list.js': { type: 'text/javascript; charset=utf-8', body: js },
};

export function renderCatalogList(list: PublicListResult, slug: string): { html: string; imageOrigins: string[] } {
  if (list.status === 'expired') return { html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Expired list · AisleMarker</title><link rel="stylesheet" href="/static/base.css"><link rel="stylesheet" href="/static/v4-list.css"></head><body class="results-page"><div class="page"><header class="masthead"><a class="brand" href="/" aria-label="AisleMarker home"><img src="/static/wordmark.svg" alt="AisleMarker"></a><img class="horizon" src="/static/horizon.svg" alt=""></header><main><h1>This list has expired.</h1></main></div></body></html>`, imageOrigins: [] };
  const origins = new Set<string>();
  const items = values(list.items).map((item, index) => renderedProduct(item, origins, index)).join('');
  const disclosures = new Set(values(list.items).flatMap(item => values(record(item).links).flatMap(value => {
    const text = record(value).disclosure;
    return typeof text === 'string' && text.trim() ? [text] : [];
  })));
  const disclosureMarkup = disclosures.size ? `<section aria-label="Disclosures"><h2>Disclosures</h2><ul>${[...disclosures].map(value => `<li>${escapeHtml(value)}</li>`).join('')}</ul></section>` : '';
  const deadline = Date.parse(list.expiresAt), expiryAttr = Number.isFinite(deadline) ? String(deadline) : '';
  return { html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(list.label || 'Shopping list')} · AisleMarker</title><link rel="icon" href="/static/wordmark.svg" type="image/svg+xml"><link rel="stylesheet" href="/static/base.css"><link rel="stylesheet" href="/static/v4-list.css"><script src="/static/v4-list.js" defer></script></head><body class="results-page" data-catalog-slug="${escapeHtml(slug)}" data-catalog-expires="${escapeHtml(expiryAttr)}"><div class="page"><header class="masthead"><a class="brand" href="/" aria-label="AisleMarker home"><img src="/static/wordmark.svg" alt="AisleMarker"></a><div class="tagline"><p>The shortest route to the right shelf.</p><span>Independent product discovery</span></div><nav id="main-nav" aria-label="Main navigation"><a href="/#query">Search</a><a href="/#top-lists">Top Lists</a><a href="/about">About</a></nav><img class="horizon" src="/static/horizon.svg" alt=""></header><main id="main"><div data-catalog-content><section class="results-heading"><h1>${escapeHtml(list.label || 'Shopping list')}</h1><p>Published ${escapeHtml(dateText(list.publishedAt))} · Expires ${escapeHtml(dateText(list.expiresAt))}</p><p>Product information reflects the saved snapshot and may change.</p></section><div class="products-table"><div class="table-head" aria-hidden="true"><span>#</span><span>Product</span><span>Rating</span><span>Key Specs</span><span>Price</span><span>Merchant</span></div><ol class="products">${items}</ol></div>${disclosureMarkup}</div><p data-catalog-expired hidden>This list has expired.</p></main><footer><p>AisleMarker · Saved product information may change.</p><nav aria-label="Policies"><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/support">Support</a></nav></footer></div></body></html>`, imageOrigins: [...origins] };
}
