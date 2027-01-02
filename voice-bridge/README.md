# CraftOS KittenTTS 2 Mini local voice bridge

This is an optional local CPU inference helper for the CraftOS Character Voice Studio. It exposes the **KittenTTS 2 Mini** model's 118 preset voices across 16 languages without sending dialogue to a hosted TTS provider.

- Model: `KittenML/kitten-tts-2-mini`
- Pinned revision: `8e89ae2a718ee4bb893c67d67657e520e6112faf`
- ONNX int8 SHA-256: `fa821c1cdd8f7fbfdbd5d1cae0a767673871d62696b85af7db059a9bd26b42d2`
- English voice-pack SHA-256: `5c18573d075f53f6f218c2056dfc84ad10e976e81e23d55e5a7a6adc6e9135a4`
- Licence: Apache-2.0 (verify the pinned model card and included dependencies before redistribution).
- Runtime: ONNX Runtime CPU, int8 weights.
- Model weights: approximately 82.7 MB; int4 alternative is approximately 47.5 MB but is not enabled in this first bridge.
- Sample rate: 24 kHz mono WAV.
- Voice catalog: loaded from the pinned upstream model configuration; expected 118 voices across 16 languages.
- No GPU, paid API, voice cloning or hosted inference is used.

## Install

Use Python 3.11+ and a machine with enough free RAM for the ONNX runtime, phonemizer and selected model assets. Benchmark on the target computer before relying on it. The model and selected language voice packs are downloaded from Hugging Face on first use and cached locally.

**Windows:** install KittenML with `python -m pip install --no-deps kittenml==0.9.9`, install CPU-only PyTorch with `python -m pip install "torch>=2.6,<3" --index-url https://download.pytorch.org/whl/cpu`, then install `requirements.txt` and `en_core_web_sm` with `python -m spacy download en_core_web_sm`. Start with `python server.py`.

**macOS/Linux:**

```bash
bash install.sh
python server.py
```

The speech model itself runs through ONNX Runtime on CPU. The English text front-end also uses a small BART grapheme-to-phoneme fallback, so the install script adds CPU-only PyTorch and Transformers for text processing (no CUDA runtime), then installs the ONNX CPU runtime and the remaining dependencies. It downloads the small English spaCy model needed by the phonemizer.

## Connect CraftOS

The bridge listens only on `127.0.0.1:8765`. It is not a public service and must not be exposed to your LAN or the internet.

- Health: `http://127.0.0.1:8765/health`
- Voice catalog: `http://127.0.0.1:8765/voices`
- Synthesis: `POST http://127.0.0.1:8765/synthesize`\n- Download a language voice pack: `GET http://127.0.0.1:8765/voice-packs/{language}`

Only the production CraftOS origin and local development origins are allowed by CORS. The bridge also supports the browser Private Network Access preflight header. The bridge exposes a download route for the selected language's preset voice pack. It does not accept uploaded voice checkpoints or audio references.

The helper's local API can be stopped at any time by closing the terminal. CraftOS continues to offer Kokoro when the bridge is not running. Run `python smoke_test.py` after installation to verify all 118 voices, 16 languages, real CPU synthesis and the SHA-256 hashes of the pinned ONNX model and English voice pack.

## Limitations

- The first load downloads the model, phonemizer assets and selected voice pack(s).
- The 118 voices are preset voices, not named anime character or actor clones.
- KittenTTS 2 Mini does not include Yoruba or Igbo in its 16-language list; Swahili is included.
- Emotion tags and voice cloning are not part of this Mini ONNX path.
- Sentence markers are based on text segmentation and are approximate, not phoneme/viseme lip-sync.
- This bridge is a local developer preview. Run the real-model acceptance check on the target computer before relying on it for production work.
