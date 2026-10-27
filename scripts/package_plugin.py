"""Reproducible private-development or public-submission plugin archive builder."""

import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

import httpx


def verify_public_url(client: httpx.Client, url: str) -> bool:
    """Verify web pages, public MCP initialization, or OAuth-protected MCP discovery."""
    if urlsplit(url).path.rstrip("/") in ("/mcp", "/mcp/v4"):
        response = client.post(
            url,
            headers={
                "Accept": "application/json, text/event-stream",
                "Content-Type": "application/json",
            },
            json={
                "jsonrpc": "2.0",
                "id": 1,
                "method": "initialize",
                "params": {
                    "protocolVersion": "2025-03-26",
                    "capabilities": {},
                    "clientInfo": {"name": "aislemarker-package-check", "version": "1.0"},
                },
            },
        )
        if response.status_code == 401:
            return verify_oauth_protected_resource(client, url, response)
        if response.status_code != 200:
            return False
        try:
            if response.headers.get("content-type", "").startswith("text/event-stream"):
                messages = [json.loads(line[5:]) for line in response.text.splitlines() if line.startswith("data:")]
                message = next((item for item in messages if isinstance(item, dict) and item.get("id") == 1), {})
            else:
                message = response.json()
            if not isinstance(message, dict):
                return False
            result = message.get("result")
            return (
                message.get("jsonrpc") == "2.0" and message.get("id") == 1
                and "error" not in message and isinstance(result, dict)
                and result.get("protocolVersion") == "2025-03-26"
                and isinstance(result.get("capabilities"), dict)
                and isinstance(result.get("serverInfo"), dict)
                and bool(result["serverInfo"].get("name"))
            )
        except (ValueError, TypeError, KeyError):
            return False
    response = client.get(url)
    return response.status_code < 400


def _https_origin(url: str) -> str | None:
    try:
        if not isinstance(url, str):
            return None
        parsed = urlsplit(url)
        if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
            return None
        return f"https://{parsed.netloc}"
    except ValueError:
        return None


def _get_metadata(client: httpx.Client, url: str, expected_origin: str) -> dict | None:
    if _https_origin(url) != expected_origin:
        return None
    try:
        response = client.get(url, headers={"Accept": "application/json"})
        if response.status_code != 200 or _https_origin(str(response.url)) != expected_origin:
            return None
        value = response.json()
        return value if isinstance(value, dict) else None
    except (httpx.HTTPError, ValueError, TypeError):
        return None


def _authorization_server_metadata_url(issuer: str) -> str | None:
    origin = _https_origin(issuer)
    if not origin:
        return None
    parsed = urlsplit(issuer)
    if parsed.query or parsed.fragment:
        return None
    well_known = f"{origin}/.well-known/oauth-authorization-server"
    if parsed.path in ("", "/"):
        return well_known
    return f"{origin}/.well-known/oauth-authorization-server{parsed.path.rstrip('/')}"


def _is_auth_token_char(char: str) -> bool:
    return char.isascii() and (char.isalnum() or char in "!#$%&'*+-.^_`|~")


