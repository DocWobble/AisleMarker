"""Public zero-provider-call verification of the integrated Worker."""
import base64
import hashlib
import html
import json
import os
import re
from datetime import UTC, datetime
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from uuid import uuid4

import httpx

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://aislemarker.xyz"
RESOURCE = f"{BASE}/mcp"
REDIRECT_URI = "https://client.example/callback"
WORKSPACE_SCOPE = "aislemarker:workspace"
PUBLIC_TOOL_NAMES = [
    "open_workspace",
    "search_products",
    "get_list_state",
    "edit_list",
    "publish_list",
]


class VerificationError(Exception):
    """A safe, response-body-free verifier failure."""


def require(condition, message):
    if not condition:
        raise VerificationError(message)


def b64url(value):
    return base64.urlsafe_b64encode(value).decode("ascii").rstrip("=")


def oauth_grant(client, label):
    """Complete public-client DCR, PKCE, consent-cookie and token exchange."""
    registration = client.post(
        f"{BASE}/oauth/register",
        json={
            "client_name": f"AisleMarker zero-call check {label}",
            "redirect_uris": [REDIRECT_URI],
            "token_endpoint_auth_method": "none",
            "grant_types": ["authorization_code"],
            "response_types": ["code"],
        },
    )
    require(registration.status_code == 201, "OAuth client registration failed")
    client_id = registration.json().get("client_id")
    require(isinstance(client_id, str) and client_id, "OAuth client registration response invalid")

    verifier = b64url(os.urandom(32))
    challenge = b64url(hashlib.sha256(verifier.encode("ascii")).digest())
    state = uuid4().hex
    authorization = client.get(
        f"{BASE}/authorize",
        params={
            "client_id": client_id,
            "redirect_uri": REDIRECT_URI,
            "response_type": "code",
            "scope": WORKSPACE_SCOPE,
            "state": state,
            "resource": RESOURCE,
            "code_challenge": challenge,
            "code_challenge_method": "S256",
        },
    )
    require(authorization.status_code == 200, "OAuth authorization page failed")
    handle_match = re.search(r'name="handle" value="([^"]+)"', authorization.text)
    require(handle_match is not None, "OAuth consent handle missing")
    handle = html.unescape(handle_match.group(1))
    require(bool(client.cookies), "OAuth consent cookie missing")

    # Use the same httpx cookie jar and stop at the registered redirect URI.
    consent = client.post(
        f"{BASE}/authorize",
        data={"handle": handle, "decision": "approve"},
    )
    require(consent.status_code == 302, "OAuth consent submission failed")
    location = consent.headers.get("location", "")
    parsed_location = urlsplit(location)
    require(
        f"{parsed_location.scheme}://{parsed_location.netloc}{parsed_location.path}" == REDIRECT_URI,
        "OAuth redirect URI mismatch",
    )
    callback = parse_qs(parsed_location.query)
    code = callback.get("code", [None])[0]
    returned_state = callback.get("state", [None])[0]
    require(isinstance(code, str) and returned_state == state, "OAuth callback validation failed")

    token_response = client.post(
        f"{BASE}/oauth/token",
        data={
            "grant_type": "authorization_code",
            "client_id": client_id,
            "code": code,
            "redirect_uri": REDIRECT_URI,
            "code_verifier": verifier,
            "resource": RESOURCE,
        },
    )
    require(token_response.status_code == 200, "OAuth token exchange failed")
    token = token_response.json().get("access_token")
    require(isinstance(token, str) and token, "OAuth access token missing")
    return token


def response_message(response, request_id):
    try:
        message = response.json()
    except ValueError:
        messages = [
            json.loads(line[5:])
            for line in response.text.splitlines()
            if line.startswith("data:")
        ]
        message = next(item for item in messages if item.get("id") == request_id)
    require(isinstance(message, dict) and "result" in message, "MCP response envelope invalid")
    return message


