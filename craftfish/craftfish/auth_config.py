"""Authentication configuration for private CraftFish MCP transports."""

from __future__ import annotations

import asyncio
import os
from collections.abc import Mapping

import jwt
from fastmcp.server.auth import AccessToken, RemoteAuthProvider, TokenVerifier
from fastmcp.server.auth.providers.jwt import JWTVerifier
from pydantic import AnyHttpUrl


class NeonEdDSATokenVerifier(TokenVerifier):
    """Verify Neon Auth Ed25519 access tokens against its rotating JWKS."""

    def __init__(
        self,
        *,
        jwks_uri: str,
        issuer: str,
        audience: str,
        required_scopes: list[str] | None = None,
    ) -> None:
        super().__init__(required_scopes=required_scopes or ["openid"])
        self.issuer = issuer
        self.audience = audience
        self._jwks_client = jwt.PyJWKClient(jwks_uri)

    async def verify_token(self, token: str) -> AccessToken | None:
        try:
            signing_key = await asyncio.to_thread(
                self._jwks_client.get_signing_key_from_jwt, token
            )
            claims = jwt.decode(
                token,
                signing_key.key,
                algorithms=["EdDSA"],
                issuer=self.issuer,
                audience=self.audience,
                options={"require": ["exp", "iat", "sub"]},
            )
        except jwt.PyJWTError:
            return None
        except (OSError, TypeError, ValueError):
            # JWKS network/key errors fail closed; never accept an unverified token.
            return None

        scope_claim = claims.get("scope") or claims.get("scopes") or claims.get("scp") or []
        if isinstance(scope_claim, str):
            scopes = scope_claim.split()
        elif isinstance(scope_claim, list):
            scopes = [str(scope) for scope in scope_claim]
        else:
            scopes = []
        if not set(self.required_scopes).issubset(set(scopes)):
            return None

        subject = claims.get("sub")
        client_id = claims.get("azp") or claims.get("client_id") or subject
        if not subject or not client_id:
            return None
        return AccessToken(
            token=token,
            client_id=str(client_id),
            scopes=scopes,
            expires_at=int(claims["exp"]),
            claims=claims,
        )


def build_auth_provider(environ: Mapping[str, str] | None = None):
    """Build Neon OAuth resource-server auth, with legacy HS256 fallback.

    Neon Auth currently publishes Ed25519/EdDSA keys. FastMCP 2.x's built-in
    JWTVerifier does not support EdDSA, so Neon tokens use the PyJWT verifier
    above. Public read-only mode is handled by the server entry point.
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
        verifier = NeonEdDSATokenVerifier(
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
