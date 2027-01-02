"""Loopback-only KittenTTS 2 Mini bridge for CraftOS. No cloud inference or remote listener."""
from __future__ import annotations

import base64
import hashlib
import io
import os
import re
from pathlib import Path
import threading
from functools import lru_cache
from typing import Any

import numpy as np
import soundfile as sf
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from starlette.middleware.trustedhost import TrustedHostMiddleware

MODEL_ID = "KittenML/kitten-tts-2-mini"
MODEL_REVISION = "8e89ae2a718ee4bb893c67d67657e520e6112faf"
MODEL_SHA256 = "fa821c1cdd8f7fbfdbd5d1cae0a767673871d62696b85af7db059a9bd26b42d2"
ENGLISH_VOICE_PACK_SHA256 = "5c18573d075f53f6f218c2056dfc84ad10e976e81e23d55e5a7a6adc6e9135a4"
SAMPLE_RATE = 24_000
MAX_TEXT_CHARS = 1_200
MAX_AUDIO_SECONDS = 180
PAUSE_SECONDS = 0.12
MODEL_CACHE = os.getenv("CRAFTOS_KITTEN_CACHE", os.path.expanduser("~/.cache/craftos-kitten"))
ORIGINS = [
    item.strip()
    for item in os.getenv(
        "CRAFTOS_KITTEN_ALLOWED_ORIGINS",
        "https://craftos-mrdk-mrdk.onrender.com,http://127.0.0.1:4173,http://localhost:4173",
    ).split(",")
    if item.strip()
]

app = FastAPI(title="CraftOS KittenTTS Local Bridge", version="0.1.0")
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", "testserver"])
app.add_middleware(
    CORSMiddleware,
    allow_origins=ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)
_MODEL: Any | None = None
_MODEL_LOCK = threading.RLock()


class SynthesisRequest(BaseModel):
    text: str = Field(min_length=10, max_length=MAX_TEXT_CHARS)
    voice: str = Field(min_length=1, max_length=64)
    language: str = Field(min_length=2, max_length=8, default="en")
    speed: float = Field(default=1.0, ge=0.6, le=1.5)


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def cached_model_sha256() -> str | None:
    model_file = Path(MODEL_CACHE) / "kitten_tts_2_mini.onnx"
    return sha256_file(model_file) if model_file.is_file() else None


def load_model():
    """Load the Apache-2.0 KittenTTS 2 Mini ONNX int8 model lazily."""
    from huggingface_hub import snapshot_download
    from kittenml import KittenTTS

    snapshot_download(
        repo_id=MODEL_ID,
        revision=MODEL_REVISION,
        local_dir=MODEL_CACHE,
        allow_patterns=["config.json", "vocab.json", "kitten_tts_2_mini.onnx", "g2p/*", "g2p/**/*"],
    )
    model_file = Path(MODEL_CACHE) / "kitten_tts_2_mini.onnx"
    if not model_file.is_file() or sha256_file(model_file) != MODEL_SHA256:
        raise RuntimeError("model_checksum_mismatch")
    return KittenTTS(
        MODEL_CACHE,
        cache_dir=MODEL_CACHE,
        backend="onnx",
        device="cpu",
        weights="int8",
    )


def ensure_voice_pack(language: str) -> None:
    from huggingface_hub import snapshot_download

    snapshot_download(
        repo_id=MODEL_ID,
        revision=MODEL_REVISION,
        local_dir=MODEL_CACHE,
        allow_patterns=[f"voices_{language}.npz"],
    )
    pack = Path(MODEL_CACHE) / f"voices_{language}.npz"
    if not pack.is_file():
        raise RuntimeError("voice_pack_missing")
    if language == "en" and sha256_file(pack) != ENGLISH_VOICE_PACK_SHA256:
        raise RuntimeError("voice_pack_checksum_mismatch")


def get_model():
    global _MODEL
    with _MODEL_LOCK:
        if _MODEL is None:
            try:
                _MODEL = load_model()
            except Exception as exc:
                raise HTTPException(status_code=503, detail=f"model_load_failed: {type(exc).__name__}") from exc
        return _MODEL


def split_sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[。！？])|(?<=[.!?؟])\s+", text.strip())
    return [part.strip() for part in parts if part.strip()]


