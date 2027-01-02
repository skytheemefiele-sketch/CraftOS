import pytest
from fastmcp.server.auth import RemoteAuthProvider
from fastmcp.server.auth.providers.jwt import JWTVerifier

from craftfish.auth_config import build_auth_provider


def test_builds_remote_oauth_resource_server_for_neon_auth():
    auth = build_auth_provider(
        {
            "NEON_AUTH_BASE_URL": "https://auth.example.com/craftos/auth",
            "NEON_AUTH_JWKS_URL": "https://auth.example.com/craftos/auth/.well-known/jwks.json",
            "CRAFTFISH_MCP_RESOURCE": "http://127.0.0.1:8000/mcp",
            "CRAFTFISH_MCP_BASE_URL": "http://127.0.0.1:8000",
        }
    )

    assert isinstance(auth, RemoteAuthProvider)


def test_rejects_partial_neon_auth_configuration():
    with pytest.raises(RuntimeError, match="must both be configured"):
        build_auth_provider({"NEON_AUTH_BASE_URL": "https://auth.example.com"})


def test_keeps_legacy_hs256_token_verifier_as_fallback():
    auth = build_auth_provider(
        {
            "CRAFTFISH_MCP_JWT_SECRET": "a" * 32,
            "CRAFTFISH_MCP_JWT_ISSUER": "https://craftfish.example",
            "CRAFTFISH_MCP_JWT_AUDIENCE": "craftfish-test",
        }
    )

    assert isinstance(auth, JWTVerifier)


def test_no_auth_provider_is_returned_without_private_auth_configuration():
    assert build_auth_provider({}) is None


def test_rejects_weak_legacy_hs256_secret():
    with pytest.raises(RuntimeError, match="at least 32 bytes"):
        build_auth_provider({"CRAFTFISH_MCP_JWT_SECRET": "short"})
