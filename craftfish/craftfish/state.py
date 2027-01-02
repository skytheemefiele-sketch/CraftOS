"""Small SQLite checkpoint store. No credentials or cookie material are stored here."""

from __future__ import annotations

import json
import sqlite3
import time
import urllib.parse
import uuid
from pathlib import Path
from typing import Any


_SENSITIVE_QUERY_KEYS = {
    "access_token", "api_key", "apikey", "auth", "authorization", "client_assertion",
    "client_secret", "code", "code_verifier", "id_token", "key", "password",
    "refresh_token", "secret", "session", "sessionid", "sig", "signature", "state",
    "token",
}


def _safe_checkpoint_url(value: str) -> str:
    """Remove URL userinfo/fragments and redact credential-bearing query values."""
    try:
        parsed = urllib.parse.urlsplit(value)
        if not parsed.scheme:
            return "[invalid URL]"
        host = parsed.hostname or ""
        try:
            port = parsed.port
        except ValueError:
            port = None
        if ":" in host:
            host = f"[{host}]"
        if port:
            host = f"{host}:{port}"
        query = [
            (key, "[REDACTED]" if key.casefold() in _SENSITIVE_QUERY_KEYS else item)
            for key, item in urllib.parse.parse_qsl(parsed.query, keep_blank_values=True)
        ]
        safe_url = urllib.parse.urlunsplit(
            (parsed.scheme, host, parsed.path, urllib.parse.urlencode(query, doseq=True), "")
        )
        return safe_url[:2000]
    except (TypeError, ValueError):
        return "[invalid URL]"


class TaskStore:
    def __init__(self, path: str | Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as db:
            db.execute(
                """CREATE TABLE IF NOT EXISTS tasks (
                    task_id TEXT PRIMARY KEY,
                    profile TEXT NOT NULL,
                    goal TEXT NOT NULL,
                    status TEXT NOT NULL,
                    current_url TEXT,
                    step_count INTEGER NOT NULL DEFAULT 0,
                    action_log TEXT NOT NULL DEFAULT '[]',
                    created_at REAL NOT NULL,
                    updated_at REAL NOT NULL,
                    error TEXT
                )"""
            )

    def _connect(self) -> sqlite3.Connection:
        db = sqlite3.connect(self.path, timeout=15)
        db.row_factory = sqlite3.Row
        return db

    def create(self, profile: str, goal: str) -> dict[str, Any]:
        task_id = str(uuid.uuid4())
        now = time.time()
        with self._connect() as db:
            db.execute(
                "INSERT INTO tasks(task_id,profile,goal,status,created_at,updated_at) "
                "VALUES(?,?,?,?,?,?)",
                (task_id, profile, goal, "running", now, now),
            )
        return self.get(task_id)  # type: ignore[return-value]

    def get(self, task_id: str) -> dict[str, Any] | None:
        with self._connect() as db:
            row = db.execute("SELECT * FROM tasks WHERE task_id=?", (task_id,)).fetchone()
        if row is None:
            return None
        result = dict(row)
        result["action_log"] = json.loads(result["action_log"])
        return result

    def update(
        self,
        task_id: str,
        *,
        status: str,
        current_url: str | None = None,
        step_count: int | None = None,
        action: dict[str, Any] | None = None,
        error: str | None = None,
    ) -> None:
        task = self.get(task_id)
        if task is None:
            raise KeyError(task_id)
        log = task["action_log"]
        if action is not None:
            # Keep logs bounded and remove credentials from URLs before persistence.
            safe_action = dict(action)
            if isinstance(safe_action.get("url"), str):
                safe_action["url"] = _safe_checkpoint_url(safe_action["url"])
            log = (log + [safe_action])[-100:]
        with self._connect() as db:
            db.execute(
                """UPDATE tasks SET status=?, current_url=?, step_count=?, action_log=?,
                   updated_at=?, error=? WHERE task_id=?""",
                (
                    status,
                    _safe_checkpoint_url(current_url) if current_url is not None else task["current_url"],
                    step_count if step_count is not None else task["step_count"],
                    json.dumps(log),
                    time.time(),
                    error,
                    task_id,
                ),
            )

    def profile_tasks(self, profile: str) -> list[dict[str, Any]]:
        with self._connect() as db:
            rows = db.execute(
                "SELECT task_id,goal,status,current_url,step_count,updated_at,error "
                "FROM tasks WHERE profile=? ORDER BY updated_at DESC LIMIT 20",
                (profile,),
            ).fetchall()
        return [dict(row) for row in rows]
