# CraftOS AI model registry and integration plan

**Status:** candidate shortlist; not production-approved. Recheck model-card metadata and weight licences at acquisition time. A repository licence does not clear third-party training artwork.

## Recommended components

| Capability | Candidate | Licence / constraints | CraftOS role |
|---|---|---|---|
| Fast image generation and multi-reference edits | [FLUX.2 Klein 4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B) | Apache 2.0 per BFL/HF; model card reports about 13 GB VRAM. T4 is marginal. | Preferred image generation/editing candidate after benchmark. |
| Image-model fine-tuning | [FLUX.2 Klein Base 4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-base-4B) | Apache 2.0. BFL LoRA guide reports about 24 GB class training; use L4/A10/24GB+ runtime, not T4. | Preferred adapter candidate only if evaluation identifies a gap. |
| T4 image fallback | [SDXL Base 1.0](https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0) | OpenRAIL++ restrictions apply; review full terms. Prior T4 run exited -9 with no checkpoint. | 512px diagnostic smoke run only until process-kill cause is understood. |
| Text/image-to-video | [Wan 2.2 TI2V 5B](https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B) | HF model card says Apache 2.0; verify current weight terms and deployment requirements. | Video proposal/preview, not native editable cels. |
| Image/video segmentation | [SAM 2](https://github.com/facebookresearch/sam2) | Official repository says model checkpoints and code are Apache 2.0. | Masks, object tracking and component-selection assistance. |
| Whole-body pose | [DWPose](https://huggingface.co/fashn-ai/DWPose) | Model card says Apache 2.0; verify checkpoint provenance. | Pose/keypoint guides for animation and conditioning. |
| Frame interpolation | [Practical-RIFE](https://github.com/hzwer/Practical-RIFE) | Verify exact source and each weight release licence before redistribution/commercial use. | Optional inbetween proposals; preserve approved keyframes. |
| Vectorization | Potrace / Inkscape deterministic tooling | Review dependency licences; artist review required. | Convert line art to editable paths where quality permits. |
| Storyboard / scene planning | Existing CraftOS scene-plan schema + configured LLM provider | Evaluate provider/model licence, price, retention and data handling separately. | Structured shot/action plans, not pixel generation. |
| Speech transcription | Whisper or managed transcription | Verify exact checkpoint and deployment terms. | Transcript and timing metadata. |
| Speech/music generation | Separate provider adapter | Voice likeness consent, music rights and commercial terms required. | Separate audio tracks. |

## Architecture

1. **Foundation models:** use pretrained image, video, segmentation, pose and speech models. Do not pretrain from scratch.
2. **CraftOS orchestration:** route each task by quality, latency, licence, VRAM, price and output contract.
3. **Native project engine:** validate and apply non-destructive patches, create undoable edits and preserve source cels.
4. **Optional adapters:** train a style/character adapter only when evaluation shows a gap prompting, references and deterministic processing cannot close.
5. **Evaluation gate:** measure identity retention, style consistency, temporal stability, keyframe preservation, editable import, artist acceptance, p95 latency and cost. Establish thresholds from baselines.
6. **Artifact preservation:** Drive stores model revision, weights, adapter, dataset manifest hash, code SHA, config, logs, evaluation and rollback package.

## Hardware routing

- **T4 (14.56 GiB previously reported):** metadata audit, dataset validation and a tiny SDXL 512px smoke test only. Do not run Wan 14B, full-stack training or FLUX Klein LoRA here.
- **24 GB class / L4 / A10:** candidate FLUX Klein Base LoRA after checking current guide and measured peak memory.
- **High-memory GPU / managed endpoint:** video generation and heavy multi-model jobs.
- Keep jobs isolated and resumable; a single notebook orchestrates them but does not load every model into VRAM.

## Dataset governance

Every asset needs source URI, licence, attribution, SHA-256, allowed uses, split, consent ID, provenance and deletion/revocation status. User artwork is excluded unless explicit recorded opt-in exists. Exclude NC/ND/unclear sources from commercial training. Do not use Jude OC or third-party OC art without permission. Keep US cartoon, anime, African characters in US cartoon style, African-created styles, character identity, animation sequences, backgrounds, FX and audio in separately tagged collections. A dataset-card licence field is not proof that every underlying image is cleared.

## Current CraftOS implementation boundary

PR #8 introduced task/job/character/scene/patch contracts, AI Studio UI, authenticated job creation/poll/cancel, billing guards, provider protocol, manifest validation and an evaluation gate. Later mainline work added the Pollinations Classic free illustration adapter. No custom-trained CraftOS animation model or LoRA is integrated. The AI patch contract and importer support `native-vector` and `native-raster` cels, including bounded base64 PNG/JPEG/WebP raster payloads. Pollinations Classic currently emits a single-frame `native-raster` illustration layer (up to the provider's 768×768 area limit) and the patch engine validates/applies it as an editable raster cel. This is not reference-image editing/inpainting, component editing, a multi-frame sequence, or a mixed vector/raster hybrid pipeline; those outputs must not be advertised as supported until a provider and end-to-end tests exist.

## References

- BFL FLUX.2 overview: https://docs.bfl.ai/flux_2/flux2_overview
- FLUX.2 Klein Base: https://huggingface.co/black-forest-labs/FLUX.2-klein-base-4B
- BFL LoRA guide: https://huggingface.co/blog/black-forest-labs/flux-2-klein-lora
- SDXL Base: https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0
- Wan 2.2 TI2V 5B: https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B
- SAM 2: https://github.com/facebookresearch/sam2
- DWPose: https://huggingface.co/fashn-ai/DWPose
- Practical-RIFE: https://github.com/hzwer/Practical-RIFE


## Verified integration state — 2 January 2027

The candidate shortlist above is not the same as the shipped runtime. Current integrated components are:

| Component | CraftOS integration | Execution / verification | Boundary |
|---|---|---|---|
| Pollinations Classic | AI illustration provider adapter | Free hosted inference path in CraftOS | Not a local model, custom checkpoint, guaranteed capacity, multi-reference editor or inpainting pipeline. |
| MediaPipe Pose Landmarker | Pose guide | Browser-local inference | Keypoints/guide data, not a full animation rig or motion generator. |
| MediaPipe Selfie Segmenter | Person cutout | Browser-local inference | Person segmentation, not general object segmentation. |
| MediaPipe MagicTouch | Interactive object cutout | Browser-local inference | User-guided object mask; not SAM 2 integration. |
| RIFE | Frame interpolation | Browser-local ONNX path; CI inference smoke test | Inbetweening only; not text-to-video or full video generation. |
| Kokoro-82M | Character Voice Studio TTS | Browser-local q8 WASM; CI inference and audio-import acceptance | Preset English voices; no voice cloning. |
| KittenTTS 2 Mini | Character Voice Studio TTS | Optional local CPU ONNX bridge; CI real inference smoke test | 118 preset voices / 16 languages; no Yoruba or Igbo; no voice cloning. |

No custom CraftOS foundation model, LoRA or character-style adapter has been trained. The earlier SDXL T4 attempt exited with code -9 and produced no checkpoint; it is not a successful training run. Training stays deferred until benchmark evidence shows a real gap that cannot be closed by prompting, references, model routing or deterministic native editing. Any future training corpus must pass the asset-level rights/consent manifest gate.

Qwen3-TTS remains a candidate local GPU voice-design/authorised-cloning adapter, not an integrated engine. RVC remains a candidate conversion adapter; the RVC software licence does not grant rights to third-party voice checkpoints or recordings. Do not advertise either as available until an actual inference adapter, rights gate and CI/runtime benchmark pass.

For current deployment and release blockers, see [BUILD_STATUS.md](../BUILD_STATUS.md). Raster AI patches are supported as editable single-frame native raster cels. Reference-guided editing/inpainting, multi-frame AI output and mixed vector/raster hybrid generation remain unimplemented.
