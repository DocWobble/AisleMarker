def make_provider(settings, client, store=None):
    from .amazon_creators import AmazonCreatorsCatalogProvider
    from .fixture import FixtureCatalogProvider
    from .serpapi import SerpApiCatalogProvider

    factories = {
        "serpapi": lambda: SerpApiCatalogProvider(settings, client, store),
        "amazon_creators": lambda: AmazonCreatorsCatalogProvider(settings, client, store),
        "fixture": FixtureCatalogProvider,
    }
    return factories[settings.catalog_provider]()
