# CraftOS AI Training Master Plan

**Status:** implementation plan; no model training is claimed complete.  
**Owner:** CraftOS project  
**Version:** 1.0  
**Scope:** all AI-assisted creative, animation, audio, reasoning and production features.

## 1. Principles

1. AI is optional. Manual drawing, editing, timeline, audio and export remain usable without a model, credits or network.
2. Prefer pretrained models, adapters and deterministic algorithms. Train a new foundation model only when a measured gap justifies the cost.
3. No training asset is admitted without traceable provenance, explicit permitted uses, licence/consent evidence and a stable content hash.
4. Publicly viewable does not mean training-authorized. YouTube frames, including Jude OC, are reference-only unless the creator grants explicit training rights or a suitable licence applies.
5. African visual coverage is a set of diverse contemporary, regional, historical, individual and cross-cultural visual practices—not one monolithic style. Use artist/region/style labels only when supported by provenance and curator review.
6. Preserve source art. AI outputs enter CraftOS through validated, non-destructive project patches and preview/apply/undo.
7. Never describe raster output as native vector. Phase-one editable outputs may be separate transparent raster cels/layers; vector conversion is a separate best-effort feature.
8. A six-hour session is a bounded first adapter experiment, not a promise to train the whole system.

## 2. Model portfolio and capability map

The model registry in `training/model-registry.json` is the machine-readable source of candidate status. Candidate names are not procurement or deployment approvals. Before adoption, pin the exact repository, revision, weight files, licence, dependencies and commercial-use interpretation.

| Capability | Initial approach | Custom training trigger |
|---|---|---|
| Image generation, concept art, character sheets | One approved text/image foundation model; LoRA adapters | Measured style/character gap after prompt and reference conditioning |
| Style consistency | Separate adapters by coherent style family and rights-cleared dataset | Held-out style benchmark fails |
| OC identity | Per-character adapter or reference conditioning | User owns/has permission for all training references |
| Inpainting/component edits | Pretrained image-edit model + masks | Persistent region-edit failures |
| Sketch/line cleanup | Deterministic filters + pretrained image-to-image model | Paired rough/clean data demonstrates benefit |
| Colouring/colour propagation | Palette tools + pretrained colour propagation | Temporal colour flicker/region errors exceed threshold |
| Segmentation/layer extraction | Pretrained image/video segmentation + artist correction | Cartoon occlusion/line-art benchmark fails |
| Pose/motion estimation | Pretrained pose estimator + motion tracking | Cartoon anatomy/action benchmark fails |
| In-betweening | Existing frame interpolation and animation-specific keyframe methods | Hand-drawn line correspondence benchmark fails |
| Video/scene generation | Optional pretrained video model; never sole editable animation representation | Provider benchmark, rights, cost and temporal tests pass |
| Depth/parallax | Pretrained depth estimator + masks + compositor | Cartoon depth benchmark fails |
| Upscaling/restoration | Pretrained super-resolution | Line-art benchmark fails |
| Storyboard/shot planning | Existing LLM + structured shot schema | Domain-specific planning errors justify fine-tuning |
| Scene/character understanding | Vision-language model + project metadata | Held-out continuity benchmark fails |
| Asset search | Existing image/text embedding model + vector index | Domain retrieval benchmark fails |
| OCR | Existing OCR model | Bubble/text benchmark fails |
| Lip-sync/visemes | Existing audio-to-viseme/lip-sync model + editable mouth cels | Cartoon-mouth benchmark fails |
| Speech recognition | Existing ASR, evaluate per language | Language-specific WER/CER fails on consented speech |
| Text-to-speech/voice | Existing TTS; voice cloning only with speaker consent | Licensed target-language speech set and measurable need |
| Audio/SFX classification | Pretrained audio model + deterministic timeline tools | Licensed labelled audio benchmark fails |
| Creative reasoning | Existing instruction LLM | Task-specific fine-tune only after eval |
| Continuity/QA | Vision model + deterministic project rules | Specialist classifier only where rules/models fail |
| Workflow orchestration | Application logic, queues, typed contracts | Do not train a neural model for orchestration |

### Candidate image model

Evaluate **FLUX.2 [klein] 4B Base** first for a rights-cleared image adapter experiment. The undistilled Base is the fine-tuning variant; the distilled 4B model is aimed at fast inference. Black Forest Labs documents Apache 2.0 for the 4B family and non-commercial licensing for 9B. Pin the exact 4B Base model revision and verify its model card before each run. A separate SDXL Base 1.0 baseline may be retained because Diffusers documents an SDXL LoRA path. Do not assume that a recipe for SDXL transfers to FLUX.

