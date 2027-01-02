import pytest

from craftfish import monitor


def test_monitor_store_records_only_changed_content(tmp_path):
    store = monitor.MonitorStore(tmp_path / "monitors.sqlite3")
    created = store.create(
        "https://example.com/news",
        30,
        {"title": "News", "markdown": "First version of the page."},
    )

    unchanged = store.apply_check(created, {"title": "News", "markdown": "First version of the page."})
    assert unchanged["changed"] is False
    assert store.events() == []

    current = store.get(created["monitor_id"])
    changed = store.apply_check(current, {"title": "News", "markdown": "The page has changed."})
    assert changed["changed"] is True
    events = store.events()
    assert len(events) == 1
    assert events[0]["url"] == "https://example.com/news"
    assert events[0]["excerpt"] == "The page has changed."


def test_monitor_interval_and_delete_are_bounded(tmp_path):
    store = monitor.MonitorStore(tmp_path / "monitors.sqlite3")
    page = {"title": "Example", "markdown": "Text"}
    with pytest.raises(ValueError, match="between"):
        store.create("https://example.com", 1, page)
    with pytest.raises(ValueError, match="between"):
        store.create("https://example.com", 20000, page)

    created = store.create("https://example.com", 15, page)
    assert len(store.list()) == 1
    assert store.delete(created["monitor_id"]) is True
    assert store.delete(created["monitor_id"]) is False
    assert store.list() == []


@pytest.mark.asyncio
async def test_scheduler_checks_one_monitor_and_keeps_url(monkeypatch, tmp_path):
    store = monitor.MonitorStore(tmp_path / "monitors.sqlite3")
    created = store.create(
        "https://example.com/updates",
        15,
        {"title": "Updates", "markdown": "Old content"},
    )

    async def fake_fetch(url, allowed_domains=None):
        assert url == "https://example.com/updates"
        return {"title": "Updates", "markdown": "New content"}

    monkeypatch.setattr(monitor, "web_fetch", fake_fetch)
    scheduler = monitor.MonitorScheduler(store)
    result = await scheduler.check_one(created["monitor_id"])

    assert result["changed"] is True
    assert len(store.events()) == 1


@pytest.mark.asyncio
async def test_scheduler_reports_missing_monitor(tmp_path):
    scheduler = monitor.MonitorScheduler(monitor.MonitorStore(tmp_path / "monitors.sqlite3"))
    with pytest.raises(KeyError):
        await scheduler.check_one("missing")
