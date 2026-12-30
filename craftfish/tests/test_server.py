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
    monkeypatch.delenv("CRAFTFISH_MCP_AUTH_TOKEN", raising=False)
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


def test_server_refuses_public_http_without_explicit_opt_in(monkeypatch, tmp_path):
    _set_paths(monkeypatch, tmp_path)
    monkeypatch.setenv("CRAFTFISH_PUBLIC_MODE", "false")
    sys.modules.pop("craftfish.server", None)
    server = importlib.import_module("craftfish.server")

    with pytest.raises(RuntimeError, match="CRAFTFISH_PUBLIC_MODE"):
        server.main()


def test_server_refuses_public_http_without_domain_allowlist(monkeypatch, tmp_path):
    _set_paths(monkeypatch, tmp_path)
    monkeypatch.setenv("CRAFTFISH_ALLOWED_DOMAINS", "")
    sys.modules.pop("craftfish.server", None)
    server = importlib.import_module("craftfish.server")

    with pytest.raises(RuntimeError, match="CRAFTFISH_ALLOWED_DOMAINS"):
        server.main()
