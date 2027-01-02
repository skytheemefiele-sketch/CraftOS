"""Real Chromium integration checks for CraftFish browser actions.

Run with CRAFTFISH_BROWSER_E2E=1 after installing Patchright's Chromium runtime.
"""
import importlib
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

import pytest

pytestmark = pytest.mark.skipif(
    os.getenv("CRAFTFISH_BROWSER_E2E") != "1",
    reason="set CRAFTFISH_BROWSER_E2E=1 to run real Chromium integration tests",
)


class FixtureHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        body = b"""<!doctype html>
<html><body>
<label for="language">Language</label>
<select id="language"><option value="en">English</option><option value="fr">French</option></select>
<label for="message">Message</label>
<input id="message" type="text">
<button id="apply" onclick="document.querySelector('#result').textContent =
  document.querySelector('#language').value + ':' + document.querySelector('#message').value">Apply</button>
<p id="result">not-applied</p>
</body></html>"""
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_args):
        pass


@pytest.mark.asyncio
async def test_real_chromium_select_fill_click_and_snapshot(tmp_path, monkeypatch):
    browser_control = importlib.import_module("craftfish.browser_control")
    browser_manager = importlib.import_module("craftfish.browser_manager")
    server = ThreadingHTTPServer(("127.0.0.1", 0), FixtureHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    host, port = server.server_address
    url = f"http://{host}:{port}/"

    def allow_fixture(target, _domains, _public_mode=False):
        parsed = urlparse(target)
        return parsed.hostname == "127.0.0.1" and parsed.port == port

    monkeypatch.setattr(browser_control, "is_url_allowed", allow_fixture)
    manager = browser_manager.BrowserManager(tmp_path / "profiles", headless=True)
    controller = browser_control.BrowserController(manager, {"127.0.0.1"})

    try:
        snapshot = await controller.open("integration", url)
        assert "Language" in snapshot["text"]
        with pytest.raises(PermissionError, match="allowlist"):
            await controller.navigate("integration", "https://example.com/")

        await controller.select("integration", "select#language", "fr")
        await controller.fill("integration", "input#message", "hello")
        snapshot = await controller.click("integration", "button#apply")

        assert "fr:hello" in snapshot["text"]
        session = await manager.open("integration")
        page = session.context.pages[-1]
        assert await page.locator("#language").input_value() == "fr"
        assert await page.locator("#result").inner_text() == "fr:hello"
        await page.evaluate(
            "() => { localStorage.setItem('craftfish-persist', 'yes'); "
            "document.cookie = 'craftfish_persist=ok; path=/; max-age=3600; SameSite=Lax'; }"
        )

        # A fresh manager represents a browser-process restart against the same profile.
        await manager.close_all()
        manager = browser_manager.BrowserManager(tmp_path / "profiles", headless=True)
        session = await manager.open("integration")
        page = session.context.pages[0] if session.context.pages else await session.context.new_page()
        await page.goto(url)
        assert await page.evaluate("() => localStorage.getItem('craftfish-persist')") == "yes"
        assert "craftfish_persist=ok" in await page.evaluate("() => document.cookie")
    finally:
        await manager.close_all()
        server.shutdown()
        server.server_close()
        thread.join(timeout=2)
