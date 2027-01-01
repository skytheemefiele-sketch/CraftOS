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
