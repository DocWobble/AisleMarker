from aislemarker.ranking import rank_products
from aislemarker.schemas import CatalogProduct, ProductSearchRequest


def product(asin="B000000001", **kwargs):
    return CatalogProduct(asin=asin, source="test", is_sponsored=False, **kwargs)


def test_exclusion_dedup_and_unknowns():
    products = [
        product(source_position=2, title="Dock", attributes={"ports": "HDMI USB-C"}),
        product(source_position=3),
        product("B000000002", source_position=1, title="Excluded dock"),
        product("B000000003", source_position=4, title="Dock"),
    ]
    request = ProductSearchRequest(query="dock", excluded_terms=["Excluded"], required_features=["40Gbps"])
    ranked = rank_products(products, request)
    assert [r.asin for r in ranked] == ["B000000001", "B000000003"]
    assert all(r.unverified_requirements == ["40Gbps"] for r in ranked)
    assert ranked == rank_products(list(reversed(products)), request)


def test_preferred_weights_and_no_title_inference():
    first = product(source_position=1, title="40Gbps HDMI")
    second = product("B000000002", source_position=2, attributes={"ports": "HDMI"})
    request = ProductSearchRequest(query="dock", required_features=["40Gbps"], preferred_features=["HDMI"])
    ranked = rank_products([first, second], request)
    assert ranked[0].asin == second.asin
    assert ranked[0].unverified_requirements == ["40Gbps"]
    assert rank_products([first, second], request, preferred_weight=0)[0].asin == first.asin


def test_sponsored_excluded_unknown_flagged_and_penalized():
    ads = [
        CatalogProduct(asin="B000000001", source="test", is_sponsored=True),
        CatalogProduct(asin="B000000002", source="test"),
        product("B000000003"),
    ]
    ranked = rank_products(ads, ProductSearchRequest(query="dock"))
    assert [r.asin for r in ranked] == ["B000000003", "B000000002"]
    assert ranked[1].unverified_requirements == ["Sponsorship status unverified"]
    assert ranked[1].score < ranked[0].score


def test_explicit_contradiction_is_excluded():
    records = [
        product(attributes={"ports": "No HDMI"}),
        product("B000000002", attributes={"ports": "HDMI: unsupported"}),
        product("B000000003", attributes={"ports": "USB-C HDMI"}),
    ]
    ranked = rank_products(records, ProductSearchRequest(query="dock", required_features=["HDMI"]))
    assert [r.asin for r in ranked] == ["B000000003"]