Sources:
- https://docs.bfl.ai/flux_2/flux2_overview
- https://docs.eu.bfl.ai/flux_2/flux2_klein_training
- https://github.com/black-forest-labs/flux2
- https://huggingface.co/docs/diffusers/training/lora

### Candidate specialist components

- Segmentation: Meta SAM 2 as a pretrained candidate; audit code and checkpoint terms independently.
- ASR: SunflowerASR as an African-language evaluation candidate; measure per language, dialect and recording condition before adoption.
- Lip-sync: MuseTalk as an integration candidate; its code licence does not automatically license its weights, training data, faces or voices.
- Frame interpolation: compare RIFE/FILM and animation-specific alternatives on held-out hand-drawn sequences.
- Video: evaluate LTX family and other current models only after confirming exact checkpoint terms, training support, hardware and editable-output conversion.

## 3. Dataset programme

Maintain separate, versioned datasets. Do not indiscriminately mix unrelated sources or styles.

### Visual collections
1. General illustration and composition.
2. Western animation and cartoon design.
3. Anime/manga.
4. African character design and African-created animation, with careful region/artist/style provenance.
5. Comics/graphic novels.
6. Painterly and editorial illustration.
7. Fantasy, science fiction, creatures and props.
8. Character identity: turnarounds, expressions, costumes, accessories and pose sets.
9. Animation sequences: keyframes, in-betweens, timing, arcs, contact/impact, anticipation and follow-through.
10. Production pairs: rough-to-clean, line-to-colour, masks, flats, shadows and FX.
11. Backgrounds/environments, perspective and parallax layers.
12. Held-out evaluation data.

### Audio collections
- Speech audio, transcripts, language/dialect, speaker consent and recording conditions.
- Voice samples only where speaker-specific use is authorized.
- Audio-to-viseme aligned examples.
- Licensed sound effects and audio event labels.
- Keep music generation/training separate with its own rights review.

### Source priority
1. Original commissioned work with explicit model-training rights in the contract.
2. User-created work with separate explicit opt-in and revocation support.
3. Creator-contributed work with a signed/recorded training licence.
4. Public-domain/CC0 assets after item-level verification.
5. Other permissively licensed collections only after licence scope, attribution, share-alike, commercial and derivative obligations are reviewed.

Do not ingest scraped social/video frames, stock assets or public datasets as a blanket permission. Record exact source URL, author, licence version, evidence URI, allowed commercial status, attribution, date checked and any restrictions.

### Metadata
Every record needs: stable ID, SHA-256, relative asset path(s), source type, source URL, creator, licence identifier/version, evidence URI, allowed uses, commercial flag, consent status/ID where relevant, revocation/deletion state, privacy/safety review, style/subject/task tags, caption/annotation, split and dataset version.

Keep near-duplicate images and frames from the same animation sequence in one split. Split by source/creator/character/sequence where necessary to prevent leakage. Build an expert-reviewed test set before training.

### Jude OC
Use the Jude OC YouTube channel to understand the requested reference direction only. Do not download frames/audio into training or evaluation datasets without explicit permission. Contact the creator with a clear request covering: model training, commercial use, derivative adapters, redistribution, attribution, retention, withdrawal, and whether only selected episodes/assets are covered. If no permission is obtained, exclude it from training.

## 4. Training workstreams

### Workstream A — Image foundation adapter
- Select one base after licence, training-script and GPU preflight.
- First experiment: one coherent dataset, one LoRA, fixed prompt/seed benchmark.
- Compare base vs adapter at multiple adapter strengths.
- Archive adapter, config, exact base revision, dataset hash, training code revision and eval report.
- Do not combine Western, anime and all African references in a single first experiment.

### Workstream B — Style adapters
Train separate adapters only for coherent, consent-cleared style collections. Evaluate style fidelity on unseen subjects and prompt diversity, not just memorized training compositions. Keep adapters composable only after compatibility tests.

### Workstream C — Character adapters
One adapter per authorized character where useful. Include front/side/back, facial expressions, outfit variants and varied poses. Avoid training on one-shot screenshots. Use character IDs and split all frames of a sequence together. Provide a delete/withdraw workflow.

### Workstream D — Animation
Start with pretrained pose, segmentation and interpolation tools. Create a curated benchmark of hand-drawn keyframe pairs and short sequences. Track line identity, silhouette, anatomy, motion readability, temporal stability and keyframe preservation. Only train an animation-specific adapter after benchmark failure is demonstrated.

### Workstream E — Production assistance
Create paired datasets for cleanup, colour propagation, masks, shadows and layer separation. Require human-corrected annotations and explicit quality labels. Do not assume diffusion outputs inherently contain semantic editable layers; segmentation and artist review are required.

