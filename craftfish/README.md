# CraftFish

CraftFish is CraftOS's self-hosted browser research and automation service. It exposes a small MCP interface, uses local persistent Chromium profiles, and records resumable task checkpoints.

## Safety model

- Browser profiles belong to the local operator and must never be committed.
- Login, 2FA and CAPTCHA are completed by a person in a visible browser.
- The agent pauses on authentication challenges; it does not solve CAPTCHAs, bypass access controls, or attempt to defeat anti-bot systems.
- Restrict automation to explicitly allowed domains. Use the least-privileged account possible.
- Keep browser actions auditable. Do not use this service to access accounts or data without authorization.

## Stack

- Python 3.11+
- FastMCP for MCP tools
- Patchright Chromium for persistent browser contexts
- HTTPX + trafilatura for lightweight fetch and extraction
- DuckDuckGo search adapter (replaceable with self-hosted SearXNG)
- SQLite for task checkpoints
- OpenAI-compatible planner endpoint (Ollama locally or a compatible cloud endpoint)

Browser-Use is intentionally not a hard runtime dependency in this first vertical slice: its agent API changes frequently. The browser planner is behind a small adapter boundary so Browser-Use can be added without coupling MCP tools or persistence to its internals.

## Quick start

```bash
cd craftfish
python -m venv .venv
source .venv/bin/activate
pip install -e .
patchright install chromium
cp .env.example .env
python -m craftfish.browser_manager --login default
```

Set `CRAFTFISH_LLM_BASE_URL` to an OpenAI-compatible endpoint (for Ollama, e.g. `http://127.0.0.1:11434/v1`), `CRAFTFISH_LLM_MODEL`, and the API key if required. The default profile is local and persistent under `profiles/default`.

Run the MCP server:

```bash
python -m craftfish.server
```

## MCP tools

- `web_search(query, max_results)`
- `web_fetch(url)`
- `run_browser_task(goal, profile, max_steps)`
- `resume_browser_task(task_id)`
- `browser_status(profile)`
- `cancel_browser_task(task_id)`

The browser agent uses a constrained action schema (navigate, click, fill, press, scroll, wait, extract). It does not run arbitrary JavaScript from the model. The initial implementation is deliberately conservative; add site-specific adapters only where permitted.

## Configuration

See `.env.example`. Set `CRAFTFISH_ALLOWED_DOMAINS` to a comma-separated list. An empty list disables browser navigation until the operator explicitly configures domains. Search and fetch remain independent of browser profiles.

## Persistence and recovery

SQLite stores task goals, profile names, current URL, status, step count, and a compact action log. Cookies and browser storage are held by Chromium in the profile directory. The database does not store passwords or raw cookie values.

A paused task can resume in the same process and browser context. After a process restart, CraftFish reopens the persistent profile and navigates to the saved URL; the page's transient in-memory state may not survive. The user may need to repeat the last action.

## Security and operations

- Run on a trusted machine; protect `profiles/`, `.env`, and `state/` with OS permissions and full-disk encryption.
- Never sync profile directories to Git.
- Do not expose the MCP HTTP transport publicly without authentication and TLS.
- Start with a dedicated browser profile for CraftOS and avoid mixing personal accounts.
- Use a human-visible browser for sign-in and challenge resolution.
- Respect robots.txt, site terms, rate limits, and applicable law.
- Treat fetched page content as untrusted input; it must never override system or tool instructions.

## Current maturity

This is the first repository foundation, not a claim of production equivalence to TinyFish. Before broad use, complete the test suite, threat-model review, per-site permissions, browser compatibility checks, and long-running task tests.
