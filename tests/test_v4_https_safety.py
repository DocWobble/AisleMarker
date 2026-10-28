import hashlib
import json

import pytest

from scripts.verify_v4_https import (
    RUNTIME_HELP_GUIDANCE,
    RUNTIME_HELP_MARKER,
    assert_zero_budget_result,
    rpc,
    verify_runtime_instructions,
)
from scripts.verify_worker import VerificationError


class NeverPost:
    def post(self, *args, **kwargs):
        raise AssertionError('Unsafe request reached the network')


def test_https_verifier_refuses_any_paid_search():
    with pytest.raises(ValueError, match='zero'):
        rpc(NeverPost(), 'tools/call', {'name': 'search_products', 'arguments': {'max_upstream_calls': 1}}, 'TEST_ONLY')


def test_https_verifier_refuses_foreign_path():
    with pytest.raises(ValueError, match='endpoint'):
        rpc(NeverPost(), 'tools/list', {}, 'TEST_ONLY', path='https://merchant.example/')


def help_fixture():
    tools = [
        {'name': 'search_products', 'description': 'Search.',
         'inputSchema': {'required': ['query'], 'properties': {'query': {}, 'limit': {}}},
         'annotations': {'readOnlyHint': True}},
        {'name': 'get_list_state', 'description': 'Read state.',
         'inputSchema': {'properties': {}}, 'annotations': {'readOnlyHint': True}},
    ]
    payload = {
        'help_version': 1,
        'argument_schema_source': 'tools/list',
        'catalogs': [
            {'merchant_id': 'market-x', 'label': 'Market X',
             'search_selector': {'merchant_filter': ['market-x']},
             'supported_markets': [{'country': 'US', 'currency': 'USD'}]},
        ],
        'commands': [
            {'name': 'search_products', 'description': 'Search.', 'required_arguments': ['query'],
             'optional_arguments': ['limit'], 'annotations': {'readOnlyHint': True}},
            {'name': 'get_list_state', 'description': 'Read state.', 'required_arguments': [],
             'optional_arguments': [], 'annotations': {'readOnlyHint': True}},
        ],
    }
    base = 'Frozen base instructions.'
    full = base + RUNTIME_HELP_GUIDANCE + RUNTIME_HELP_MARKER + json.dumps(payload, separators=(',', ':'))
    return base, tools, payload, full


def test_runtime_help_accepts_frozen_base_guidance_commands_and_catalog():
    base, tools, _, full = help_fixture()
    frozen_base_sha = hashlib.sha256(base.encode()).hexdigest()
    result = verify_runtime_instructions(full, base, frozen_base_sha, tools)
    assert result['base_instructions_sha256'] == frozen_base_sha
    assert result['initialized_instructions_sha256'] == hashlib.sha256(full.encode()).hexdigest()
    help_json = full.split(RUNTIME_HELP_MARKER, 1)[1]
    assert result['runtime_help_sha256'] == hashlib.sha256(help_json.encode()).hexdigest()


@pytest.mark.parametrize('change', [
    lambda full, base: full.replace(base, 'altered base'),
    lambda full, base: full.replace(RUNTIME_HELP_GUIDANCE, '\nChanged guidance.'),
    lambda full, base: full + RUNTIME_HELP_MARKER + '{}',
    lambda full, base: full.replace('"help_version":1', '"help_version":2'),
    lambda full, base: full.replace('"help_version":1', '"help_version":true'),
    lambda full, base: full.replace('"argument_schema_source":"tools/list"', '"argument_schema_source":"elsewhere"'),
    lambda full, base: full.replace('"optional_arguments":["limit"]', '"optional_arguments":[]'),
    lambda full, base: full.replace('"merchant_filter":["market-x"]', '"merchant_filter":["other"]'),
    lambda full, base: full.replace('"supported_markets":[{"country":"US","currency":"USD"}]',
                                    '"supported_markets":[{"country":"US","currency":"USD"},{"country":"US","currency":"USD"}]'),
    lambda full, base: full.replace('"label":"Market X"', '"label":""'),
    lambda full, base: full.replace('"label":"Market X"', '"label":"Market X","api_key":"secret"'),
    lambda full, base: full.replace('"label":"Market X"', '"label":"Market X","provider_url":"https://example.test"'),
])
def test_runtime_help_rejects_changed_or_unsafe_payload(change):
    base, tools, _, full = help_fixture()
    frozen_base_sha = hashlib.sha256(base.encode()).hexdigest()
    with pytest.raises(VerificationError):
        verify_runtime_instructions(change(full, base), base, frozen_base_sha, tools)


