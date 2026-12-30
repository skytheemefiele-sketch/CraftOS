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
