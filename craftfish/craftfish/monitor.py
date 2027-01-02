"""Durable local web monitors with change events and a lightweight scheduler."""

from __future__ import annotations

import asyncio
import hashlib
import sqlite3
import threading
import time
import uuid
from pathlib import Path
from typing import Any

import httpx

from .fast_web import web_fetch


MIN_INTERVAL_MINUTES = 15
MAX_INTERVAL_MINUTES = 10080


def _digest(markdown: str) -> str:
    normalised = " ".join(markdown.split())
    return hashlib.sha256(normalised.encode("utf-8")).hexdigest()


class MonitorStore:
    def __init__(self, path: str | Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as db:
            db.execute(
                """CREATE TABLE IF NOT EXISTS monitors (
                    monitor_id TEXT PRIMARY KEY,
                    url TEXT NOT NULL,
                    interval_minutes INTEGER NOT NULL,
                    content_hash TEXT NOT NULL,
                    title TEXT NOT NULL,
                    excerpt TEXT NOT NULL,
                    active INTEGER NOT NULL DEFAULT 1,
                    last_checked_at REAL NOT NULL,
                    next_check_at REAL NOT NULL,
                    created_at REAL NOT NULL
                )"""
            )
            db.execute(
                """CREATE TABLE IF NOT EXISTS monitor_events (
                    event_id TEXT PRIMARY KEY,
                    monitor_id TEXT NOT NULL,
                    url TEXT NOT NULL,
                    title TEXT NOT NULL,
                    detected_at REAL NOT NULL,
                    old_hash TEXT NOT NULL,
                    new_hash TEXT NOT NULL,
                    excerpt TEXT NOT NULL
                )"""
            )

    def _connect(self) -> sqlite3.Connection:
        db = sqlite3.connect(self.path, timeout=15)
        db.row_factory = sqlite3.Row
        return db

    def create(self, url: str, interval_minutes: int, page: dict[str, str]) -> dict[str, Any]:
        interval = int(interval_minutes)
        if interval < MIN_INTERVAL_MINUTES or interval > MAX_INTERVAL_MINUTES:
            raise ValueError(f"interval_minutes must be between {MIN_INTERVAL_MINUTES} and {MAX_INTERVAL_MINUTES}")
        now = time.time()
        monitor_id = str(uuid.uuid4())
        title = str(page.get("title") or url)[:300]
        excerpt = str(page.get("markdown") or "")[:1200]
        digest = _digest(str(page.get("markdown") or ""))
        with self._connect() as db:
            db.execute(
                """INSERT INTO monitors(
                    monitor_id,url,interval_minutes,content_hash,title,excerpt,
                    active,last_checked_at,next_check_at,created_at
                ) VALUES(?,?,?,?,?,?,1,?,?,?)""",
                (monitor_id, url, interval, digest, title, excerpt, now, now + interval * 60, now),
            )
        return self.get(monitor_id)  # type: ignore[return-value]

    def get(self, monitor_id: str) -> dict[str, Any] | None:
        with self._connect() as db:
            row = db.execute("SELECT * FROM monitors WHERE monitor_id=?", (monitor_id,)).fetchone()
        return dict(row) if row else None

    def due(self, now: float | None = None, limit: int = 20) -> list[dict[str, Any]]:
        moment = time.time() if now is None else now
        with self._connect() as db:
            rows = db.execute(
                "SELECT * FROM monitors WHERE active=1 AND next_check_at<=? ORDER BY next_check_at LIMIT ?",
                (moment, max(1, min(int(limit), 100))),
            ).fetchall()
        return [dict(row) for row in rows]

    def apply_check(self, monitor: dict[str, Any], page: dict[str, str]) -> dict[str, Any]:
        now = time.time()
        markdown = str(page.get("markdown") or "")
        new_hash = _digest(markdown)
        changed = new_hash != monitor["content_hash"]
        title = str(page.get("title") or monitor["title"])[:300]
        excerpt = markdown[:1200]
        with self._connect() as db:
            if changed:
                db.execute(
                    """INSERT INTO monitor_events(
                        event_id,monitor_id,url,title,detected_at,old_hash,new_hash,excerpt
                    ) VALUES(?,?,?,?,?,?,?,?)""",
                    (str(uuid.uuid4()), monitor["monitor_id"], monitor["url"], title, now,
                     monitor["content_hash"], new_hash, excerpt),
                )
            db.execute(
                """UPDATE monitors SET content_hash=?,title=?,excerpt=?,last_checked_at=?,
                   next_check_at=? WHERE monitor_id=?""",
                (new_hash, title, excerpt, now, now + monitor["interval_minutes"] * 60,
                 monitor["monitor_id"]),
            )
        return {"monitor_id": monitor["monitor_id"], "url": monitor["url"], "changed": changed, "checked_at": now}

    def list(self) -> list[dict[str, Any]]:
        with self._connect() as db:
            rows = db.execute(
                """SELECT monitor_id,url,interval_minutes,title,active,last_checked_at,next_check_at,created_at
                   FROM monitors ORDER BY created_at DESC"""
            ).fetchall()
        return [dict(row) for row in rows]

    def delete(self, monitor_id: str) -> bool:
        with self._connect() as db:
            cursor = db.execute("DELETE FROM monitors WHERE monitor_id=?", (monitor_id,))
            db.execute("DELETE FROM monitor_events WHERE monitor_id=?", (monitor_id,))
        return cursor.rowcount > 0

    def events(self, limit: int = 20) -> list[dict[str, Any]]:
        with self._connect() as db:
            rows = db.execute(
                "SELECT * FROM monitor_events ORDER BY detected_at DESC LIMIT ?",
                (max(1, min(int(limit), 100)),),
            ).fetchall()
        return [dict(row) for row in rows]


class MonitorScheduler:
    def __init__(self, store: MonitorStore, allowed_domains: set[str] | None = None):
        self.store = store
        self.allowed_domains = allowed_domains
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._loop, name="craftfish-monitor-scheduler", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=3)

    def _loop(self) -> None:
        while not self._stop.is_set():
            try:
                asyncio.run(self.check_due())
            except (RuntimeError, sqlite3.Error, OSError, ValueError, httpx.HTTPError):
                # A transient fetch or scheduler error must not stop future checks.
                pass
            self._stop.wait(60)

    async def check_one(self, monitor_id: str) -> dict[str, Any]:
        monitor = self.store.get(monitor_id)
        if monitor is None:
            raise KeyError(monitor_id)
        page = await web_fetch(monitor["url"], allowed_domains=self.allowed_domains)
        return self.store.apply_check(monitor, page)

    async def check_due(self) -> list[dict[str, Any]]:
        results = []
        for monitor in self.store.due():
            try:
                results.append(await self.check_one(monitor["monitor_id"]))
            except (KeyError, RuntimeError, sqlite3.Error, OSError, ValueError, httpx.HTTPError) as exc:
                results.append({
                    "monitor_id": monitor["monitor_id"],
                    "url": monitor["url"],
                    "changed": False,
                    "status": "fetch_failed",
                    "error": str(exc)[:240],
                })
        return results
