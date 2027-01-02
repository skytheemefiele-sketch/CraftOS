# CraftOS AI Model Routing & Licence Registry

**Status:** candidate architecture and screening record; no model is approved for production solely by appearing here.  
**Review date:** 2026-12-30  
**Principle:** use pretrained specialist components first, route only the capabilities a task needs, and keep generation separate from deterministic editing/import. Do not train a foundation model.

## 1. Runtime architecture

CraftOS should not load every model for every request. The orchestrator creates a bounded task graph and dispatches only the needed capabilities:

1. **Intent and scene planning:** CraftOS schema validators plus a planner produce a versioned scene/shot/frame plan. The planner may be a connected ChatGPT session or an explicitly configured local LLM; it must not invent unsupported timeline objects.
2. **Reference preparation:** resolve only owner-authorised project assets to short-lived URLs; build a versioned character/style/prop reference bundle.
3. **Specialist inference:** route image generation/editing, segmentation, pose, interpolation, video preview, and speech to separate adapters.
4. **Native conversion:** deterministic geometry, mask processing, VTracer, cel construction, frame/exposure validation and patch validation.
5. **Review and apply:** preview first; artist selects what to apply; preserve source cels and support undo.
6. **Evaluation and lineage:** record model revision, provider, prompt/settings, input asset IDs, dataset/consent lineage, outputs, quality results and cost.

A video model output is a preview/reference unless it also produces a valid **craft-motion-project-patch-v1**. Never silently convert a flattened movie into a claim of editable frame-by-frame artwork.

## 2. Candidate model and tool registry

