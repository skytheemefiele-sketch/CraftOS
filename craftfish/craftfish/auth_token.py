"""Issue a short-lived owner JWT for authenticated remote CraftFish MCP."""
from __future__ import annotations

import argparse
import os
import time

import jwt


def main() -> None:
    parser = argparse.ArgumentParser(description="Issue a short-lived CraftFish owner JWT.")
    parser.add_argument("--hours", type=int, default=24, help="Token lifetime (1-168 hours; default 24).")
    args = parser.parse_args()
    if not 1 <= args.hours <= 168:
        parser.error("--hours must be between 1 and 168.")
    secret = os.getenv("CRAFTFISH_MCP_JWT_SECRET", "").strip()
    if len(secret.encode("utf-8")) < 32:
        parser.error("Set CRAFTFISH_MCP_JWT_SECRET to a random value of at least 32 bytes.")
    issuer = os.getenv("CRAFTFISH_MCP_JWT_ISSUER", "https://craftfish.local").strip()
    audience = os.getenv("CRAFTFISH_MCP_JWT_AUDIENCE", "craftfish-mcp").strip()
    now = int(time.time())
    claims = {
        "iss": issuer,
        "aud": audience,
        "sub": "craftfish-owner",
        "client_id": "craftfish-owner",
        "scope": "craftfish:use",
        "scopes": ["craftfish:use"],
        "iat": now,
        "exp": now + args.hours * 3600,
    }
    print(jwt.encode(claims, secret, algorithm="HS256"))


if __name__ == "__main__":
    main()
