from aislemarker.schemas import normalize

# Closed vocabulary publishes generic categories, never arbitrary user query text.
TREND_ALIASES = {
    "usb-c docking stations": "USB-C docking stations",
    "usb c docking stations": "USB-C docking stations",
    "usb-c dock": "USB-C docking stations",
    "wireless headphones": "Wireless headphones",
    "noise cancelling headphones": "Noise cancelling headphones",
    "mechanical keyboard": "Mechanical keyboards",
    "mechanical keyboards": "Mechanical keyboards",
    "standing desk": "Standing desks",
}


def trend_label(request):
    if (
        request.category
        or request.budget_max
        or request.required_features
        or request.preferred_features
        or request.excluded_terms
    ):
        return None
    return TREND_ALIASES.get(normalize(request.query))
