import importlib
import sys


def test_server_configures_bearer_auth_for_http(monkeypatch, tmp_path):
    monkeypatch.setenv("CRAFTFISH_HOME", str(tmp_path / "state"))
    monkeypatch.setenv("CRAFTFISH_PROFILES_DIR", str(tmp_path / "profiles"))
    monkeypatch.setenv("CRAFTFISH_STATE_DB", str(tmp_path / "state" / "craftfish.sqlite3"))
    monkeypatch.setenv("CRAFTFISH_MCP_AUTH_TOKEN", "test-token-that-is-not-a-real-secret")
    monkeypatch.setenv("CRAFTFISH_MCP_TRANSPORT", "http")
    sys.modules.pop("craftfish.server", None)

    server = importlib.import_module("craftfish.server")

    assert server.AUTH_TOKEN == "test-token-that-is-not-a-real-secret"
    assert server.AUTH is not None
