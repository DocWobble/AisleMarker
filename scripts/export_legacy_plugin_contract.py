"""Export actual legacy MCP discovery without retrieving catalog data."""

import argparse
import asyncio
import json
from pathlib import Path

from aislemarker.config import Settings
from aislemarker.mcp_server import create_mcp

TARGET = Path(__file__).resolve().parents[1] / "docs/runtime-contracts/search_amazon_products.tool.json"


async def export(check=False):
    server = create_mcp(None, Settings(_env_file=None, app_base_url="https://aislemarker.xyz"))
    tools = await server.list_tools()
    assert len(tools) == 1 and tools[0].name == "search_amazon_products"
    rendered = json.dumps(tools[0].model_dump(mode="json", exclude_none=True), indent=2) + "\n"
    if check:
        assert TARGET.read_text() == rendered, "Legacy MCP contract drift: regenerate and review compatibility"
    else:
        TARGET.parent.mkdir(parents=True, exist_ok=True)
        TARGET.write_text(rendered)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    asyncio.run(export(parser.parse_args().check))
