from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from filelock import FileLock

import craftfish.browser_manager as browser_manager_module
from craftfish.browser_control import BrowserController
from craftfish.browser_manager import BrowserManager, BrowserSession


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


@pytest.mark.asyncio
async def test_upload_rejects_paths_outside_staging_directory(tmp_path):
    uploads = tmp_path / "uploads"
    uploads.mkdir()
    outside = tmp_path / "secret.txt"
    outside.write_text("not staged")
    controller = BrowserController(FakeManager(FakeSession(FakeContext(FakePage()))),
                                   {"example.com"}, uploads_dir=uploads)
    with pytest.raises(PermissionError, match="inside CRAFTFISH_UPLOADS_DIR"):
        controller._upload_path(str(outside))


@pytest.mark.asyncio
async def test_upload_rejects_oversized_staged_files(tmp_path):
    uploads = tmp_path / "uploads"
    uploads.mkdir()
    staged = uploads / "large.bin"
    staged.write_bytes(b"12345")
    controller = BrowserController(FakeManager(FakeSession(FakeContext(FakePage()))),
                                   {"example.com"}, uploads_dir=uploads, max_transfer_bytes=4)
    with pytest.raises(ValueError, match="file-size limit"):
        controller._upload_path(str(staged))


def test_download_filename_is_sanitized():
    assert BrowserController._safe_filename("../../bad\\name?.zip") == "name_.zip"
    assert BrowserController._safe_filename("../") == "download.bin"


@pytest.mark.asyncio
async def test_select_changes_one_option_on_enabled_native_select():
    page = FakePage()
    selected = AsyncMock()
    first = type("FakeSelect", (), {})()
    first.evaluate = AsyncMock(return_value={"tag": "select", "disabled": False, "multiple": False, "visible": True})
    first.select_option = selected
    locator = type("FakeLocator", (), {"first": first})()
    page.locator = lambda selector: locator
    manager = FakeManager(FakeSession(FakeContext(page)))
    controller = BrowserController(manager, {"example.com"})

    result = await controller.select("default", "select#language", "fr")

    selected.assert_awaited_once_with(value="fr", timeout=10000)
    assert result["url"] == "about:blank"


@pytest.mark.asyncio
async def test_select_rejects_non_select_and_disabled_controls():
    page = FakePage()
    first = type("FakeSelect", (), {})()
    first.evaluate = AsyncMock(return_value={"tag": "input", "disabled": False, "multiple": False, "visible": True})
    first.select_option = AsyncMock()
    page.locator = lambda selector: type("FakeLocator", (), {"first": first})()
    controller = BrowserController(FakeManager(FakeSession(FakeContext(page))), {"example.com"})

    with pytest.raises(PermissionError, match="native HTML select"):
        await controller.select("default", "#not-select", "fr")

    first.evaluate = AsyncMock(return_value={"tag": "select", "disabled": True, "multiple": False, "visible": True})
    with pytest.raises(PermissionError, match="disabled"):
        await controller.select("default", "select#disabled", "fr")

    first.evaluate = AsyncMock(return_value={"tag": "select", "disabled": False, "multiple": False, "visible": False})
    with pytest.raises(PermissionError, match="must be visible"):
        await controller.select("default", "select#hidden", "fr")

    first.evaluate = AsyncMock(return_value={"tag": "select", "disabled": False, "multiple": True, "visible": True})
    with pytest.raises(PermissionError, match="Multi-select"):
        await controller.select("default", "select#multiple", "fr")


@pytest.mark.asyncio
async def test_select_rejects_empty_or_oversized_option_values():
    controller = BrowserController(
        FakeManager(FakeSession(FakeContext(FakePage()))),
        {"example.com"},
    )

    with pytest.raises(ValueError, match="1–500 characters"):
        await controller.select("default", "select#language", "")

    with pytest.raises(ValueError, match="1–500 characters"):
        await controller.select("default", "select#language", "x" * 501)


@pytest.mark.asyncio
async def test_open_releases_profile_lock_when_playwright_start_fails(tmp_path, monkeypatch):
    manager = BrowserManager(tmp_path / "profiles", headless=True)
    fake_playwright_context = SimpleNamespace(start=AsyncMock(side_effect=RuntimeError("startup failed")))
    monkeypatch.setattr(browser_manager_module, "async_playwright", lambda: fake_playwright_context)

    with pytest.raises(RuntimeError, match="startup failed"):
        await manager.open("default")

    probe = FileLock(str(manager.lock_dir / "default.lock"))
    probe.acquire(timeout=0)
    probe.release()


@pytest.mark.asyncio
async def test_close_releases_profile_lock_even_when_playwright_shutdown_fails(tmp_path):
    manager = BrowserManager(tmp_path / "profiles", headless=True)
    lock = FileLock(str(manager.lock_dir / "default.lock"))
    lock.acquire(timeout=0)
    context = SimpleNamespace(close=AsyncMock())
    playwright = SimpleNamespace(stop=AsyncMock(side_effect=RuntimeError("shutdown failed")))
    manager._sessions["default"] = BrowserSession("default", context, playwright, lock)

    with pytest.raises(RuntimeError, match="shutdown failed"):
        await manager.close("default")

    probe = FileLock(str(manager.lock_dir / "default.lock"))
    probe.acquire(timeout=0)
    probe.release()
