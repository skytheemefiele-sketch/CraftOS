import pytest

from craftfish.fast_web import _host_resolves_publicly, _validate_public_url


def test_private_and_loopback_ip_addresses_are_rejected():
    for host in ("127.0.0.1", "10.0.0.8", "192.168.1.1", "::1", "169.254.169.254"):
        assert not _host_resolves_publicly(host)


def test_public_ip_address_is_accepted():
    assert _host_resolves_publicly("1.1.1.1")


@pytest.mark.asyncio
async def test_fetch_url_rejects_private_networks_and_credentials():
    with pytest.raises(ValueError):
        await _validate_public_url("http://127.0.0.1/admin")
    with pytest.raises(ValueError):
        await _validate_public_url("https://user:pass@example.com/")
    with pytest.raises(ValueError):
        await _validate_public_url("https://example.com:8080/")


from craftfish import fast_web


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
