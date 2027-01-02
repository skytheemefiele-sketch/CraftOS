"""Persistent Chromium profiles with one-process and cross-process locking."""

from __future__ import annotations

import argparse
import asyncio
import os
from dataclasses import dataclass
from pathlib import Path

from filelock import FileLock, Timeout
from patchright.async_api import BrowserContext, Playwright, async_playwright


@dataclass
class BrowserSession:
    profile: str
    context: BrowserContext
    playwright: Playwright
    lock: FileLock


class BrowserManager:
    def __init__(self, profiles_dir: str | Path, *, headless: bool = False):
        self.profiles_dir = Path(profiles_dir).expanduser().resolve()
        self.profiles_dir.mkdir(parents=True, exist_ok=True)
        self.lock_dir = self.profiles_dir / ".locks"
        self.lock_dir.mkdir(exist_ok=True)
        self.headless = headless
        self._sessions: dict[str, BrowserSession] = {}
        self._guard = asyncio.Lock()

    def _profile_path(self, name: str) -> Path:
        if not name or name in {".", ".."} or any(c in name for c in "/\\"):
            raise ValueError("Profile must be a simple directory name")
        path = (self.profiles_dir / name).resolve()
        if self.profiles_dir not in path.parents:
            raise ValueError("Profile path escapes profiles directory")
        path.mkdir(parents=True, exist_ok=True)
        return path

    async def open(self, name: str) -> BrowserSession:
        async with self._guard:
            if name in self._sessions:
                return self._sessions[name]
            profile_path = self._profile_path(name)
            lock = FileLock(str(self.lock_dir / f"{name}.lock"))
            try:
                await asyncio.to_thread(lock.acquire, timeout=0)
            except Timeout as exc:
                raise RuntimeError(f"Profile '{name}' is already in use by another process") from exc
            playwright = None
            try:
                playwright = await async_playwright().start()
                context = await playwright.chromium.launch_persistent_context(
                    user_data_dir=str(profile_path),
                    headless=self.headless,
                    viewport={"width": 1440, "height": 900},
                    accept_downloads=True,
                )
            except Exception:
                try:
                    if playwright is not None:
                        await playwright.stop()
                finally:
                    lock.release()
                raise
            session = BrowserSession(name, context, playwright, lock)
            self._sessions[name] = session
            return session

    async def close(self, name: str) -> None:
        async with self._guard:
            session = self._sessions.pop(name, None)
        if session is None:
            return
        try:
            await session.context.close()
        finally:
            try:
                await session.playwright.stop()
            finally:
                session.lock.release()

    async def status(self, name: str) -> dict[str, object]:
        session = self._sessions.get(name)
        path = self._profile_path(name)
        return {
            "profile": name,
            "open_in_process": session is not None,
            "page_count": len(session.context.pages) if session else 0,
            "profile_directory_exists": path.exists(),
            "headless": self.headless,
        }

    async def close_all(self) -> None:
        for name in list(self._sessions):
            await self.close(name)


async def _login(profile: str) -> None:
    root = Path(os.getenv("CRAFTFISH_PROFILES_DIR", "./profiles"))
    manager = BrowserManager(root, headless=False)
    session = await manager.open(profile)
    page = session.context.pages[0] if session.context.pages else await session.context.new_page()
    await page.goto("https://www.google.com", wait_until="domcontentloaded")
    print("Sign in manually in the visible browser. Complete 2FA/CAPTCHA yourself.")
    print("Do not close this terminal until you are finished.")
    try:
        await asyncio.to_thread(input, "Press Enter to save the browser profile and close: ")
    finally:
        await manager.close(profile)


def main() -> None:
    parser = argparse.ArgumentParser(description="Open a persistent CraftFish profile for manual login")
    parser.add_argument("--login", metavar="PROFILE", required=True)
    args = parser.parse_args()
    asyncio.run(_login(args.login))


if __name__ == "__main__":
    main()
