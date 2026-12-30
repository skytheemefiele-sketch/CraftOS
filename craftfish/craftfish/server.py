"""FastMCP entry point for CraftFish."""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv
from fastmcp import FastMCP
from fastmcp.server.auth.providers.jwt import StaticTokenVerifier

from .browser_control import BrowserController

from .agent_runner import AgentRunner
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

AUTH_TOKEN = os.getenv("CRAFTFISH_MCP_AUTH_TOKEN", "").strip()
AUTH = (
    StaticTokenVerifier(tokens={AUTH_TOKEN: {"client_id": "craftfish-owner", "scopes": ["craftfish:use"]}})
    if AUTH_TOKEN else None
)
mcp = FastMCP("CraftFish", auth=AUTH)
manager = BrowserManager(PROFILES, headless=HEADLESS)
store = TaskStore(STATE_DB)
agent = AgentRunner(manager, store, ALLOWED)
browser = BrowserController(manager, ALLOWED)


@mcp.tool()
def web_search(query: str, max_results: int = 5) -> list[dict[str, str]]:
    """Search the public web without opening a browser."""
    return search_web(query, max_results)


@mcp.tool()
async def web_fetch(url: str) -> dict[str, str]:
    """Fetch a public HTTP(S) page and extract readable text."""
    return await fetch_page(url)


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
        if not AUTH_TOKEN:
            raise RuntimeError("Set CRAFTFISH_MCP_AUTH_TOKEN before starting the HTTP transport.")
        if host not in {"127.0.0.1", "localhost", "::1"}:
            allow_remote = os.getenv("CRAFTFISH_MCP_ALLOW_REMOTE", "false").lower() in {"1", "true", "yes"}
            public_url = os.getenv("CRAFTFISH_MCP_PUBLIC_URL", "")
            if not allow_remote or not public_url.startswith("https://"):
                raise RuntimeError(
                    "Remote HTTP requires CRAFTFISH_MCP_ALLOW_REMOTE=true and an HTTPS public URL. "
                    "Place the server behind a TLS reverse proxy or private access gateway."
                )
        mcp.run(transport="http", host=host, port=port)
        return
    raise ValueError("CRAFTFISH_MCP_TRANSPORT must be 'stdio' or 'http'")


if __name__ == "__main__":
    main()
