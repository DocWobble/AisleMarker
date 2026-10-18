import json

from fastapi.testclient import TestClient

from aislemarker.config import Settings
from aislemarker.main import create_app
from aislemarker.providers.display import number
from aislemarker.ranking import rank_products
from aislemarker.schemas import CatalogProduct, ProductSearchRequest
from aislemarker.telemetry import TOP_GROUPS, top_groups
from aislemarker.web.routes import TEMPLATES


def test_rating_meter_preserves_every_tenth():
    template = TEMPLATES.env.from_string("{% from 'rating.html' import rating_bar %}{{ rating_bar(value) }}")
    for tenth in range(51):
        html = template.render(value=tenth / 10)
        assert f"{tenth / 10:.1f} out of 5 stars" in html
        fills = [int(part.split('"')[0]) for part in html.split("rating-fill fill-")[1:]]
        assert len(fills) == 5
        assert sum(fills) == tenth


def test_price_budget_filters_and_missing_price_is_unknown():
    products = [
        CatalogProduct(asin=f"B00000000{i}", source="serpapi", price=price, is_sponsored=False)
        for i, price in enumerate([99.99, 100.01, None], 1)
    ]
    ranked = rank_products(products, ProductSearchRequest(query="dock", budget_max=100))
    assert [row.asin for row in ranked] == ["B000000001", "B000000003"]
    assert ranked[0].unverified_requirements == []
    assert "price unavailable" in ranked[1].unverified_requirements[0]
    assert number(float("nan")) is None
    assert number(True) is None
    assert number(5.1, maximum=5) is None


def test_top_lists_use_observed_counts_and_deterministic_order():
    labels = TOP_GROUPS[0][3]
    groups = top_groups([(labels[0], 12), (labels[1], 18), ("private query", 10000)])
    assert groups[0]["entries"] == [(labels[1], 18), (labels[0], 12)]
    assert all(not group["entries"] for group in groups[1:])
    assert len(top_groups([])) == 4


def test_pre_affiliate_public_pages(settings, store):
    settings.amazon_associates_tag = ""
    settings.support_email = "hello@aislemarker.xyz"
    with TestClient(create_app(settings)) as browser:
        home = browser.get("/").text
        assert "As an Amazon Associate" not in home
        assert "Top 10 Desk Accessories" in home
        assert "19K" not in home
        for route in [
            "/",
            "/about",
            "/privacy",
            "/terms",
            "/support",
            "/static/wordmark.svg",
            "/static/fonts/ShareTechMono-Regular.ttf",
        ]:
            assert browser.get(route).status_code == 200
        assert "hello@aislemarker.xyz" in browser.get("/support").text
    config = Settings(
        _env_file=None,
        app_env="production",
        catalog_provider="serpapi",
        support_email="hello@aislemarker.xyz",
    )
    assert config.amazon_associates_tag == ""


def test_nested_product_data_cannot_leak_links_or_credentials(service):
    secret = "NESTED_TEST_SECRET"
    service.settings.serpapi_api_key = secret
    raw = {
        "offers": [{"url": "https://www.amazon.com/dp/B000000001?tag=evil-20", "price": 12.3}],
        "title": secret,
    }
    output = json.dumps(service.safe_mcp_data(raw))
    assert "amazon.com" not in output and "tag=" not in output and secret not in output
    assert "12.3" in output


def test_zero_price_is_displayed_and_sortable(settings, store):
    import httpx

    settings.catalog_provider = "serpapi"
    settings.serpapi_api_key = "OFFLINE_TEST_KEY"
    payload = {
        "organic_results": [
            {
                "asin": "B000000001",
                "title": "TEST zero-price result",
                "extracted_price": 0,
                "rating": 0,
                "reviews": 0,
                "sponsored": False,
            }
        ]
    }
    client = httpx.AsyncClient(transport=httpx.MockTransport(lambda _: httpx.Response(200, json=payload)))
    with TestClient(create_app(settings, client=client)) as browser:
        result = browser.post("/api/search", json={"query": "dock"}).json()
        page = browser.get("/amzn/" + result["search_id"]).text
        assert "$0.00" in page
        assert 'data-price="0.0"' in page
        price_button = page.split('data-sort="price"', 1)[1].split(">", 1)[0]
        assert "disabled" not in price_button
        assert "0.0 out of 5 stars" in page
        assert "(0)" in page
