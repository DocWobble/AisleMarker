import pytest

from aislemarker.affiliate import direct_link, official_link


def test_direct_and_official_attribution():
    assert direct_link("B000000001", "test-20") == "https://www.amazon.com/dp/B000000001?tag=test-20"
    url = "https://www.amazon.com/dp/B000000001?tag=test-20&linkCode=ogi&psc=1"
    assert official_link(url, "B000000001", "test-20") == url
    assert official_link(url, "B000000002", "test-20") is None
    assert official_link(url.replace("amazon.com", "amazon.com.evil.test"), "B000000001", "test-20") is None
    assert official_link(url.replace("test-20", "wrong-20"), "B000000001", "test-20") is None
    assert direct_link("B000000001", "") is None
    with pytest.raises(ValueError):
        direct_link("bad", "test-20")


def test_operator_tag_and_book_asin_without_network():
    # Synthetic fixture ASIN and documented book-ASIN shape; never fetch these links.
    for asin in ("B000000001", "0747591059"):
        assert direct_link(asin, "aislemarker-20") == (
            f"https://www.amazon.com/dp/{asin}?tag=aislemarker-20"
        )


@pytest.mark.parametrize(
    ("asin", "tag"),
    [
        ("B000000001?tag=other-20", "aislemarker-20"),
        ("b000000001", "aislemarker-20"),
        ("B000000001", "aislemarker-20&tag=other-20"),
        ("B000000001", "aislemarker-21"),
    ],
)
def test_rejects_identity_and_tag_injection(asin, tag):
    with pytest.raises(ValueError):
        direct_link(asin, tag)


@pytest.mark.parametrize(
    "url",
    [
        "https://www.amazon.com:not-a-port/dp/B000000001?tag=aislemarker-20",
        "https://[broken/dp/B000000001?tag=aislemarker-20",
        "https://www.amazon.com.evil.test/dp/B000000001?tag=aislemarker-20",
        "https://user@www.amazon.com/dp/B000000001?tag=aislemarker-20",
        "https://www.amazon.com/dp/B000000001?tag=aislemarker-20&tag=other-20",
        "https://www.amazon.com/dp/B000000002?tag=aislemarker-20",
        "https://www.amazon.co.uk/dp/B000000001?tag=aislemarker-20",
        "https://www.amazon.com:0/dp/B000000001?tag=aislemarker-20",
        "https://@www.amazon.com/dp/B000000001?tag=aislemarker-20",
        "https://www.amazon.com/dp/B000000001/%2e%2e/%2e%2e/dp/B000000002?tag=aislemarker-20",
    ],
)
def test_invalid_official_links_fail_closed_without_crashing(url):
    assert official_link(url, "B000000001", "aislemarker-20") is None


def test_official_provider_link_preserves_valid_attribution_and_parameters():
    url = "https://www.amazon.com/dp/B000000001?tag=aislemarker-20&linkCode=ogi&psc=1"
    assert official_link(url, "B000000001", "aislemarker-20") == url
    assert official_link(url, "B000000001", "bad") is None
