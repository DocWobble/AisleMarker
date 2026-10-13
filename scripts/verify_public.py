"""Real MCP -> genuine catalog -> stored webpage probe. Never follows Amazon links."""

import argparse
import asyncio
import json
from urllib.parse import urlparse

import httpx
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client


async def verify(base, query):
    async with (
        streamable_http_client(base + "/mcp") as (read, write, _),
        ClientSession(read, write) as session,
    ):
        await session.initialize()
        tools = await session.list_tools()
        assert len(tools.tools) == 1 and tools.tools[0].name == "search_amazon_products"
        result = await session.call_tool("search_amazon_products", {"request": {"query": query}})
        data = result.structuredContent
        assert not result.isError and data["status"] == "success"
        assert data["data_mode"] == "live" and data["result_count"] > 0
        assert "tag=" not in json.dumps(data) and "amazon.com/" not in json.dumps(data)
        assert data["results_url"].startswith(base + "/amzn/")
    async with httpx.AsyncClient(timeout=15, follow_redirects=False) as client:
        page = await client.get(data["results_url"])
        assert page.status_code == 200
        for product in data["products"]:
            assert product["asin"] in page.text
        assert "https://www.amazon.com/" in page.text and "tag=" in page.text
        for _ in range(2):
            assert (await client.get(data["results_url"])).status_code == 200
    print(
        json.dumps(
            {
                "verified": "MCP/live catalog/permalink/anchor rendering",
                "search_id": data["search_id"],
                "result_count": data["result_count"],
                "results_url": data["results_url"],
                "not_proven": ["ChatGPT UI connection", "Associates acceptance", "sales", "commissions"],
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default="https://aislemarker.xyz")
    parser.add_argument("--query", default="USB-C docking stations")
    args = parser.parse_args()
    assert urlparse(args.base_url).scheme == "https"
    asyncio.run(verify(args.base_url.rstrip("/"), args.query))
