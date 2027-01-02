import base64
import io

import numpy as np
import pytest
from fastapi.testclient import TestClient

import server


class FakeModel:
    languages = ["en", "de"]

    def voices(self, language=None):
        entries = [
            {"key": "eleanor", "name": "Eleanor", "description": "Somber historian"},
            {"key": "felix", "name": "Felix", "description": "Bright narrator"},
        ]
        if language is None:
            return [dict(item, language=lang) for lang in self.languages for item in entries]
        if language not in self.languages:
            raise ValueError("unsupported language")
        return entries

    def generate(self, text, voice=None, language=None, speed=1.0):
        assert voice in {"Eleanor", "Felix"}
        assert language in self.languages
        return np.full(2400, 0.1, dtype=np.float32)


@pytest.fixture
def fake_model(monkeypatch, tmp_path):
    monkeypatch.setattr(server, "MODEL_CACHE", str(tmp_path))
    (tmp_path / "voices_en.npz").write_bytes(b"fake-en-voice-pack")
    (tmp_path / "voices_de.npz").write_bytes(b"fake-de-voice-pack")
    monkeypatch.setattr(server, "_MODEL", FakeModel())
    monkeypatch.setattr(server, "ensure_voice_pack", lambda language: None)
    return server._MODEL


def test_health_does_not_download_or_load_model(monkeypatch):
    monkeypatch.setattr(server, "_MODEL", None)
    monkeypatch.setattr(server, "load_model", lambda: (_ for _ in ()).throw(AssertionError("must stay lazy")))
    response = TestClient(server.app).get("/health")
    assert response.status_code == 200
    assert response.json()["model_loaded"] is False


def test_voice_catalogue_exposes_multilingual_voice_metadata(fake_model):
    response = TestClient(server.app).get("/voices")
    assert response.status_code == 200
    data = response.json()
    assert data["languages"] == ["en", "de"]
    assert data["voice_count"] == 4
    assert data["voices"][0]["name"] == "Eleanor"


def test_synthesis_returns_pcm_wav_and_sentence_markers(fake_model):
    response = TestClient(server.app).post("/synthesize", json={
        "text": "Hello there. Welcome to CraftOS!",
        "voice": "Eleanor",
        "language": "en",
        "speed": 1.1,
    })
    assert response.status_code == 200
    data = response.json()
    assert data["sample_rate"] == 24000
    assert data["voice"] == "Eleanor"
    assert len(data["markers"]) == 2
    wav = base64.b64decode(data["audio_base64"])
    assert wav[:4] == b"RIFF" and wav[8:12] == b"WAVE"
    with io.BytesIO(wav) as stream:
        import soundfile as sf
        samples, rate = sf.read(stream)
    assert rate == 24000 and samples.ndim == 1 and len(samples) > 0


def test_invalid_voice_is_rejected(fake_model):
    response = TestClient(server.app).post("/synthesize", json={
        "text": "This is a sufficiently long test line.",
        "voice": "Unknown",
        "language": "en",
    })
    assert response.status_code == 422
    assert response.json()["detail"] == "voice_not_available_for_language"


def test_invalid_language_is_rejected(fake_model):
    response = TestClient(server.app).post("/synthesize", json={
        "text": "This is a sufficiently long test line.",
        "voice": "Eleanor",
        "language": "xx",
    })
    assert response.status_code == 422


def test_cors_is_limited_to_craftos_and_local_development(fake_model):
    response = TestClient(server.app).options(
        "/synthesize",
        headers={
            "Origin": "https://evil.example",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert "access-control-allow-origin" not in response.headers



def test_voice_pack_download_returns_cached_language_pack(fake_model, monkeypatch, tmp_path):
    pack = tmp_path / "voices_en.npz"
    pack.write_bytes(b"test-voice-pack")
    monkeypatch.setattr(server, "MODEL_CACHE", str(tmp_path))
    client = TestClient(server.app)

    response = client.get("/voice-packs/en")

    assert response.status_code == 200
    assert response.content == b"test-voice-pack"
    assert "kitten-tts-2-mini-voices-en.npz" in response.headers["content-disposition"]


def test_voice_pack_download_rejects_unsupported_language(fake_model, monkeypatch):
    client = TestClient(server.app)
    response = client.get("/voice-packs/xx")
    assert response.status_code == 422
