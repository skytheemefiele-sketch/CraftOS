"""FastMCP entry point for CraftFish."""

from __future__ import annotations

import os
import threading
import time
from collections import deque
from pathlib import Path

from dotenv import load_dotenv
from fastmcp import FastMCP
from fastmcp.server.auth.providers.jwt import JWTVerifier
from fastmcp.utilities.types import Image

from .agent_runner import AgentRunner
from .browser_control import BrowserController
from .browser_manager import BrowserManager
from .fast_web import web_fetch as fetch_page
from .fast_web import web_search as search_web
from .monitor import MonitorScheduler, MonitorStore
from .research import create_dataset as build_dataset
from .research import deep_research as run_deep_research
from .research import enrich_records as run_enrichment
from .state import TaskStore

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
ROOT = Path(os.getenv("CRAFTFISH_HOME", "./.craftfish")).expanduser()
PROFILES = Path(os.getenv("CRAFTFISH_PROFILES_DIR", "./profiles")).expanduser()
STATE_DB = Path(os.getenv("CRAFTFISH_STATE_DB", str(ROOT / "state" / "craftfish.sqlite3")))
ALLOWED = {item.strip().lower() for item in os.getenv("CRAFTFISH_ALLOWED_DOMAINS", "").split(",") if item.strip()}
HEADLESS = os.getenv("CRAFTFISH_HEADLESS", "false").lower() in {"1", "true", "yes"}
PUBLIC_MODE = os.getenv("CRAFTFISH_PUBLIC_MODE", "false").lower() in {"1", "true", "yes"}
DOWNLOADS_DIR = Path(os.getenv("CRAFTFISH_DOWNLOADS_DIR", "./downloads")).expanduser()
UPLOADS_DIR = Path(os.getenv("CRAFTFISH_UPLOADS_DIR", "./uploads")).expanduser()
MAX_TRANSFER_BYTES = max(1, min(int(os.getenv("CRAFTFISH_MAX_TRANSFER_BYTES", str(25 * 1024 * 1024))), 100 * 1024 * 1024))

AUTH_SECRET = os.getenv("CRAFTFISH_MCP_JWT_SECRET", "").strip()
AUTH_ISSUER = os.getenv("CRAFTFISH_MCP_JWT_ISSUER", "https://craftfish.local").strip()
AUTH_AUDIENCE = os.getenv("CRAFTFISH_MCP_JWT_AUDIENCE", "craftfish-mcp").strip()
if AUTH_SECRET and len(AUTH_SECRET.encode("utf-8")) < 32:
    raise RuntimeError("CRAFTFISH_MCP_JWT_SECRET must contain at least 32 bytes for HS256.")
