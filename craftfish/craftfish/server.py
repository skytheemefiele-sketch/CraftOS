"""FastMCP entry point for CraftFish."""

from __future__ import annotations

import os
import tempfile
import threading
import time
from collections import deque
from pathlib import Path

from dotenv import load_dotenv
from fastmcp import FastMCP
from fastmcp.server.auth.providers.jwt import StaticTokenVerifier
from fastmcp.utilities.types import Image

from .agent_runner import AgentRunner
from .browser_control import BrowserController
from .browser_manager import BrowserManager
from .fast_web import web_fetch as fetch_page
from .fast_web import web_search as search_web
from .state import TaskStore

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
ROOT = Path(os.getenv("CRAFTFISH_HOME", "./.craftfish")).expanduser()
PROFILES = Path(os.getenv("CRAFTFISH_PROFILES_DIR", "./profiles")).expanduser()
STATE_DB = Path(os.getenv("CRAFTFISH_STATE_DB", str(ROOT / "state" / "craftfish.sqlite3")))
ALLOWED = {item.strip().lower() for item in os.getenv("CRAFTFISH_ALLOWED_DOMAINS", "").split(",") if item.strip()}
HEADLESS = os.getenv("CRAFTFISH_HEADLESS", "false").lower() in {"1", "true", "yes"}
PUBLIC_MODE = os.getenv("CRAFTFISH_PUBLIC_MODE", "false").lower() in {"1", "true", "yes"}

AUTH_TOKEN = os.getenv("CRAFTFISH_MCP_AUTH_TOKEN", "").strip()
AUTH = (
    StaticTokenVerifier(tokens={AUTH_TOKEN: {"client_id": "craftfish-owner", "scopes": ["craftfish:use"]}})
    if AUTH_TOKEN else None
)
mcp = FastMCP("CraftFish", auth=AUTH)

_PUBLIC_RATE_LIMIT = 60
_PUBLIC_RATE_WINDOW_SECONDS = 60.0
_PUBLIC_RATE_TIMES: deque[float] = deque()
_PUBLIC_RATE_LOCK = threading.Lock()


def _enforce_public_rate_limit() -> None:
    if not PUBLIC_MODE:
        return
    now = time.monotonic()
    with _PUBLIC_RATE_LOCK:
        while _PUBLIC_RATE_TIMES and now - _PUBLIC_RATE_TIMES[0] >= _PUBLIC_RATE_WINDOW_SECONDS:
            _PUBLIC_RATE_TIMES.popleft()
        if len(_PUBLIC_RATE_TIMES) >= _PUBLIC_RATE_LIMIT:
            raise RuntimeError("CraftFish public rate limit exceeded; retry after a short wait.")
        _PUBLIC_RATE_TIMES.append(now)
if PUBLIC_MODE:
    # Public browsing is stateless across process restarts and has no login-capable controls.
    PUBLIC_PROFILE_TEMP = tempfile.TemporaryDirectory(prefix="craftfish-public-")
    manager = BrowserManager(PUBLIC_PROFILE_TEMP.name, headless=True)
    browser = BrowserController(manager, ALLOWED, public_mode=True)
else:
    PUBLIC_PROFILE_TEMP = None
    manager = BrowserManager(PROFILES, headless=HEADLESS)
    store = TaskStore(STATE_DB)
    agent = AgentRunner(manager, store, ALLOWED, public_mode=False)
    browser = BrowserController(manager, ALLOWED, public_mode=False)


@mcp.tool()
def web_search(query: str, max_results: int = 5) -> list[dict[str, str]]:
    """Search the public web without opening a browser."""
    _enforce_public_rate_limit()
    return search_web(query, max_results)


@mcp.tool()
async def web_fetch(url: str) -> dict[str, str]:
    """Fetch a public HTTP(S) page and extract readable text."""
    return await fetch_page(url, allowed_domains=ALLOWED if PUBLIC_MODE else None)


