#!/usr/bin/env python3
"""Kaggle pull worker for the CraftOS FLUX.2 Klein raster illustration adapter.

Requires a model snapshot already downloaded by the gated bootstrap notebook.
Secrets are read from environment/Kaggle Secrets and never printed.
"""
from __future__ import annotations

import argparse
import base64
import io
import os
import threading
import time
import uuid
from pathlib import Path

import requests
import torch
from diffusers import Flux2KleinPipeline


class CraftOSWorker:
    def __init__(self, api_base: str, token: str, worker_id: str, model_path: Path):
        if len(token) < 32:
            raise ValueError("CRAFTOS_GPU_WORKER_TOKEN must be at least 32 characters")
        if not torch.cuda.is_available():
            raise RuntimeError("A Kaggle GPU accelerator is required for FLUX inference")
        if not model_path.is_dir():
            raise FileNotFoundError(f"Approved FLUX model snapshot not found: {model_path}")
        self.base = api_base.rstrip("/") + "/api/worker/v1/jobs"
        self.worker_id = worker_id
        self.session = requests.Session()
        self.session.headers.update({"Authorization": f"Bearer {token}", "Content-Type": "application/json"})
        self.pipe = Flux2KleinPipeline.from_pretrained(str(model_path), torch_dtype=torch.float16, local_files_only=True)
        self.pipe.enable_model_cpu_offload()
        self.pipe.set_progress_bar_config(disable=True)

    def _post(self, path: str, body: dict, timeout: int = 60):
        response = self.session.post(self.base + path, json=body, timeout=timeout)
        response.raise_for_status()
        return response.json()

    def claim(self):
        return self._post("/claim", {"workerId": self.worker_id, "leaseSeconds": 300}).get("job")

    def infer_illustration(self, job: dict) -> dict:
        payload = job.get("payload") or {}
        if payload.get("taskType") != "illustration":
            raise ValueError("This Kaggle adapter currently supports only the illustration task")
        prompt = str(payload.get("prompt") or "").strip()
        if len(prompt) < 10 or len(prompt) > 4000:
            raise ValueError("The illustration prompt is invalid")
        settings = payload.get("sceneSettings") or {}
        width = max(512, min(1024, int(settings.get("width") or 1024)))
        height = max(512, min(1024, int(settings.get("height") or 1024)))
        width = (width // 16) * 16
        height = (height // 16) * 16
        seed = int(payload.get("seed") or int(job["id"].replace("-", "")[:8], 16))
        generator = torch.Generator(device="cuda").manual_seed(seed)
        image = self.pipe(
            prompt=prompt,
            height=height,
            width=width,
            guidance_scale=1.0,
            num_inference_steps=4,
            generator=generator,
        ).images[0]
        output = io.BytesIO()
        image.save(output, format="PNG", optimize=True)
        png = output.getvalue()
        if len(png) > 8 * 1024 * 1024:
            raise ValueError("Generated PNG exceeds the worker response limit")
        layer_id, cel_id = str(uuid.uuid4()), str(uuid.uuid4())
        frame = int((payload.get("selection") or {}).get("frame") or 0)
        scene = payload.get("scene") or {}
        duration = int(scene.get("durationFrames") or 1)
        frame = max(0, min(frame, duration - 1))
        return {
            "schemaVersion": 1,
            "id": str(uuid.uuid4()),
            "baseRevision": int(payload["baseRevision"]),
            "representation": "native-raster",
            "operation": "Generate illustration with FLUX.2 Klein 4B",
            "addLayers": [{
                "id": layer_id,
                "name": "AI Illustration (FLUX.2 Klein)",
                "visible": True,
                "locked": False,
                "opacity": 1,
                "blendMode": "normal",
                "type": "raster",
                "parentId": None,
                "cels": [],
                "exposures": [],
            }],
            "addCels": [{
                "layerId": layer_id,
                "cel": {
                    "id": cel_id,
                    "layerId": layer_id,
                    "strokes": [],
                    "meshes": [],
                    "rasterDataUrl": "data:image/png;base64," + base64.b64encode(png).decode("ascii"),
                },
                "exposure": {
                    "id": str(uuid.uuid4()),
                    "frame": frame,
                    "sourceCelId": cel_id,
                    "hold": 1,
                },
            }],
        }

    def process_one(self) -> bool:
        job = self.claim()
        if not job:
            return False
        job_id = job["id"]
        stop = threading.Event()
        lease_lost = threading.Event()

        def heartbeat():
            while not stop.wait(60):
                try:
                    self._post(f"/{job_id}/heartbeat", {
                        "workerId": self.worker_id,
                        "leaseSeconds": 300,
                        "progress": 10,
                    }, timeout=20)
                except Exception:
                    lease_lost.set()
                    return

        thread = threading.Thread(target=heartbeat, daemon=True)
        thread.start()
        try:
            patch = self.infer_illustration(job)
            if lease_lost.is_set():
                raise RuntimeError("Worker lease was lost during inference")
            self._post(f"/{job_id}/complete", {"workerId": self.worker_id, "projectPatch": patch}, timeout=90)
            print(f"Completed CraftOS job {job_id}")
        except Exception as exc:
            if not lease_lost.is_set():
                try:
                    self._post(f"/{job_id}/fail", {"workerId": self.worker_id, "error": str(exc)[:500]}, timeout=30)
                except Exception:
                    pass
            print(f"CraftOS job {job_id} failed: {type(exc).__name__}")
        finally:
            stop.set()
            thread.join(timeout=2)
        return True


def kaggle_secret(name: str):
    try:
        from kaggle_secrets import UserSecretsClient
        return UserSecretsClient().get_secret(name)
    except Exception:
        return None


def main():
    for secret_name in ("CRAFTOS_API_BASE_URL", "CRAFTOS_GPU_WORKER_TOKEN", "CRAFTOS_WORKER_ID", "CRAFTOS_FLUX_MODEL_PATH"):
        if not os.environ.get(secret_name):
            secret_value = kaggle_secret(secret_name)
            if secret_value:
                os.environ[secret_name] = secret_value
    missing = [key for key in ("CRAFTOS_API_BASE_URL", "CRAFTOS_GPU_WORKER_TOKEN") if not os.environ.get(key)]
    if missing:
        raise RuntimeError("Missing Kaggle Secrets: " + ", ".join(missing))
    parser = argparse.ArgumentParser()
    parser.add_argument("--once", action="store_true", help="Claim at most one job")
    parser.add_argument("--poll-seconds", type=int, default=20)
    args = parser.parse_args()
    worker = CraftOSWorker(
        os.environ["CRAFTOS_API_BASE_URL"],
        os.environ["CRAFTOS_GPU_WORKER_TOKEN"],
        os.environ.get("CRAFTOS_WORKER_ID", "kaggle-free-1"),
        Path(os.environ.get("CRAFTOS_FLUX_MODEL_PATH", "/kaggle/working/craftos-ai/models/image_flux2-klein-4b")),
    )
    while True:
        worked = worker.process_one()
        if args.once:
            break
        if not worked:
            time.sleep(max(5, min(120, args.poll_seconds)))


if __name__ == "__main__":
    main()
