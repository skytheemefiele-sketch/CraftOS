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
- CI was extended to install CraftFish's Python package, run pytest and run Ruff before the existing Node/CraftOS acceptance pipeline.
- First CI run `52742561578` installed dependencies and passed all 5 Python tests, then failed Ruff on two lint findings. Both findings were fixed in follow-up commits. A subsequent run `52742731016` was started for the updated head; its final result still needs verification.
- Current implementation is a first vertical-slice foundation, not yet a verified production-equivalent replacement for TinyFish. No live browser task, login handoff, or full end-to-end browser run has been verified.
- Browser-Use is not yet a hard dependency. The initial planner uses an OpenAI-compatible chat-completions interface (local Ollama by default) to avoid coupling to a changing Browser-Use API. Evaluate and integrate Browser-Use behind the planner interface only after checking its current API.
- Patchright is used as a persistent browser engine, not as a way to bypass CAPTCHAs, access controls or anti-bot protections. Human login/2FA/CAPTCHA handling must remain manual.
- Browser navigation is disabled until `CRAFTFISH_ALLOWED_DOMAINS` is configured. Profile data, cookies and local storage must remain local and gitignored.
- Known hardening work remains: block out-of-allowlist top-level navigation before it occurs (including link/form redirects), review web-fetch SSRF protections, protect page text from accidental disclosure to remote LLM endpoints, test task recovery after process restart, and add local-site integration tests.
- PR #9 is a draft and not merge-ready. Do not merge it yet.

## Immediate next steps

1. Verify latest PR #9 head SHA and latest GitHub Actions result; fix any remaining CI failures.
2. Review/fix CraftFish async lifecycle, profile locking, navigation allowlist enforcement (including link/form redirects), task resume after process restart, and secret-safe logs.
3. Add integration tests with a local test website and a fake OpenAI-compatible planner; do not require paid API calls.
4. Add a clear profile setup and status workflow, and verify manual authentication handoff/resume.
5. Add a Browser-Use adapter only after checking its current API and licensing; keep the planner provider-neutral.
6. Document local MCP configuration for ChatGPT/other MCP clients, plus safe HTTP transport/authentication if remote clients are supported.
7. Run the full CraftOS Node tests, typecheck, production build and browser acceptance after Python checks pass.
8. Convert PR #9 from draft only after all checks and security review pass. Keep PR #8 and #9 separate.
9. Do not merge either PR without approval.

## Craft Motion / AI training continuation

- Craft Motion is intended to feel like a professional 2D animation studio (Toon Boom / Adobe Animate / Moho): landscape-first, adjustable panels, maximum drawing space, distinct tool icons, no hidden features.
- Manual drawing and frame-by-frame animation remain first-class. AI augments the artist and returns editable native project content; no flattened video should be misrepresented as editable animation.
- Support existing/new characters, optional rigs, style and character consistency, scoped edits, native project patches, non-destructive preview/apply and undo.
- Keep raster and vector outputs accurately distinguished. PR #8 currently expects native-vector output; layered-raster support remains a known design gap to resolve explicitly.
- Model strategy: pretrained models + task routing + deterministic native project engine + optional targeted LoRAs. Do not attempt to train every model or pretrain foundation models from scratch in a six-hour Colab session.
- First T4 pilot was SDXL Base LoRA, but the previous Tesla T4 run exited with code -9 and produced no checkpoint. Do not claim successful training. The master Colab notebook and dataset/model registry must be checked against live branch content before use.
- User wants approved artifacts/checkpoints saved to Google Drive. Google is connected to TinyFish, but the most recent attempt to verify Colab was blocked by TinyFish wallet balance; Google connection itself was confirmed, Colab runtime was not.
- Dataset rights remain mandatory: no creator/character art or scraped media for training without explicit permission; separate license/consent manifests and asset-level review are required.

## Operating rules

- Work autonomously and keep delivering merge-ready increments where possible.
- Verify repository content and CI from live GitHub state; never claim tests, training, merge or deployment succeeded without evidence.
- Preserve separate PR boundaries and existing work.
- No paid service, model spend, deployment or merge without approval.
- If blocked, state the exact blocker and the smallest action needed.
- Update this save-state file whenever a substantial milestone, branch/PR change, test result, training result or blocker changes.
