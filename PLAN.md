# CraftOS — Product & Build Plan

> Status: Product blueprint captured; implementation plan ready for technical validation.
> Source of truth: the uploaded **CraftOS & Craft Motion Complete Product & Technical Blueprint** and the available **Expanded Reference** pages. Where this plan adds implementation sequencing or risk notes, those are identified as build decisions rather than claims from the source.

## 1. Product vision

CraftOS is a mobile- and tablet-first creative ecosystem delivered as a Progressive Web App (PWA). It provides a shared identity, asset library, project space, and double-entry credit ledger across creative modules.

**V1 flagship: Craft Motion** — a browser-based character-animation studio for creators making skits, action/fight choreography, and episodic short-form content on phones and tablets.

Future modules (not V1 launch scope): Craft Cut (video editing), Craft Sound (audio/music), and a broader Craft AI module. They should reuse the shared account, asset, wallet, and admin foundations.

## 2. Product boundaries

### V1 hub routes

| Route | Responsibility |
|---|---|
| `/` | Home: credit pill, pinned YouTube Live slot, module launchers, recent projects |
| `/create` | Studio launchpad: blank/import/starter rigs; 9:16, 16:9, 1:1 presets |
| `/learn` | Progressive animation curriculum, lessons, drills, checkpoints, Remix Shot |
| `/earn` | Daily reset, verified YouTube 80% watch-to-earn queue, Monetag smartlinks |
| `/wallet` | Base, promo, and free_daily balances; promo packs, receipts, expiry |
| `/motion/:projectId` | Full-screen Craft Motion studio; hub navigation is unmounted |
| `/admin` | Restricted operational controls and review queues |

### Studio workflow

The full-screen studio uses three phases: **Setup** (rigging, pivots, mesh binding, paper scan), **Animate** (dopesheet, IK posing, curves, onion skinning, AI passes), and **Render** (shot chunking, audio, MP4 export). It should encourage landscape use on phones and provide a compact exit to the hub.

### Visual system

- Obsidian base: `#0D0F14`; panels: `#161A23`
- Electric cyan: `#00E5FF`; amber: `#FFB800`
- Geometric sans typography; monospace timecodes
- Mobile-first responsive layouts; touch-friendly controls and a Beginner/Pro control mode

## 3. Craft Motion V1 capabilities

### Drawing and paper-to-studio
- Touch brush with smoothing, velocity taper, and optional snap.
- Camera scanner with 9:16, 16:9, and 1:1 framing guides and corner registration.
- Local crop, lighting flattening, paper knockout, and transparent PNG output.
- PNG, WebP, SVG, and PSD import targets as specified; validate browser/library feasibility for PSD.
- VTracer (WASM worker) for local vectorization where practical.
- Passive fine-disc styluses improve visibility but do not provide pressure sensitivity. Pressure/tilt are available only on supported active-stylus/device combinations.
- Three-stage correction: local rope/EMA stabilizer; optional Bezier/SVG spline fitting; optional credit-gated batch AI polish.

### Rigging and deformation
- Parent-child bone hierarchy and editable pivots.
- Forward kinematics and analytical 2-bone inverse kinematics, including hand/foot pinning.
- Triangulated mesh deformation using Delaunay/grid vertex skinning.
- Swap layers for mouths, eyes, hands, and other character parts; control-bone morph handles.

### Timeline, motion, effects
- Shot/scene chunks with a 2–3 minute target.
- Dopesheet, holds/loops, cubic Bezier curve editor, onion skinning.
- Impact frames, speed lines, smear, hit-stop, camera shake, and 2.5D parallax.
- AI-assisted color and short in-between bridges, subject to credit and GPU controls.

### Audio and export
- Dialogue, SFX, and music tracks; waveform peaks.
- Zero-watermark 720p/1080p MP4 export using WebCodecs, VideoEncoder in a Worker, and a streaming muxer.
- Probe `VideoEncoder.isConfigSupported()`; show capability notices and provide a short-clip fallback when required.

### Onboarding accelerators
- 6–8 pre-rigged starter characters/props (busts, full fighters, chibis, props).
- Beginner/Pro control toggle.
- Safe-zone overlays for TikTok, Reels, and YouTube Shorts.

### Explicit V1 exclusions
Real-time node-graph compositing; true 3D raytraced hybrids; live cloth/fluid/particle physics; real-time boolean liquid shapes; unchunked 10–20 minute 4K timelines; full DAW mixing; live disk-watching PSD sync; instant offline AI generation; real-time multi-user rig co-editing.

## 4. Architecture and infrastructure

