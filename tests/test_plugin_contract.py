"""Guard the legacy plugin contract while the additive Worker interface is built."""

import json
from pathlib import Path

from aislemarker.mcp_server import create_mcp


async def test_exported_legacy_contract_matches_actual_mcp_discovery(settings):
    server = create_mcp(None, settings)
    tools = await server.list_tools()
    path = Path(__file__).resolve().parents[1] / "docs/runtime-contracts/search_amazon_products.tool.json"
    assert len(tools) == 1
    assert tools[0].model_dump(mode="json", exclude_none=True) == json.loads(path.read_text())
