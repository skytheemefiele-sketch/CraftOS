# CraftOS — Build Policy & Locked Decisions

This document supersedes any earlier suggestion to pause for user/device testing after the first local studio slice.

## Delivery rule

Build the complete agreed V1 scope before asking for user acceptance testing. Do not schedule intermediate Vivo-phone or Fredocheli test rounds, and do not present prototype slices as completed product milestones. Keep a truthful internal implementation ledger and mark each feature as not started, in progress, implemented, or blocked. Once the integrated V1 is feature-complete, run one consolidated acceptance cycle covering mobile/tablet, offline/reconnect, export, security, payments, ledger, AI, earn, and admin.

Engineering checks needed to keep implementation coherent may be run during development, but they are not user acceptance rounds and must not be used to claim the product is finished.

## Locked implementation decisions

1. **Stack and local-first foundation:** Vite + React + TypeScript PWA; IndexedDB for local projects; Node/Express API hosted on Render; simple JWT/session authentication with email and Google sign-in.
2. **Cloud storage policy:** MVP default of 5 active cloud projects and 50 MB per free user. Orphan AI temporary files are automatically pruned after 7 days. Keep limits configurable in `admin_config`.
3. **Neon credit ledger:** double-entry `credit_ledger`; consume buckets in order `free_daily` → `promo` → `base`; represent reservations and reversals with `HOLD` and `REFUND_HOLD` rows; enforce unique webhook `reference` constraints.
4. **GPU:** defer provider selection and GPU integration until the local studio is working. Store `gpu_endpoint_url` and `daily_gpu_spend_cap` in `admin_config`. Keep the adapter provider-neutral for a later Colab, RunPod, or Vast decision.
5. **Payments and earning providers:** defer credentials and external provider configuration to Phase 2. Keep payment/earning and AI endpoints behind `earn_claims_enabled` and `ai_jobs_enabled` feature flags as applicable.
6. **Export and admin:** probe `VideoEncoder.isConfigSupported()` upfront and provide a short-clip fallback where needed. Put admin behind a dedicated role check and operational kill switches.

## Agreed build order

1. Complete the local-first Craft Motion foundation: versioned rig and scene-chunk format, character canvas, bones, two-bone IK, IndexedDB autosave, and local paper cleanup/vectorization.
2. Complete the full Craft Motion authoring workflow: drawing/import/scanner, hierarchy and pivots, mesh deformation, swap layers, timeline, curves, onion skinning, effects, audio, and chunked export.
3. Build the complete CraftOS hub and module surfaces: Home, Create, Learn, Earn, Wallet, full-screen Motion, and Admin.
4. Add Neon schema and ledger, Render API, auth, B2 assets, cloud sync and conflict handling.
5. Add payments and earning provider integrations behind flags; enable credentials only when configured.
6. Add the provider-neutral AI job pipeline, then GPU integration after the local studio foundation.
7. Complete security, observability, legal/policy surfaces, accessibility, and operational controls.
8. Run the consolidated end-to-end and device acceptance cycle only after the integrated build is feature-complete.

## Scope integrity

The first interactive two-bone rig slice is a foundation, not the finished studio. The repository must not be described as a complete CraftOS build until the planned routes, core workflows, backend integrations, admin controls, and safety/operational requirements are implemented. Any unavailable external credentials, provider approvals, or missing source specifications must be recorded as explicit integration blockers rather than silently simulated.
