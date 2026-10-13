import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from aislemarker.config import Settings
from aislemarker.main import create_app
from aislemarker.schemas import ProductSearchRequest


@pytest.mark.parametrize(
    "payload",
    [
        {"query": "x"},
        {"query": "test", "budget_max": float("nan")},
        {"query": "test", "marketplace": "UK"},
        {"query": "test", "max_results": 11},
        {"query": "https://evil.example"},
        {"query": "test", "required_features": ["x"] * 13},
        {"query": "test", "required_features": ["x" * 81]},
        {"query": "test", "code": "run code"},
    ],
)
def test_invalid_inputs(payload):
    with pytest.raises(ValidationError):
        ProductSearchRequest.model_validate(payload)


def test_production_fixture_and_paid_ceiling_guards():
    with pytest.raises(ValidationError):
        Settings(_env_file=None, app_env="production", catalog_provider="fixture")
    with pytest.raises(ValidationError):
        Settings(_env_file=None, serpapi_monthly_request_cap=251)


def test_abuse_origin_and_invalid_requests_do_not_consume(settings, store):
    settings.throttle_per_minute = 2
    with TestClient(create_app(settings)) as client:
        assert (
            client.post(
                "/api/search", json={"query": "dock"}, headers={"Origin": "https://evil.example"}
            ).status_code
            == 403
        )
        assert client.post("/api/search", json={"query": "x"}).status_code == 422
        assert client.post("/api/search", json={"query": "x"}).status_code == 422
        assert client.post("/api/search", json={"query": "dock"}).status_code == 429
        assert store.metrics()["provider_requests"] == []


def test_streamed_body_limit(settings, store):
    with TestClient(create_app(settings)) as client:
        oversized = client.post(
            "/api/search",
            content=iter([b"{" + b"x" * 8000, b"x" * 9000]),
            headers={"Content-Type": "application/json"},
        )
        assert oversized.status_code == 413
        assert store.metrics()["provider_requests"] == []
