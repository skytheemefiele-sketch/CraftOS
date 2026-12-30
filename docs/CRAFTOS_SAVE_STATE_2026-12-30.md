# CraftOS Save State — 30 December 2026

This document is the continuation checkpoint for future CraftOS work. Read it before making further changes so work resumes from the actual repository state rather than relying on conversational recollection.

## Main project

- Repository: https://github.com/skytheemefiele-sketch/CraftOS
- Default branch: `main`
- Existing implementation PR: [#8 — Implement offline studio hardening and editable AI animation foundation](https://github.com/skytheemefiele-sketch/CraftOS/pull/8)
- PR #8 was verified open, not merged, mergeable, with head branch `craftos-pr6-pr7-implementation` at `e173b8865608cb5617b2b1f123b5a190520e75d4` when the CraftFish branch was created.
- PR #8 contains the offline studio foundation, Craft Motion AI contracts/gateway, training governance and model-orchestration documentation. It does not contain a trained model or a connected production inference provider.
- Do not merge or deploy without the user's explicit instruction.

## CraftFish work

- Branch: `craftfish-self-hosted-browser`
- Draft PR: [#9 — Add CraftFish self-hosted MCP browser automation foundation](https://github.com/skytheemefiele-sketch/CraftOS/pull/9)
- PR #9 targets `craftos-pr6-pr7-implementation` to keep it separate from PR #8 and avoid duplicating PR #8's changes against `main`.
- The branch was created from PR #8 head `e173b8865608cb5617b2b1f123b5a190520e75d4`.
- Purpose: add a self-hosted, local-first MCP browser research and automation service to CraftOS, reducing dependence on paid TinyFish runs for workflows that can be safely and reliably run on the user's own machine.
- Implemented initial files under `craftfish/`:
  - `README.md`: setup, architecture, security and maturity notes.
  - `pyproject.toml`: FastMCP, Patchright, HTTPX, trafilatura, DDGS and filelock dependencies.
  - `.env.example`: local Ollama-compatible configuration and domain allowlist.
  - `.gitignore`: excludes profiles, state, env and virtual environments.
  - `craftfish/server.py`: MCP tools for search, fetch, run, resume, status and cancel.
  - `craftfish/browser_manager.py`: persistent Chromium profiles and manual login CLI.
  - `craftfish/agent_runner.py`: constrained JSON planner, domain allowlist, challenge pause and resumable task loop.
  - `craftfish/fast_web.py`: lightweight public web search and HTTP extraction.
  - `craftfish/state.py`: SQLite task checkpoint storage.
  - `tests/test_state.py` and `tests/test_agent_runner.py`: checkpoint and guard tests.
- CI now installs CraftFish's Python package, runs pytest and Ruff, then runs the full Node/CraftOS acceptance pipeline. Run `52743820758` passed the full pipeline on a prior hardening head. Run `52743952187` passed. Run `52743958548` passed Python tests/Ruff and core Node/typecheck/build/studio checks but failed a later existing workspace browser acceptance timeout at `e2e/workspace-acceptance.mjs:1269`; a prior full run passed. CI was then restored to include the CraftFish Python stage and to trigger on `craftfish-self-hosted-browser`. Run `52744610152` is currently validating the latest commit including bearer auth and the new server configuration test.
- First CI run `52742561578` installed dependencies and passed all 5 Python tests, then failed Ruff on two lint findings. Both findings were fixed. Full CraftFish/CraftOS CI run `52742829674` completed successfully: Python install/tests/Ruff, Node tests, notebook validation, TypeScript, production build, Studio layout visual acceptance, workspace acceptance, hub smoke and production offline shell acceptance all passed.
- Current implementation is a first vertical-slice foundation, not yet a verified production-equivalent replacement for TinyFish. No live browser task, login handoff, or full end-to-end browser run has been verified. The service is not running in this ChatGPT session; it must be started on the user's machine or a host before an MCP client can connect.
- Browser-Use 1.x was reviewed. Its current agent writes Python cells into a persistent REPL; this gives a model broad code execution over the browser and is not safe to wire into an authenticated profile before sandboxing. The current runtime therefore uses a constrained JSON action planner. A sandboxed Browser-Use adapter remains a future milestone.
- Patchright is used as a persistent browser engine, not as a way to bypass CAPTCHAs, access controls or anti-bot protections. Human login/2FA/CAPTCHA handling must remain manual.
- Browser navigation is disabled until `CRAFTFISH_ALLOWED_DOMAINS` is configured. Profile data, cookies and local storage must remain local and gitignored. Remote MCP requires a high-entropy bearer token and a TLS/private-access proxy; static token auth is for a single-user private deployment, not multi-tenant public use.
- Additional hardening committed after that CI pass: request-level browser allowlist route guard; stricter URL parsing; opt-in remote LLM endpoint with HTTPS requirement; local-only HTTP MCP transport; profile lock wait/cleanup fixes; public-IP/redirect checks in HTTP fetch; tests for SSRF and URL guard behavior. These newer commits still need a fresh CI run.
- PR #9 is a draft and not merge-ready. Do not merge it yet.

## Immediate next steps

1. Verify latest PR #9 head SHA and latest GitHub Actions result after the profile-serialization and dataset-rights commits; fix any remaining CI failures.
2. Review/fix CraftFish async lifecycle, profile locking, navigation allowlist enforcement (including link/form redirects), task resume after process restart, and secret-safe logs.
3. Run a live local acceptance test on the user's host; validate Patchright Chromium install, persistent login, and manual challenge handoff.
4. Add a sandboxed Browser-Use adapter only if it can preserve the strict request guard and cannot execute untrusted code against the privileged profile.
5. Remote MCP now has bearer-token verification and a guarded remote bind; still deploy only behind TLS/private-access proxy and verify it with the intended ChatGPT MCP connector.
6. Keep the HTTP transport loopback-only until built-in authentication exists; current stdio is the supported secure default.
7. Complete full CI on the newest head and update this checkpoint with verified results.
8. Convert PR #9 from draft only after all checks and security review pass. Keep PR #8 and #9 separate.
9. Do not merge either PR without approval.

## Craft Motion / AI training continuation

- Craft Motion is intended to feel like a professional 2D animation studio (Toon Boom / Adobe Animate / Moho): landscape-first, adjustable panels, maximum drawing space, distinct tool icons, no hidden features.
- Manual drawing and frame-by-frame animation remain first-class. AI augments the artist and returns editable native project content; no flattened video should be misrepresented as editable animation.
- Support existing/new characters, optional rigs, style and character consistency, scoped edits, native project patches, non-destructive preview/apply and undo.
- Keep raster and vector outputs accurately distinguished. PR #8 currently expects native-vector output; layered-raster support remains a known design gap to resolve explicitly.
- Model strategy: pretrained models + task routing + deterministic native project engine + optional targeted LoRAs. Do not attempt to train every model or pretrain foundation models from scratch in a six-hour Colab session.
- First T4 pilot was SDXL Base LoRA, but the previous Tesla T4 run exited with code -9 and produced no checkpoint. Do not claim successful training. The master Colab notebook and dataset/model registry must be checked against live branch content before use.
- User wants approved artifacts/checkpoints saved to Google Drive. Google sign-in is confirmed in the connected browser profile. Colab runtime execution has not yet been verified; do not claim training has run.
- Dataset rights remain mandatory: no creator/character art or scraped media for training without explicit permission; separate license/consent manifests and asset-level review are required.

## Latest training notebook fix

- The master orchestrator notebook on `craftos-pr6-pr7-implementation` had a wiring defect: `APPROVED_MANIFEST` was referenced by the SDXL training gate but never assigned. It now initializes `APPROVED_MANIFEST=None` and assigns the result of `validate_dataset(DATASET_MANIFEST, DATASET_IMAGE_DIR)` when both paths are configured. Training remains OFF by default and requires explicit dataset/model approval.
- `training/validate_colab_notebooks.py` now checks this wiring marker. The PR #8 branch CI workflow was updated to run on pushes to `craftos-pr6-pr7-implementation`, so the notebook change can be validated there.
- No dataset was approved, no model weights were downloaded, and no training was started in this update. Google sign-in is confirmed in TinyFish's saved browser profile, but no Colab runtime has been launched. Metered TinyFish browser automation was not used, to avoid charges.

## Operating rules

- Work autonomously and keep delivering merge-ready increments where possible.
- Verify repository content and CI from live GitHub state; never claim tests, training, merge or deployment succeeded without evidence.
- Preserve separate PR boundaries and existing work.
- No paid service, model spend, deployment or merge without approval.
- If blocked, state the exact blocker and the smallest action needed.
- Update this save-state file whenever a substantial milestone, branch/PR change, test result, training result or blocker changes.
