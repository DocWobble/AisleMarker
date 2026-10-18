import re
import unicodedata
from datetime import UTC, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


def utcnow():
    return datetime.now(UTC)


def normalize(value: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", value).casefold().split())


class ProductSearchRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)
    query: str = Field(min_length=2, max_length=160)
    marketplace: Literal["US"] = "US"
    category: str | None = Field(default=None, min_length=1, max_length=60)
    budget_max: float | None = Field(default=None, gt=0, le=100000)
    required_features: list[str] = Field(default_factory=list, max_length=12)
    preferred_features: list[str] = Field(default_factory=list, max_length=12)
    excluded_terms: list[str] = Field(default_factory=list, max_length=12)
    max_results: int = Field(default=10, ge=1, le=10)

    @field_validator("query", "category")
    @classmethod
    def text(cls, value):
        if value is not None and (
            any(ord(c) < 32 for c in value) or re.search(r"https?://", value, re.IGNORECASE)
        ):
            raise ValueError("Use shopping keywords, not URLs or control characters")
        return value

    @field_validator("required_features", "preferred_features", "excluded_terms")
    @classmethod
    def bounded_terms(cls, values):
        result = []
        for value in values:
            value = value.strip()
            if not 1 <= len(value) <= 80:
                raise ValueError("Feature terms must be 1–80 characters")
            cls.text(value)
            if value not in result:
                result.append(value)
        return result

    def canonical(self):
        data = self.model_dump()
        data["query"] = normalize(self.query)
        data["category"] = normalize(self.category) if self.category else None
        for key in ("required_features", "preferred_features", "excluded_terms"):
            data[key] = sorted({normalize(x) for x in data[key]})
        return data


class CatalogProduct(BaseModel):
    model_config = ConfigDict(extra="forbid")
    asin: str = Field(pattern=r"^[A-Z0-9]{10}$")
    marketplace: Literal["US"] = "US"
    title: str | None = Field(default=None, max_length=500)
    brand: str | None = Field(default=None, max_length=200)
    attributes: dict[str, str] = Field(default_factory=dict)
    description: str | None = None
    price: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    currency: str = "USD"
    rating: float | None = Field(default=None, ge=0, le=5, allow_inf_nan=False)
    review_count: int | None = Field(default=None, ge=0)
    image_url: str | None = None
    source_data: dict = Field(default_factory=dict)
    source_position: int | None = Field(default=None, ge=1)
    is_sponsored: bool | None = None
    source: str
    retrieved_at: datetime = Field(default_factory=utcnow)
    permitted_display_fields: set[str] = Field(default_factory=set)
    permitted_mcp_fields: set[str] = Field(default_factory=set)
    detail_url: str | None = None


class CatalogSearchResult(BaseModel):
    products: list[CatalogProduct]
    snapshot_id: str | None = None
    source_request_id: str | None = None


class RankedProduct(BaseModel):
    asin: str
    score: float
    match_reason: str
    unverified_requirements: list[str]


class ProductFinding(BaseModel):
    rank: int
    asin: str
    name: str | None = None
    match_reason: str
    unverified_requirements: list[str]
    description: str | None = None
    price: float | None = None
    currency: str = "USD"
    rating: float | None = None
    review_count: int | None = None
    attributes: dict[str, str] = Field(default_factory=dict)
    source_data: dict = Field(default_factory=dict)


class SearchResponse(BaseModel):
    search_id: str | None = None
    title: str
    results_url: str | None = None
    status: Literal[
        "success",
        "empty_results",
        "invalid_input",
        "quota_exhausted",
        "provider_unavailable",
        "throttled",
        "permissions_unverified",
    ]
    result_count: int = 0
    searched_at: datetime = Field(default_factory=utcnow)
    products: list[ProductFinding] = Field(default_factory=list)
    message: str
    data_mode: Literal["live", "fixture"] = "live"
