"""ChatGPT-driven browser controls; the MCP client supplies the plan, not a second LLM."""

from __future__ import annotations

from typing import Any
from urllib.parse import urlparse

from fastmcp.utilities.types import Image

from .agent_runner import is_url_allowed
from .browser_manager import BrowserManager


class BrowserController:
    def __init__(self, manager: BrowserManager, allowed_domains: set[str], public_mode: bool = False):
        self.manager = manager
        self.allowed_domains = {d.strip().lower().rstrip(".") for d in allowed_domains if d.strip()}
        self.public_mode = public_mode
        self._guarded_contexts: set[object] = set()

    async def _page(self, profile: str):
        if not self.allowed_domains:
            raise RuntimeError("Browser navigation disabled: configure CRAFTFISH_ALLOWED_DOMAINS")
        session = await self.manager.open(profile)
        context = session.context
        if context not in self._guarded_contexts:
            async def guard_route(route: Any) -> None:
                target = route.request.url
                scheme = urlparse(target).scheme.lower()
                if scheme in {"about", "data", "blob"} or is_url_allowed(target, self.allowed_domains, self.public_mode):
                    await route.continue_()
                else:
                    await route.abort(error_code="blockedbyclient")

            await context.route("**/*", guard_route)
            self._guarded_contexts.add(context)
        page = context.pages[-1] if context.pages else await context.new_page()
        if page.url != "about:blank" and not is_url_allowed(page.url, self.allowed_domains, self.public_mode):
            raise PermissionError("Current browser page is outside the configured domain allowlist")
        return page

    async def open(self, profile: str = "default", url: str = "about:blank") -> dict[str, Any]:
        if url != "about:blank" and not is_url_allowed(url, self.allowed_domains, self.public_mode):
            raise PermissionError("URL is outside the configured browser domain allowlist")
        page = await self._page(profile)
        if url != "about:blank" and page.url != url:
            await page.goto(url, wait_until="domcontentloaded", timeout=30000)
        return await self.snapshot(profile)

    async def navigate(self, profile: str, url: str) -> dict[str, Any]:
        if not is_url_allowed(url, self.allowed_domains, self.public_mode):
            raise PermissionError("URL is outside the configured browser domain allowlist")
        page = await self._page(profile)
        await page.goto(url, wait_until="domcontentloaded", timeout=30000)
        return await self.snapshot(profile)

    async def snapshot(self, profile: str = "default") -> dict[str, Any]:
        page = await self._page(profile)
        title = await page.title()
        body = await page.locator("body").inner_text(timeout=8000) if page.url != "about:blank" else ""
        links = await page.locator("a[href]").evaluate_all(
            "(nodes) => nodes.slice(0, 80).map(a => ({text: (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 160), href: a.href}))"
        ) if page.url != "about:blank" else []
        safe_links = [
            item for item in links
            if isinstance(item, dict) and is_url_allowed(str(item.get("href", "")), self.allowed_domains, self.public_mode)
        ]
        return {
            "url": page.url,
            "title": title[:300],
            "text": body[:16000],
            "links": safe_links,
            "note": "Form values, cookies, passwords and browser storage are not included.",
        }

    async def screenshot(self, profile: str = "default") -> Image:
        page = await self._page(profile)
        return Image(data=await page.screenshot(full_page=False), format="png")

    async def click(self, profile: str, selector: str) -> dict[str, Any]:
        page = await self._page(profile)
        locator = page.locator(selector)
        if self.public_mode:
            target = await locator.first.evaluate(
                "(el) => ({tag: el.tagName.toLowerCase(), href: el.href || '', target: el.getAttribute('target') || ''})"
            )
            if target["tag"] != "a" or not target["href"]:
                raise PermissionError("Public browser mode can only follow visible links; form and button actions are disabled")
            if not is_url_allowed(target["href"], self.allowed_domains, public_mode=True):
                raise PermissionError("Link target is outside the public browser allowlist")
        await locator.first.click(timeout=10000)
        await page.wait_for_load_state("domcontentloaded", timeout=10000)
        if page.url != "about:blank" and not is_url_allowed(page.url, self.allowed_domains, self.public_mode):
            raise PermissionError("Resulting page is outside the configured domain allowlist")
        return await self.snapshot(profile)

    async def fill(self, profile: str, selector: str, value: str) -> dict[str, Any]:
        locator = await self._locator(profile, selector)
        field = await locator.first.evaluate(
            "(el) => ({tag: el.tagName.toLowerCase(), type: (el.getAttribute('type') || '').toLowerCase(), disabled: !!el.disabled, readonly: !!el.readOnly})"
        )
        if field["tag"] not in {"input", "textarea"} or field["type"] in {
            "password", "hidden", "file", "submit", "button", "checkbox", "radio"
        }:
            raise PermissionError("Only visible text-like input fields may be filled by the agent")
        if field["disabled"] or field["readonly"]:
            raise PermissionError("The selected field is disabled or read-only")
        if len(value) > 4000:
            raise ValueError("Input value exceeds 4000 characters")
        await locator.first.fill(value, timeout=10000)
        return await self.snapshot(profile)

    async def press(self, profile: str, selector: str, key: str) -> dict[str, Any]:
        if key not in {"Enter", "Tab", "Escape", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"}:
            raise ValueError("Unsupported key")
        page = await self._page(profile)
        locator = page.locator(selector)
        field = await locator.first.evaluate("(el) => (el.getAttribute('type') || '').toLowerCase()")
        if field == "password":
            raise PermissionError("Password fields cannot be controlled through MCP")
        await locator.first.press(key, timeout=10000)
        if page.url != "about:blank" and not is_url_allowed(page.url, self.allowed_domains, self.public_mode):
            raise PermissionError("Resulting page is outside the configured domain allowlist")
        return await self.snapshot(profile)

    async def scroll(self, profile: str = "default", direction: str = "down") -> dict[str, Any]:
        if direction not in {"up", "down"}:
            raise ValueError("direction must be 'up' or 'down'")
        page = await self._page(profile)
        await page.mouse.wheel(0, 500 if direction == "down" else -500)
        return await self.snapshot(profile)

    async def close(self, profile: str = "default") -> dict[str, str]:
        await self.manager.close(profile)
        return {"profile": profile, "status": "closed"}

    async def _locator(self, profile: str, selector: str):
        if not selector or len(selector) > 500:
            raise ValueError("selector must contain 1–500 characters")
        page = await self._page(profile)
        return page.locator(selector)
