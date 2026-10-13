from typing import Protocol

from aislemarker.schemas import CatalogProduct, CatalogSearchResult, ProductSearchRequest


class ProviderError(Exception):
    """Only safe public codes, never upstream payloads or credential-bearing URLs."""

    def __init__(self, code="provider_unavailable"):
        self.code = code
        super().__init__(code)


class CatalogProvider(Protocol):
    name: str

    def ready(self) -> bool: ...
    async def search(self, request: ProductSearchRequest) -> CatalogSearchResult: ...
    async def get_items(self, asins: list[str]) -> list[CatalogProduct]: ...
    def product_link(self, product: CatalogProduct, tag: str) -> str | None: ...
