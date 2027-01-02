import pytest

from craftfish import fast_web


def test_private_and_loopback_ip_addresses_are_rejected():
    for host in ("127.0.0.1", "10.0.0.8", "192.168.1.1", "::1", "169.254.169.254"):
        assert not fast_web._host_resolves_publicly(host)


def test_public_ip_address_is_accepted():
    assert fast_web._host_resolves_publicly("1.1.1.1")


@pytest.mark.asyncio
async def test_fetch_url_rejects_private_networks_and_credentials():
    with pytest.raises(ValueError):
        await fast_web._validate_public_url("http://127.0.0.1/admin")
    with pytest.raises(ValueError):
        await fast_web._validate_public_url("https://user:pass@example.com/")
    with pytest.raises(ValueError):
        await fast_web._validate_public_url("https://example.com:8080/")


def test_public_fetch_allowlist_accepts_exact_and_subdomains():
    allowed = {"example.com"}
    assert fast_web._host_is_allowed("example.com", allowed)
    assert fast_web._host_is_allowed("docs.example.com", allowed)
    assert not fast_web._host_is_allowed("example.com.attacker.invalid", allowed)
    assert not fast_web._host_is_allowed("attacker.invalid", allowed)


def test_fetch_size_limits_reject_declared_and_streamed_oversize():
    with pytest.raises(ValueError, match="5 MB"):
        fast_web._validate_content_length(str(fast_web.MAX_FETCH_BYTES + 1))
    with pytest.raises(ValueError, match="5 MB"):
        fast_web._validate_body_size(fast_web.MAX_FETCH_BYTES + 1)
    fast_web._validate_content_length(str(fast_web.MAX_FETCH_BYTES))
    fast_web._validate_body_size(fast_web.MAX_FETCH_BYTES)


def test_fetch_size_limit_rejects_invalid_content_length():
    with pytest.raises(ValueError, match="Content-Length"):
        fast_web._validate_content_length("not-a-number")


def test_public_search_bounds_query_length():
    with pytest.raises(ValueError, match="500 characters"):
        fast_web.web_search("x" * 501)


@pytest.mark.asyncio
async def test_public_web_fetch_rejects_host_outside_allowlist(monkeypatch):
    async def skip_dns_check(_url):
        return None

    monkeypatch.setattr(fast_web, "_validate_public_url", skip_dns_check)
    with pytest.raises(ValueError, match="allowlist"):
        await fast_web.web_fetch("https://attacker.invalid/", allowed_domains={"example.com"})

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