| Capability | Primary candidate | Licence screening | Runtime / integration decision | Status |
|---|---|---|---|---|
| Illustration, image-to-image edits, multi-reference edits | [FLUX.2 Klein 4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B) | Model card declares Apache-2.0. Check current card, acceptable-use terms, and all dependencies at pin time. | First image-generation/edit benchmark. Model card reports about 13 GB VRAM; T4 16-GB-class runtime is marginal, so preflight and benchmark inference before enabling. Do not assume T4 LoRA training is feasible. | Candidate; not downloaded or integrated |
| Image-model LoRA / style adapter experiment | [FLUX.2 Klein Base 4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-base-4B) | Model card declares Apache-2.0. | Training candidate for a larger suitable GPU after a rights-cleared dataset and reproducible training recipe exist. Not the first T4 job. | Candidate; hardware and training recipe unverified |
| T4 diagnostic image LoRA fallback | [SDXL Base 1.0](https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0) | OpenRAIL++ model licence, not Apache; review restrictions and downstream obligations. | Keep only as a tightly bounded 20-step smoke test on a rights-cleared manifest. The previous T4 process exited -9 without a checkpoint; do not repeat blindly. | Training disabled |
| Text/image-to-video preview | [Wan2.2 TI2V-5B](https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B) | Model card declares Apache-2.0; review repository and dependency terms. | Use as optional scene/animatic preview on a separate GPU. Official model instructions cite at least 24 GB VRAM for single-GPU generation; not a T4 target. Video remains preview-only unless converted to native editable cels. | Candidate; not downloaded |
| Image/video segmentation and object tracking | [SAM 2.1](https://github.com/facebookresearch/sam2) | Official code, checkpoints and training code declare Apache-2.0; optional third-party components can have separate licences. Dataset SA-V terms are separate and are not cleared by the code licence. | Integrate pretrained first for masks, layer separation assistance and temporal object tracking. Benchmark VRAM, mask quality and occlusion handling. | Candidate; not integrated |
| Whole-body pose/keypoints | [DWPose](https://github.com/IDEA-Research/DWPose) | Official repository declares Apache-2.0. Verify the exact selected checkpoint/ONNX artifact and all bundled dependencies. | Optional pose guide for blocking and pose-conditioned generation; never force a rig onto a hand-drawn character. | Candidate; checkpoint pin required |
| Frame interpolation / inbetween proposal | [ECCV2022-RIFE](https://github.com/hzwer/ECCV2022-RIFE) | Repository code declares MIT. Verify licence/provenance for the exact downloaded weights independently. | Use only to propose intermediate frames; retain original keyframes and stage proposals for artist review. | Candidate; weights not cleared |
| Raster-to-vector | [VTracer](https://github.com/visioncortex/vtracer) | Repository declares MIT. | Deterministic non-ML post-process for editable SVG approximation. Preserve source raster; never promise perfect topology or semantic layers. | Preferred utility candidate; integration pending |
| Dialogue / voice scratch track | [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) | Model card declares Apache-2.0. Verify individual voice assets, datasets and attribution terms separately. | Lightweight TTS candidate for dialogue drafts; voice choice, pronunciation, accent and language coverage require evaluation. Not a music or sound-effects generator. | Candidate; not downloaded |
| Character identity / continuity scoring | No production model selected | A model card alone cannot establish suitability; evaluate embedding/vision candidates against consented CraftOS character sheets and sequences. | Start with explicit character-bible constraints and human review; add a scoring model only after benchmark design and false-positive analysis. | Research required |
| Audio transcription / alignment / SFX / music | No production model selected | Separate model, voice, music and dataset rights reviews required. | Keep separate adapters and tracks. Do not imply Kokoro covers music or SFX. | Research required |

### Routing policy

- Illustration/component edit: FLUX.2 Klein 4B first benchmark; SDXL only as a diagnostic fallback.
- Scene animation: planner → shot/frame plan → per-shot image generation and specialist controls → native cel patch. Wan is optional preview only.
- Character consistency: versioned character bible + reference-conditioned image generation + advisory continuity checks.
- Component separation: SAM 2 masks → artist-adjustable region/layer proposal → native raster/vector import.
- Pose guidance: DWPose keypoints → optional conditioning; no mandatory skeleton.
- Inbetweening: RIFE may propose pixels between approved keys; preserve source keys and require review.
- Vectorization: VTracer after raster generation; keep original raster and label the vector conversion approximate.
- Dialogue: Kokoro draft speech only; record voice/model/asset provenance.
- Native project integrity, frame timing, IDs, layer compatibility, exposure validation, undo and project revision checks remain deterministic CraftOS responsibilities.

## 3. Dataset rights and curation registry

A dataset's Hugging Face card or repository licence is not automatically proof that every underlying artwork may be used to train a commercial model. Each asset must have a record with source URI, creator, exact licence, attribution, permitted training/commercial uses, evidence URI, SHA-256, split, consent ID where applicable, deletion/revocation state and transformation history.

| Dataset / source | Potential use | Screening status and restriction |
|---|---|---|
| [CartoonSet 10k/100k](https://huggingface.co/datasets/cgarciae/cartoonset) | Structured avatar/character variation; not animation sequences | Candidate only. Re-check the live card and source asset terms; per-asset rights evidence still required. Legacy SDXL notebook is blocked by default. |
| [Anita Dataset](https://github.com/zhenglinpan/AnitaDataset) | Hand-drawn animation keyframes and sketch/colour pairs | Mixed CC BY and CC BY-NC-SA material. Filter asset-by-asset; exclude NC-SA assets from commercial training. |
| [African Storybook Image Bank](https://github.com/global-asp/asp-imagebank) | African character/setting/illustration references | Mixed CC BY and CC-NC. Use only individually verified commercial-compatible CC BY assets; exclude NC material. |
| [Art Institute of Chicago Open Access](https://www.artic.edu/open-access/open-access-images) | Palette, composition, historical art reference | CC0 images may be considered; not an animation dataset. Verify each record and image is marked open access. |
| [Cleveland Museum of Art Open Access](https://www.clevelandart.org/open-access) | Historical visual reference | CC0 assets may be considered; verify the exact object record. |
| [Smithsonian Open Access](https://www.si.edu/openaccess) | Historical visual reference | Use only CC0-marked assets; third-party rights may remain. |
| [Sakuga-42M](https://github.com/KytraScript/SakugaDataset) | Potential large-scale animation frame research | Not currently an approved downloadable training source; wait for released data and inspect its provenance/licensing. |
| Jude OC, other creators' OCs, YouTube frames, private user projects | Character/style reference only unless separately licensed | Excluded from training unless the rights holder gives explicit, recorded permission covering ML training, commercial use, adapters, retention, redistribution and withdrawal. |

### Required dataset manifest rules

- No auto-scraping and no inference of consent from public visibility.
- Exclude NC, ND, unclear, revoked, deleted and personal-data records from commercial training.
- User art requires explicit opt-in and a consent ID; opt-out must remove the asset from future training and trigger the documented deletion/retraining policy where feasible.
- Separate Western/US cartoon style, anime, African characters in US cartoon style, African-created regional styles, character identity, backgrounds, effects and audio into distinct tagged collections.
- Do not merge style identity and character identity into one indiscriminate adapter.
- Keep train/validation/test splits disjoint by source work, creator and sequence where possible; detect duplicate hashes and near-duplicate leakage.
- Preserve attribution and source metadata in release packages.

## 4. Training sequence and free-runtime policy

1. Run inventory, live model-card audit, rights audit and hardware preflight first. This costs no GPU training time.
2. Do not download weights until the exact model card, licence, gated status, revision and approval flag have been reviewed.
3. Do not start training until a non-empty manifest passes asset-by-asset commercial training rights, hash, split and consent checks.
4. On the free T4 path, run only the bounded SDXL diagnostic smoke test if the preflight and rights gate pass. It is a feasibility test, not a production adapter.
5. If the T4 smoke test is killed again, preserve logs and stop. Do not burn the session retrying. FLUX.2 Klein Base and Wan are separate larger-GPU experiments.
6. Package checkpoints, model card, exact revisions, hashes, training configuration, environment, logs and evaluation report to Drive only through a secure authenticated Drive session.
7. Promote no model until a fixed benchmark covers visual quality, identity retention, temporal stability, keyframe preservation, editable import, artist acceptance, latency, failure rate and cost.

The six-hour Colab objective is one reproducible pilot and integration proof, not training every model in the stack. Most capabilities should be pretrained components plus CraftOS orchestration and deterministic editing.

## 5. Evidence links

- FLUX.2 Klein 4B model card and licence: https://huggingface.co/black-forest-labs/FLUX.2-klein-4B
- FLUX.2 Klein Base 4B model card: https://huggingface.co/black-forest-labs/FLUX.2-klein-base-4B
- Wan2.2 TI2V-5B model card and hardware notes: https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B
- SAM 2 official repository and checkpoint licence: https://github.com/facebookresearch/sam2
- DWPose official repository: https://github.com/IDEA-Research/DWPose
- RIFE official repository: https://github.com/hzwer/ECCV2022-RIFE
- VTracer official repository: https://github.com/visioncortex/vtracer
- Kokoro-82M model card: https://huggingface.co/hexgrad/Kokoro-82M

**No model or dataset in this registry is currently a production-approved CraftOS dependency.** The registry is a routing and audit starting point; approval requires pinned revisions, exact artifact terms, runtime benchmarks and successful CraftOS integration tests.


## 6. First browser-local specialist integration: pose guide

The CraftOS local pose guide uses the MediaPipe Tasks Vision Pose Landmarker Lite bundle in the browser. It is an optional 2D landmark overlay, not a rigging system or character-identity model.

- The image is loaded from the user's authenticated CraftOS asset URL and passed directly to the browser runtime; this adapter does not upload the image to the image-generation provider.
- The WASM runtime and model bundle are fetched from their public CDN/storage locations on first use and may be cached by the browser. An internet connection is therefore required for first use.
- The detector runs with the CPU delegate to avoid assuming WebGPU/GPU support on the user's device.
- Detected body landmarks are converted into a separate native-vector layer at the current frame. Existing artwork and source assets are not modified.
- Low-confidence landmarks are omitted. The guide is explicitly approximate and requires artist review; it is not a production-quality segmentation or character tracking solution.
- The package and exact model artifact must be rechecked for licence, provenance, and version before commercial release. No training data is collected by this integration.

This is a deliberately small first specialist: it establishes a free, client-side inference path without introducing a hosted GPU bill or sending artwork to another inference provider. It does not replace the future SAM 2 segmentation, temporal tracking, or DWPose evaluation work.


## 7. Browser-local person cutout

The AI Studio can optionally run Google's MediaPipe Selfie Segmenter in the browser and add the foreground person as a new transparent raster layer.

- Model: MediaPipe Selfie Segmentation, pinned to the Google-hosted float16 TFLite artifact at `image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite`.
- Licence: Apache License 2.0 (see the official MediaPipe model card).
- Runtime: MediaPipe Tasks Vision WASM, CPU delegate, image mode; model and WASM download on first use.
- Privacy: image pixels are processed locally and are not submitted to the Pollinations endpoint or CraftOS AI job API.
- Output: a separate native-raster cel with transparent background, fitted within the document bounds. Original source asset and existing cels are not modified.
- Limits: optimized for prominent human foreground segmentation, not arbitrary object selection, pixel-perfect hair masking, multi-object mattes, or temporal video segmentation. Review edges and refine manually.
- Guardrails: maximum 24 MP source image, 4.5 MP output canvas, and existing 11 MiB patch payload ceiling.

This is a useful character cutout helper, not a replacement for SAM/SAM2 interactive object segmentation or rotoscoping. It introduces no paid inference service or hosted GPU.


## 4. Browser-local interactive object segmentation

- **Model:** MediaPipe Interactive Segmenter, MagicTouch bundle from `litert-community/MediaPipe-InteractiveSegmenter-MagicTouch`.
- **Task:** point/stroke-prompted foreground selection. Positive points select the object; negative points exclude nearby or overlapping regions. The app adds the resulting mask as a separate native-raster layer.
- **Runtime:** `@mediapipe/tasks-vision` in the browser, CPU delegate. The model bundle is approximately 30.5 MB and is fetched on first use; no image pixels are uploaded to the CraftOS AI provider.
- **Licence:** the model repository identifies the bundle as Apache-2.0 and links the upstream Google model card. Preserve the model and upstream notices when redistributing; verify the exact artifact and notice files at release time.
- **Limits:** this is an approximate mask proposal, not semantic object naming or production rotoscoping. Users should add positive and negative points and inspect boundaries. Source artwork is retained; the output is a separate transparent layer.
- **Status:** implemented in the interactive-object-segmentation feature branch; do not mark production-ready until CI and browser acceptance pass.


## 5. Reusable character identity profiles

- **Purpose:** save a named character's visual description, fixed palette, body proportions, clothing, accessories and distinguishing features for reuse in AI task briefs.
- **References:** profiles can retain up to 12 IDs from the user's existing uploaded image assets. The AI task combines profile references with currently selected references, respecting the 12-reference limit.
- **Consistency mechanism:** the profile contributes explicit identity constraints to the task prompt. It does not fine-tune, train, or guarantee pixel-identical character generation. Model/provider reference-image support still determines how strongly the visual references are followed.
- **Storage:** versioned browser-local storage on the current device. Profiles are not yet account-synced or available automatically on another browser/device. The data contains profile text and asset IDs; it does not duplicate uploaded image files.
- **Privacy and control:** users can edit or delete local profiles. Asset access remains governed by the existing authenticated CraftOS asset service.
- **Status:** implemented on the character-identity-profiles feature branch; run CI and browser acceptance before merging.


## 8. Browser-local RIFE frame interpolation

- **Model:** RIFE v4.9 exported to ONNX, mirrored as `edgetools/rife/rife49.onnx` (21.5 MB). The model card documents RGB inputs `img0` and `img1`, a `timestep` input, and a single interpolated RGB output.
- **Weights and licence:** the mirror records MIT licensing and attributes the weights to `hzwer/Practical-RIFE`; the upstream Practical-RIFE README states model downloads use the project's MIT licence. Preserve the upstream notices and the mirror's licence. Verify the pinned model hash before every load.
- **Runtime:** ONNX Runtime Web 1.21.0, loaded from the pinned jsDelivr package version. Prefer WebGPU where the browser exposes it; fall back to the single-thread WASM execution provider if WebGPU is unavailable or session creation fails.
- **Privacy and cost:** both source frames are captured from the local Craft Motion canvas and processed in the browser. No frame pixels are sent to CraftOS or an inference provider. Only the public runtime and model binaries are downloaded.
- **Workflow:** choose an inbetween frame that has a previous and next frame. CraftOS renders the full composite at each adjacent frame, interpolates the midpoint, then adds it as a separate raster layer/cel at the selected frame. Original cels remain unchanged. A saved cloud project is required by the existing staged-patch import contract.
- **Limits:** model input is capped at a 768-pixel longest side and padded to multiples of 32; output is upscaled to the document dimensions. Output is opaque RGB, so transparency/alpha is not preserved. WebGPU availability varies by browser/device; WASM fallback may be slow on low-end phones. Inspect the result for occlusion, fast motion, scene cuts and motion blur.
- **Integrity:** expected model SHA-256 is `76e4cef9ab42fa7dd4e8f6e4aba47462051e3faa969e4bca6479784fbab0ac6f`.
- **References:** [RIFE v4.9 ONNX model card and provenance](https://huggingface.co/edgetools/rife), [Practical-RIFE upstream licence and model notes](https://github.com/hzwer/Practical-RIFE), [ONNX Runtime WebGPU documentation](https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html).
- **Status:** implementation branch only; do not claim production availability until CI, browser acceptance and a real model inference test pass.

## 9. Browser-local Kokoro character voice

- **Model:** `onnx-community/Kokoro-82M-v1.0-ONNX`, revision `468588286ebb2dd77c25b9771e5d165896538cce`, using the q8 quantized path (92.4 MB; SHA-256 `fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478`).
- **Runtime:** `kokoro-js` 1.2.1 loaded from a version-pinned ESM CDN URL; it uses Transformers.js and ONNX Runtime Web. The adapter uses q8 WASM for predictable memory and download size. The upstream library recommends fp32 for WebGPU, but the fp32 ONNX weights are 326 MB versus 92.4 MB for q8, so WebGPU fp32 is intentionally not selected on the free-first path.
- **Licences:** `kokoro-js` is Apache-2.0; the ONNX model and original Kokoro-82M weights are Apache-2.0. Keep the upstream attribution and licence links in this registry.
- **Privacy and cost:** synthesis runs in the user's browser. The model, voice assets and runtime are downloaded on first use, but dialogue text and generated audio are not sent to CraftOS or a hosted inference provider.
- **Workflow:** generated PCM is encoded as a WAV file and placed on the current scene's single audio track at the selected timeline frame. Sentence chunks produce timeline markers, and the timeline duration is extended to fit the generated audio. These are sentence-start markers, not phoneme/viseme-level lip-sync timestamps. Replacing existing audio requires explicit confirmation.
- **Voices and language:** the integrated ONNX model is English-only. Presets are American English (`af_*`, `am_*`) and British English (`bf_*`, `bm_*`). It does not provide a Nigerian/African English preset. This feature uses preset voices only; it does not clone a person's voice.
- **Quality limits:** the model card notes best results around 100–200 tokens; very short utterances can sound less natural and very long utterances can rush. The UI caps each dialogue block at 1,200 characters. Preview the result and adjust the dialogue before production use.
- **References:** [kokoro-js npm package and browser API](https://www.npmjs.com/package/kokoro-js), [ONNX model card and Apache-2.0 licence](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX), [upstream Kokoro model licence](https://huggingface.co/hexgrad/Kokoro-82M), [voice catalogue and quality notes](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md).
- **Status:** implementation branch only; do not mark complete until the browser UI test, real ONNX inference smoke test, full CI and production verification pass.


## 10. KittenTTS 2 Mini — local character voice library

- **Model:** KittenML/kitten-tts-2-mini
- **Source:** https://huggingface.co/KittenML/kitten-tts-2-mini
- **Pinned revision:** 8e89ae2a718ee4bb893c67d67657e520e6112faf
- **Model licence:** Apache-2.0 (the runtime and text-processing dependencies have their own licences).
- **Runtime:** KittenML 0.9.9, ONNX Runtime CPU, int8 weights. English G2P also uses CPU-only PyTorch and Transformers for its small BART fallback; no CUDA is required.
- **Model size:** approximately 82.7 MB for the selected int8 ONNX graph. An int4 alternative is approximately 47.5 MB but is not used by the CraftOS bridge.
- **Model SHA-256:** fa821c1cdd8f7fbfdbd5d1cae0a767673871d62696b85af7db059a9bd26b42d2
- **Verified English voice-pack SHA-256:** 5c18573d075f53f6f218c2056dfc84ad10e976e81e23d55e5a7a6adc6e9135a4
- **Catalogue:** 118 preset voices across 16 languages; 24 kHz mono WAV output.
- **Hardware:** CPU inference; no GPU required. The helper downloads the model and the selected language voice pack on first use. RAM usage should be benchmarked on the target machine; the CI CPU smoke test verifies inference on a standard GitHub-hosted runner.
- **Privacy:** optional loopback-only helper at 127.0.0.1:8765. Dialogue stays on the user's computer and is not sent to a hosted TTS provider. CORS is restricted to the CraftOS production origin and local development.
- **CraftOS integration:** engine selector in Character Voice Studio, language/voice catalogue, speaking speed, voice preview, downloadable language voice packs, WAV export and explicit timeline audio-track import with sentence markers.
- **Verification:** GitHub CI runs real ONNX CPU synthesis, checks the 118-voice/16-language catalogue and artifact hashes, downloads an English voice pack in a browser, previews a voice, generates dialogue and verifies the 24 kHz mono WAV is attached to Craft Motion.
- **Limitations:** no Yoruba or Igbo voice; Swahili is included. The preset voices are not Goku, other named fictional characters, actors or celebrity clones. No voice cloning, emotion tags or pitch control is included. Sentence markers are approximate timing anchors, not phoneme/viseme alignment. Use only original voices or checkpoints with appropriate rights.
