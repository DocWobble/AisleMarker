import json

import httpx
from conftest import running_server
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client


async def invoke(base, request):
    async with (
        streamable_http_client(base + "/mcp") as (read, write, _),
        ClientSession(read, write) as session,
    ):
        await session.initialize()
        listed = await session.list_tools()
        tool = listed.tools[0]
        assert tool.name == "search_amazon_products"
        assert tool.outputSchema
        assert tool.inputSchema["$defs"]["ProductSearchRequest"]["properties"]["marketplace"]["const"] == "US"
        assert tool.annotations.readOnlyHint is False
        assert tool.annotations.destructiveHint is False
        assert tool.annotations.idempotentHint is False
        return await session.call_tool("search_amazon_products", {"request": request})


async def test_real_sdk_discovery_transport_and_permalink(settings, store):
    with running_server(settings) as base:
        result = await invoke(
            base, {"query": "USB-C dock", "required_features": ["HDMI", "Thunderbolt"], "budget_max": 100}
        )
        assert not result.isError
        data = result.structuredContent
        assert data["status"] == "success"
        assert data["data_mode"] == "fixture"
        assert data["result_count"] == 2
        assert "tag=" not in json.dumps(data)
        assert "amazon.com" not in json.dumps(data)
        assert data["products"][0]["unverified_requirements"] == [
            "Thunderbolt",
            "Budget ≤ $100: price unavailable",
        ]
        async with httpx.AsyncClient() as client:
            page = await client.get(base + "/amzn/" + data["search_id"])
            assert page.status_code == 200
            assert "B000000001" in page.text
            assert "tag=aislemarker-test-20" in page.text
            assert "TEST FIXTURE RESULTS" in page.text
            async with client.stream("GET", base + "/mcp", headers={"Accept": "text/event-stream"}) as stream:
                assert stream.status_code == 200
        malformed = await invoke(base, {"query": "x", "marketplace": "UK"})
        assert malformed.isError
        hostile = await invoke(base, {"query": "https://www.amazon.com/dp/B000000001?tag=evil-20"})
        assert hostile.isError
        assert "amazon.com" not in json.dumps(hostile.model_dump(mode="json"))
        assert "evil-20" not in json.dumps(hostile.model_dump(mode="json"))
