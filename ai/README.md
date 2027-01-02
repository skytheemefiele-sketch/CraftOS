# CraftOS AI model registry and Kaggle worker

This is the canonical runtime acquisition catalogue for the first free-first AI worker. It is deliberately separate from `training/model-registry.json`, which remains a training/research candidate registry.

## Safety and licence gate

Every entry starts with `approvedForDownload: false`. Before changing that field, verify the exact repository, revision, checkpoint, model-card licence, checkpoint licence, dependency licences, commercial terms, gated access, and voice/data/likeness rights where relevant. A source repository licence is not sufficient evidence for model-weight or dataset rights.

Do not commit model weights, credentials, Hugging Face tokens, Kaggle secrets, B2 secrets, datasets, or private consent records.

## Kaggle bootstrap

Notebook: [`training/kaggle/craftos_gpu_bootstrap.ipynb`](../training/kaggle/craftos_gpu_bootstrap.ipynb)

The notebook:
1. inspects the Kaggle runtime and GPU/VRAM;
2. loads this registry;
3. installs a minimal, pinned bootstrap environment;
4. refuses downloads unless the model has a pinned revision and explicit approval;
5. downloads to Kaggle's temporary working disk with Hugging Face snapshot caching;
6. writes a file manifest with SHA-256 hashes;
7. exports logs and a manifest to Kaggle output;
8. optionally uploads artifacts to a user-configured B2-compatible S3 bucket using Kaggle Secrets.

It does **not** turn Kaggle into an always-on worker. Kaggle sessions are temporary. Production job dispatch still needs a separately hosted, authenticated worker endpoint or a user-started batch session.

## Storage layout

- Kaggle temporary workspace: `/kaggle/working/craftos-ai`
- Kaggle session output: `/kaggle/working/craftos-ai/artifacts`
- Persistent archive: B2-compatible S3 bucket (not configured until credentials and bucket are supplied)
- Worker cache: `/var/lib/craftos/models` on a persistent worker disk
- GPU VRAM: active model only
- Neon: metadata, manifests, job state and billing ledger only; never weights

## Current truth

No new model weights were downloaded by adding this registry/notebook. The exact revisions and checkpoint licences remain unapproved until reviewed. Model adapters and real GPU inference remain separate acceptance tasks.
