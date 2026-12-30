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
- Implemented files under `craftfish/`:
  - `README.md`: setup, architecture, security and maturity notes.
  - `pyproject.toml`: FastMCP, Patchright, HTTPX, trafilatura, DDGS and filelock dependencies.
  - `.env.example`: local Ollama-compatible configuration and domain allowlist.
  - `.gitignore`: excludes profiles, state, env and virtual environments.
  - `craftfish/server.py`: MCP tools for search, fetch, run, resume, status, cancel and direct browser controls.
  - `craftfish/browser_manager.py`: persistent Chromium profiles and manual login CLI.
  - `craftfish/agent_runner.py`: constrained JSON planner, domain allowlist, challenge pause and resumable task loop.
  - `craftfish/fast_web.py`: lightweight public web search and HTTP extraction.
  - `craftfish/state.py`: SQLite task checkpoint storage.
  - `craftfish/browser_control.py`: direct browser open/navigate/snapshot/screenshot/click/fill/press/scroll/close controls so ChatGPT can be the planner without a second hosted LLM.
  - `tests/test_browser_control.py`: verifies disabled-navigation and unapproved-URL gates.
  - `docs/CRAFTFISH_HOSTING_AND_CHATGPT_CONNECTOR.md`: hosting architecture, cost estimate, OAuth and ChatGPT connection requirements.
  - `tests/test_state.py` and `tests/test_agent_runner.py`: checkpoint and guard tests.
- CI now installs CraftFish's Python package, runs pytest and Ruff, then runs the full Node/CraftOS acceptance pipeline. Run `52744728151` passed the full pipeline on head `0f60d7911e72d592aa52e52e5128bb3d91f73f9d`. Run `52745268885` passed the branch-sync merge commit `6d72dc9407c38b2109ac32e9168edf3840330f33`. The direct browser-control tools, browser-control tests, and production-auth boundary were then added. Runs `52745484014` and `52745593412` are validating those newest changes; the latter was queued on the current documentation head `bf4dbff183ccd140ca41500e26653981b6d92b1f` at last check. Do not claim these latest changes passed until the current run is complete.
- First CI run `52742561578` installed dependencies and passed all 5 Python tests, then failed Ruff on two lint findings. Both findings were fixed. Full CraftFish/CraftOS CI run `52742829674` completed successfully: Python install/tests/Ruff, Node tests, notebook validation, TypeScript, production build, Studio layout visual acceptance, workspace acceptance, hub smoke and production offline shell acceptance all passed.
- Current implementation is a first vertical-slice foundation, not yet a verified production-equivalent replacement for TinyFish. No live browser task, login handoff, or full end-to-end browser run has been verified. The service is not running in this ChatGPT session; it must be started on the user's machine or a host before an MCP client can connect.
- Browser-Use 1.x was reviewed. Its current agent writes Python cells into a persistent REPL; this gives a model broad code execution over the browser and is not safe to wire into an authenticated profile before sandboxing. The current runtime therefore uses a constrained JSON action planner. A sandboxed Browser-Use adapter remains a future milestone.
- Patchright is used as a persistent browser engine, not as a way to bypass CAPTCHAs, access controls or anti-bot protections. Human login/2FA/CAPTCHA handling must remain manual.
- Browser navigation is disabled until `CRAFTFISH_ALLOWED_DOMAINS` is configured. Profile data, cookies and local storage must remain protected and gitignored. Direct browser tools never return form values/cookies and block password fields from MCP fill/press actions. Static bearer-token auth is development-only; FastMCP explicitly warns it is unsuitable for production because tokens are stored in plaintext. Public HTTP binding is now blocked until OAuth 2.1 or OpenAI-managed mTLS is implemented.
- Additional hardening includes request-level browser allowlist routing, stricter URL parsing, opt-in remote LLM endpoint with HTTPS, local-only HTTP MCP, profile lock fixes, public-IP/redirect checks in HTTP fetch, direct ChatGPT browser control tools, screenshot image return, non-password field enforcement, and tests for SSRF, URL allowlists, profile serialization and public HTTP auth boundary. Latest CI is still running.
- PR #9 is a draft and not merge-ready. Do not merge it yet.

