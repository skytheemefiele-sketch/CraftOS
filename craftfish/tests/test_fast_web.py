def test_public_search_bounds_query_length():
    with pytest.raises(ValueError, match="500 characters"):
        fast_web.web_search("x" * 501)


def test_public_search_uses_keyless_fallback_backends(monkeypatch):
    captured = {}

    class FakeDDGS:
        def __init__(self, timeout):
            captured["timeout"] = timeout

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return None

        def text(self, query, max_results, backend):
            captured.update(query=query, max_results=max_results, backend=backend)
            return [{"title": "Result", "href": "https://github.com/", "body": "Snippet"}]

    monkeypatch.setattr(fast_web, "DDGS", FakeDDGS)
    monkeypatch.delenv("CRAFTFISH_SEARCH_BACKENDS", raising=False)
    monkeypatch.delenv("CRAFTFISH_SEARCH_TIMEOUT", raising=False)

    results = fast_web.web_search("CraftOS", 3)

    assert captured == {
        "timeout": 8,
        "query": "CraftOS",
        "max_results": 3,
        "backend": "bing,google,brave",
    }
    assert results == [{"title": "Result", "url": "https://github.com/", "snippet": "Snippet"}]
