"""Real CPU inference acceptance for the pinned KittenTTS 2 Mini checkpoint."""
from __future__ import annotations

import hashlib
import io
import json
from pathlib import Path

import numpy as np
import soundfile as sf

from server import ENGLISH_VOICE_PACK_SHA256, MODEL_CACHE, MODEL_ID, MODEL_REVISION, MODEL_SHA256, ensure_voice_pack, load_model


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> None:
    model = load_model()
    voices = model.voices()
    languages = list(model.languages)
    assert len(voices) == 118, f"Expected 118 voices, found {len(voices)}"
    assert len(languages) == 16, f"Expected 16 languages, found {len(languages)}"
    english = model.voices("en")
    assert english, "English voice catalogue is empty"
    ensure_voice_pack("en")
    voice = english[0]["name"]
    audio = np.asarray(
        model.generate(
            "Hello, CraftOS. This is a local character voice inference test.",
            voice=voice,
            language="en",
            speed=1.0,
        ),
        dtype=np.float32,
    ).reshape(-1)
    assert audio.size > 6_000, "Generated audio is unexpectedly short"
    assert np.isfinite(audio).all(), "Generated audio contains non-finite samples"
    assert float(np.max(np.abs(audio))) > 0.01, "Generated audio is silent"
    output = io.BytesIO()
    sf.write(output, audio, model.sample_rate, format="WAV", subtype="PCM_16")
    wav = output.getvalue()
    assert wav[:4] == b"RIFF" and wav[8:12] == b"WAVE"
    model_path = Path(MODEL_CACHE) / "kitten_tts_2_mini.onnx"
    voice_path = Path(MODEL_CACHE) / "voices_en.npz"
    model_hash = sha256(model_path)
    voice_hash = sha256(voice_path)
    assert model_hash == MODEL_SHA256, "Pinned ONNX model checksum mismatch"
    assert voice_hash == ENGLISH_VOICE_PACK_SHA256, "Pinned English voice-pack checksum mismatch"
    report = {
        "model": MODEL_ID,
        "revision": MODEL_REVISION,
        "languages": languages,
        "voice_count": len(voices),
        "tested_voice": voice,
        "sample_rate": model.sample_rate,
        "duration_seconds": round(audio.size / model.sample_rate, 3),
        "wav_bytes": len(wav),
        "onnx_sha256": model_hash,
        "english_voice_pack_sha256": voice_hash,
    }
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
