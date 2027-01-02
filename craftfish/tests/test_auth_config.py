import asyncio\nfrom datetime import datetime, timezone
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from fastmcp.server.auth import RemoteAuthProvider
from fastmcp.server.auth.providers.jwt import JWTVerifier

import craftfish.auth_config as auth_config
from craftfish.auth_config import NeonEdDSATokenVerifier, build_auth_provider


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
    assert isinstance(auth.token_verifier, NeonEdDSATokenVerifier)


def test_rejects_partial_neon_auth_configuration():
    with pytest.raises(RuntimeError, match="must both be configured"):
        build_auth_provider({"NEON_AUTH_BASE_URL": "https://auth.example.com"})


def test_neon_ed25519_access_token_is_verified(monkeypatch):
    private_key = Ed25519PrivateKey.generate()
    public_key = private_key.public_key()
    fake_jwks = SimpleNamespace(
        get_signing_key_from_jwt=lambda _token: SimpleNamespace(key=public_key)
    )
    monkeypatch.setattr(auth_config.jwt, "PyJWKClient", lambda _uri: fake_jwks)
    now = int(datetime.now(timezone.utc).timestamp())
    issuer = "https://auth.example.com/craftos/auth"
    audience = "https://mcp.example.com/tunnel/mcp"
    token = jwt.encode(
        {
            "iss": issuer,
            "aud": audience,
            "sub": "user-123",
            "azp": "chatgpt-client",
            "iat": now,
            "exp": now + 300,
            "scope": "openid profile email offline_access",
        },
        private_key,
        algorithm="EdDSA",
        headers={"kid": "neon-test-key"},
    )
    verifier = NeonEdDSATokenVerifier(
        jwks_uri="https://auth.example.com/craftos/auth/.well-known/jwks.json",
        issuer=issuer,
        audience=audience,
        required_scopes=["openid"],
    )

    access = asyncio.run(verifier.verify_token(token))

    assert access is not None
    assert access.client_id == "chatgpt-client"
    assert access.scopes == ["openid", "profile", "email", "offline_access"]

    wrong_audience = jwt.encode(
        {
            "iss": issuer,
            "aud": "https://another-service.example/mcp",
            "sub": "user-123",
            "iat": now,
            "exp": now + 300,
            "scope": "openid",
        },
        private_key,
        algorithm="EdDSA",
        headers={"kid": "neon-test-key"},
    )
    missing_scope = jwt.encode(
        {
            "iss": issuer,
            "aud": audience,
            "sub": "user-123",
            "iat": now,
            "exp": now + 300,
            "scope": "profile email",
        },
        private_key,
        algorithm="EdDSA",
        headers={"kid": "neon-test-key"},
    )
    assert asyncio.run(verifier.verify_token(wrong_audience)) is None
    assert asyncio.run(verifier.verify_token(missing_scope)) is None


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
