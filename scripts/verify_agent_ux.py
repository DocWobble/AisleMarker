"""Capture backend agent feedback with an isolated session and zero provider calls.

This transport harness is distinct from the installed connector UX tests. It
supplies stable session metadata explicitly and publishes one temporary test list.
Only compact, non-secret observations are saved; capabilities are never saved.
"""
import json
from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

import httpx

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'docs/agent-ux-backend-evidence.json'


def main():
    session = uuid4().hex
    evidence = {'verified_at': datetime.now(UTC).isoformat(),
                'surface': 'HTTPS MCP harness with explicit transport session metadata',
                'maximum_provider_calls': 0, 'observations': []}
    version = 0
    with httpx.Client(timeout=45) as client:
        def call(case, name, args):
            nonlocal version
            response = client.post('https://aislemarker.xyz/mcp',
                headers={'accept': 'application/json, text/event-stream',
                         'mcp-protocol-version': '2025-03-26'},
                json={'jsonrpc': '2.0', 'id': uuid4().hex, 'method': 'tools/call',
                      'params': {'name': name, 'arguments': {'contract_version': '2.0.0', **args},
                                 '_meta': {'openai/session': session}}})
            response.raise_for_status()
            try:
                envelope = response.json()
            except ValueError:
                envelope = next(json.loads(line[5:]) for line in response.text.splitlines()
                                if line.startswith('data:'))
            result = envelope['result']
            data = result['structuredContent']
            assert data['accounting']['dispatched_calls'] == 0, 'Unexpected provider dispatch'
            observation = {'case': case, 'tool': name, 'text': result['content'],
                           'isError': result.get('isError'), 'status': data['status'],
                           'accounting': data['accounting']}
            for key in ('error', 'results', 'publication', 'access_delivery'):
                if key in data:
                    observation[key] = data[key]
            if 'workspace' in data:
                version = data['workspace']['draft_version']
                observation['workspace_summary'] = {
                    key: data['workspace'].get(key) for key in
                    ('draft_version', 'label', 'active_list_id', 'expires_at')}
                observation['draft_count'] = len(data['workspace']['draft_product_refs'])
            if 'products' in data:
                observation['product_count'] = len(data['products'])
                observation['sample_products'] = [{key: p.get(key) for key in
                    ('title', 'description', 'attributes', 'reviews', 'detail_fields',
                     'match_reasons', 'unverified_requirements', 'freshness')}
                    for p in data['products'][:1]]
            if 'next_cursor' in data:
                observation['has_next_cursor'] = data['next_cursor'] is not None
            evidence['observations'].append(observation)
            OUTPUT.write_text(json.dumps(evidence, indent=2) + '\n')
            return data

        def mutation(**kw):
            return {'client_request_id': uuid4().hex, **kw}

        call('state_before_search', 'get_list_state', {})
        q = {'query_id': uuid4().hex, 'query': 'rolled oats', 'marketplace': 'US',
             'delivery_zip': '90042', 'sort': 'price_asc', 'max_results': 3}
        args = mutation(expected_draft_version=0, queries=[q], max_upstream_calls=0)
        found = call('cached_search', 'search_products', args)
        assert found['status'] == 'success' and len(found['products']) == 3
        version = found['workspace']['draft_version']
        call('identical_retry', 'search_products', args)
        call('same_identifier_changed_body', 'search_products', {**args, 'draft_mode': 'keep'})
        page = call('state_page_one', 'get_list_state', {'page_size': 2})
        call('state_page_two', 'get_list_state', {'page_size': 2, 'cursor': page['next_cursor']})
        for case, patch in [('unknown_sponsors_excluded', {'unknown_sponsorship': 'exclude'}),
                            ('whole_foods_filter', {'store': 'whole_foods'}),
                            ('fresh_filter', {'store': 'fresh'}),
                            ('unverified_required_feature', {'required_features': ['TEST_UNAVAILABLE_FEATURE']})]:
            call(case, 'search_products', mutation(expected_draft_version=version,
                queries=[{**q, **patch, 'query_id': uuid4().hex}], max_upstream_calls=0,
                draft_mode='keep'))
        missing = {**q, 'query_id': uuid4().hex, 'query': 'ux uncached ' + uuid4().hex}
        call('uncached_zero_ceiling', 'search_products', mutation(expected_draft_version=version,
            queries=[missing], max_upstream_calls=0, draft_mode='keep'))
        call('partial_batch', 'search_products', mutation(expected_draft_version=version,
            queries=[{**q, 'query_id': uuid4().hex}, missing], max_upstream_calls=0, draft_mode='keep'))
        call('invalid_raw_provider_argument', 'search_products', mutation(expected_draft_version=version,
            queries=[{**q, 'rh': 'n:123'}], max_upstream_calls=0))
        call('stale_edit', 'edit_list', mutation(expected_draft_version=0, product_refs=[]))
        refs = [p['product_ref'] for p in found['products'][:2]]
        edited = call('edit_selection', 'edit_list', mutation(expected_draft_version=version,
            product_refs=refs, label='UX review - cached oats'))
        version = edited['workspace']['draft_version']
        published = call('publish_new', 'publish_list', mutation(expected_draft_version=version,
            expected_revision=0, create_new=True))
        assert published['status'] == 'success', published
        pub = published['publication']
        republished = call('replace_active_publication', 'publish_list',
            mutation(expected_draft_version=version, expected_revision=pub['revision']))
        assert republished['publication']['results_url'] == pub['results_url']
        assert republished['publication']['expires_at'] == pub['expires_at']
        public_page = client.get(pub['results_url'])
        evidence['published_page'] = {'url': pub['results_url'], 'status': public_page.status_code,
            'affiliate_disclosure_present': 'As an Amazon Associate' in public_page.text,
            'source_deadline_unchanged_on_republish': True}
        cleared = call('clear_draft', 'edit_list', mutation(expected_draft_version=version,
            product_refs=[]))
        call('empty_publish', 'publish_list', mutation(
            expected_draft_version=cleared['workspace']['draft_version'],
            expected_revision=republished['publication']['revision']))
        final = call('final_state', 'get_list_state', {'page_size': 30})
        evidence['final_quota'] = final['accounting']['quota_remaining']
        evidence['status'] = 'completed'
        OUTPUT.write_text(json.dumps(evidence, indent=2) + '\n')
        print(json.dumps({'observations': len(evidence['observations']),
                          'provider_calls': 0, 'quota': evidence['final_quota'],
                          'public_page': evidence['published_page']}, indent=2))


if __name__ == '__main__':
    main()
