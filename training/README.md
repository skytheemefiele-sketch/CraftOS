# CraftOS AI training data and evaluation

This directory contains the governance and validation foundation for future CraftOS model training. It intentionally contains **no user artwork or scraped training images**.

## Data admission rules

Every record must include:
- stable record ID and SHA-256 content hash;
- source URI and explicit licence;
- allowed uses (evaluation and/or fine-tuning);
- train/validation/test split;
- safe relative asset paths;
- source provenance.

Additional rules:
- User artwork is excluded unless the creator explicitly opts in and a consent ID is recorded.
- Revoked or deleted records are rejected.
- Personal data is rejected.
- Licensed work requires attribution and licence terms.
- Public-domain work must explicitly declare Public Domain or CC0.
- Synthetic work must record the generator/model provenance.
- Duplicate content cannot appear across different data splits.

## Validate a manifest

```bash
node training/validate-manifest.mjs path/to/dataset-manifest.json
```

A manifest is not evidence that the referenced assets are present or that a licence has been legally reviewed. Before training, a data steward must verify asset hashes, source documents, licence scope, consent evidence, attribution and deletion/withdrawal procedures.

## Model evaluation and promotion gate

After a model candidate has been evaluated, create a report with its model/base-model IDs, dataset manifest SHA-256, code revision, sample count and metrics: identity retention, style consistency, temporal stability, keyframe preservation, editable import rate, artist acceptance rate, p95 latency and cost per task. Store thresholds separately and set them from measured baselines and product review; the tool intentionally does not invent default thresholds.

```bash
node training/evaluation-gate.mjs path/to/evaluation-report.json path/to/approved-thresholds.json
```

A candidate is blocked if any required provenance field is missing or any quality/latency/cost threshold is missed.

## Training and model promotion

1. Build a small, expert-reviewed evaluation set first.
2. Establish baseline scores for identity retention, line quality, pose/action readability, temporal stability, native import success, artist acceptance, latency and cost.
3. Keep training and evaluation splits separate; never tune on the final test split.
4. Fine-tune only when an evaluation gap cannot be solved by prompting, adapters or deterministic project conversion.
5. Store model version, base model, dataset manifest hash, code revision, training configuration and evaluation report for every candidate.
6. Promote gradually with a rollback path and explicit per-task quality thresholds.

No model is trained by this repository change. A compatible provider, licensed dataset, compute budget and evaluation review are required before training can begin.


## Master model orchestration notebook

Use [craftos_master_ai_model_orchestrator.ipynb](colab/craftos_master_ai_model_orchestrator.ipynb) as the primary entry point. It inventories candidates, audits current model-card metadata, requires explicit model-licence approval before downloads, validates dataset provenance/consent/SHA-256 and train/validation/test splits, routes jobs by hardware, supports an optional small SDXL diagnostic, and packages Drive artifacts. Expensive operations default off. It does not claim that models have been trained or a production provider deployed.

The earlier [craftos_t4_dataset_and_sdxl_lora.ipynb](colab/craftos_t4_dataset_and_sdxl_lora.ipynb) is a legacy experiment and is blocked by default until CartoonSet rights are reviewed. The previous run exited with code -9 and produced no checkpoint; that does not establish the root cause.


The master notebook also requires the operator to set `DATASET_RIGHTS_APPROVED=True` after a human rights review. This is a separate gate from structural manifest validation and model licence approval. Do not enable it for datasets with unclear, NC, ND, revoked, or otherwise unapproved assets.


## Runtime model installation (separate from training)

The first free-first runtime catalogue is maintained in [`ai/model-registry.json`](../ai/model-registry.json). It is not a training dataset/model candidate approval list. Use [`training/kaggle/craftos_gpu_bootstrap.ipynb`](kaggle/craftos_gpu_bootstrap.ipynb) for Kaggle GPU preflight and gated acquisition. No runtime model is auto-approved by default; exact checkpoint revision and licence review are required before download. Kaggle working storage is temporary, so archive artifacts to configured B2-compatible storage before the session ends.