## Immediate next steps

1. Verify latest PR #9 head SHA and latest GitHub Actions result after the profile-serialization and dataset-rights commits; fix any remaining CI failures.
2. Review/fix CraftFish async lifecycle, profile locking, navigation allowlist enforcement (including link/form redirects), task resume after process restart, and secret-safe logs.
3. Run a live local acceptance test on the user's host; validate Patchright Chromium install, persistent login, and manual challenge handoff.
4. Add a sandboxed Browser-Use adapter only if it can preserve the strict request guard and cannot execute untrusted code against the privileged profile.
5. Implement production OAuth 2.1 or OpenAI-managed mTLS; keep public HTTP binding blocked until then. The current CraftOS app uses its own user/JWT/session system; Neon Auth is not enabled on the production branch, so do not silently switch identity providers.
6. Implement a secure hosted-browser login handoff (manual login UI or protected VNC/noVNC) so the user can complete sign-in without sharing passwords in chat.
7. Complete full CI on the newest head and update this checkpoint with verified results.
8. Convert PR #9 from draft only after all checks and security review pass. Keep PR #8 and #9 separate.
9. Do not merge either PR without approval.

## Hosting and ChatGPT connector plan

- Hosting design is documented in `docs/CRAFTFISH_HOSTING_AND_CHATGPT_CONNECTOR.md`.
- Existing Render workspace has two CraftOS web services, both free plan; neither was changed. No CraftFish Render service, disk, OAuth provider or deployment has been created.
- Proposed single-instance baseline: Render `1c-2g` (1 CPU / 2 GB) at $25/month plus 1 GB persistent disk at $0.25/month = estimated $25.25/month, excluding usage. Render persistent disks require paid compute, are single-instance, and disable zero-downtime deploys. User approval is required before creating paid infrastructure.
- ChatGPT custom MCP connection availability is documented by OpenAI as Business and Enterprise/Edu on web, subject to workspace permissions. The user must create/approve the app in ChatGPT; the assistant cannot silently connect it. If unavailable, check whether a supported Secure MCP Tunnel is offered.
- Production MCP auth must be OAuth 2.1 or supported OpenAI-managed mTLS. Static bearer tokens are development-only and remote HTTP is intentionally blocked.
- The current CraftOS application already has a custom users/JWT/session system. Neon Auth is not enabled on its production branch. Preserve existing identity; design OAuth around current auth or get explicit approval before changing it.
- Current hosted browser still needs a protected manual login handoff. ChatGPT can now directly control the browser via MCP tools, but cannot safely enter passwords; user sign-in must occur in a dedicated secure browser handoff UI.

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

## Update — free-tier hosting decision (30 December 2026)

- User explicitly selected Render's **free plan only**. No paid instance, disk, or upgrade is authorized.
- Latest verified CraftFish CI run `52745664449` passed on commit `ca06135f7de8b78c3adf9232e3765d64130fec85`.
- Hosting document updated in commit `7944aace270f827c3f930b174007bf2d0f0d441f` to reflect the free-tier decision.
- Free Render storage is ephemeral and free services sleep; there is no durable Chromium profile, Google login, cookie, or SQLite checkpoint guarantee. Free hosting is only suitable for a stateless prototype/lightweight public search and fetch, not reliable persistent browser automation.
- The current server deliberately rejects public HTTP binding because only development static bearer-token auth exists. Do not remove this gate or deploy publicly without OAuth 2.1 / supported OpenAI-managed mTLS and a security review.
- No CraftFish service is deployed and no live CraftFish MCP connection exists in this ChatGPT conversation. Custom MCP connection requires a production-authenticated reachable endpoint and the user's ChatGPT workspace must expose custom MCP connection support; the user must approve/add the connection in ChatGPT.
- Current next actions: implement/test production auth while preserving CraftOS identity; add a stateless free-tier deployment profile with explicit ephemeral-mode diagnostics; keep interactive browser login local unless a secure free-compatible handoff is proven; only then deploy free service and guide the user through ChatGPT connection.
