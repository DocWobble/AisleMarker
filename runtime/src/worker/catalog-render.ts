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
function renderOffer(offerValue: unknown, links: unknown[], origins: Set<string>): string {
  const offer = record(offerValue), facts = record(offer.facts), source = record(offer.source);
  const offerRef = scalar(offer.offer_ref) ?? '', merchantId = scalar(offer.merchant_id) ?? '';
  const link = links.map(record).find(value => value.offer_ref === offerRef && value.merchant_id === merchantId);
  const merchantLabel = typeof link?.label === 'string' && link.label.trim() ? link.label : 'Merchant unavailable';
  const href = safeHttps(link?.url);
  const title = scalar(facts.title) ?? 'Title unavailable';
  const image = imageTag(facts.thumbnail, origins);
  const destination = href ? `<a href="${escapeHtml(href.href)}" rel="sponsored noopener noreferrer" data-offer-ref="${escapeHtml(offerRef)}">${escapeHtml(merchantLabel)}</a>` : `<span class="muted">${escapeHtml(merchantLabel)} — destination unavailable</span>`;
  const available = typeof offer.available === 'boolean' ? offer.available ? 'Available' : 'Unavailable' : 'Availability unknown';
  const sponsored = typeof offer.sponsored === 'boolean' ? offer.sponsored ? 'Sponsored' : 'Not marked sponsored' : 'Sponsorship unknown';
  const currency = typeof offer.currency === 'string' && /^[A-Z]{3}$/.test(offer.currency) ? offer.currency : 'Unavailable';
  const native = scalar(offer.native_id), merchant = scalar(offer.merchant_id);
  return `<section class="offer" data-offer-ref="${escapeHtml(offerRef)}"><h3>${escapeHtml(title)}</h3>${image}<p class="price">${escapeHtml(moneyText(offer.price, offer.currency))} · Currency ${escapeHtml(currency)}</p><p>Rating: ${escapeHtml(ratingText(facts.rating))} · Reviews: ${escapeHtml(countText(facts.review_count))}</p><p>${escapeHtml(available)} · ${escapeHtml(sponsored)}</p><p>Merchant: ${destination}</p>${paragraph('Merchant reference', merchant)}${paragraph('Native reference', native)}${paragraph('Source checked', dateText(source.retrieved_at))}${paragraph('Source expires', dateText(source.expires_at))}${signalMarkup(offer.signals)}${factsMarkup(facts)}</section>`;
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
function renderedProduct(itemValue: unknown, origins: Set<string>): string {
  const item = record(itemValue), product = record(item.product), links = values(item.links);
  const title = scalar(product.title) ?? 'Product title unavailable';
  const image = imageTag(product.thumbnail, origins);
  const offers = values(product.offers).map(offer => renderOffer(offer, links, origins)).join('');
  return `<li><article class="product"><h2>${escapeHtml(title)}</h2>${image}<p>${escapeHtml(scalar(product.description) ?? 'Description unavailable')}</p><p>Product rating: ${escapeHtml(ratingText(product.rating))} · Reviews: ${escapeHtml(countText(product.review_count))}</p>${paragraph('Product reference', product.product_ref)}${identityMarkup(product.identity)}${signalMarkup(product.signals)}${factsMarkup({ attributes: product.attributes, reviews: product.reviews })}${notesMarkup('Match reasons', product.match_reasons)}${notesMarkup('Unverified requirements', product.unverified_requirements)}<p>Product checked: ${escapeHtml(dateText(product.retrieved_at))} · Product expires: ${escapeHtml(dateText(product.expires_at))}</p><div class="offers">${offers}</div></article></li>`;
}

const css = `:root{color-scheme:light;font:16px/1.55 system-ui,sans-serif;color:#19332c;background:#f5f7f4}*{box-sizing:border-box}body{margin:0}.page{max-width:72rem;margin:auto;padding:1.5rem}header,article{background:#fff;border:1px solid #d8e1dc;border-radius:.8rem;padding:1.25rem}h1,h2,h3{line-height:1.2}h1{font-size:clamp(1.6rem,4vw,2.4rem)}h2{font-size:1.35rem}h3{font-size:1.05rem}.muted{color:#5e7069}.items{padding-left:1.5rem}.product{margin:.8rem 0 1.2rem}.offers{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr));gap:1rem}.offer{border:1px solid #d8e1dc;border-radius:.65rem;padding:1rem;overflow-wrap:anywhere}.offer img,.product>img{max-width:100%;width:auto;height:auto;max-height:12rem;object-fit:contain}.price{font-size:1.2rem;font-weight:700}.attributes,.signals,.disclosures{padding-left:1.3rem}a{color:#075c45;text-decoration-thickness:.08em}summary{cursor:pointer}.disclosure{font-size:.9rem;color:#43574f}@media(max-width:36rem){.page{padding:.75rem}header,article{padding:1rem}}`;
const js = `(function(){var root=document.querySelector('[data-catalog-slug]');if(!root)return;var deadline=Number(root.getAttribute('data-catalog-expires'));function expired(){return !Number.isFinite(deadline)||Date.now()>=deadline}function clearCatalog(){var content=root.querySelector('[data-catalog-content]'),message=root.querySelector('[data-catalog-expired]');if(content)content.remove();if(message)message.hidden=false}function expireIfNeeded(){if(!expired())return false;clearCatalog();return true}if(expireIfNeeded())return;var delay=deadline-Date.now();setTimeout(clearCatalog,Math.min(delay,86400000));document.addEventListener('click',function(event){var target=event.target;if(!(target instanceof Element))return;var link=target.closest('a[href][data-offer-ref]');if(!link||!event.isTrusted)return;if(expireIfNeeded()){event.preventDefault();return}var payload=JSON.stringify({event:'merchant_click',slug:root.getAttribute('data-catalog-slug'),offer_ref:link.getAttribute('data-offer-ref')});var body=new Blob([payload],{type:'application/json'});if(!navigator.sendBeacon||!navigator.sendBeacon('/api/catalog-events',body)){fetch('/api/catalog-events',{method:'POST',headers:{'content-type':'application/json'},body:payload,keepalive:true,credentials:'same-origin'}).catch(function(){})}})}());`;

export const catalogListAssets: Record<string, { type: string; body: string }> = {
  '/static/v4-list.css': { type: 'text/css; charset=utf-8', body: css },
  '/static/v4-list.js': { type: 'text/javascript; charset=utf-8', body: js },
};

export function renderCatalogList(list: PublicListResult, slug: string): { html: string; imageOrigins: string[] } {
  if (list.status === 'expired') return { html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Expired list · AisleMarker</title><link rel="stylesheet" href="/static/v4-list.css"></head><body><main class="page"><header><h1>AisleMarker</h1><p>This list has expired.</p></header></main></body></html>`, imageOrigins: [] };
  const origins = new Set<string>();
  const items = values(list.items).map(item => renderedProduct(item, origins)).join('');
  const disclosures = new Set(values(list.items).flatMap(item => values(record(item).links).flatMap(value => {
    const text = record(value).disclosure;
    return typeof text === 'string' && text.trim() ? [text] : [];
  })));
  const disclosureMarkup = disclosures.size ? `<section aria-label="Disclosures"><h2>Disclosures</h2><ul>${[...disclosures].map(value => `<li>${escapeHtml(value)}</li>`).join('')}</ul></section>` : '';
  const deadline = Date.parse(list.expiresAt), expiryAttr = Number.isFinite(deadline) ? String(deadline) : '';
  return { html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(list.label || 'Shopping list')} · AisleMarker</title><link rel="stylesheet" href="/static/v4-list.css"><script src="/static/v4-list.js" defer></script></head><body data-catalog-slug="${escapeHtml(slug)}" data-catalog-expires="${escapeHtml(expiryAttr)}"><main class="page"><div data-catalog-content><header><p>AisleMarker</p><h1>${escapeHtml(list.label || 'Shopping list')}</h1><p>Published ${escapeHtml(dateText(list.publishedAt))} · Expires ${escapeHtml(dateText(list.expiresAt))}</p><p>Product information reflects the saved snapshot and may change.</p></header><ol class="items">${items}</ol>${disclosureMarkup}</div><p data-catalog-expired hidden>This list has expired.</p></main></body></html>`, imageOrigins: [...origins] };
}
