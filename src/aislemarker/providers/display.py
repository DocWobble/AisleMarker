"""Normalize display values without inventing absent source data."""

import math
from urllib.parse import urlparse


def number(value, maximum=None, integer=False):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    if not math.isfinite(value) or value < 0 or (maximum is not None and value > maximum):
        return None
    if integer and int(value) != value:
        return None
    return int(value) if integer else float(value)


def image_url(value):
    if not isinstance(value, str):
        return None
    try:
        u = urlparse(value)
        if (
            u.scheme == "https"
            and not u.username
            and u.hostname
            and (u.hostname == "m.media-amazon.com" or u.hostname.endswith(".ssl-images-amazon.com"))
        ):
            return value
    except ValueError:
        pass
    return None
