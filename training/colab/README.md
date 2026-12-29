# CraftOS Colab training preparation

This folder prepares a reproducible Colab run and Drive archive. It does not silently start training. The exact training command is model-specific and must be pinned only after model/revision/licence/GPU preflight.

## First run

1. Copy `craftos_training_preflight.ipynb` into Google Colab.
2. Run the Drive mount and preflight cells.
3. Put approved assets under `MyDrive/CraftOS-AI/01-datasets/raw/<dataset-id>/`.
4. Copy `training/dataset-manifest.template.json`, replace every placeholder, and save the manifest under `MyDrive/CraftOS-AI/03-manifests/`.
5. Verify each record's source evidence, allowed use, consent, split and SHA-256. The existing Node validator is available in the CraftOS repository at `training/validate-manifest.mjs`; run it from a cloned repository.
6. Record GPU, VRAM, CUDA/PyTorch, disk, model ID/revision, licence, training implementation commit and budget.
7. Only then select a compatible model-specific recipe. The first candidate is FLUX.2 Klein 4B Base; SDXL Base is a comparison baseline, not an interchangeable recipe.
8. Configure periodic checkpoint saves to Drive, then run a short smoke test. Test reload from Drive before a longer run.

## Drive root

`MyDrive/CraftOS-AI/` contains governance, immutable raw assets, processed data, manifests, base-model retrieval metadata, run logs, checkpoints, adapters, evaluations and integration packages. See `docs/CRAFTOS_AI_TRAINING_MASTER_PLAN.md`.

## Important

- Do not use Jude OC or any other creator's YouTube frames/audio for training without explicit permission.
- Do not put model weights, private datasets, credentials or consent evidence in Git.
- Do not store a Hugging Face token in a notebook cell or source control. Use Colab Secrets or an interactive login.
- The notebook creates folders and writes preflight metadata only. It does not claim a model has trained.
- Checkpoint retention must include optimizer/scheduler state if the training framework supports resume; a final adapter alone is not a resumable run.
