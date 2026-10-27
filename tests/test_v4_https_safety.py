import pytest

from scripts.verify_v4_https import assert_zero_budget_result, rpc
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
