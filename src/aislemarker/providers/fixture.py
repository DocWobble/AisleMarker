from aislemarker.affiliate import direct_link
from aislemarker.schemas import CatalogProduct, CatalogSearchResult


class FixtureCatalogProvider:
    name = "fixture"

    def ready(self):
        return True

    async def search(self, request):
        if "no results" in request.query.casefold():
            return CatalogSearchResult(products=[])
        return CatalogSearchResult(
            products=[
                CatalogProduct(
                    asin="B000000001",
                    title="TEST FIXTURE USB-C dock",
                    attributes={"ports": "USB-C HDMI"},
                    source_position=1,
                    is_sponsored=False,
                    source=self.name,
                    permitted_display_fields={"title", "attributes"},
                    permitted_mcp_fields={"title", "attributes"},
                ),
                CatalogProduct(
                    asin="B000000002",
                    title="TEST FIXTURE USB-C adapter",
                    attributes={"ports": "USB-C"},
                    source_position=2,
                    is_sponsored=False,
                    source=self.name,
                    permitted_display_fields={"title", "attributes"},
                    permitted_mcp_fields={"title", "attributes"},
                ),
            ]
        )

    async def get_items(self, asins):
        result = await self.search(type("Request", (), {"query": "fixture"})())
        return [p for p in result.products if p.asin in asins]

    def product_link(self, product, tag):
        return direct_link(product.asin, tag)
