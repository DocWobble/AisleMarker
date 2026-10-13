'use strict';
const form = document.querySelector('#search-form');
if (form) form.addEventListener('submit', async event => {
  event.preventDefault();
  const status = document.querySelector('#search-status');
  const button = form.querySelector('button');
  const data = new FormData(form);
  const request = {query: data.get('query')};
  for (const key of ['category', 'budget_max']) {
    if (data.get(key)) request[key] = key === 'budget_max' ? Number(data.get(key)) : data.get(key);
  }
  for (const key of ['required_features', 'preferred_features', 'excluded_terms']) {
    request[key] = (data.get(key) || '').split(',').map(x => x.trim()).filter(Boolean);
  }
  button.disabled = true; status.textContent = 'Searching…';
  try {
    const response = await fetch('/api/search', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(request)});
    const result = await response.json();
    if (result.results_url) {
      const url = new URL(result.results_url);
      // Use the canonical local path during development as well as production.
      window.location.assign(url.pathname);
    } else status.textContent = result.message || 'Invalid search parameters. Check your inputs.';
  } catch { status.textContent = 'Search unavailable. Please try again.'; }
  finally { button.disabled = false; }
});
// Deliberate trusted human click only. Telemetry never follows or fetches Amazon.
document.addEventListener('click', event => {
  const link = event.target.closest('a[data-asin]');
  if (!link || !event.isTrusted) return;
  const payload = JSON.stringify({search_id:link.dataset.searchId, asin:link.dataset.asin});
  navigator.sendBeacon('/api/events', new Blob([payload], {type:'application/json'}));
});
