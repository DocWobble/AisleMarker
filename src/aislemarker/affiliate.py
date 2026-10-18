import re
from urllib.parse import parse_qs, unquote, urlencode, urlparse


def direct_link(asin: str, tag: str) -> str | None:
    if not tag:
        return None
    if not re.fullmatch(r"[A-Z0-9]{10}", asin) or not re.fullmatch(r"[A-Za-z0-9_-]{1,64}-20", tag):
        raise ValueError("Invalid US ASIN or Associates tag")
    return f"https://www.amazon.com/dp/{asin}?{urlencode({'tag': tag})}"


def official_link(url: str | None, asin: str, tag: str) -> str | None:
    if not url or not tag:
        return None
    if not re.fullmatch(r"[A-Z0-9]{10}", asin) or not re.fullmatch(r"[A-Za-z0-9_-]{1,64}-20", tag):
        return None
    try:
        u = urlparse(url)
        port = u.port
    except ValueError:
        return None
    if (
        u.scheme != "https"
        or u.hostname != "www.amazon.com"
        or u.username is not None
        or u.password is not None
        or port is not None
        or any(segment in {".", ".."} for segment in unquote(u.path).split("/"))
        or not re.search(rf"/(?:dp|gp/product)/{re.escape(asin)}(?:/|$)", u.path)
        or parse_qs(u.query).get("tag") != [tag]
    ):
        return None
    return url
