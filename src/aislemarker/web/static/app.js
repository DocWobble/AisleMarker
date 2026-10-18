'use strict';
const form = document.querySelector('#search-form');
if (form) {
  const submit = form.querySelector('[type=submit]');
  const status = document.querySelector('#search-status');
  let pending = false;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || !form.reportValidity()) return;
    const data = new FormData(form);
    const request = {query: String(data.get('query')).trim(), publish: true};
    for (const key of ['category', 'budget_max']) {
      if (data.get(key)) request[key] = key === 'budget_max' ? Number(data.get(key)) : data.get(key);
    }
    for (const key of ['required_features', 'preferred_features', 'excluded_terms']) {
      request[key] = (data.get(key) || '').split(',').map(x => x.trim()).filter(Boolean);
    }
    pending = true; submit.disabled = true; status.textContent = 'Searching…';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 40000);
    try {
      const response = await fetch('/api/search', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(request), signal:controller.signal});
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 422) status.textContent = 'Check your search: ' + (Array.isArray(result.detail) ? result.detail.map(e => e.msg).join('; ') : 'Invalid search parameters.');
        else if (response.status === 429) status.textContent = `Please wait ${response.headers.get('Retry-After') || '60'} seconds before searching again.`;
        else status.textContent = result.message || 'Search unavailable. Please try again.';
        return;
      }
      if (result.results_url) {
        const url = new URL(result.results_url, location.origin);
        const local = ['127.0.0.1', 'localhost'].includes(location.hostname);
        if ((!local && url.origin !== location.origin) || !/^\/amzn\/[A-Za-z0-9_-]{12}$/.test(url.pathname) || url.search || url.hash) throw new Error('Invalid results URL');
        location.assign(url.pathname);
      } else status.textContent = result.message || 'No results page was returned. Please try again.';
    } catch { status.textContent = 'Search unavailable. Please try again.'; }
    finally { clearTimeout(timeout); pending = false; submit.disabled = false; }
  });
}
document.querySelectorAll('[data-query]').forEach(button => button.addEventListener('click', () => {
  const input = document.querySelector('#query');
  if (!input) return;
  input.value = button.dataset.query; input.focus(); input.scrollIntoView({block:'center'});
}));
const menu = document.querySelector('.menu-toggle');
if (menu) menu.addEventListener('click', () => {
  const open = menu.getAttribute('aria-expanded') !== 'true';
  menu.setAttribute('aria-expanded', String(open));
  document.querySelector('#main-nav').classList.toggle('open', open);
});
document.querySelectorAll('.panel-toggle,.expand-list').forEach(button => button.addEventListener('click', () => {
  const panel = button.closest('.top-panel');
  const open = !panel.classList.contains('expanded');
  panel.classList.toggle('expanded', open);
  panel.querySelectorAll('[aria-expanded]').forEach(b => b.setAttribute('aria-expanded', String(open)));
  const more = panel.querySelector('.mobile-more');
  if (more) more.textContent = open ? 'Show less' : `+ ${panel.querySelectorAll('.trend-list li').length - 3} more`;
}));
document.querySelectorAll('[data-sort]').forEach(button => button.addEventListener('click', () => {
  if (button.disabled) return;
  const list = document.querySelector('.products');
  const rows = [...list.querySelectorAll('.product-row')];
  rows.sort((a,b) => button.dataset.sort === 'price' ? ((a.dataset.price === undefined ? Infinity : Number(a.dataset.price)) - (b.dataset.price === undefined ? Infinity : Number(b.dataset.price))) || Number(a.dataset.rank) - Number(b.dataset.rank) : Number(a.dataset.rank) - Number(b.dataset.rank));
  rows.forEach(row => list.appendChild(row));
  document.querySelectorAll('[data-sort]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
}));
document.addEventListener('click', event => {
  const link = event.target.closest('a[data-asin]');
  if (!link || !event.isTrusted) return;
  const payload = JSON.stringify({search_id:link.dataset.searchId, asin:link.dataset.asin});
  try { navigator.sendBeacon('/api/events', new Blob([payload], {type:'application/json'})); } catch { /* Navigation is independent of telemetry. */ }
});