def _parse_bearer_auth_params(challenge: str) -> dict[str, str] | None:
    """Parse a complete Bearer auth-param list without scanning quoted values as parameters."""
    if not isinstance(challenge, str):
        return None

    length = len(challenge)
    index = 0

    def skip_ows(position: int) -> int:
        while position < length and challenge[position] in " \t":
            position += 1
        return position

    index = skip_ows(index)
    scheme_start = index
    while index < length and _is_auth_token_char(challenge[index]):
        index += 1
    if challenge[scheme_start:index].lower() != "bearer" or index == length or challenge[index] not in " \t":
        return None
    index = skip_ows(index)
    if index == length:
        return None

    parameters: dict[str, str] = {}
    while index < length:
        name_start = index
        while index < length and _is_auth_token_char(challenge[index]):
            index += 1
        if index == name_start:
            return None
        name = challenge[name_start:index].lower()
        if name in parameters:
            return None

        index = skip_ows(index)
        if index == length or challenge[index] != "=":
            return None
        index = skip_ows(index + 1)
        if index == length:
            return None

        if challenge[index] == '"':
            index += 1
            value_chars: list[str] = []
            closed = False
            while index < length:
                char = challenge[index]
                if char == '"':
                    index += 1
                    closed = True
                    break
                if char == "\\":
                    index += 1
                    if index == length:
                        return None
                    char = challenge[index]
                    codepoint = ord(char)
                    if not (char == "\t" or 0x20 <= codepoint <= 0x7E or 0x80 <= codepoint <= 0xFF):
                        return None
                    value_chars.append(char)
                    index += 1
                    continue
                codepoint = ord(char)
                allowed = (
                    char == "\t" or char == " " or char == "!"
                    or 0x23 <= codepoint <= 0x5B or 0x5D <= codepoint <= 0x7E
                    or 0x80 <= codepoint <= 0xFF
                )
                if not allowed:
                    return None
                value_chars.append(char)
                index += 1
            if not closed:
                return None
            value = "".join(value_chars)
        else:
            value_start = index
            while index < length and _is_auth_token_char(challenge[index]):
                index += 1
            if index == value_start:
                return None
            value = challenge[value_start:index]

        parameters[name] = value
        index = skip_ows(index)
        if index == length:
            return parameters
        if challenge[index] != ",":
            return None
        index = skip_ows(index + 1)
        if index == length:
            return None

    return None


