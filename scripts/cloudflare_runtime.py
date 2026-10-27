"""Deploy through Codex's authenticated Cloudflare plugin, without a model turn.

Secrets stay in private files and subprocess stdin. Never print tool arguments or
raw errors for a write that contains secrets. No Cloudflare token is extracted.
"""
import argparse
import asyncio
import hashlib
import json
import sys
from pathlib import Path

from dotenv import dotenv_values

if __package__:
    from .release_checkpoint import checkpoint
else:
    from release_checkpoint import checkpoint

ROOT = Path(__file__).resolve().parents[1]


class CloudflarePlugin:
    async def __aenter__(self):
        self.process = await asyncio.create_subprocess_exec(
            "codex", "app-server", "--stdio", stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL,
            limit=12_000_000,
        )
        self.sequence = 0
        await self.request("initialize", {"clientInfo": {"name": "aislemarker-runtime-deployment", "version": "1"}, "capabilities": {"experimentalApi": True}})
        self.process.stdin.write(b'{"method":"initialized"}\n')
        await self.process.stdin.drain()
        thread = await self.request("thread/start", {"cwd": str(ROOT), "ephemeral": True})
        self.thread = thread["thread"]["id"]
        return self

    async def __aexit__(self, *_):
        if self.process.returncode is None:
            self.process.terminate()
        await self.process.wait()

    async def request(self, method, params):
        self.sequence += 1
        self.process.stdin.write((json.dumps({"id": self.sequence, "method": method, "params": params}) + "\n").encode())
        await self.process.stdin.drain()
        while True:
            line = await asyncio.wait_for(self.process.stdout.readline(), 60)
            if not line:
                raise RuntimeError("Authenticated plugin connection closed")
            response = json.loads(line)
            if response.get("id") != self.sequence:
                continue
            if "error" in response:
                raise RuntimeError("Authenticated plugin operation failed; no secret-bearing details printed")
            return response["result"]

    async def call(self, tool, arguments):
        response = await self.request("mcpServer/tool/call", {"threadId": self.thread, "server": "cloudflare-api", "tool": tool, "arguments": arguments})
        # App-server versions may wrap MCP results in a result property.
        response = response.get("result", response)
        if response.get("isError"):
            raise RuntimeError("Cloudflare plugin rejected the operation; no secret-bearing details printed")
        for block in response.get("content", []):
            if block.get("type") == "text":
                try:
                    return json.loads(block["text"])
                except ValueError:
                    continue
        return response.get("structuredContent", response)


