"""Authentication configuration for private CraftFish MCP transports."""

from __future__ import annotations

import os
from collections.abc import Mapping

from fastmcp.server.auth import RemoteAuthProvider
from fastmcp.server.auth.providers.jwt import JWTVerifier
from pydantic import AnyHttpUrl


def build_auth_provider(environ: Mapping[str, str] | None = None):
    """Build Neon OAuth resource-server auth, with legacy HS256 fallback.

    Neon Auth tokens are checked against the exact branch issuer, JWKS URL,
    MCP resource audience, and the OpenID scope. Public read-only mode is
    intentionally handled by the server entry point and does not use this.
    """
    env = os.environ if environ is None else environ
    neon_issuer = env.get("NEON_AUTH_BASE_URL", "").strip()
    neon_jwks = env.get("NEON_AUTH_JWKS_URL", "").strip()
    resource = env.get(
        "CRAFTFISH_MCP_RESOURCE", "http://127.0.0.1:8000/mcp"
    ).strip()
    resource_base = env.get(
        "CRAFTFISH_MCP_BASE_URL", "http://127.0.0.1:8000"
    ).strip()

    if neon_issuer or neon_jwks:
        if not neon_issuer or not neon_jwks:
            raise RuntimeError(
                "NEON_AUTH_BASE_URL and NEON_AUTH_JWKS_URL must both be configured."
            )
        verifier = JWTVerifier(
            jwks_uri=neon_jwks,
            issuer=neon_issuer,
            audience=resource,
            required_scopes=["openid"],
        )
        return RemoteAuthProvider(
            token_verifier=verifier,
            authorization_servers=[AnyHttpUrl(neon_issuer)],
            base_url=resource_base,
        )

    secret = env.get("CRAFTFISH_MCP_JWT_SECRET", "").strip()
    if not secret:
        return None
    if len(secret.encode("utf-8")) < 32:
        raise RuntimeError(
            "CRAFTFISH_MCP_JWT_SECRET must contain at least 32 bytes for HS256."
        )
    return JWTVerifier(
        public_key=secret,
        issuer=env.get("CRAFTFISH_MCP_JWT_ISSUER", "https://craftfish.local").strip(),
        audience=env.get("CRAFTFISH_MCP_JWT_AUDIENCE", "craftfish-mcp").strip(),
        algorithm="HS256",
        required_scopes=["craftfish:use"],
    )