def verify():
    evidence = {
        "verified_at": datetime.now(UTC).isoformat(),
        "provider_calls_requested": 0,
        "routes": [],
        "assets": [],
    }
    headers = {
        "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/139.0.0.0 Safari/537.36"
    }
    with httpx.Client(headers=headers, timeout=30, follow_redirects=False) as client:
        compiled = json.loads((ROOT / "dist/runtime/assets.json").read_text())
        for path, asset in compiled["assets"].items():
            response = client.get(BASE + path)
            expected = hashlib.sha256(base64.b64decode(asset["body"])).hexdigest()
            actual = hashlib.sha256(response.content).hexdigest()
            require(response.status_code == 200 and actual == expected, f"Asset mismatch: {path}")
            evidence["assets"].append(
                {"path": path, "status": response.status_code, "sha256": actual}
            )
            require(response.headers.get("x-content-type-options") == "nosniff", "Asset security header missing")
            require(
                response.headers.get("strict-transport-security") == "max-age=31536000",
                "Asset HSTS header missing",
            )

        home = client.get(BASE + "/")
        require(home.status_code == 200, "Homepage status invalid")
        require(home.headers.get("x-content-type-options") == "nosniff", "Homepage security header missing")
        require(
            home.headers.get("referrer-policy") == "strict-origin-when-cross-origin",
            "Homepage referrer policy missing",
        )
        require("default-src 'self'" in home.headers.get("content-security-policy", ""), "Homepage CSP missing")
        require(
            home.headers.get("strict-transport-security") == "max-age=31536000",
            "Homepage HSTS header missing",
        )
        evidence["security_headers"] = "homepage and all compiled assets include required security headers"

        health = client.get(BASE + "/healthz")
        require(health.status_code == 200, "Health route failed")
        health_data = health.json()
        require(health_data.get("catalog_configured") is True, "Catalog configuration missing")
        evidence["health"] = health_data
        for path, expected_status in [("/amzn/nonexistent-list", 404)]:
            response = client.get(BASE + path)
            require(response.status_code == expected_status, f"Route status mismatch: {path}")
            evidence["routes"].append({"path": path, "status": expected_status})

        invalid = client.post(BASE + "/api/search", json={"query": "invalid consent absent"})
        require(
            invalid.status_code == 422,
            f"Search consent guard returned HTTP {invalid.status_code}",
        )
        foreign = client.post(
            BASE + "/api/search",
            headers={"origin": "https://invalid.example"},
            json={"query": "invalid origin"},
        )
        require(foreign.status_code == 403, f"Foreign-origin guard returned HTTP {foreign.status_code}")
        large = client.post(BASE + "/api/search", content="x" * 32769)
        require(large.status_code == 413, f"Body-size guard returned HTTP {large.status_code}")
        evidence["guards"] = {
            "invalid_search_without_publication_consent": invalid.status_code,
            "foreign_origin": foreign.status_code,
            "oversized_body": large.status_code,
        }

        unauthenticated = client.post(
            RESOURCE,
            headers={
                "content-type": "application/json",
                "accept": "application/json, text/event-stream",
                "mcp-protocol-version": "2025-03-26",
            },
            json={
                "jsonrpc": "2.0",
                "id": 1,
                "method": "tools/call",
                "params": {
                    "name": "open_workspace",
                    "arguments": {
                        "contract_version": "3.0.0",
                        "client_request_id": uuid4().hex,
                        "action": "create",
                    },
                    "_meta": {"openai/session": uuid4().hex},
                },
            },
        )
        require(unauthenticated.status_code == 401, "MCP without a bearer grant was not rejected")
        evidence["unauthenticated_mcp"] = 401

        sequence = 0

        def rpc(method, params, access_token):
            nonlocal sequence
            sequence += 1
            response = client.post(
                RESOURCE,
                headers={
                    "authorization": f"Bearer {access_token}",
                    "content-type": "application/json",
                    "accept": "application/json, text/event-stream",
                    "mcp-protocol-version": "2025-03-26",
                },
                json={"jsonrpc": "2.0", "id": sequence, "method": method, "params": params},
            )
            require(response.status_code == 200, f"Authenticated MCP request failed: {method}")
            return response_message(response, sequence)["result"]

        first_token = oauth_grant(client, "first")
        initialized = rpc(
            "initialize",
            {
                "protocolVersion": "2025-03-26",
                "capabilities": {},
                "clientInfo": {"name": "aislemarker-zero-call-verification", "version": "1"},
            },
            first_token,
        )
        require("Google/web search" in initialized["instructions"], "Host research guidance missing")
        evidence["mcp_server"] = initialized["serverInfo"]
        evidence["host_research_guidance"] = "Google/web search; cited manufacturer/external facts remain separate"

        discovery = rpc("tools/list", {}, first_token)["tools"]
        expected_tools = json.loads((ROOT / "docs/runtime-contracts/tools.json").read_text())
        if isinstance(expected_tools, dict):
            expected_tools = expected_tools["tools"]
        require(discovery == expected_tools, "Live tool discovery differs from generated tools.json")
        names = [tool["name"] for tool in discovery]
        require(names == PUBLIC_TOOL_NAMES, "Public MCP tool names differ from the v3 release")
        evidence["tools"] = names
        retired = rpc("tools/call", {"name": "get_product_details", "arguments": {}}, first_token)
        require(retired.get("isError") and retired["content"][0]["text"] == "Unknown tool.", "Retired detail tool was accepted")
        evidence["paid_detail_dispatch"] = "unavailable; direct call rejected"

        session = uuid4().hex  # Ephemeral correlation metadata; never persist it in evidence.
        creation_id = uuid4().hex
        meta = {"openai/session": session}
        create_arguments = {
            "contract_version": "3.0.0",
            "client_request_id": creation_id,
            "action": "create",
        }
        opened = rpc(
            "tools/call",
            {"name": "open_workspace", "arguments": create_arguments, "_meta": meta},
            first_token,
        )["structuredContent"]
        state = rpc(
            "tools/call",
            {
                "name": "get_list_state",
                "arguments": {"contract_version": "3.0.0"},
                "_meta": meta,
            },
            first_token,
        )["structuredContent"]
        require(opened["status"] == state["status"] == "success", "OAuth workspace session failed")
        workspace_id = opened["workspace"]["workspace_id"]
        require(workspace_id == state["workspace"]["workspace_id"], "OAuth session did not associate workspace")
        require(
            opened["accounting"]["reserved_calls"] == state["accounting"]["reserved_calls"] == 0,
            "Zero-call workspace accounting mismatch",
        )
        evidence["session_association"] = "same grant and session metadata reuse the same persisted workspace"

        second_token = oauth_grant(client, "second")
        second_open = rpc(
            "tools/call",
            {"name": "open_workspace", "arguments": create_arguments, "_meta": meta},
            second_token,
        )["structuredContent"]
        require(second_open["status"] == "success", "Second OAuth grant could not open its workspace")
        require(
            second_open["workspace"]["workspace_id"] != workspace_id,
            "OAuth grants unexpectedly share a workspace",
        )
        denied = rpc(
            "tools/call",
            {
                "name": "get_list_state",
                "arguments": {"contract_version": "3.0.0", "workspace_id": workspace_id},
                "_meta": meta,
            },
            second_token,
        )["structuredContent"]
        require(denied["status"] == "error", "Cross-grant workspace selector was accepted")
        require(denied["error"]["code"] == "capability_required", "Cross-grant denial code mismatch")
        evidence["access_isolation"] = {
            "grant_subject_namespaces_session": True,
            "cross_grant_workspace_selector_denied": True,
        }
        evidence["remaining"] = state["accounting"]["quota_remaining"]

    (ROOT / "docs/worker-public-evidence.json").write_text(json.dumps(evidence, indent=2) + "\n")
    print(json.dumps(evidence, indent=2))


if __name__ == "__main__":
    try:
        verify()
    except VerificationError as error:
        raise SystemExit(str(error)) from None
    except (httpx.HTTPError, ValueError, KeyError, TypeError, StopIteration, OSError) as error:
        raise SystemExit(f"Public verification failed ({type(error).__name__}); details withheld") from None
