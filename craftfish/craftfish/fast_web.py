"""Lightweight search and extraction with public-address checks for URL fetches."""

from __future__ import annotations

import asyncio
import ipaddress
import socket
from urllib.parse import urljoin, urlparse

import httpx
import trafilatura
from ddgs import DDGS


def _host_resolves_publicly(host: str) -> bool:
    try:
        address = ipaddress.ip_address(host)
        return address.is_global
    except ValueError:
        if host.lower() in {"localhost", "localhost.localdomain"} or host.lower().endswith(".localhost"):
            return False
    try:
        records = socket.getaddrinfo(host, None, type=socket.SOCK_STREAM)
    except OSError:
        return False
    addresses = {item[4][0].split("%", 1)[0] for item in records}
    return bool(addresses) and all(ipaddress.ip_address(item).is_global for item in addresses)


async def _validate_public_url(url: str) -> None:
    parsed = urlparse(url)
    try:
        port = parsed.port
    except ValueError as exc:
        raise ValueError("Invalid URL port") from exc
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise ValueError("Only absolute HTTP(S) URLs are accepted")
    if parsed.username or parsed.password or port not in {None, 80, 443}:
        raise ValueError("URL credentials and nonstandard ports are not accepted")
    if not await asyncio.to_thread(_host_resolves_publicly, parsed.hostname):
        raise ValueError("URL host does not resolve exclusively to public IP addresses")


def web_search(query: str, max_results: int = 5) -> list[dict[str, str]]:
    if not query.strip():
        raise ValueError("query must not be empty")
    limit = max(1, min(int(max_results), 10))
    with DDGS() as ddgs:
        rows = list(ddgs.text(query, max_results=limit))
    return [
        {
            "title": str(row.get("title", "")),
            "url": str(row.get("href", "")),
            "snippet": str(row.get("body", "")),
        }
        for row in rows
    ]


async def web_fetch(url: str) -> dict[str, str]:
    current = url
    async with httpx.AsyncClient(
        follow_redirects=False,
        timeout=25,
        trust_env=False,
        headers={"User-Agent": "CraftFish/0.1 (+self-hosted research client)"},
    ) as client:
        for redirect_count in range(6):
            await _validate_public_url(current)
            response = await client.get(current)
            if response.is_redirect:
                location = response.headers.get("location")
                if not location:
                    raise ValueError("Redirect response did not include a Location header")
                if redirect_count == 5:
                    raise ValueError("Too many redirects")
                current = urljoin(str(response.url), location)
                continue
            response.raise_for_status()
            content_type = response.headers.get("content-type", "")
            if "text/html" not in content_type and "text/plain" not in content_type:
                raise ValueError(f"Unsupported content type: {content_type}")
            metadata = trafilatura.extract_metadata(response.text) if "text/html" in content_type else None
            text = trafilatura.extract(response.text, include_links=True, include_tables=True)
            return {
                "url": str(response.url),
                "title": str(metadata.title or "") if metadata else "",
                "markdown": text or response.text[:30000],
            }
    raise ValueError("Too many redirects")
