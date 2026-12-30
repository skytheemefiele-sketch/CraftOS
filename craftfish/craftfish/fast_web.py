"""Lightweight search and extraction; browser automation is not needed for simple reads."""

from __future__ import annotations

from urllib.parse import urlparse

import httpx
import trafilatura
from ddgs import DDGS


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
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise ValueError("Only absolute HTTP(S) URLs are accepted")
    async with httpx.AsyncClient(
        follow_redirects=True,
        timeout=25,
        headers={"User-Agent": "CraftFish/0.1 (+self-hosted research client)"},
    ) as client:
        response = await client.get(url)
        response.raise_for_status()
    content_type = response.headers.get("content-type", "")
    if "text/html" not in content_type and "text/plain" not in content_type:
        raise ValueError(f"Unsupported content type: {content_type}")
    text = trafilatura.extract(response.text, include_links=True, include_tables=True)
    return {
        "url": str(response.url),
        "title": str(trafilatura.extract_metadata(response.text).title or "") if "text/html" in content_type and trafilatura.extract_metadata(response.text) else "",
        "markdown": text or response.text[:30000],
    }
