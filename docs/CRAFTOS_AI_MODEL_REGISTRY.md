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

PR #8 has task/job/character/scene/patch contracts, AI Studio UI, authenticated job creation/poll/cancel, billing guards, provider protocol, manifest validation and an evaluation gate. It does not include a production model provider or trained animation model. The current importer only accepts native-vector patches and vector cels; native-raster/hybrid are reserved in the type union but rejected by validation/import. Raster-only output must remain preview/reference-only until native raster cel support exists.

## References

- BFL FLUX.2 overview: https://docs.bfl.ai/flux_2/flux2_overview
- FLUX.2 Klein Base: https://huggingface.co/black-forest-labs/FLUX.2-klein-base-4B
- BFL LoRA guide: https://huggingface.co/blog/black-forest-labs/flux-2-klein-lora
- SDXL Base: https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0
- Wan 2.2 TI2V 5B: https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B
- SAM 2: https://github.com/facebookresearch/sam2
- DWPose: https://huggingface.co/fashn-ai/DWPose
- Practical-RIFE: https://github.com/hzwer/Practical-RIFE
