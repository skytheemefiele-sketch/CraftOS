# Kaggle worker client

This branch includes a first runnable adapter for the existing CraftOS illustration job type.

## What it supports now

- `illustration` jobs using the official FLUX.2 Klein 4B Diffusers pipeline.
- Creates a native-raster Craft Motion layer/cel patch using the existing `craft-motion-project-patch-v1` contract.
- Claims jobs from CraftOS using the authenticated pull-worker API.
- Extends a 5-minute lease with heartbeats while inference runs.
- Reports validated output, or fails the job so its held credits are refunded.

It does not yet support FLUX reference editing/inpainting, Wan video, SAM tracking, DWPose, Whisper, Qwen3-TTS, VTracer or RVC. Unsupported task types fail explicitly rather than returning fake success.

## Prerequisites

1. Merge the pull-worker PR and apply migration `013_kaggle_worker_leases.sql`.
2. Configure Render environment: `AI_PROVIDER_MODE=kaggle-batch` and `CRAFTOS_GPU_WORKER_TOKEN` (a random secret of at least 32 characters).
3. Configure Kaggle Secrets with the same `CRAFTOS_GPU_WORKER_TOKEN` and `CRAFTOS_API_BASE_URL` (for example `https://craftos-mrdk-mrdk.onrender.com`).
4. Download the FLUX.2 Klein 4B snapshot through the gated bootstrap notebook after the registry entry has been reviewed and approved. The model must be present at `/kaggle/working/craftos-ai/models/image_flux2-klein-4b`.
5. Install compatible runtime dependencies in the Kaggle session without replacing its preinstalled CUDA PyTorch:

```bash
python -m pip install --upgrade "diffusers>=0.36" transformers accelerate pillow requests
```

## Start one job

Set the Kaggle secrets in the environment (do not print them), then run:

```bash
python training/kaggle/craftos_worker_client.py --once
```

For a live batch session, omit `--once` to poll until the session ends. Kaggle is temporary: stop the worker when the session is no longer needed. A lease is released/retried if the session disappears.

## Hardware notes

FLUX.2 Klein 4B is listed by its official model card at approximately 13 GiB VRAM. The script uses FP16 and Diffusers CPU offload to reduce peak VRAM, but this is not a guarantee that every free Kaggle GPU can run it. If the pipeline cannot load, the job is failed and credits refunded. The worker never silently switches to a paid provider.

No actual Kaggle inference has yet been run. Treat this adapter as implemented but awaiting hardware acceptance.
