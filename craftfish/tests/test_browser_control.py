from unittest.mock import AsyncMock

import pytest

from craftfish.browser_control import BrowserController


class FakePage:
    def __init__(self):
        self.url = "about:blank"
        self.title_value = "Blank"
        self.locator = AsyncMock()
        self.context = None

    async def title(self):
        return self.title_value


class FakeContext:
    def __init__(self, page):
        self.pages = [page]
        self.route = AsyncMock()
        page.context = self


class FakeSession:
    def __init__(self, context):
        self.context = context


class FakeManager:
    def __init__(self, session):
        self.session = session
        self.open = AsyncMock(return_value=session)
        self.close = AsyncMock()


@pytest.mark.asyncio
async def test_browser_controller_refuses_empty_allowlist():
    manager = FakeManager(FakeSession(FakeContext(FakePage())))
    controller = BrowserController(manager, set())
    with pytest.raises(RuntimeError, match="navigation disabled"):
        await controller.open()


@pytest.mark.asyncio
async def test_browser_controller_refuses_unapproved_url_before_navigation():
    manager = FakeManager(FakeSession(FakeContext(FakePage())))
    controller = BrowserController(manager, {"example.com"})
    with pytest.raises(PermissionError, match="allowlist"):
        await controller.navigate("default", "https://attacker.invalid/")

@pytest.mark.asyncio
async def test_public_browser_controller_blocks_auth_routes_before_opening_profile():
    manager = FakeManager(FakeSession(FakeContext(FakePage())))
    controller = BrowserController(manager, {"github.com"}, public_mode=True)
    with pytest.raises(PermissionError, match="allowlist"):
        await controller.navigate("default", "https://github.com/login")
    manager.open.assert_not_awaited()

@pytest.mark.asyncio
async def test_public_browser_controller_refuses_existing_auth_page():
    page = FakePage()
    page.url = "https://github.com/login"
    manager = FakeManager(FakeSession(FakeContext(page)))
    controller = BrowserController(manager, {"github.com"}, public_mode=True)
    with pytest.raises(PermissionError, match="Current browser page"):
        await controller.snapshot()
