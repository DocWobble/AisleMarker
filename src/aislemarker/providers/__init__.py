def make_provider(settings, client):
    from .amazon_creators import AmazonCreatorsCatalogProvider
    from .fixture import FixtureCatalogProvider
    from .serpapi import SerpApiCatalogProvider

    factories = {
        "serpapi": lambda: SerpApiCatalogProvider(settings, client),
        "amazon_creators": lambda: AmazonCreatorsCatalogProvider(settings, client),
        "fixture": FixtureCatalogProvider,
    }
    return factories[settings.catalog_provider]()
