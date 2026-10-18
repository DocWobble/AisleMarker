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


# Display taxonomy is fixed; counts and ordering come exclusively from real events.
TOP_GROUPS = [
    (
        "desk",
        "Desk Accessories",
        "desk",
        [
            "Monitor light bars",
            "Desk organizers",
            "Cable management kits",
            "Laptop stands",
            "Wireless chargers",
            "Mechanical keyboards",
            "Mouse pads",
            "Desk mats",
            "Pen holders",
            "Under-desk storage",
        ],
    ),
    (
        "usb-c",
        "USB-C Adapters",
        "usb",
        [
            "USB-C docking stations",
            "USB-C to HDMI adapters",
            "USB-C to Ethernet adapters",
            "Multiport USB-C hubs",
            "USB-C to SD card readers",
            "USB-C to VGA adapters",
            "USB-C power delivery cables",
            "USB-C to USB-A adapters",
            "Right-angle USB-C adapters",
            "USB-C travel adapters",
        ],
    ),
    (
        "kitchen",
        "Kitchen Gadgets",
        "kitchen",
        [
            "Air fryers",
            "Instant read thermometers",
            "Food choppers",
            "Mandoline slicers",
            "Electric kettles",
            "Blender bottles",
            "Spice organizers",
            "Milk frothers",
            "Silicone baking mats",
            "Food storage containers",
        ],
    ),
    (
        "home-office",
        "Home Office Items",
        "home",
        [
            "Ergonomic office chairs",
            "Standing desks",
            "Monitor arms",
            "Desk plants",
            "Bookshelves",
            "File organizers",
            "LED desk lamps",
            "Acoustic panels",
            "Foot rests",
            "Cable management trays",
        ],
    ),
]
for _, _, _, labels in TOP_GROUPS:
    for label in labels:
        TREND_ALIASES[normalize(label)] = label
# Normalize historical labels into their original spelling.
TREND_ALIASES["usb-c docking stations"] = "USB-C docking stations"


def top_groups(trends):
    counts = dict(trends)
    return [
        {
            "slug": slug,
            "title": title,
            "icon": icon,
            "entries": sorted(
                [(label, counts[label]) for label in labels if label in counts],
                key=lambda pair: (-pair[1], pair[0]),
            )[:10],
        }
        for slug, title, icon, labels in TOP_GROUPS
    ]
