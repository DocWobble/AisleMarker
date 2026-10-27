import pytest

from scripts.verify_v4_https import rpc


class NeverPost:
    def post(self, *args, **kwargs):
        raise AssertionError('Unsafe request reached the network')


def test_https_verifier_refuses_any_paid_search():
    with pytest.raises(ValueError, match='zero'):
        rpc(NeverPost(), 'tools/call', {'name': 'search_products', 'arguments': {'max_upstream_calls': 1}}, 'TEST_ONLY')


def test_https_verifier_refuses_foreign_path():
    with pytest.raises(ValueError, match='endpoint'):
        rpc(NeverPost(), 'tools/list', {}, 'TEST_ONLY', path='https://merchant.example/')