### Workstream F — Speech/audio
Evaluate ASR separately for each target language and dialect. Include Nigerian Pidgin, Yoruba, Hausa and Igbo in the evaluation plan, but do not claim model support until tested. TTS voice cloning requires speaker consent. Measure WER/CER, speaker similarity only with consent, intelligibility and language naturalness. Lip-sync uses consented faces/voices and editable viseme/cel outputs.

### Workstream G — Reasoning and QA
Use existing LLM/VLM models with typed project schemas and deterministic checks. Fine-tune only on licensed, high-quality instruction/evaluation examples after error analysis. Project integrity checks should remain deterministic wherever possible.

## 5. Six-hour first experiment

The six-hour target applies to one small adapter experiment only, after data and environment are ready.

- 0:00–1:00: verify permissions, dataset hashes, dedupe, captions and split leakage.
- 1:00–1:30: inspect GPU name/VRAM, disk, CUDA/PyTorch, model revision, licence and exact training implementation.
- 1:30–4:30: train one adapter using a pinned, compatible recipe; checkpoint periodically.
- 4:30–5:30: run fixed-seed validation prompts on base and adapter; compare strengths and inspect failure cases.
- 5:30–6:00: reload archived adapter, verify checksum, produce model card and archive run.

Stop rather than improvise if the GPU/VRAM or official training implementation is incompatible. Do not promise a fixed number of steps or quality outcome before a pilot.

## 6. Evaluation and promotion

Create baseline and held-out tests for:
- identity retention across poses, expressions, outfits and shots;
- style fidelity and generalization to unseen subjects;
- anatomy, silhouette, line quality and composition;
- temporal stability, flicker and frame correspondence;
- keyframe preservation and artist editability;
- segmentation/layer correctness and occlusion;
- ASR WER/CER by language, TTS intelligibility and consent;
- p50/p95 latency, GPU memory, failure rate and cost per task;
- artist acceptance and rollback rate.

Thresholds must be set from measured baselines and product review, not invented in advance. A model cannot be promoted without provenance, licence review, held-out evaluation, reload test and rollback package.

## 7. Drive archive and retrieval

Proposed root: `MyDrive/CraftOS-AI/`

- `00-governance/` licences, consent, model cards, approvals
- `01-datasets/raw/` immutable approved source assets
- `02-datasets/processed/` crops, captions, annotations, splits
- `03-manifests/` versioned JSON manifests and SHA-256 files
- `04-base-models/README.md` exact model IDs/revisions/licence and retrieval instructions; store base weights only when terms permit
- `05-runs/<run-id>/` config, logs, environment, code revision, metrics
- `06-checkpoints/<run-id>/` resumable checkpoints and optimizer/scheduler state
- `07-adapters/<model>/<version>/` final adapter weights and checksums
- `08-evaluations/<run-id>/` prompts, seeds, grids, metrics and human review
- `09-integration/` model registry exports, API contract and runtime tests
- `10-archives/` signed release manifests and rollback bundles

Every run must save checkpoints to Drive at a configured interval, save final weights, write a SHA-256 checksum, and verify a reload from the archive. Do not commit model weights, private datasets, access tokens or consent documents to Git. Base weights may be too large or restricted from redistribution; in that case archive exact revision, licence, download command and checksum metadata instead.

## 8. CraftOS integration contract

Each model package must declare:
- model ID/version, task capabilities, base model/revision and licence;
- artifact URI/checksum, hardware requirements and inference dependencies;
- dataset manifest hash, training code revision and evaluation report;
- supported input/output schemas, max dimensions/frames and limitations;
- privacy/retention and consent requirements;
- cost/latency profile and fallback provider.

The gateway routes tasks, manages jobs/credits/retries and validates provider responses. It must never apply model output directly. Convert approved output into versioned CraftOS project patches, validate revision/layer/frame IDs and locked layers, preview, then let the artist apply/undo. Preserve original project assets.

## 9. Immediate gates

Before first training:
- [ ] approved dataset with item-level training rights
- [ ] manifest passes existing validator and all hashes match
- [ ] exact model revision and full dependency licence review
- [ ] pinned training code/commit and known-compatible recipe
- [ ] actual GPU/VRAM and storage confirmed
- [ ] Drive mounted and checkpoint/reload smoke test passed
- [ ] fixed evaluation prompts/seeds and held-out split ready
- [ ] spend limit and stop conditions recorded

**Current status:** architecture and governance plan documented; no dataset has been assembled or approved, no Google Drive write has been performed, no GPU has been allocated, and no model has been trained or promoted.
