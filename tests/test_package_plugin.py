"""Reject false-positive service verification when preparing a plugin archive."""
import importlib.util
import json
from pathlib import Path

import httpx
import pytest

spec = importlib.util.spec_from_file_location("package_plugin", Path(__file__).parents[1] / "scripts/package_plugin.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


@pytest.mark.parametrize("streaming", [False, True])
def test_mcp_probe_requires_an_initialize_exchange(streaming):
    def handler(request):
        assert request.method == "POST"
        body = json.loads(request.content)
        assert body["method"] == "initialize"
        result = {"jsonrpc": "2.0", "id": body["id"], "result": {
            "protocolVersion": body["params"]["protocolVersion"], "capabilities": {},
            "serverInfo": {"name": "AisleMarker", "version": "2.0.0"},
        }}
        if streaming:
            return httpx.Response(200, headers={"content-type": "text/event-stream"}, text="data: " + json.dumps(result) + "\n\n")
        return httpx.Response(200, json=result)

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        assert module.verify_public_url(client, "https://aislemarker.xyz/mcp")


@pytest.mark.parametrize("response", [
    httpx.Response(200, text="AisleMarker serverInfo temporarily unavailable"),
    httpx.Response(200, json={"jsonrpc": "2.0", "id": 1, "error": {"code": -32603}}),
    httpx.Response(200, json=[]),
    httpx.Response(405),
])
def test_mcp_probe_rejects_pages_protocol_errors_and_invalid_results(response):
    with httpx.Client(transport=httpx.MockTransport(lambda _: response)) as client:
        assert not module.verify_public_url(client, "https://aislemarker.xyz/mcp")


def _oauth_metadata_handler(*, resource="https://aislemarker.xyz/mcp", pkce=("S256",), auth_origin="https://auth.aislemarker.xyz"):
    def handler(request):
        if request.url.path == "/mcp":
            return httpx.Response(401, headers={
                "WWW-Authenticate": 'Bearer realm="AisleMarker", resource_metadata="https://aislemarker.xyz/.well-known/oauth-protected-resource/mcp"',
            })
        if request.url.path == "/.well-known/oauth-protected-resource/mcp":
            return httpx.Response(200, json={
                "resource": resource,
                "authorization_servers": [auth_origin],
                "scopes_supported": ["aislemarker:workspace"],
                "bearer_methods_supported": ["header"],
            })
        if request.url.path == "/.well-known/oauth-authorization-server":
            return httpx.Response(200, json={
                "issuer": auth_origin,
                "authorization_endpoint": auth_origin + "/authorize",
                "token_endpoint": auth_origin + "/oauth/token",
                "registration_endpoint": auth_origin + "/oauth/register",
                "response_types_supported": ["code"],
                "code_challenge_methods_supported": list(pkce),
            })
        return httpx.Response(404)
    return handler


def test_mcp_probe_accepts_valid_oauth_protected_resource_and_pkce_discovery():
    seen = []

    def handler(request):
        seen.append((request.method, request.url.host, request.url.path))
        return _oauth_metadata_handler()(request)

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        assert module.verify_public_url(client, "https://aislemarker.xyz/mcp")
    assert seen == [
        ("POST", "aislemarker.xyz", "/mcp"),
        ("GET", "aislemarker.xyz", "/.well-known/oauth-protected-resource/mcp"),
        ("GET", "auth.aislemarker.xyz", "/.well-known/oauth-authorization-server"),
    ]


@pytest.mark.parametrize("challenge, handler", [
    (None, _oauth_metadata_handler()),
    ('Basic realm="AisleMarker"', _oauth_metadata_handler()),
    ('Bearer realm="AisleMarker"', _oauth_metadata_handler()),
    ('Bearer resource_metadata="http://aislemarker.xyz/.well-known/oauth-protected-resource/mcp"', _oauth_metadata_handler()),
])
def test_mcp_probe_rejects_401_without_canonical_bearer_discovery(challenge, handler):
    def dispatch(request):
        if request.url.path == "/mcp":
            return httpx.Response(401, headers={"WWW-Authenticate": challenge} if challenge else {})
        return handler(request)

    with httpx.Client(transport=httpx.MockTransport(dispatch)) as client:
        assert not module.verify_public_url(client, "https://aislemarker.xyz/mcp")


@pytest.mark.parametrize("handler", [
    _oauth_metadata_handler(resource="https://other.example/mcp"),
    _oauth_metadata_handler(pkce=("plain",)),
    _oauth_metadata_handler(auth_origin="http://auth.aislemarker.xyz"),
])
def test_mcp_probe_rejects_wrong_resource_or_unsupported_pkce(handler):
    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        assert not module.verify_public_url(client, "https://aislemarker.xyz/mcp")


def test_development_package_does_not_require_public_review_material(tmp_path, monkeypatch):
    from zipfile import ZipFile

    source = tmp_path / 'source'
    source.mkdir()
    manifest = {'name': 'aislemarker', 'extensions': {'com.openai': {'interface': {
        'shortDescription': 'Independent Amazon search',
        'websiteURL': 'https://aislemarker.xyz', 'supportURL': 'https://aislemarker.xyz/support',
        'privacyPolicyURL': 'https://aislemarker.xyz/privacy', 'termsOfServiceURL': 'https://aislemarker.xyz/terms',
    }}}}
    (source / 'plugin.json').write_text(json.dumps(manifest))
    (source / 'mcp.json').write_text(json.dumps({'mcpServers': {'aislemarker': {'url': 'https://aislemarker.xyz/mcp'}}}))
    target = tmp_path / 'private.zip'
    monkeypatch.setattr(module, 'verify_public_url', lambda *_: True)
    monkeypatch.setattr('sys.argv', ['package_plugin', '--development', '--source', str(source), '--output', str(target)])
    module.main()
    with ZipFile(target) as archive:
        assert set(archive.namelist()) == {'aislemarker/plugin.json', 'aislemarker/mcp.json'}
    (source / '.dev.vars').write_text('TEST_FIXTURE_PRIVATE_KEY=never-package')
    with pytest.raises(SystemExit, match='secret file forbidden'):
        module.main()


def test_public_preflight_accepts_category_and_root_relative_icons_but_still_requires_demo_url(monkeypatch, tmp_path):
    source = Path(__file__).parents[1] / 'submission/aislemarker'
    monkeypatch.setattr(module, 'verify_public_url', lambda *_: True)
    monkeypatch.setattr('sys.argv', [
        'package_plugin', '--source', str(source), '--output', str(tmp_path / 'public.zip'),
    ])
    with pytest.raises(SystemExit) as exc:
        module.main()
    assert str(exc.value) == 'Archive not ready: review.demo_recording_url must be a public HTTPS URL'
