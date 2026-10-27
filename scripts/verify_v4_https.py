"""HTTPS/OAuth acceptance on the deployed v4 route, with a hard zero-provider ceiling."""
import base64
import hashlib
import itertools
import json
import re
from datetime import UTC, datetime
from pathlib import Path
from urllib.parse import urlsplit
from uuid import uuid4

import httpx

if __package__:
    from .verify_worker import BASE, oauth_grant, require, response_message
else:
    from verify_worker import BASE, oauth_grant, require, response_message

ROOT = Path(__file__).resolve().parents[1]
_IDS = itertools.count(1)


def digest(value):
    return hashlib.sha256(value).hexdigest()


def rpc(client, method, params, token=None, path='/mcp/v4'):
    if path not in {'/mcp', '/mcp/v4'}:
        raise ValueError('Only the owned MCP endpoint is permitted')
    if (method == 'tools/call' and params.get('name') == 'search_products'
            and params.get('arguments', {}).get('max_upstream_calls') != 0):
        raise ValueError('HTTPS verification requires an explicit zero-provider ceiling')
    request_id = next(_IDS)
    headers = {'content-type': 'application/json', 'accept': 'application/json, text/event-stream',
               'mcp-protocol-version': '2025-03-26'}
    if token:
        headers['authorization'] = f'Bearer {token}'
    response = client.post(BASE + path, headers=headers,
                           json={'jsonrpc': '2.0', 'id': request_id, 'method': method, 'params': params})
    if not token:
        return response
    require(response.status_code == 200, f'Authenticated {path} {method} HTTP status failed')
    return response_message(response, request_id)['result']


def assert_zero_budget_result(result, expected_query_id):
    require(isinstance(result, dict) and result.get('status') == 'error',
            'Zero-budget search status was not error')
    require(result.get('products') == [], 'Zero-budget search returned products')
    accounting = result.get('accounting')
    require(isinstance(accounting, dict) and accounting.get('reserved_calls') == 0
            and accounting.get('dispatched_calls') == 0, 'Zero-budget accounting mismatch')
    outcomes = result.get('results')
    require(isinstance(outcomes, list) and len(outcomes) == 1,
            'Zero-budget search did not return exactly one query outcome')
    outcome = outcomes[0]
    require(isinstance(outcome, dict) and outcome.get('query_id') == expected_query_id
            and outcome.get('status') == 'error' and outcome.get('pages_completed') == 0,
            'Zero-budget query outcome mismatch')
    query_error = outcome.get('error')
    require(isinstance(query_error, dict) and query_error.get('code') == 'call_limit_reached',
            'Zero-budget query did not report call_limit_reached')
    require(outcome.get('product_refs') == [] and outcome.get('matches') == [],
            'Zero-budget query returned product matches')
    sources = outcome.get('sources')
    require(isinstance(sources, list) and len(sources) > 0,
            'Zero-budget query returned no source outcomes')
    require(all(isinstance(source, dict)
                and source.get('status') == 'not_dispatched'
                and source.get('pages_completed') == 0
                and isinstance(source.get('error'), dict)
                and source['error'].get('code') == 'call_limit_reached'
                for source in sources), 'Zero-budget source outcomes mismatch')


