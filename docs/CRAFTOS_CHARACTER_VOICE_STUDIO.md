# CraftOS Character Voice Studio

**Status (2027-01-02):** Kokoro browser-local TTS and KittenTTS 2 Mini local CPU bridge are integrated into Craft Motion. KittenTTS requires the optional user-run local helper; Qwen3-TTS and RVC remain candidates, not integrated engines.
**Principle:** maximise useful character voices without paid inference, while separating TTS model licences from the rights in individual voices, recordings and character performances.

## Product goal

Provide a voice studio for animation dialogue with:
- A large preset library spanning character archetypes, genders, ages, accents and languages.
- Emotion, delivery and speaking-rate controls where the model supports them.
- Optional user-authorised reference-voice cloning and voice conversion.
- WAV export, sentence timing, and non-destructive placement on the Craft Motion audio track.
- Local/offline inference when the browser or user's own machine has enough resources.
- Clear model/voice provenance, licence, consent and download-size metadata.

A model that can clone a voice is not permission to clone every person or fictional character. Do not ship celebrity, actor or character-actor checkpoints without documented rights. Offer original anime-inspired archetypes by description, and allow user-supplied voice packs only when the user confirms rights to the source recordings and intended use.

## Candidate engines

| Engine | What it contributes | Licence / model terms | Resource profile | Decision |
|---|---|---|---|---|
| [KittenTTS 2 Mini](https://huggingface.co/KittenML/kitten-tts-2-mini) | 118 built-in voices, 16 languages, 24 kHz; int8 ONNX around 82.7 MB and int4 around 47.5 MB; CPU inference | Model card declares Apache-2.0. Verify exact pinned model revision and included runtime dependencies before redistribution. | Strong first candidate for a large preset library on ordinary CPU hardware. | Integrated as an optional local CPU bridge; real ONNX inference and Craft Motion audio-track import pass CI. |
| [Qwen3-TTS 12Hz 0.6B Base](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-0.6B-Base) | Reference-audio voice cloning; ten languages. Use only with the speaker's permission. | Official model family declares Apache-2.0; verify pinned checkpoint, tokenizer and runtime. | Larger than the tiny preset engines; test RAM/VRAM and latency on CPU and supported GPU. | Optional authorised voice-clone backend after benchmark. |
| [Qwen3-TTS 12Hz 1.7B VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign) | Create an original voice from a text description; ten languages. | Apache-2.0 per official model card; verify exact revision and dependencies. | Multi-GB checkpoint; desktop/high-memory or separately managed local runtime, not Render Free. | Higher-quality optional voice-design backend. |
| [Qwen3-TTS 12Hz CustomVoice](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice) | Nine curated speaker timbres with multilingual generation. | Apache-2.0 per official model card; verify checkpoint and runtime. | 0.6B is preferred for initial test; 1.7B offers stronger instruction/style control. | Candidate secondary preset engine. |
| [RVC](https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI) | Converts an existing spoken performance into a target timbre; useful for user-imported voice packs. | RVC software is MIT. Every checkpoint, index, pretrained component, source recording and target voice has separate rights. | Requires a local Python/ONNX/PyTorch runtime and model-specific GPU/CPU tests; not browser-first. | Optional advanced conversion adapter; import only provenance-cleared packs. |
| [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) | Lightweight browser-local TTS; current CraftOS PR adds sentence markers and timeline import. | Apache-2.0 model card; voice assets still need separate review. | 82M, q8 WASM; practical browser-first baseline. | Integrated browser-local q8 WASM engine and lightweight fallback. |

## Runtime architecture

1. **Voice catalogue:** list each preset with engine, speaker ID, language, accent, descriptive archetype, model revision, licence, download size and provenance.
2. **Engine adapters:** expose a common contract for listing voices, loading a model, synthesis, and optional conversion or voice design.
3. **Lazy loading:** download one engine/model only after the user chooses it; cache with explicit storage controls and report model size before download.
4. **Execution routing:** prefer browser WASM/WebGPU for small ONNX models; use a user-run local helper for heavier PyTorch/RVC/Qwen models. Never route private dialogue/reference audio to hosted inference without explicit disclosure and opt-in.
5. **Audio normalisation:** convert output to a documented sample rate/channel format, preserve sentence markers, validate duration and size, and create a separate audio layer/track item.
6. **Non-destructive timeline import:** retain original dialogue, voice preset, model revision and generated WAV; do not overwrite existing audio or markers without confirmation.
7. **Evaluation:** benchmark pronunciation, intelligibility, naturalness, voice separation, emotional control, latency, peak memory, download size and timeline import on low-end CPU, mid-range CPU and GPU devices.

## Voice-pack manifest

Each imported voice pack must provide:
- Stable ID and display name.
- Engine and exact checkpoint revision/hash.
- Source repository and source URL.
- Model code licence and weight licence as separate fields.
- Speaker/performer identity category: original synthetic, user-owned, licensed performer, or unknown.
- Written permission/provenance record for identifiable voices.
- Allowed use (personal, commercial, redistribution) and attribution.
- Consent scope for synthesis, conversion, sharing and commercial publication.
- SHA-256 for each model file and optional index file.
- Removal/revocation status.

Unknown provenance means local-only quarantine; do not publish to the shared catalogue or redistribute.

## Delivery sequence

1. Complete and validate the existing Kokoro browser-local TTS and timeline import.
2. Benchmark KittenTTS 2 Mini (int8 first, int4 fallback) against Kokoro for 118-voice catalogue coverage, language support, browser/CPU compatibility, memory and latency.
3. If browser inference is unsuitable, provide a local helper service with an explicit local connection and no cloud fallback; keep it optional.
4. Add Qwen3-TTS VoiceDesign and Base as optional local advanced modes only after resource and consent gates.
5. Add RVC pack import/conversion only after the local runtime, safe archive handling, checkpoint scanning and per-pack provenance review exist.
6. Ship a curated set of original archetypes first (anime hero, rival, mentor, comic sidekick, narrator, elder, childlike, villain-style, etc.) without representing them as the voices of named actors or characters.

## References

- KittenTTS Mini model card: https://huggingface.co/KittenML/kitten-tts-2-mini
- KittenTTS voices and expression: https://github.com/KittenML/KittenTTS/blob/main/docs/voices-and-expression.md
- Qwen3-TTS model cards and usage: https://huggingface.co/Qwen/Qwen3-TTS-12Hz-0.6B-Base and https://github.com/QwenLM/Qwen3-TTS
- RVC software licence: https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI/blob/main/LICENSE
- Voice rights and model asset provenance must be reviewed separately from software licences.


## Current implementation and verification

- **Kokoro-82M:** integrated in Craft Motion as browser-local q8 WASM speech synthesis. The studio exposes seven English preset voices, speaking speed, WAV generation, sentence-level markers and explicit replacement confirmation when adding the generated audio to the scene's single audio track.
- **KittenTTS 2 Mini:** integrated as a second engine using the optional local bridge in `voice-bridge/`. The bridge pins revision `8e89ae2a718ee4bb893c67d67657e520e6112faf`, uses ONNX Runtime CPU with int8 weights, and downloads language voice packs on demand. The UI loads the 118-voice/16-language catalogue, supports voice previews, language voice-pack downloads, speed control and explicit audio-track import.
- **Verification:** GitHub CI performs actual KittenTTS CPU synthesis, validates the 118-voice catalogue and 16 languages, tests the local bridge API, and runs a browser test that downloads a language pack, previews a voice, generates dialogue and verifies the imported 24 kHz mono WAV and sentence markers. Kokoro has its own real browser inference and timeline-import test.
- **Not yet integrated:** Qwen3-TTS Base/VoiceDesign, RVC conversion, user-uploaded checkpoint packs, named archetype presets and Yoruba/Igbo voice support. No named actor or fictional-character clones are shipped. Use original descriptions or user-provided voice packs only when the source recordings and intended use are authorised.
- **Timing limitation:** markers are sentence-level only; they are not phoneme, viseme or mouth-shape alignment.


## Verified KittenTTS 2 Mini artifact checksums

The pinned int8 ONNX model and English voice pack were downloaded and exercised by GitHub CPU inference acceptance. The local bridge verifies both checksums before use:

- ONNX model `kitten_tts_2_mini.onnx`: `fa821c1cdd8f7fbfdbd5d1cae0a767673871d62696b85af7db059a9bd26b42d2`
- English voice pack `voices_en.npz`: `5c18573d075f53f6f218c2056dfc84ad10e976e81e23d55e5a7a6adc6e9135a4`

Other language voice packs are revision-pinned and their SHA-256 is returned with the local download response after retrieval.
