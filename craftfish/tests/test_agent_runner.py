import asyncio

from craftfish.agent_runner import AgentRunner, _allowed, _challenge, is_url_allowed


def test_domain_allowlist_accepts_exact_and_subdomains():
    allowed = {"example.com"}
    assert _allowed("https://example.com/docs", allowed)
    assert _allowed("https://docs.example.com/page", allowed)
    assert not _allowed("https://example.net/", allowed)
    assert not _allowed("javascript:alert(1)", allowed)


def test_domain_allowlist_does_not_accept_suffix_spoof():
    assert not _allowed("https://example.com.attacker.invalid/", {"example.com"})


def test_domain_allowlist_rejects_userinfo_and_nonstandard_ports():
    assert not _allowed("https://example.com@attacker.invalid/", {"example.com"})
    assert not _allowed("https://example.com:8080/", {"example.com"})


def test_authentication_challenge_detection():
    assert _challenge("https://example.com/login", "")
    assert _challenge("https://example.com/account", "Please verify you are human")
    assert not _challenge("https://example.com/docs", "Normal documentation page")


def test_browser_tasks_on_same_profile_are_serialized():
    runner = AgentRunner(object(), object(), {"example.com"})
    active = 0
    peak = 0

    async def fake_run_locked(goal, profile, max_steps=20, task_id=None):
        nonlocal active, peak
        active += 1
        peak = max(peak, active)
        await asyncio.sleep(0.02)
        active -= 1
        return {"goal": goal}

    runner._run_locked = fake_run_locked
    async def execute():
        return await asyncio.gather(
            runner.run("first", "default"),
            runner.run("second", "default"),
        )

    results = asyncio.run(execute())
    assert len(results) == 2
    assert peak == 1

def test_public_mode_blocks_authentication_hosts_and_routes():
    allowed = {"google.com", "github.com", "huggingface.co"}
    assert is_url_allowed("https://github.com/owner/repo", allowed, public_mode=True)
    assert is_url_allowed("https://huggingface.co/models", allowed, public_mode=True)
    assert not is_url_allowed("https://accounts.google.com/signin", allowed, public_mode=True)
    assert not is_url_allowed("https://github.com/login", allowed, public_mode=True)
    assert not is_url_allowed("https://huggingface.co/oauth/authorize", allowed, public_mode=True)
    assert not is_url_allowed("https://github.com/login", allowed, public_mode=False)
    assert is_url_allowed("https://accounts.google.com/signin", allowed, public_mode=False)