async def run(action):
    config = json.loads((ROOT / "deploy/runtime/config.json").read_text())
    if action == "deploy":
        # Deployment must consume freshly compiled source, never a leftover bundle.
        for command in ([sys.executable, str(ROOT / "scripts/build_worker_assets.py")],
                        ["sh", str(ROOT / "scripts/runtime-npm.sh"), "run", "build"]):
            process = await asyncio.create_subprocess_exec(*command, cwd=ROOT)
            if await process.wait() != 0:
                raise RuntimeError("Worker build failed; deployment was not attempted")
        release = checkpoint(ROOT)
    base = f'/accounts/{config["account_id"]}'
    script = f'{base}/workers/scripts/{config["worker_name"]}'
    async with CloudflarePlugin() as plugin:
        await plugin.call("search", {"code": "async () => Object.keys(spec.paths).filter(p => /workers\\/scripts\\/\\{script_name\\}$|d1\\/database\\/\\{database_id\\}\\/query|workers\\/scripts\\/\\{script_name\\}\\/schedules/.test(p))"})
        if action == "migrate":
            # The original CREATE IF NOT EXISTS migrations can be replayed.
            # The additive ALTER must be inspected before replay, without resetting data.
            check_code = f"async () => {{const r=await cloudflare.request({{method:'POST',path:{json.dumps(base + '/d1/database/' + config['database_id'] + '/query')},body:{{sql:\"PRAGMA table_info(runtime_provider_requests)\"}}}});if(!r.success)throw Error('Schema read failed');return {{hasWorkspaceBudget:r.result[0].results.some(c=>c.name==='workspace_id')}};}}"
            existing = await plugin.call("execute", {"account_id": config["account_id"], "code": check_code})
            migrations = sorted((ROOT / "runtime/migrations").glob("*.sql"))
            sql = "\n".join(p.read_text() for p in migrations if p.name != "0003_workspace_budget.sql" or not existing["hasWorkspaceBudget"])
            code = f"async () => {{ const r=await cloudflare.request({{method:'POST',path:{json.dumps(base + '/d1/database/' + config['database_id'] + '/query')},body:{{sql:{json.dumps(sql)}}}}});return {{success:r.success,status:r.status}}; }}"
        elif action == "deploy":
            secrets = dotenv_values(ROOT / "runtime/.dev.vars")
            if not secrets.get("SERPAPI_API_KEY") or not secrets.get("SESSION_SECRET"):
                raise RuntimeError("Private provider and session secrets must be installed locally first")
            bindings = [{"type": "d1", "name": "DB", "id": config["database_id"]},
                        {"type": "kv_namespace", "name": "OAUTH_KV", "namespace_id": config["oauth_kv_id"]}]
            bindings += [{"type": "plain_text", "name": k, "text": v} for k, v in config["vars"].items()]
            bindings += [{"type": "secret_text", "name": k, "text": secrets[k]} for k in ["SERPAPI_API_KEY", "SESSION_SECRET"]]
            if secrets.get("OPENAI_APPS_CHALLENGE"):
                bindings.append({"type": "secret_text", "name": "OPENAI_APPS_CHALLENGE", "text": secrets["OPENAI_APPS_CHALLENGE"]})
            metadata = {"main_module": "worker.mjs", "compatibility_date": config["compatibility_date"], "compatibility_flags": config["compatibility_flags"], "bindings": bindings, "keep_bindings": ["secret_text"], "observability": {"enabled": False}, "logpush": False}
            source = (ROOT / "dist/runtime/worker.mjs").read_text()
            boundary = "AisleMarkerRuntimeUpload"
            body = "\r\n".join([f"--{boundary}", 'Content-Disposition: form-data; name="metadata"', "Content-Type: application/json", "", json.dumps(metadata), f"--{boundary}", 'Content-Disposition: form-data; name="worker.mjs"; filename="worker.mjs"', "Content-Type: application/javascript+module", "", source, f"--{boundary}--", ""])
            code = f"async () => {{const r=await cloudflare.request({{method:'PUT',path:{json.dumps(script)},contentType:'multipart/form-data; boundary={boundary}',rawBody:true,body:{json.dumps(body)}}});return {{success:r.success,status:r.status,id:r.result?.id,etag:r.result?.etag,handlers:r.result?.handlers}};}}"
        elif action == "schedule":
            code = f"async () => {{const r=await cloudflare.request({{method:'PUT',path:{json.dumps(script + '/schedules')},body:[{{cron:{json.dumps(config['cron'])}}}]}});return {{success:r.success,status:r.status,schedules:r.result}};}}"
        elif action == "inspect":
            code = f"async () => {{const out={{}};for(const suffix of ['settings','schedules','secrets','deployments']){{const r=await cloudflare.request({{method:'GET',path:{json.dumps(script)}+'/'+suffix}});out[suffix]=r.result;}}return out;}}"
        else:
            raise RuntimeError("Unknown action")
        result = await plugin.call("execute", {"account_id": config["account_id"], "code": code})
        if isinstance(result, dict) and result.get("success") is False:
            raise RuntimeError("Cloudflare operation did not succeed")
        # Inspect only returns binding names/config; the API never returns secret values.
        print(json.dumps({"action": action, "result": result}, indent=2))
        if action == "deploy":
            receipt = {"sha256": hashlib.sha256(source.encode()).hexdigest(), "result": result, "config": config, "release": release}
            (ROOT / "docs/worker-deployment-evidence.json").write_text(json.dumps(receipt, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["migrate", "deploy", "schedule", "inspect"])
    args = parser.parse_args()
    try:
        asyncio.run(run(args.action))
    except Exception as error:  # noqa: BLE001 - redact all secret-bearing transport errors
        # Private write payloads must never escape through exception reprs.
        print(f"Runtime configuration failed ({type(error).__name__}); secrets were not printed.")
        raise SystemExit(1) from None