AUTH = (
    JWTVerifier(
        public_key=AUTH_SECRET,
        issuer=AUTH_ISSUER,
        audience=AUTH_AUDIENCE,
        algorithm="HS256",
        required_scopes=["craftfish:use"],
    )
    if AUTH_SECRET else None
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
if not PUBLIC_MODE:
    manager = BrowserManager(PROFILES, headless=HEADLESS)
    store = TaskStore(STATE_DB)
    agent = AgentRunner(manager, store, ALLOWED, public_mode=False)
    browser = BrowserController(manager, ALLOWED, public_mode=False, downloads_dir=DOWNLOADS_DIR, uploads_dir=UPLOADS_DIR, max_transfer_bytes=MAX_TRANSFER_BYTES)
    monitor_store = MonitorStore(STATE_DB)
    monitor_scheduler = MonitorScheduler(monitor_store, allowed_domains=ALLOWED)


@mcp.tool()
def web_search(query: str, max_results: int = 5) -> list[dict[str, str]]:
    """Search the public web without opening a browser."""
    _enforce_public_rate_limit()
    return search_web(query, max_results)


@mcp.tool()
async def web_fetch(url: str) -> dict[str, str]:
    """Fetch a public HTTP(S) page and extract readable text."""
    _enforce_public_rate_limit()
    return await fetch_page(url, allowed_domains=ALLOWED if PUBLIC_MODE else None)


@mcp.tool()
async def web_research(query: str, max_sources: int = 6) -> dict:
    """Gather source-backed public web evidence from complementary searches."""
    _enforce_public_rate_limit()
    return await run_deep_research(query, max_sources, allowed_domains=ALLOWED if PUBLIC_MODE else None)


if not PUBLIC_MODE:
    @mcp.tool()
    async def create_dataset(topic: str, fields: list[str], max_rows: int = 10) -> dict:
        """Discover a bounded dataset with source URLs and extracted evidence."""
        return await build_dataset(topic, fields, max_rows, allowed_domains=None)


    @mcp.tool()
    async def enrich_records(records: list[dict], fields: list[str], max_sources_per_record: int = 2) -> dict:
        """Enrich supplied rows with public evidence; never invent unsupported field values."""
        return await run_enrichment(records, fields, max_sources_per_record, allowed_domains=None)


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
    async def browser_select(selector: str, value: str, profile: str = "default") -> dict:
        """Select one option in an enabled native HTML select control."""
        return await browser.select(profile, selector, value)
    @mcp.tool()
    async def browser_press(selector: str, key: str, profile: str = "default") -> dict:
        """Press a safe navigation key in a selected non-password element."""
        return await browser.press(profile, selector, key)


    @mcp.tool()
    async def browser_scroll(direction: str = "down", profile: str = "default") -> dict:
        """Scroll the current browser page up or down."""
        return await browser.scroll(profile, direction)


    @mcp.tool()
    async def browser_download(selector: str, profile: str = "default") -> dict:
        """Click a download control and save the file in CRAFTFISH_DOWNLOADS_DIR (private mode only)."""
        return await browser.download(profile, selector)


    @mcp.tool()
    async def browser_upload(selector: str, file_path: str, profile: str = "default") -> dict:
        """Attach a staged file from CRAFTFISH_UPLOADS_DIR without submitting the form (private mode only)."""
        return await browser.upload(profile, selector, file_path)


    @mcp.tool()
    async def browser_close(profile: str = "default") -> dict:
        """Close a browser profile and release its lock."""
        return await browser.close(profile)


    @mcp.tool()
    async def create_monitor(url: str, interval_minutes: int = 60) -> dict:
        """Monitor an allowlisted public page on this private CraftFish host."""
        if not ALLOWED:
            raise RuntimeError("Scheduled monitoring requires CRAFTFISH_ALLOWED_DOMAINS")
        page = await fetch_page(url, allowed_domains=ALLOWED)
        return monitor_store.create(url, interval_minutes, page)


    @mcp.tool()
    def list_monitors() -> list[dict]:
        """List scheduled local website monitors."""
        return monitor_store.list()


    @mcp.tool()
    async def check_monitor_now(monitor_id: str) -> dict:
        """Check one monitor immediately and record a change if its content differs."""
        return await monitor_scheduler.check_one(monitor_id)


    @mcp.tool()
    def list_monitor_events(limit: int = 20) -> list[dict]:
        """List recent detected website changes."""
        return monitor_store.events(limit)


    @mcp.tool()
    def delete_monitor(monitor_id: str) -> dict:
        """Delete a monitor and its recorded change events."""
        return {"deleted": monitor_store.delete(monitor_id), "monitor_id": monitor_id}


def main() -> None:
    transport = os.getenv("CRAFTFISH_MCP_TRANSPORT", "stdio").lower()
    if transport == "stdio":
        if not PUBLIC_MODE:
            monitor_scheduler.start()
        try:
            mcp.run()
        finally:
            if not PUBLIC_MODE:
                monitor_scheduler.stop()
        return
    if transport == "http":
        host = os.getenv("CRAFTFISH_MCP_HOST", "127.0.0.1")
        port = int(os.getenv("CRAFTFISH_MCP_PORT", "8000"))
        is_loopback = host in {"127.0.0.1", "localhost", "::1"}
        if not is_loopback and not PUBLIC_MODE and not AUTH_SECRET:
            raise RuntimeError(
                "Remote private CraftFish HTTP requires CRAFTFISH_MCP_JWT_SECRET; "
                "otherwise use local stdio/loopback or explicitly enable read-only public mode."
            )
        if PUBLIC_MODE and not ALLOWED:
            raise RuntimeError("Public mode requires CRAFTFISH_ALLOWED_DOMAINS; public fetches must be allowlisted.")
        if not PUBLIC_MODE:
            monitor_scheduler.start()
        try:
            mcp.run(transport="http", host=host, port=port)
        finally:
            if not PUBLIC_MODE:
                monitor_scheduler.stop()
        return
    raise ValueError("CRAFTFISH_MCP_TRANSPORT must be 'stdio' or 'http'")


if __name__ == "__main__":
    main()
