from craftfish.agent_runner import _allowed, _challenge


def test_domain_allowlist_accepts_exact_and_subdomains():
    allowed = {"example.com"}
    assert _allowed("https://example.com/docs", allowed)
    assert _allowed("https://docs.example.com/page", allowed)
    assert not _allowed("https://example.net/", allowed)
    assert not _allowed("javascript:alert(1)", allowed)


def test_domain_allowlist_does_not_accept_suffix_spoof():
    assert not _allowed("https://example.com.attacker.invalid/", {"example.com"})


def test_authentication_challenge_detection():
    assert _challenge("https://example.com/login", "")
    assert _challenge("https://example.com/account", "Please verify you are human")
    assert not _challenge("https://example.com/docs", "Normal documentation page")