if PUBLIC_MODE:
    @mcp.tool()
    async def browser_status(profile: str = "public") -> dict:
        """Report the temporary public browser state; no cookies or credentials are exposed."""
        _enforce_public_rate_limit()
        return {
            "browser": await manager.status(profile),
            "session_mode": "temporary_public_only",
            "note": "No login, form submission, file download, or persistent profile is available in public mode.",
        }


    @mcp.tool()
    async def browser_open(profile: str = "public", url: str = "about:blank") -> dict:
        """Open a temporary public browser session on an allowlisted public site."""
        _enforce_public_rate_limit()
        return await browser.open(profile, url)


    @mcp.tool()
    async def browser_navigate(url: str, profile: str = "public") -> dict:
        """Navigate the temporary public browser to an allowlisted HTTP(S) URL."""
        _enforce_public_rate_limit()
        return await browser.navigate(profile, url)


    @mcp.tool()
    async def browser_snapshot(profile: str = "public") -> dict:
        """Read visible public page text and allowlisted links, excluding form values and cookies."""
        _enforce_public_rate_limit()
        return await browser.snapshot(profile)


    @mcp.tool()
    async def browser_screenshot(profile: str = "public") -> Image:
        """Capture the temporary public browser viewport."""
        _enforce_public_rate_limit()
        return await browser.screenshot(profile)


    @mcp.tool()
    async def browser_click(selector: str, profile: str = "public") -> dict:
        """Follow a visible allowlisted link; public mode blocks buttons and form actions."""
        _enforce_public_rate_limit()
        return await browser.click(profile, selector)


    @mcp.tool()
    async def browser_scroll(direction: str = "down", profile: str = "public") -> dict:
        """Scroll a temporary public page without submitting forms."""
        _enforce_public_rate_limit()
        return await browser.scroll(profile, direction)


    @mcp.tool()
    async def browser_close(profile: str = "public") -> dict:
        """Close a temporary public browser session."""
        _enforce_public_rate_limit()
        return await browser.close(profile)


if not PUBLIC_MODE:
    @mcp.tool()
    async def run_browser_task(goal: str, profile: str = "default", max_steps: int = 20) -> dict:
        """Run a browser task on configured allowed domains; pauses for human verification."""
        return await agent.run(goal, profile, max_steps)


    @mcp.tool()
    async def resume_browser_task(task_id: str) -> dict:
        """Resume a paused task after the user has handled any manual browser prompt."""
        return await agent.resume(task_id)


    @mcp.tool()
    async def browser_status(profile: str = "default") -> dict:
        """Report local profile and recent task state without exposing cookies."""
        return {"browser": await manager.status(profile), "tasks": store.profile_tasks(profile)}


    @mcp.tool()
    async def cancel_browser_task(task_id: str) -> dict:
        """Cancel a running or paused browser task."""
        return await agent.cancel(task_id)



    @mcp.tool()
    async def browser_open(profile: str = "default", url: str = "about:blank") -> dict:
        """Open a persistent browser profile, optionally navigating to an allowlisted URL."""
        return await browser.open(profile, url)


    @mcp.tool()
    async def browser_navigate(url: str, profile: str = "default") -> dict:
        """Navigate the persistent browser to an allowlisted HTTP(S) URL."""
        return await browser.navigate(profile, url)


    @mcp.tool()
    async def browser_snapshot(profile: str = "default") -> dict:
        """Read the current page's visible text and allowlisted links; never returns form values or cookies."""
        return await browser.snapshot(profile)


    @mcp.tool()
    async def browser_screenshot(profile: str = "default") -> Image:
        """Capture the current browser viewport as an image."""
        return await browser.screenshot(profile)


    @mcp.tool()
    async def browser_click(selector: str, profile: str = "default") -> dict:
        """Click a visible element by CSS or Playwright selector, then return the page snapshot."""
        return await browser.click(profile, selector)


    @mcp.tool()
    async def browser_fill(selector: str, value: str, profile: str = "default") -> dict:
        """Fill a visible non-password text field; password and hidden fields are blocked."""
        return await browser.fill(profile, selector, value)


    @mcp.tool()
    async def browser_press(selector: str, key: str, profile: str = "default") -> dict:
        """Press a safe navigation key in a selected non-password element."""
        return await browser.press(profile, selector, key)


    @mcp.tool()
    async def browser_scroll(direction: str = "down", profile: str = "default") -> dict:
        """Scroll the current browser page up or down."""
        return await browser.scroll(profile, direction)


    @mcp.tool()
    async def browser_close(profile: str = "default") -> dict:
        """Close a browser profile and release its lock."""
        return await browser.close(profile)


def main() -> None:
    transport = os.getenv("CRAFTFISH_MCP_TRANSPORT", "stdio").lower()
    if transport == "stdio":
        mcp.run()
        return
    if transport == "http":
        host = os.getenv("CRAFTFISH_MCP_HOST", "127.0.0.1")
        port = int(os.getenv("CRAFTFISH_MCP_PORT", "8000"))
        is_loopback = host in {"127.0.0.1", "localhost", "::1"}
        if not is_loopback and not PUBLIC_MODE:
            raise RuntimeError("Set CRAFTFISH_PUBLIC_MODE=true to explicitly enable an unauthenticated public MCP endpoint.")
        if PUBLIC_MODE and not ALLOWED:
            raise RuntimeError("Public mode requires CRAFTFISH_ALLOWED_DOMAINS; public fetches must be allowlisted.")
        mcp.run(transport="http", host=host, port=port)
        return
    raise ValueError("CRAFTFISH_MCP_TRANSPORT must be 'stdio' or 'http'")


if __name__ == "__main__":
    main()
