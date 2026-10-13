from urllib.parse import urlparse

from mcp.server.fastmcp import FastMCP
from mcp.server.transport_security import TransportSecuritySettings
from mcp.types import CallToolResult, TextContent, ToolAnnotations

from aislemarker.schemas import ProductSearchRequest, SearchResponse


def create_mcp(service, settings):
    origin = settings.app_base_url.rstrip("/")
    host = urlparse(origin).netloc
    mcp = FastMCP(
        "AisleMarker",
        website_url=origin,
        instructions="Search Amazon US through AisleMarker. Return the search summary and catalog permalink. "
        "Requirements without evidence are unverified. Purchases require human decisions on the website.",
        stateless_http=True,
        json_response=True,
        max_request_body_size=16384,
        transport_security=TransportSecuritySettings(
            enable_dns_rebinding_protection=True,
            allowed_hosts=[host, "127.0.0.1:*", "localhost:*", "testserver"],
            allowed_origins=[origin, "http://127.0.0.1:*", "http://localhost:*"],
        ),
    )

    @mcp.tool(
        name="search_amazon_products",
        description="Search Amazon US product listings by keywords, shopping requirements, budget, category, "
        "and technical constraints. AisleMarker filters sponsored results and independently ranks "
        "matches using available evidence. Creates a persistent shareable AisleMarker catalog page "
        "and returns concise permitted findings. No shopper account required.",
        annotations=ToolAnnotations(
            readOnlyHint=False, destructiveHint=False, idempotentHint=False, openWorldHint=True
        ),
        structured_output=True,
    )
    async def search_amazon_products(request: ProductSearchRequest) -> SearchResponse:
        result = await service.search(request)
        data = result.model_dump(mode="json")
        # Both concise conversational text and typed structured data; never product URLs.
        return CallToolResult(
            content=[
                TextContent(
                    type="text",
                    text=(
                        f"{result.message} {result.result_count} results. "
                        f"{result.results_url or ''}"
                        + (" TEST FIXTURES, not live listings." if result.data_mode == "fixture" else "")
                    ),
                )
            ],
            structuredContent=data,
            isError=result.status
            in {"provider_unavailable", "quota_exhausted", "invalid_input", "throttled"},
        )

    return mcp
