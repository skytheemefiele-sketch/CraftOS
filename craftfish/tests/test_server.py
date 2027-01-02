import importlib
import sys
from unittest.mock import Mock

import pytest


def _set_paths(monkeypatch, tmp_path):
    monkeypatch.setenv("CRAFTFISH_HOME", str(tmp_path / "state"))
    monkeypatch.setenv("CRAFTFISH_PROFILES_DIR", str(tmp_path / "profiles"))
    monkeypatch.setenv("CRAFTFISH_STATE_DB", str(tmp_path / "state" / "craftfish.sqlite3"))
    monkeypatch.setenv("CRAFTFISH_MCP_TRANSPORT", "http")
    monkeypatch.setenv("CRAFTFISH_MCP_HOST", "0.0.0.0")
    monkeypatch.delenv("CRAFTFISH_MCP_JWT_SECRET", raising=False)
    monkeypatch.delenv("CRAFTFISH_MCP_JWT_ISSUER", raising=False)
    monkeypatch.delenv("CRAFTFISH_MCP_JWT_AUDIENCE", raising=False)
    monkeypatch.setenv("CRAFTFISH_PUBLIC_MODE", "true")
    monkeypatch.setenv("CRAFTFISH_ALLOWED_DOMAINS", "google.com,colab.research.google.com,github.com")


def test_server_allows_explicit_unauthenticated_public_mode(monkeypatch, tmp_path):
    _set_paths(monkeypatch, tmp_path)
    sys.modules.pop("craftfish.server", None)
    server = importlib.import_module("craftfish.server")
    server.mcp.run = Mock()

    server.main()

    server.mcp.run.assert_called_once_with(transport="http", host="0.0.0.0", port=8000)
    assert server.AUTH is None


def test_server_refuses_remote_private_http_without_jwt_secret(monkeypatch, tmp_path):
    _set_paths(monkeypatch, tmp_path)
    monkeypatch.setenv("CRAFTFISH_PUBLIC_MODE", "false")
    sys.modules.pop("craftfish.server", None)
    server = importlib.import_module("craftfish.server")

    with pytest.raises(RuntimeError, match="Neon Auth OAuth"):
        server.main()


def test_server_refuses_public_http_without_domain_allowlist(monkeypatch, tmp_path):
    _set_paths(monkeypatch, tmp_path)
    monkeypatch.setenv("CRAFTFISH_ALLOWED_DOMAINS", "")
    sys.modules.pop("craftfish.server", None)
    server = importlib.import_module("craftfish.server")

    with pytest.raises(RuntimeError, match="CRAFTFISH_ALLOWED_DOMAINS"):
        server.main()


def test_public_mode_exposes_only_read_only_research_tools(monkeypatch, tmp_path):
    _set_paths(monkeypatch, tmp_path)
    sys.modules.pop("craftfish.server", None)
    server = importlib.import_module("craftfish.server")

    assert set(server.mcp._tool_manager._tools) == {"web_search", "web_fetch", "web_research"}
    assert not hasattr(server, "browser")
    assert not hasattr(server, "agent")


def test_local_mode_registers_browser_automation_tools(monkeypatch, tmp_path):
    _set_paths(monkeypatch, tmp_path)
    monkeypatch.setenv("CRAFTFISH_PUBLIC_MODE", "false")
    sys.modules.pop("craftfish.server", None)
    server = importlib.import_module("craftfish.server")

    assert {
        "web_search", "web_fetch", "web_research", "create_dataset", "enrich_records",
        "run_browser_task", "browser_open", "browser_navigate", "browser_select", "browser_download", "browser_upload",
        "create_monitor", "list_monitors", "check_monitor_now", "list_monitor_events", "delete_monitor",
    }.issubset(set(server.mcp._tool_manager._tools))


def test_public_mode_applies_a_shared_rate_limit(monkeypatch, tmp_path):
    _set_paths(monkeypatch, tmp_path)
    sys.modules.pop("craftfish.server", None)
    server = importlib.import_module("craftfish.server")
    server._PUBLIC_RATE_TIMES.clear()
    monkeypatch.setattr(server, "_PUBLIC_RATE_LIMIT", 2)

    server._enforce_public_rate_limit()
    server._enforce_public_rate_limit()
    with pytest.raises(RuntimeError, match="rate limit"):
        server._enforce_public_rate_limit()


def test_private_http_starts_and_stops_monitor_scheduler(monkeypatch, tmp_path):
    _set_paths(monkeypatch, tmp_path)
    monkeypatch.setenv("CRAFTFISH_PUBLIC_MODE", "false")
    monkeypatch.setenv("CRAFTFISH_MCP_HOST", "127.0.0.1")
    monkeypatch.setenv("CRAFTFISH_MCP_JWT_SECRET", "a" * 48)
    sys.modules.pop("craftfish.server", None)
    server = importlib.import_module("craftfish.server")
    server.mcp.run = Mock()
    server.monitor_scheduler.start = Mock()
    server.monitor_scheduler.stop = Mock()

    server.main()

    server.monitor_scheduler.start.assert_called_once()
    server.monitor_scheduler.stop.assert_called_once()
    server.mcp.run.assert_called_once_with(transport="http", host="127.0.0.1", port=8000)


def test_remote_private_http_requires_jwt_secret(monkeypatch, tmp_path):
    _set_paths(monkeypatch, tmp_path)
    monkeypatch.setenv("CRAFTFISH_PUBLIC_MODE", "false")
    monkeypatch.delenv("CRAFTFISH_MCP_JWT_SECRET", raising=False)
    sys.modules.pop("craftfish.server", None)
    server = importlib.import_module("craftfish.server")

    with pytest.raises(RuntimeError, match="Neon Auth OAuth"):
        server.main()


def test_remote_private_http_accepts_configured_jwt_verifier(monkeypatch, tmp_path):
    _set_paths(monkeypatch, tmp_path)
    monkeypatch.setenv("CRAFTFISH_PUBLIC_MODE", "false")
    monkeypatch.setenv("CRAFTFISH_MCP_JWT_SECRET", "a" * 48)
    monkeypatch.setenv("CRAFTFISH_MCP_JWT_ISSUER", "https://craftfish.test")
    monkeypatch.setenv("CRAFTFISH_MCP_JWT_AUDIENCE", "craftfish-test")
    sys.modules.pop("craftfish.server", None)
    server = importlib.import_module("craftfish.server")
    server.mcp.run = Mock()
    server.monitor_scheduler.start = Mock()
    server.monitor_scheduler.stop = Mock()

    server.main()

    assert server.AUTH is not None
    server.mcp.run.assert_called_once_with(transport="http", host="0.0.0.0", port=8000)
    server.monitor_scheduler.start.assert_called_once()
    server.monitor_scheduler.stop.assert_called_once()


def test_short_jwt_secret_is_rejected(monkeypatch, tmp_path):
    _set_paths(monkeypatch, tmp_path)
    monkeypatch.setenv("CRAFTFISH_PUBLIC_MODE", "false")
    monkeypatch.setenv("CRAFTFISH_MCP_JWT_SECRET", "too-short")
    sys.modules.pop("craftfish.server", None)

    with pytest.raises(RuntimeError, match="at least 32 bytes"):
        importlib.import_module("craftfish.server")
