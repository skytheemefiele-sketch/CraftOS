# CraftOS

CraftOS is a mobile-first creative PWA. Its V1 flagship is **Craft Motion**, a browser-based character animation studio.

## Current milestone

This repository contains the first local-first studio slice:
- Vite + React + TypeScript app shell
- Interactive two-bone IK rig canvas
- Versioned JSON rig and scene-chunk model
- IndexedDB project persistence with 800 ms debounced autosave
- JSON scene export and local reopen
- Responsive dark studio UI

Cloud sync, auth, payments, earning, and GPU-backed AI are intentionally not wired yet.

## Run locally

```bash
npm install
npm run dev
```

## Verify

```bash
npm run typecheck
npm run build
```

## First milestone acceptance

1. Open the studio on a supported phone/tablet browser.
2. Drag the target crosshair; the two-bone arm follows using analytical IK.
3. Wait for the local save indicator.
4. Reload the page; the pose should restore from IndexedDB.
5. Export the scene JSON and inspect its versioned rig/chunk structure.

## Architecture notes

- Project state is local-first in IndexedDB.
- Scene chunk and rig types are versioned from the first commit.
- No credentials or external service dependencies are required for this milestone.
- Cloud project quotas and orphan-file cleanup are Phase 2 server-side responsibilities.