def verify():
    evidence = {'observed_at': datetime.now(UTC).isoformat(), 'provider_ceiling': 0,
                'actual_host_visit': False, 'routes': [], 'assets': []}
    target = ROOT / 'docs/v4/evidence/T13-https.json'
    try:
        headers = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/139.0.0.0 Safari/537.36'}
        with httpx.Client(headers=headers, timeout=30, follow_redirects=False) as client:
            assets = json.loads((ROOT / 'dist/runtime/assets.json').read_text())['assets']
            assets['/privacy'] = json.loads((ROOT / 'runtime/src/worker/privacy.generated.json').read_text())
            for path, asset in assets.items():
                require(path.startswith('/') and not path.startswith('//'), 'Expected contained own-origin asset')
                response = client.get(BASE + path)
                expected = digest(base64.b64decode(asset['body']))
                require(response.status_code == 200 and digest(response.content) == expected, f'Asset mismatch: {path}')
                require(response.headers.get('x-content-type-options') == 'nosniff', f'Asset nosniff missing: {path}')
                require(response.headers.get('strict-transport-security') == 'max-age=31536000', f'Asset HSTS missing: {path}')
                evidence['assets'].append({'path': path, 'status': 200, 'sha256': expected})
            health = client.get(BASE + '/healthz')
            require(health.status_code == 200 and health.json().get('catalog_configured') is True, 'Health/configuration failed')
            evidence['health'] = health.json()
            for path in ['/list/' + '0' * 32, '/amzn/nonexistent-list', '/__fixture/clock', '/__fixture/reset']:
                response = client.get(BASE + path)
                require(response.status_code == 404, f'Unknown/test route exposed: {path}')
                evidence['routes'].append({'path': path, 'status': response.status_code})
            clock = client.post(BASE + '/__fixture/clock', json={'now': 0, 'freeze': True})
            require(clock.status_code == 404, 'Fixture clock POST exposed')
            unauth = rpc(client, 'tools/list', {})
            require(unauth.status_code == 401, 'v4 authentication missing')
            evidence['unauthenticated_v4'] = 401
            challenge = re.search(r'resource_metadata="([^"]+)"', unauth.headers.get('www-authenticate', ''), re.IGNORECASE)
            require(challenge is not None, 'Protected resource metadata challenge missing')
            metadata_url = challenge.group(1)
            parsed = urlsplit(metadata_url)
            require(parsed.scheme == 'https' and parsed.netloc == urlsplit(BASE).netloc
                    and parsed.path.startswith('/.well-known/oauth-protected-resource'), 'Foreign resource metadata URL')
            resource_response = client.get(metadata_url)
            require(resource_response.status_code == 200, 'Protected resource metadata unavailable')
            protected = resource_response.json()
            require(protected.get('resource') == BASE + '/mcp' and BASE in protected.get('authorization_servers', []), 'Resource/audience metadata differs')
            server_response = client.get(BASE + '/.well-known/oauth-authorization-server')
            require(server_response.status_code == 200, 'Authorization server discovery unavailable')
            server = server_response.json()
            require(server.get('issuer', '').rstrip('/') == BASE, 'OAuth issuer differs')
            for key, suffix in [('authorization_endpoint', '/authorize'), ('token_endpoint', '/oauth/token'), ('registration_endpoint', '/oauth/register')]:
                require(server.get(key) == BASE + suffix, 'OAuth endpoint metadata differs')
            require('S256' in server.get('code_challenge_methods_supported', []), 'PKCE S256 unavailable')
            evidence['oauth_discovery'] = {'resource_metadata_url': metadata_url, 'resource': protected['resource'],
                                           'issuer': server['issuer'], 'pkce_s256': True}
            first = oauth_grant(client, 'V4 HTTPS release QA - zero provider')
            init = rpc(client, 'initialize', {'protocolVersion': '2025-03-26', 'capabilities': {},
                                            'clientInfo': {'name': 'TEST_V4_ZERO_PROVIDER_QA', 'version': '4'}}, first)
            frozen = json.loads((ROOT / 'docs/v4/freeze/manifest.json').read_text())
            definitions = json.loads((ROOT / 'docs/v4/contracts/tools.json').read_text())
            discovery = rpc(client, 'tools/list', {}, first)['tools']
            require(discovery == definitions['tools'], 'Actual v4 discovery differs from frozen schema')
            tool_sha = digest(json.dumps(discovery, ensure_ascii=False, separators=(',', ':')).encode())
            instruction_sha = digest(init['instructions'].encode())
            require(tool_sha == frozen['tools_sha256'], 'Frozen discovery hash differs')
            require(instruction_sha == frozen['instructions_sha256'], 'Frozen instructions hash differs')
            evidence['tools'] = [tool['name'] for tool in discovery]
            evidence['discovery_sha256'] = tool_sha
            evidence['instructions_sha256'] = instruction_sha
            legacy = rpc(client, 'tools/list', {}, first, path='/mcp')['tools']
            expected_legacy = json.loads((ROOT / 'docs/runtime-contracts/tools.json').read_text())['tools']
            require(legacy == expected_legacy, 'Existing MCP discovery changed')
            evidence['legacy_tools'] = [tool['name'] for tool in legacy]
            unknown = rpc(client, 'tools/call', {'name': 'get_product_details', 'arguments': {}}, first)
            require(unknown.get('isError') is True, 'Undisclosed detail command acted')
            session = uuid4().hex
            meta = {'openai/session': session}

            def call(name, arguments, bearer=first):
                return rpc(client, 'tools/call', {'name': name, 'arguments': arguments, '_meta': meta}, bearer)['structuredContent']

            opened = call('open_workspace', {'contract_version': '4.0.0', 'client_request_id': uuid4().hex, 'action': 'create'})
            require(opened['status'] == 'success', 'v4 workspace creation failed')
            wid = opened['workspace']['workspace_id']
            state = call('get_list_state', {'contract_version': '4.0.0'})
            require(state['status'] == 'success' and state['workspace']['workspace_id'] == wid, 'Cross-request session persistence failed')
            require(not state['products'] and not state['publications'], 'Fresh QA workspace not empty')
            zero_query_id = uuid4().hex
            zero = call('search_products', {'contract_version': '4.0.0', 'client_request_id': uuid4().hex,
                                           'expected_draft_version': state['workspace']['draft_version'], 'draft_mode': 'keep',
                                           'max_upstream_calls': 0,
                                           'queries': [{'query_id': zero_query_id, 'query': 'TEST zero-call release miss ' + uuid4().hex, 'max_results': 2}]})
            assert_zero_budget_result(zero, zero_query_id)
            second = oauth_grant(client, 'V4 unrelated grant QA - zero provider')
            denied = call('get_list_state', {'contract_version': '4.0.0', 'workspace_id': wid}, second)
            require(denied['status'] == 'error' and denied['error']['code'] == 'capability_invalid', 'Unrelated grant reached victim state')
            evidence['oauth_pkce'] = 'DCR/consent-cookie/PKCE/code/token succeeded; no redirect followed off-origin'
            evidence['session'] = {'workspace_sha256': digest(wid.encode()), 'persisted_across_requests': True,
                                   'unrelated_grant_error': denied['error']['code']}
            evidence['zero_budget'] = {'status': zero['status'], 'error': zero['results'][0]['error']['code'],
                                       'source_errors': [source['error']['code'] for source in zero['results'][0]['sources']],
                                       'reserved_calls': zero['accounting']['reserved_calls'], 'dispatched_calls': zero['accounting']['dispatched_calls']}
            evidence['unadvertised_detail'] = 'rejected'
            evidence['passed'] = True
    except Exception as error:
        evidence['passed'] = False
        evidence['error_type'] = type(error).__name__
        target.write_text(json.dumps(evidence, indent=2) + '\n')
        raise
    target.write_text(json.dumps(evidence, indent=2) + '\n')
    print(json.dumps({'passed': True, 'assets': len(evidence['assets']), 'discovery_sha256': evidence['discovery_sha256'],
                      'zero_budget': evidence['zero_budget'], 'actual_host_visit': False}))


if __name__ == '__main__':
    try:
        verify()
    except Exception as error:  # noqa: BLE001 - don't echo ephemeral OAuth responses or credentials
        print(f'v4 HTTPS verification failed ({type(error).__name__}); inspect sanitized evidence.')
        raise SystemExit(1) from None