| Concern | Blueprint direction |
|---|---|
| Application/API/admin hosting | Render; one application hosts hub, studio, API, and admin |
| Relational data and credit ledger | Neon PostgreSQL |
| Assets and backups | Backblaze B2 |
| Email | SendGrid |
| Local/offline data | IndexedDB |
| PWA shell | Service Worker + Cache Storage |
| Drawing/compositing | Canvas 2D / WebGL2 |
| Camera | MediaDevices |
| Local vectorization | VTracer in a WASM Web Worker |
| Animation/export | WebCodecs, VideoEncoder Worker, streaming MP4 muxer |
| Audio | Web Audio API |
| Payments | Paystack primary; Flutterwave backup |
| AI inference | Render API routes jobs to configurable GPU endpoint |

The blueprint does not prescribe a frontend framework, backend language, authentication provider, exact database schema, or GPU vendor. Select and record those before implementation; do not silently assume them.

## 5. Offline-first and project state

- Service Worker + Cache Storage preserve the application shell.
- IndexedDB stores local projects, rigs, scans, audio, and drafts.
- Drawing, IK, Bezier editing, paper-scan preparation, and supported WebCodecs export should work without network access.
- Camera captures are compressed locally to working-resolution WebP (roughly 1024–1536 px) before sync/AI upload.
- Debounced local writes: 800 ms.
- Cloud sync uses revisions; conflict handling offers **Keep Local** vs **Keep Cloud**.
- Home Screen installation guidance is important, particularly because iOS may evict site data.
- Export processes frames sequentially, closes frames promptly, and flushes batches to limit memory pressure.

## 6. Craft AI and GPU job flow

1. User opens the floating Craft AI control inside the studio.
2. UI previews the credit cost before submission.
3. Client sends a compressed WebP thumbnail (blueprint target ~40–80 KB) plus a JSON instruction to the Render API.
4. API enforces `active_jobs <= 1` per applicable user/project policy.
5. API routes to the configured GPU endpoint.
6. Output is saved to Backblaze B2 and the resulting layer is returned to the project.
7. Credit hold is settled only for a valid output; failed, timed-out, or circuit-breaker-paused jobs are refunded.

Free/no-card GPU tiers are for tests and demos, not sustained production. Production inference needs metered GPU capacity and an admin daily-spend circuit breaker.

## 7. Wallet, payments, promotions, and earning

### Ledger
Use a double-entry ledger and separate buckets:
- `free_daily`: consumed first.
- `promo`: consumed second; blueprint specifies 90-day expiry and a monthly cap.
- `base`: consumed last; non-expiring.

Use a two-phase hold: reserve credits on enqueue, settle on valid output, refund on timeout/error/circuit-breaker pause. Payment and ledger operations must be idempotent.

### Promo and payment assumptions in source
The blueprint describes a six-month 2× promo and example packs:
- ₦500 / 40 credits
- ₦1,500 / 130 credits
- ₦2,400 / 220 credits
- ₦5,000 / 480 credits

Its margin model assumes ₦1,550/USD, about ₦0.60 per active GPU second, Paystack local fees, and Flutterwave as backup. These are **planning assumptions**, not verified live prices or guaranteed margins. Recalculate before enabling real purchases or advertising profitability.

### Earn verification
- YouTube watch-to-earn: IFrame heartbeats, visibility checks, anti-scrubbing, and 80% active watch threshold.
- Monetag smartlinks: server-side five-minute cooldowns, daily caps, and single-use claim tokens.
- Keep learning content/ad-light and separate from the /earn surface.

## 8. Learning system

Six progressive cohorts:
1. Zero-to-Motion — FPS, holds, gestures.
2. Physics & Timing — bouncing balls, arcs, anticipation.
3. Acting & Emotion — silhouettes, lip-sync.
4. Character Rigging Craft — pivots, pinning, swaps.
5. Action & Fight Direction — hit-stops, smears, camera shake.
6. Finishing & Storytelling — editing, safe zones.

Lesson pattern: video, timestamped chapters, three-line takeaway, visual checkpoint, and one-tap Open Practice Shot that clones read-only rigs into local IndexedDB.

## 9. Admin, trust, and safety controls

Admin capabilities:
- YouTube task definitions/rewards and live stream IDs.
- Monetag cooldowns and daily caps.
- 2× promo configuration.
- GPU endpoint URLs and daily spend circuit breaker.
- Global kill switches: `ai_jobs_enabled`, `earn_claims_enabled`.
- Anti-fraud flags and review queues.

Required safeguards:
- HMAC verification for payment webhooks.
- Idempotent `payment_transactions`.
- `CHARGEBACK_CLAWBACK` ledger entries and repeat-abuse bans.
- UGC moderation and compliant smartlink placement.
- Per-user Backblaze B2 backup quotas and orphan AI-file pruning.
- Publish Terms, Privacy, and Refund/Promo-Expiry notices before public launch.
- Restrict and audit admin access; never expose secrets in client code or logs.

## 10. Build sequence

The target is an integrated V1, not a collection of disconnected demos. Build in coherent vertical slices, keeping the shared foundations stable:

1. **Foundation:** repository conventions, app shell, routing, design tokens, environment validation, auth decision, database migrations, health checks.
2. **Local creative core:** project lifecycle, IndexedDB persistence, canvas drawing, scanner/import pipeline, offline PWA shell.
3. **Animation engine:** scene graph, bones/pivots, FK/2-bone IK, mesh deformation, swap layers, timeline, curves, onion skinning, effects.
4. **Render pipeline:** audio tracks, capability detection, chunked WebCodecs export, memory-safe encoding, fallbacks.
5. **Cloud foundations:** Neon schema, asset upload/sync to B2, revision/conflict flow, account and project APIs.
6. **Wallet and payments:** double-entry ledger, holds/refunds, buckets, receipts, Paystack integration, Flutterwave backup.
7. **AI pipeline:** job API, credit preview/hold, concurrency, GPU adapter, B2 output, retries/refunds, spend breaker.
8. **Learn/Earn/Admin:** curriculum, Remix Shot, watch verification, smartlinks, admin controls, moderation/anti-fraud.
9. **Hardening:** mobile/tablet QA, offline/reconnect tests, export stress tests, security review, accessibility, observability, launch checklist.

## 11. Blocker register

These are the decisions or validations to clear before the affected feature can be safely completed. They do not invalidate the product direction.

| Blocker / unknown | Why it matters | Resolution |
|---|---|---|
| Frontend/backend stack and repo conventions | No implementation exists yet; framework/build/test choices affect every module | Choose a maintainable TypeScript web stack and document the decision before scaffolding |
| Authentication and account model | Wallet, sync, admin, and anti-fraud require stable identities | Select auth provider and define user/session/role model |
| Neon schema and ledger invariants | Credit correctness is financially sensitive | Design migrations, immutable ledger entries, idempotency keys, holds, refunds, expiry, and reconciliation tests |
| Exact storage quotas and retention | Source says quotas are locked but the visible pages do not state numeric limits | Recover the detailed quota schedule; otherwise agree numeric limits before cloud sync launch |
| GPU provider, endpoint contract, and budget | AI jobs depend on real capacity, latency, and spend controls | Define adapter contract, provider, timeouts, concurrency, per-job ceilings, and daily breaker |
| Payments and webhook setup | Real-money flows require credentials and verified callbacks | Configure Paystack sandbox/live, signing secrets, idempotency, refund and chargeback paths; validate Flutterwave fallback |
| YouTube and Monetag policy/verification | Watch-to-earn and smartlinks depend on provider rules and reliable server-side evidence | Confirm current platform terms, supported verification signals, and compliant placement before enabling rewards |
| Export compatibility | WebCodecs support and memory vary by mobile browser/device | Build capability matrix and fallback path; test representative iOS/Android browsers |
| PSD and asset-format support | Browser parsing and fidelity vary | Choose/validate parser and define supported PSD feature subset; do not promise full fidelity without tests |
| Admin security and operations | Admin can change money, rewards, GPU spend, and kill switches | Define RBAC, MFA policy, audit logs, secret storage, and emergency runbook |
| Legal and moderation policy | Payments, UGC, and reward systems need published rules | Prepare Terms, Privacy, Refund/Promo-Expiry, moderation, and abuse procedures |

## 12. Acceptance gates

V1 is not launch-ready until these are demonstrated:

- Hub routes and studio route work on supported mobile and tablet browsers.
- Studio can create, edit, save, close, and reopen a project without losing local work.
- Scanner pipeline works offline and produces usable transparent assets.
- Core rigging, IK, mesh, timeline, and curve operations work on touch devices.
- Export capability is detected; supported devices produce valid chunked MP4 output and unsupported devices receive a clear fallback.
- Offline edits survive reload/reconnect; sync conflicts never silently overwrite a revision.
- Ledger tests prove bucket ordering, atomic holds, settlement, refunds, expiry, idempotency, and chargeback clawbacks.
- Payment webhooks are authenticated and replay-safe.
- AI concurrency, cost preview, spend breaker, output storage, and refund paths are tested.
- Earn claims cannot be duplicated or granted from background/inactive watch time.
- Admin controls are access-restricted and audited.
- Terms, Privacy, and refund/promo-expiry notices are published before public launch.

## 13. Immediate next actions

1. Recover the full expanded reference if its remaining pages contain the promised detailed storage quotas or additional edge cases.
2. Confirm the stack/auth choices and numeric storage limits.
3. Create the app foundation and migrations, then implement the local-first studio core before wiring paid or GPU-backed features.
4. Keep payment, earning, and AI job kill switches off until their end-to-end tests and provider configuration pass.

---

**Build principle:** local creative work must remain useful without a network; cloud, AI, earning, and payments must fail safely without corrupting projects or the ledger.
