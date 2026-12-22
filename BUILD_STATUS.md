# CraftOS — Live Build Status

Updated: 2026-12-22

## Repository
- GitHub: https://github.com/skytheemefiele-sketch/CraftOS
- Default branch: main
- Render Blueprint record: `exs-dcl861bl550s738nn6jg` (created, first plan failed before provisioning)

## Implemented in this build pass
- Added Express API server with health/config endpoints, email/password registration and login, JWT-protected account endpoint, project list/create foundation, wallet read endpoint, lesson catalogue, and role-gated admin overview/config endpoints.
- Added Neon migration `db/migrations/001_initial.sql`: users, sessions, projects, assets, credit ledger, payment transactions, earning claims, lessons, admin config, and audit log.
- Created dedicated Neon project `craftos-production` in `aws-eu-central-1`, PostgreSQL 17, with `main` branch and database `craftos`.
- Applied the initial schema migration to the dedicated Neon database and seeded the six curriculum cohort records.
- Added Render Blueprint `render.yaml` for a Frankfurt Node web service, with a generated JWT secret and a manual DATABASE_URL secret.
- Added CraftOS hub navigation and initial Home, Create, Learn, Earn, and Wallet surfaces; the full-screen Motion studio remains on its own route.
- Added an offline PWA shell with a web app manifest and service worker registration.
- Extended Craft Motion with a full-body character blockout, timeline frame seeking, keyframe insertion, and interpolation playback foundations.
- Added API/backend and deployment documentation.

## Infrastructure status
- Neon project is provisioned and schema is applied: https://console.neon.tech/app/projects/fancy-pine-86417291
- Render workspace currently lists 25 services. Render Blueprint planning returned an account resource-limit error: "Additional services & databases will exceed limit of 25". No Render service was provisioned and no public CraftOS URL exists yet.
- Render Blueprint record exists but has not been applied.
- Do not expose the Neon connection string in repository files or user-facing notes. It must be added to Render as a secret environment variable once service capacity is available.

## Still to build
- Full character rig (torso/head/legs, hierarchy, editable pivots, IK pinning, mesh deformation, swap layers).
- Drawing tools, camera scanner, crop/cleanup, vectorization and import pipeline.
- Timeline, keyframe editing, Bezier curves, onion skinning, effects, audio and chunked MP4 export.
- Full offline PWA service worker, sync/revision conflict handling, and asset storage adapter.
- Complete auth/session lifecycle, Google OAuth, password reset and role provisioning.
- Complete journal posting/holds/settlement/refunds/expiry/reconciliation services and transactional tests.
- Paystack/Flutterwave webhooks, YouTube/Monetag verification, fraud controls.
- Backblaze B2 integration and orphan cleanup worker.
- AI job lifecycle, provider-neutral GPU adapter, spend breaker and refunds.
- Admin screens and complete operational controls, Terms/Privacy/Refund/Promo policy surfaces, observability and accessibility.

## Verification
- GitHub Actions workflow is present. Latest run after hub integration was queued at last check; earlier CI run for dependency changes succeeded. Do not treat the current tree as verified until the latest run completes.
- Latest typecheck workflow run is in progress after fixing unused imports and implicit-any route parameters; previous runs failed on those exact TypeScript issues. Re-check the newest run before calling the build verified.
- No user acceptance testing has been run. As requested, consolidate device and end-to-end testing after feature completion.


## Update — 2026-12-22 (continued build)
- Added a freehand drawing tool to the Craft Motion canvas. Strokes use normalized scene coordinates, render as vector paths, and are included in scene JSON exports; the toolbar can clear the ink.
- Corrected bearer-token and email-validation regular expressions in the API server.
- Render capacity is available again. Blueprint planning now succeeds and proposes one Frankfurt free-tier Node service named `craftos-mrdk`. No service has been provisioned yet; first sync requires review/approval and the Neon `DATABASE_URL` secret.
- Render plan review: https://dashboard.render.com/blueprint/exs-dcl861bl550s738nn6jg/sync/exe-dclb2n3l550s7390u8bg
- CI passed on baseline commit `dbc4c95553a01c3c22436da37f1b106594d35999`. CI for the latest drawing/API changes is pending; do not treat those commits as verified until the workflow completes.
