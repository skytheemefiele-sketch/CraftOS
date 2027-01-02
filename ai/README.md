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

It does **not** turn Kaggle into an always-on worker. Kaggle sessions are temporary. The API now includes an authenticated pull-worker protocol (`/api/worker/v1/jobs/claim`, `/:id/heartbeat`, `/:id/complete`, `/:id/fail`) with expiring leases, bounded retries and existing credit settlement/refund hooks. Set `AI_PROVIDER_MODE=kaggle-batch` and a random 32+ byte `CRAFTOS_GPU_WORKER_TOKEN` in Render; configure the same token as a Kaggle Secret. The worker protocol is not an inference adapter: a model runtime and end-to-end job execution still need to be completed and tested before production use.

## Storage layout

- Kaggle temporary workspace: `/kaggle/working/craftos-ai`
- Kaggle session output: `/kaggle/working/craftos-ai/artifacts`
- Persistent archive: B2-compatible S3 bucket (not configured until credentials and bucket are supplied)
- Worker cache: `/var/lib/craftos/models` on a persistent worker disk
- GPU VRAM: active model only
- Neon: metadata, manifests, job state and billing ledger only; never weights

## Current truth

No new model weights were downloaded by adding this registry/notebook. The exact revisions and checkpoint licences remain unapproved until reviewed. Model adapters and real GPU inference remain separate acceptance tasks.
\n## Pull-worker protocol (implementation branch)\n\n- Backend mode: `AI_PROVIDER_MODE=kaggle-batch`.\n- Secret: `CRAFTOS_GPU_WORKER_TOKEN` (32+ random bytes; same value in Render and Kaggle Secrets; never commit it).\n- Migration: `db/migrations/013_kaggle_worker_leases.sql`.\n- Routes: `POST /api/worker/v1/jobs/claim`, `POST /api/worker/v1/jobs/:id/heartbeat`, `POST /api/worker/v1/jobs/:id/complete`, and `POST /api/worker/v1/jobs/:id/fail`.\n- Claims use `FOR UPDATE SKIP LOCKED`; leases expire; expired jobs are re-queued up to three attempts and then failed/refunded. Successful completion validates the existing editable Craft Motion project-patch contract before settling held credits.\n- This branch does not yet contain a model inference runtime, and should not be configured in production until CI and real Kaggle inference pass.\n
## Structured model metadata

Each registry entry records a selected checkpoint/files, immutable source revision where verified, approximate snapshot size, disk/RAM/VRAM fields (unknown values remain null), runtime dependencies, quantization candidates versus verified modes, input/output formats, SHA-256 evidence, installation status, integration status and acceptance status. Empty checksum lists or null resource estimates are explicit gaps, not implied verification. Do not mark a model download-approved while its checkpoint identity, licence evidence, dependency terms, source revision and resource feasibility remain unresolved.
