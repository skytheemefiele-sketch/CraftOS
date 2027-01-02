import pytest

from craftfish import research


@pytest.mark.asyncio
async def test_deep_research_deduplicates_sources_and_keeps_evidence(monkeypatch):
    def fake_search(query, max_results=5):
        return [
            {"title": "Official docs", "url": "https://example.com/docs", "snippet": "docs"},
            {"title": "Duplicate", "url": "https://example.com/docs", "snippet": "same"},
            {"title": "Research", "url": "https://example.org/paper", "snippet": "paper"},
        ]

    async def fake_fetch(url, allowed_domains=None):
        return {"url": url, "title": "Fetched title", "markdown": "Source-backed evidence."}

    monkeypatch.setattr(research, "web_search", fake_search)
    monkeypatch.setattr(research, "web_fetch", fake_fetch)

    result = await research.deep_research("CraftOS AI models", max_sources=5)

    assert result["source_count"] == 2
    assert result["sources"][0]["fetch_status"] == "read"
    assert result["sources"][0]["evidence"] == "Source-backed evidence."
    assert result["sources"][0]["url"] == "https://example.com/docs"


@pytest.mark.asyncio
async def test_dataset_limits_rows_and_preserves_source_links(monkeypatch):
    monkeypatch.setattr(research, "web_search", lambda query, max_results=5: [
        {"title": f"Result {i}", "url": f"https://example.com/{i}", "snippet": "snippet"}
        for i in range(10)
    ])

    async def fake_fetch(url, allowed_domains=None):
        return {"url": url, "title": "Page", "markdown": "Evidence"}

    monkeypatch.setattr(research, "web_fetch", fake_fetch)
    result = await research.create_dataset("open source animation tools", ["name", "license"], max_rows=3)

    assert result["row_count"] == 3
    assert [row["url"] for row in result["rows"]] == [
        "https://example.com/0", "https://example.com/1", "https://example.com/2"
    ]
    assert all(row["status"] == "read" for row in result["rows"])


@pytest.mark.asyncio
async def test_enrichment_preserves_each_input_row_and_never_fills_without_evidence(monkeypatch):
    monkeypatch.setattr(research, "web_search", lambda query, max_results=5: [])

    result = await research.enrich_records(
        [{"name": "Example Studio"}, {"name": "Another Studio"}],
        ["website", "location"],
    )

    assert result["row_count"] == 2
    assert result["rows"][0]["input"]["name"] == "Example Studio"
    assert result["rows"][1]["input"]["name"] == "Another Studio"
    assert result["rows"][0]["status"] == "no_public_matches"
    assert result["rows"][0]["evidence"] == []


@pytest.mark.asyncio
async def test_research_rejects_empty_query_and_missing_dataset_fields():
    with pytest.raises(ValueError, match="3 characters"):
        await research.deep_research("  ")
    with pytest.raises(ValueError, match="at least one"):
        await research.create_dataset("animation tools", [])