def verify_oauth_protected_resource(client: httpx.Client, url: str, response: httpx.Response) -> bool:
    """Accept 401 only when its RFC 9728 and RFC 8414 OAuth discovery is coherent."""
    parsed_resource = urlsplit(url)
    expected_resource = url.rstrip("/")
    origin = _https_origin(url)
    if not origin or parsed_resource.query or parsed_resource.fragment:
        return False

    challenge = response.headers.get("www-authenticate", "")
    auth_params = _parse_bearer_auth_params(challenge)
    metadata_url = auth_params.get("resource_metadata") if auth_params else None
    parts = parsed_resource.path.rstrip("/").split("/")[1:]
    allowed_metadata_paths = {
        "/.well-known/oauth-protected-resource/" + "/".join(parts[:length])
        for length in range(1, len(parts) + 1)
    }
    if not metadata_url:
        return False
    parsed_metadata = urlsplit(metadata_url)
    if (parsed_metadata.scheme != "https" or _https_origin(metadata_url) != origin
            or parsed_metadata.path not in allowed_metadata_paths or parsed_metadata.query or parsed_metadata.fragment):
        return False

    resource_metadata = _get_metadata(client, metadata_url, origin)
    resource_value = resource_metadata.get("resource") if resource_metadata else None
    if not isinstance(resource_value, str) or _https_origin(resource_value) != origin:
        return False
    declared = urlsplit(resource_value)
    declared_path = declared.path.rstrip("/")
    if (declared.query or declared.fragment or not declared_path
            or parsed_metadata.path != "/.well-known/oauth-protected-resource" + declared_path
            or not (expected_resource == resource_value.rstrip("/")
                    or parsed_resource.path.startswith(declared_path + "/"))):
        return False
    authorization_servers = resource_metadata.get("authorization_servers")
    if not isinstance(authorization_servers, list) or not authorization_servers:
        return False

    for issuer in authorization_servers:
        if not isinstance(issuer, str):
            continue
        metadata_url = _authorization_server_metadata_url(issuer)
        server_origin = _https_origin(issuer)
        if not metadata_url or not server_origin:
            continue
        metadata = _get_metadata(client, metadata_url, server_origin)
        if not metadata or metadata.get("issuer", "").rstrip("/") != issuer.rstrip("/"):
            continue
        if not all(_https_origin(metadata.get(field, ""))
                   for field in ("authorization_endpoint", "token_endpoint")):
            continue
        response_types = metadata.get("response_types_supported")
        pkce_methods = metadata.get("code_challenge_methods_supported")
        if not isinstance(response_types, list) or "code" not in response_types:
            continue
        if isinstance(pkce_methods, list) and "S256" in pkce_methods:
            return True
    return False


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, default=Path("submission/aislemarker"))
    parser.add_argument("--output", type=Path)
    parser.add_argument("--development", action="store_true", help="Build for private account testing without public listing requirements")
    parser.add_argument("--offline", action="store_true", help="Unverified offline development archive only; never public verification")
    args = parser.parse_args()
    if args.offline and not args.development:
        raise SystemExit("offline requires --development; public verification cannot be bypassed")
    if args.output is None:
        args.output = Path("dist/aislemarker-development.zip" if args.development else "dist/aislemarker-0.1.0.zip")
    root = args.source.resolve()
    manifest = json.loads((root / "plugin.json").read_text())
    openai = manifest["extensions"]["com.openai"]
    interface, review = openai["interface"], openai.get("review", {})
    gaps = []
    if not args.development and (not interface.get("developerName") or not manifest.get("author", {}).get("name")):
        gaps.append("verified developer/author identity")
    if len(interface["shortDescription"]) > 30:
        gaps.append("subtitle must be <=30 characters")
    if not args.development and not interface.get("category"):
        gaps.append("listing category title")
    if not args.development and "countries" not in openai.get("publication", {}):
        gaps.append("explicit country targeting decision")
    for field in ["logo", "composerIcon"]:
        asset = interface.get(field)
        if args.development and not asset:
            continue
        if not args.development and (not isinstance(asset, str) or not asset.startswith("./")):
            gaps.append(field + " path must start with ./")
            continue
        if not asset or not (root / asset).is_file() or not (root / asset).resolve().is_relative_to(root):
            gaps.append(field + " actual contained image file")
    urls = [(k, interface.get(k)) for k in ["websiteURL", "supportURL", "privacyPolicyURL", "termsOfServiceURL"]]
    if not args.development:
        urls.append(("review.demo_recording_url", review.get("demo_recording_url")))
    urls.append(("mcp.json endpoint", json.loads((root / "mcp.json").read_text())["mcpServers"]["aislemarker"]["url"]))
    for label, url in urls:
        if not url or not url.startswith("https://"):
            gaps.append(label + " must be a public HTTPS URL")
            continue
        if args.offline:
            continue
        try:
            with httpx.Client(timeout=10, follow_redirects=True) as client:
                if not verify_public_url(client, url):
                    gaps.append("URL inaccessible: " + label)
        except httpx.HTTPError:
            gaps.append("URL live verification failed: " + label)
    cases = review.get("test_cases", {})
    if not args.development and (len(cases.get("positive", [])) != 5 or len(cases.get("negative", [])) != 3):
        gaps.append("five positive and three negative cases")
    if gaps:
        raise SystemExit("Archive not ready: " + "; ".join(gaps))
    if args.offline:
        print("UNVERIFIED offline development archive: no live endpoint, installed-host or public-review acceptance.")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(args.output, "w", compression=ZIP_DEFLATED) as archive:
        for path in sorted(root.rglob("*")):
            if path.is_file():
                if path.is_symlink() or not path.resolve().is_relative_to(root):
                    raise SystemExit("Package path escapes source directory")
                relative = path.relative_to(root).as_posix()
                if (relative == ".app.json" and not args.development) or ".env" in path.name or path.name.startswith(".dev.vars"):
                    raise SystemExit("Private binding or secret file forbidden")
                info = ZipInfo("aislemarker/" + relative, date_time=(2026, 1, 1, 0, 0, 0))
                info.compress_type = ZIP_DEFLATED
                info.external_attr = 0o644 << 16
                archive.writestr(info, path.read_bytes())
    print(args.output)


if __name__ == "__main__":
    main()