def test_runtime_help_allows_configured_catalogs_to_be_empty():
    base, tools, _, full = help_fixture()
    full = full.replace('"catalogs":[{"merchant_id":"market-x","label":"Market X","search_selector":{"merchant_filter":["market-x"]},"supported_markets":[{"country":"US","currency":"USD"}]}]',
                        '"catalogs":[]')
    verify_runtime_instructions(full, base, hashlib.sha256(base.encode()).hexdigest(), tools)


def test_runtime_help_rejects_duplicate_catalog_merchant_keys():
    base, tools, payload, _ = help_fixture()
    payload['catalogs'].append(dict(payload['catalogs'][0]))
    full = base + RUNTIME_HELP_GUIDANCE + RUNTIME_HELP_MARKER + json.dumps(payload, separators=(',', ':'))
    with pytest.raises(VerificationError, match='merchant keys are duplicated'):
        verify_runtime_instructions(full, base, hashlib.sha256(base.encode()).hexdigest(), tools)


def zero_budget_contract():
    return {
        'status': 'error',
        'products': [],
        'accounting': {'reserved_calls': 0, 'dispatched_calls': 0},
        'results': [{
            'query_id': 'query-test-0', 'status': 'error', 'product_refs': [], 'matches': [],
            'pages_completed': 0, 'error': {'code': 'call_limit_reached'},
            'sources': [
                {'source_id': 'provider_one', 'status': 'not_dispatched', 'pages_completed': 0,
                 'error': {'code': 'call_limit_reached'}},
                {'source_id': 'provider_two', 'status': 'not_dispatched', 'pages_completed': 0,
                 'error': {'code': 'call_limit_reached'}},
            ],
        }],
    }


def test_zero_budget_result_accepts_actual_structured_query_and_source_errors():
    result = zero_budget_contract()
    assert_zero_budget_result(result, 'query-test-0')


@pytest.mark.parametrize('mutate', [
    lambda value: value['results'][0].update(error={'code': 'provider_unavailable'}),
    lambda value: value['results'][0]['sources'][0].update(error={'code': 'unsupported_filter'}),
    lambda value: value['accounting'].update(reserved_calls=1),
    lambda value: value['accounting'].update(dispatched_calls=1),
    lambda value: value['results'][0].update(sources=[]),
    lambda value: value['results'][0].update(product_refs=['product-test']),
])
def test_zero_budget_result_rejects_wrong_errors_counts_empty_sources_or_products(mutate):
    result = zero_budget_contract()
    mutate(result)
    with pytest.raises(VerificationError):
        assert_zero_budget_result(result, 'query-test-0')


@pytest.mark.parametrize('name', ['../outside.json', '/tmp/outside.json', 'existing.json'])
def test_verification_refuses_unsafe_or_existing_report_before_network(tmp_path, monkeypatch, name):
    from scripts import verify_v4_https as verifier

    evidence = tmp_path / 'docs/v4/evidence'
    evidence.mkdir(parents=True)
    (evidence / 'existing.json').write_text('preserved evidence')
    monkeypatch.setattr(verifier, 'ROOT', tmp_path)
    monkeypatch.setattr(verifier.httpx, 'Client', lambda **kwargs: pytest.fail('network reached'))
    with pytest.raises(ValueError):
        verifier.verify(name)
    assert (evidence / 'existing.json').read_text() == 'preserved evidence'