@app.middleware("http")
async def private_network_access_headers(request, call_next):
    response = await call_next(request)
    response.headers["Access-Control-Allow-Private-Network"] = "true"
    return response


@app.get("/health")
def health():
    return {"ok": True, "model": MODEL_ID, "revision": MODEL_REVISION, "model_sha256": cached_model_sha256(), "model_loaded": _MODEL is not None, "runtime": "onnx-cpu"}


@app.get("/voices")
def voices(language: str | None = Query(default=None, min_length=2, max_length=8)):
    with _MODEL_LOCK:
        model = get_model()
        try:
            entries = model.voices(language)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
    return {
        "model": MODEL_ID,
        "revision": MODEL_REVISION,
        "model_sha256": cached_model_sha256(),
        "sample_rate": SAMPLE_RATE,
        "languages": model.languages,
        "voices": entries,
        "voice_count": len(entries),
    }


@app.get("/voice-packs/{language}")
def download_voice_pack(language: str):
    """Download a selected language's locally cached preset voice embeddings."""
    with _MODEL_LOCK:
        model = get_model()
        try:
            model.voices(language)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        ensure_voice_pack(language)
    pack = Path(MODEL_CACHE) / f"voices_{language}.npz"
    if not pack.is_file():
        raise HTTPException(status_code=503, detail="voice_pack_not_cached")
    return FileResponse(
        path=pack,
        media_type="application/octet-stream",
        filename=f"kitten-tts-2-mini-voices-{language}.npz",
        headers={"X-CraftOS-Model-Revision": MODEL_REVISION, "X-CraftOS-Voice-Pack-SHA256": sha256_file(pack)},
    )


@app.post("/synthesize")
def synthesize(payload: SynthesisRequest):
    sentences = split_sentences(payload.text)
    if not sentences:
        raise HTTPException(status_code=422, detail="dialogue_empty")
    with _MODEL_LOCK:
        model = get_model()
        try:
            available = model.voices(payload.language)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        valid_names = {str(item.get("name", "")).casefold() for item in available}
        valid_names.update(str(item.get("key", "")).casefold() for item in available)
        if payload.voice.casefold() not in valid_names:
            raise HTTPException(status_code=422, detail="voice_not_available_for_language")
        ensure_voice_pack(payload.language)
        segments: list[np.ndarray] = []
        markers: list[dict[str, Any]] = []
        cursor = 0
        pause = np.zeros(round(SAMPLE_RATE * PAUSE_SECONDS), dtype=np.float32)
        try:
            for index, sentence in enumerate(sentences):
                audio = np.asarray(
                    model.generate(sentence, voice=payload.voice, language=payload.language, speed=payload.speed),
                    dtype=np.float32,
                ).reshape(-1)
                if not audio.size or not np.isfinite(audio).all():
                    raise ValueError("model_returned_invalid_audio")
                audio = np.clip(audio, -1.0, 1.0)
                markers.append({"time_seconds": cursor / SAMPLE_RATE, "label": sentence[:160]})
                segments.append(audio)
                cursor += audio.size
                if index < len(sentences) - 1:
                    segments.append(pause)
                    cursor += pause.size
                if cursor > SAMPLE_RATE * MAX_AUDIO_SECONDS:
                    raise HTTPException(status_code=413, detail="audio_exceeds_three_minute_limit")
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"synthesis_failed: {type(exc).__name__}") from exc
    combined = np.concatenate(segments)
    output = io.BytesIO()
    sf.write(output, combined, SAMPLE_RATE, format="WAV", subtype="PCM_16")
    return {
        "model": MODEL_ID,
        "revision": MODEL_REVISION,
        "model_sha256": cached_model_sha256(),
        "voice_pack_sha256": sha256_file(Path(MODEL_CACHE) / f"voices_{payload.language}.npz"),
        "voice": payload.voice,
        "language": payload.language,
        "sample_rate": SAMPLE_RATE,
        "duration_seconds": round(len(combined) / SAMPLE_RATE, 3),
        "markers": markers,
        "audio_base64": base64.b64encode(output.getvalue()).decode("ascii"),
    }


def main():
    import uvicorn

    # Never bind this bridge to 0.0.0.0. It is a private, user-owned local helper.
    uvicorn.run(app, host="127.0.0.1", port=int(os.getenv("CRAFTOS_KITTEN_PORT", "8765")))


if __name__ == "__main__":
    main()
