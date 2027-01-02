from craftfish.state import TaskStore


def test_task_checkpoint_roundtrip(tmp_path):
    store = TaskStore(tmp_path / "state.sqlite3")
    task = store.create("default", "Find the official documentation")
    store.update(
        task["task_id"],
        status="paused_limit",
        current_url="https://example.org/docs",
        step_count=2,
        action={"type": "navigate", "url": "https://example.org/docs"},
    )
    saved = store.get(task["task_id"])
    assert saved is not None
    assert saved["status"] == "paused_limit"
    assert saved["current_url"] == "https://example.org/docs"
    assert saved["step_count"] == 2
    assert saved["action_log"] == [
        {"type": "navigate", "url": "https://example.org/docs"}
    ]


def test_profile_task_listing(tmp_path):
    store = TaskStore(tmp_path / "state.sqlite3")
    store.create("studio", "Check project docs")
    assert len(store.profile_tasks("studio")) == 1
    assert store.profile_tasks("other") == []


def test_checkpoint_urls_redact_credentials_and_remove_fragments(tmp_path):
    store = TaskStore(tmp_path / "state.sqlite3")
    task = store.create("default", "Open the documentation")
    unsafe_url = "https://user:pass@example.org/docs?lang=en&access_token=top-secret&code=auth-code#callback"

    store.update(
        task["task_id"],
        status="paused_limit",
        current_url=unsafe_url,
        action={"type": "navigate", "url": unsafe_url},
    )

    saved = store.get(task["task_id"])
    assert saved is not None
    expected = "https://example.org/docs?lang=en&access_token=%5BREDACTED%5D&code=%5BREDACTED%5D"
    assert saved["current_url"] == expected
    assert saved["action_log"] == [{"type": "navigate", "url": expected}]

    store.update(
        task["task_id"],
        status="paused_limit",
        current_url="https://user:pass@example.org:bad/docs?token=still-secret",
    )
    saved = store.get(task["task_id"])
    assert saved is not None
    assert saved["current_url"] == "https://example.org/docs?token=%5BREDACTED%5D"
