from typing import Literal
from urllib.parse import urlparse

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", validate_assignment=True)
    app_env: Literal["development", "test", "production"] = "development"
    app_base_url: str = "https://aislemarker.xyz"
    catalog_provider: Literal["serpapi", "amazon_creators", "fixture"] = "serpapi"
    database_url: str = "sqlite:///aislemarker.db"
    serpapi_api_key: SecretStr = SecretStr("")
    amazon_associates_tag: str = Field(default="", pattern=r"^(?:[A-Za-z0-9_-]{1,64}-20)?$")
    creators_client_id: SecretStr = SecretStr("")
    creators_client_secret: SecretStr = SecretStr("")
    creators_credential_version: Literal["3.1", "3.2", "3.3"] = "3.1"
    serpapi_monthly_request_cap: int = Field(default=250, ge=0)
    serpapi_daily_request_cap: int = Field(default=50, ge=0)
    creators_monthly_request_cap: int = Field(default=250, ge=0)
    creators_daily_request_cap: int = Field(default=50, ge=0)
    enable_paid_provider_requests: bool = False
    # Explicit source/channel permission gates. See CONTENT_PERMISSIONS.md.
    serpapi_web_content_verified: bool = False
    serpapi_mcp_content_verified: bool = False
    creators_web_content_verified: bool = False
    creators_mcp_content_verified: bool = False
    cache_ttl_seconds: int = Field(default=3600, ge=1, le=86400)
    content_ttl_seconds: int = Field(default=3600, ge=1, le=86400)
    provider_timeout_seconds: float = Field(default=15, gt=0, le=30)
    throttle_per_minute: int = Field(default=20, ge=1, le=1000)
    trend_min_count: int = Field(default=10, ge=5)
    event_retention_days: int = Field(default=30, ge=1, le=365)
    support_email: str = ""
    openai_apps_challenge: str = ""
    ranking_preferred_weight: float = Field(default=5, ge=0, le=100)
    ranking_unknown_penalty: float = Field(default=1, ge=0, le=100)

    @model_validator(mode="after")
    def production_guards(self):
        u = urlparse(self.app_base_url)
        if (
            u.scheme not in {"https", "http"}
            or not u.hostname
            or u.username
            or u.query
            or u.fragment
            or u.path not in {"", "/"}
        ):
            raise ValueError("APP_BASE_URL must be a plain website origin")
        if self.app_env == "production":
            if self.catalog_provider == "fixture":
                raise ValueError("Fixture mode is forbidden in production")
            if u.scheme != "https":
                raise ValueError("Production requires HTTPS")
            if not self.support_email:
                raise ValueError("Production requires SUPPORT_EMAIL")
            if not self.amazon_associates_tag:
                raise ValueError("Production requires AMAZON_ASSOCIATES_TAG")
        if not self.enable_paid_provider_requests and (
            self.serpapi_monthly_request_cap > 250 or self.serpapi_daily_request_cap > 50
        ):
            raise ValueError("Raising bootstrap ceilings requires ENABLE_PAID_PROVIDER_REQUESTS=true")
        return self
