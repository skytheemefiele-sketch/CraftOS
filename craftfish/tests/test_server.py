import importlib
import sys

import pytest


def test_server_configures_development_bearer_auth_for_http(monkeypatch, tmp_path):
    monkeypatch.setenv("CRAFTFISH_HOME", str(tmp_path / "state"))
    monkeypatch.setenv("CRAFTFISH_PROFILES_DIR", str(tmp_path / "profiles"))
    monkeypatch.setenv("CRAFTFISH_STATE_DB", str(tmp_path / "state" / "craftfish.sqlite3"))
    monkeypatch.setenv("CRAFTFISH_MCP_AUTH_TOKEN", "test-token-that-is-not-a-real-secret")
    monkeypatch.setenv("CRAFTFISH_MCP_TRANSPORT", "http")
    monkeypatch.setenv("CRAFTFISH_MCP_HOST", "127.0.0.1")
    sys.modules.pop("craftfish.server", None)

    server = importlib.import_module("craftfish.server")

    assert server.AUTH_TOKEN == "test-token-that-is-not-a-real-secret"
    assert server.AUTH is not None


def test_server_refuses_public_http_until_oauth_is_ready(monkeypatch, tmp_path):
    monkeypatch.setenv("CRAFTFISH_HOME", str(tmp_path / "state"))
    monkeypatch.setenv("CRAFTFISH_PROFILES_DIR", str(tmp_path / "profiles"))
    monkeypatch.setenv("CRAFTFISH_STATE_DB", str(tmp_path / "state" / "craftfish.sqlite3"))
    monkeypatch.setenv("CRAFTFISH_MCP_AUTH_TOKEN", "development-only-token")
    monkeypatch.setenv("CRAFTFISH_MCP_TRANSPORT", "http")
    monkeypatch.setenv("CRAFTFISH_MCP_HOST", "0.0.0.0")
    sys.modules.pop("craftfish.server", None)

    server = importlib.import_module("craftfish.server")
    with pytest.raises(RuntimeError, match="OAuth 2.1"):
        server.main()
