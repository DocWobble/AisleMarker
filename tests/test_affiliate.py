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
