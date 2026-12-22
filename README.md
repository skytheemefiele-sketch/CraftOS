# CraftOS
CraftOS is a mobile-first creative ecosystem delivered as a PWA. Craft Motion is the flagship animation studio.

## Implemented foundation
- Vite + React + TypeScript frontend and responsive Craft Motion canvas.
- Versioned rig/scene model, analytical two-bone IK, IndexedDB local autosave.
- Express API: health/config, email-password account endpoints, project list/create, wallet read, lessons, and role-gated admin endpoints.
- Neon PostgreSQL schema for users, sessions, projects, assets, credit ledger, payment transactions, earning claims, lessons, admin configuration, and audit events.
- Render Blueprint for a Frankfurt Node web service serving the PWA and API.

## Deferred integrations
OAuth, payments, YouTube/Monetag verification, Backblaze B2, GPU inference and provider-specific credentials remain gated until secure flows and provider configuration are completed.

## Local development
```bash
npm install
npm run dev
```
Set `DATABASE_URL` and a strong `JWT_SECRET` to run the API:
```bash
npm start
```
Apply `db/migrations/001_initial.sql` to the dedicated CraftOS Neon database before enabling API-backed features.

## Render
The root `render.yaml` is the Render Blueprint. It expects `DATABASE_URL`; Render generates `JWT_SECRET`. Never commit secrets.
