"""Lightweight public search and bounded text extraction with SSRF checks."""

from __future__ import annotations

import asyncio
import ipaddress
import os
import socket
from urllib.parse import urljoin, urlparse

import httpx
import trafilatura
from ddgs import DDGS

MAX_FETCH_BYTES = 5 * 1024 * 1024
MAX_EXTRACT_CHARS = 30_000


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


def _validate_content_length(value: str | None) -> None:
    if not value:
        return
    try:
        size = int(value)
    except ValueError as exc:
        raise ValueError("Invalid response Content-Length") from exc
    if size < 0:
        raise ValueError("Invalid response Content-Length")
    if size > MAX_FETCH_BYTES:
        raise ValueError("Response exceeds the 5 MB fetch limit")


def _validate_body_size(total_bytes: int) -> None:
    if total_bytes > MAX_FETCH_BYTES:
        raise ValueError("Response exceeds the 5 MB fetch limit")


def _host_is_allowed(host: str, allowed_domains: set[str] | None) -> bool:
    if allowed_domains is None:
        return True
    normalized = host.lower().rstrip(".")
    return any(normalized == domain or normalized.endswith("." + domain) for domain in allowed_domains)


def web_search(query: str, max_results: int = 5) -> list[dict[str, str]]:
    if not query.strip():
        raise ValueError("query must not be empty")
    if len(query) > 500:
        raise ValueError("query exceeds 500 characters")
    limit = max(1, min(int(max_results), 10))
    backends = (
        os.getenv("CRAFTFISH_SEARCH_BACKENDS", "bing,google,brave").strip()
        or "bing,google,brave"
    )
    timeout = max(2, min(int(os.getenv("CRAFTFISH_SEARCH_TIMEOUT", "8")), 20))
    with DDGS(timeout=timeout) as ddgs:
        rows = list(ddgs.text(query, max_results=limit, backend=backends))
    return [
        {
            "title": str(row.get("title", ""))[:300],
            "url": str(row.get("href", ""))[:2000],
            "snippet": str(row.get("body", ""))[:1000],
        }
        for row in rows
    ]


async def web_fetch(url: str, allowed_domains: set[str] | None = None) -> dict[str, str]:
    current = url
    async with httpx.AsyncClient(
        follow_redirects=False,
        timeout=25,
        trust_env=False,
        headers={"User-Agent": "CraftFish/0.1 (+self-hosted research client)"},
    ) as client:
        for redirect_count in range(6):
            await _validate_public_url(current)
            parsed = urlparse(current)
            if not _host_is_allowed(parsed.hostname or "", allowed_domains):
                raise ValueError("URL host is outside the configured public fetch allowlist")
            async with client.stream("GET", current) as response:
                if response.is_redirect:
                    location = response.headers.get("location")
                    if not location:
                        raise ValueError("Redirect response did not include a Location header")
                    if redirect_count == 5:
                        raise ValueError("Too many redirects")
                    current = urljoin(str(response.url), location)
                    continue
                response.raise_for_status()
                content_type = response.headers.get("content-type", "").lower()
                is_html = "text/html" in content_type or "application/xhtml+xml" in content_type
                if not is_html and "text/plain" not in content_type:
                    raise ValueError(f"Unsupported content type: {content_type}")
                _validate_content_length(response.headers.get("content-length"))
                chunks: list[bytes] = []
                total_bytes = 0
                async for chunk in response.aiter_bytes():
                    total_bytes += len(chunk)
                    _validate_body_size(total_bytes)
                    chunks.append(chunk)
                body = b"".join(chunks).decode(response.encoding or "utf-8", errors="replace")
                metadata = trafilatura.extract_metadata(body) if is_html else None
                extracted = trafilatura.extract(body, include_links=True, include_tables=True)
                return {
                    "url": str(response.url)[:2000],
                    "title": str(metadata.title or "")[:300] if metadata else "",
                    "markdown": (extracted or body)[:MAX_EXTRACT_CHARS],
                }
    raise ValueError("Too many redirects")
