#!/usr/bin/env python3
"""Static syntax and safety checks for CraftOS Colab notebooks."""
import ast
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# Validate the runtime acquisition registry independently from training candidates.
registry_path = ROOT / "ai/model-registry.json"
registry = json.loads(registry_path.read_text(encoding="utf-8"))
if registry.get("schemaVersion") != 2 or not isinstance(registry.get("models"), list):
    raise SystemExit("ai/model-registry.json: invalid schema")
model_ids = [m.get("id") for m in registry["models"]]
if not model_ids or len(model_ids) != len(set(model_ids)):
    raise SystemExit("ai/model-registry.json: model IDs must be present and unique")
for model in registry["models"]:
    for key in ("repository", "sourceUrl", "sourceType", "downloadMethod", "license", "approvedForDownload", "downloadStatus", "integrationStatus"):
        if key not in model:
            raise SystemExit(f"ai/model-registry.json: {model.get('id')} missing {key}")
    if model.get("approvedForDownload"):
        revision = model.get("revision") or ""
        if len(revision) != 40 or any(c not in "0123456789abcdef" for c in revision.lower()):
            raise SystemExit(f"ai/model-registry.json: approved model {model['id']} needs a full immutable commit SHA")
        if model.get("downloadMethod") != "huggingface-snapshot" or model.get("sourceType") != "huggingface":
            raise SystemExit(f"ai/model-registry.json: approved source method is not supported for {model['id']}")
    for key in ("checkpoint", "sizeBytes", "diskRequirementBytes", "ramMinimumGiB", "vramMinimumGiB", "dependencies", "quantization", "inputFormats", "outputFormats", "checksums", "acceptanceStatus", "installationStatus", "commercialUseStatus", "checkpointLicenseStatus"):
        if key not in model:
            raise SystemExit(f"ai/model-registry.json: {model.get('id')} missing structured metadata {key}")
    if not isinstance(model["checkpoint"], dict) or not isinstance(model["checkpoint"].get("files"), list):
        raise SystemExit(f"ai/model-registry.json: {model['id']} checkpoint.files must be an array")
    if not isinstance(model["dependencies"], list) or not isinstance(model["inputFormats"], list) or not isinstance(model["outputFormats"], list):
        raise SystemExit(f"ai/model-registry.json: {model['id']} dependency/input/output metadata must be arrays")
    for checksum in model["checksums"]:
        digest = checksum.get("value", "")
        if checksum.get("algorithm") != "sha256" or len(digest) != 64 or any(c not in "0123456789abcdef" for c in digest.lower()):
            raise SystemExit(f"ai/model-registry.json: {model['id']} has an invalid SHA-256 entry")
print(f"PASS ai/model-registry.json: {len(model_ids)} unique model entries; download gates valid")
WORKER_CLIENT = ROOT / "training/kaggle/craftos_worker_client.py"
try:
    ast.parse(WORKER_CLIENT.read_text(encoding="utf-8"), filename=str(WORKER_CLIENT))
except SyntaxError as exc:
    raise SystemExit(f"{WORKER_CLIENT.name}: Python syntax error: {exc}") from exc
print("PASS craftos_worker_client.py: Python syntax parsed")

NOTEBOOKS = [
    ROOT / "training/colab/craftos_master_ai_model_orchestrator.ipynb",
    ROOT / "training/colab/craftos_t4_dataset_and_sdxl_lora.ipynb",
    ROOT / "training/kaggle/craftos_gpu_bootstrap.ipynb",
]
required = {
    "craftos_master_ai_model_orchestrator.ipynb": [
        "MODEL_DOWNLOADS=[]",
        "RUN_SDXL_SMOKE_TRAINING=False",
        "LICENSE_APPROVED",
        "validation/test images are excluded",
        "--resume_from_checkpoint",
        "drive.mount('/content/drive')",
        "snapshot_download",
        "MIN_FREE_DISK_GIB=2.0",
        "Insufficient Drive space",
        "refusing download",
        "RUN_SDXL_FULL_TRAINING = False",
        "SDXL_FULL_TRAIN_STEPS = 600",
        "CRAFTOS_FULL_TRAINING_CONFIG",
        "package_sdxl_for_craftos",
        "craftos_provider_integration.json",
        "candidate_not_production",
        "DATASET_MANIFEST_TEMPLATE = {",
        "dataset_manifest_template.json",
        "REPLACE_WITH_64_CHARACTER_SHA256",
        "CRAFTOS_DRIVE_CONNECTION_CHECK",
        "connected_and_writable",
        "Google Drive is not mounted",
        "APPROVED_MANIFEST = validate_dataset",
        "APPROVED_MANIFEST=None",
        "DATASET_RIGHTS_APPROVED=False",
        "Human dataset-rights approval is required before training.",
        "commercialTrainingApproved is required for every training asset",
        "NC/ND or non-commercial/no-derivatives licence is excluded from commercial training",
        "licence/permission evidenceUri is required",
    ],
    "craftos_t4_dataset_and_sdxl_lora.ipynb": [
        "CARTOONSET_RIGHTS_APPROVED = False",
        "CARTOONSET_RIGHTS_APPROVED",
        "--max_train_steps",
    ],
    "craftos_gpu_bootstrap.ipynb": [
        "approvedForDownload",
        "pinned revision required",
        "huggingface-snapshot",
        "sha256",
        "B2_ENDPOINT",
        "No models selected",
        "CRAFTOS_API_BASE_URL",
        "CRAFTOS_GPU_WORKER_TOKEN",
        "worker not started",
        "craftos_worker_client.py",
        "subprocess.Popen",
        "start_new_session=True",
    ],
}

for path in NOTEBOOKS:
    data = json.loads(path.read_text(encoding="utf-8"))
    if data.get("nbformat") != 4 or not isinstance(data.get("cells"), list):
        raise SystemExit(f"{path.name}: invalid notebook structure")
    all_source = []
    for index, cell in enumerate(data["cells"]):
        if cell.get("cell_type") != "code":
            continue
        source = cell.get("source", "")
        source = "".join(source) if isinstance(source, list) else source
        try:
            ast.parse(source, filename=f"{path.name}:cell-{index}")
        except SyntaxError as exc:
            raise SystemExit(f"{path.name}:cell-{index}: Python syntax error: {exc}") from exc
        all_source.append(source)
    joined = "\n".join(all_source)
    missing = [marker for marker in required[path.name] if marker not in joined]
    if missing:
        raise SystemExit(f"{path.name}: missing required safeguards: {missing}")
    print(f"PASS {path.name}: {len(all_source)} Python cells parsed; safeguards present")
