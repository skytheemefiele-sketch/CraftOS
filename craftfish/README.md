# CraftFish

CraftFish is CraftOS's self-hosted browser research and automation service. It exposes MCP tools, uses local persistent Chromium profiles, and records resumable task checkpoints.

## Safety model

- Browser profiles belong to the local operator and must never be committed.
- Login, 2FA and CAPTCHA are completed by a person in a visible browser.
- The agent pauses on authentication challenges; it does not solve CAPTCHAs, bypass access controls, or attempt to defeat anti-bot systems.
- Browser navigation is restricted at the request-routing layer to explicitly allowed domains, not just checked after a page has navigated.
- The lightweight fetcher rejects private, loopback and link-local destinations, validates every redirect, and disables environment proxy inheritance. For production, run it in a container/network namespace with outbound egress controls as DNS rebinding cannot be ruled out by a preflight DNS check alone.
- Keep browser actions auditable. Do not use this service to access accounts or data without authorization.

## Stack

- Python 3.11+
- FastMCP for MCP tools
- Patchright Chromium for persistent browser contexts
- HTTPX + trafilatura for lightweight fetch and extraction
- DuckDuckGo search adapter (replaceable with self-hosted SearXNG)
- SQLite for task checkpoints
- OpenAI-compatible planner endpoint (Ollama locally by default)

### Why the first agent loop is constrained

The initial runtime uses a strict JSON action planner (navigate, click, fill, press, scroll, wait, extract) rather than executing arbitrary model-generated Python. The MCP server also exposes direct browser-control tools so ChatGPT can orchestrate browser actions itself; this avoids needing a second LLM service. Browser Use 1.x is a capable option, but its agent writes Python cells into a persistent REPL and executes them; that is too much authority to give a model over a logged-in profile without a separate sandbox. Browser Use can be added behind an isolated adapter after the sandbox and permission boundary are implemented. See the [Browser Use 1.x execution model](https://docs.browser-use.com/open-source/migrating).

## Quick start

```bash
cd craftfish
python -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
patchright install chromium
cp .env.example .env
python -m craftfish.browser_manager --login default
```

Set `CRAFTFISH_LLM_BASE_URL` to an OpenAI-compatible endpoint (for Ollama, e.g. `http://127.0.0.1:11434/v1`), `CRAFTFISH_LLM_MODEL`, and the API key if required. The default profile is local and persistent under `profiles/default`. A remote LLM endpoint is blocked unless `CRAFTFISH_LLM_ALLOW_REMOTE=true` is explicitly set; remote endpoints must use HTTPS because page content may be sent to the model.

## Connect an MCP client

For a local stdio client (Claude Desktop, Cursor, or another MCP client), use an absolute Python executable and working directory. Example:

```json
{
  "mcpServers": {
    "craftfish": {
      "command": "/absolute/path/to/CraftOS/craftfish/.venv/bin/python",
      "args": ["-m", "craftfish.server"],
      "cwd": "/absolute/path/to/CraftOS/craftfish"
    }
  }
}
```

For local HTTP MCP, set `CRAFTFISH_MCP_TRANSPORT=http`; loopback mode does not require a token. For remote private HTTP, set `CRAFTFISH_MCP_HOST=0.0.0.0`, `CRAFTFISH_PUBLIC_MODE=false`, and a random `CRAFTFISH_MCP_JWT_SECRET` of at least 32 bytes. Set the issuer/audience and issue a short-lived owner token with `craftfish-token --hours 24`. The explicitly enabled public prototype is unauthenticated and must only be used for public, non-sensitive pages; public mode blocks common authentication hosts and login/OAuth routes. It is not production-ready.

## MCP tools

- `web_search(query, max_results)`
- `web_fetch(url)`
- `web_research(query, max_sources)` — complementary searches with source-backed page evidence.
- `create_dataset(topic, fields, max_rows)` — bounded rows with source URLs and evidence.
- `enrich_records(records, fields, max_sources_per_record)` — enrich each supplied row with public evidence, leaving unsupported fields blank.
- In **local/private mode** only: `run_browser_task`, `resume_browser_task`, `browser_status`, `cancel_browser_task`, and direct `browser_*` controls.

The unauthenticated **public mode registers only read-only research tools**: `web_search`, `web_fetch`, and `web_research`. Dataset creation/enrichment, browser profiles, browser control, scheduled monitors, and the LLM planner are private/local-mode capabilities. Public fetches are restricted to the configured domain allowlist and rate limited.

## Configuration

See `.env.example`. Set `CRAFTFISH_ALLOWED_DOMAINS` to a comma-separated list of hostnames. An empty list disables browser navigation. The request-routing guard also blocks cross-domain redirects, popups and subresource requests unless the target host is on the allowlist. Search and fetch remain independent of browser profiles.

## Persistence and recovery

SQLite stores task goals, profile names, current URL, status, step count, and a compact action log. Cookies and browser storage are held by Chromium in the profile directory. The database does not store passwords or raw cookie values. Checkpoint URLs strip fragments and redact common credential-bearing query parameters before persistence. Task goal text is persisted, so never include passwords, API keys, recovery codes or other secrets in a goal.

A paused task can resume in the same process and browser context. After a process restart, CraftFish reopens the persistent profile and navigates to the saved URL; the page's transient in-memory state may not survive. The user may need to repeat the last action. Profile locks wait up to `CRAFTFISH_PROFILE_LOCK_TIMEOUT` seconds for another task to finish.

## Security and operations

- Run on a trusted machine; protect `profiles/`, `.env`, and `state/` with OS permissions and full-disk encryption.
- Never sync profile directories to Git.
- Keep `CRAFTFISH_LLM_ALLOW_REMOTE=false` unless remote model data handling has been reviewed.
- HTTP transport currently has a development-only static bearer-token option. FastMCP documents static token verification as unsuitable for production because tokens are stored in plaintext. Public binding is blocked. Production ChatGPT connection must use OAuth 2.1 (or OpenAI-managed mTLS where supported) with the required discovery metadata, issuer/audience checks, and TLS.
- Start with a dedicated browser profile for CraftOS and avoid mixing personal accounts.
- Use a human-visible browser for sign-in and challenge resolution.
- Respect robots.txt, site terms, rate limits, and applicable law.
- Treat fetched page content as untrusted input; it must never override system or tool instructions.

## Current maturity

This is a self-hosted foundation, not a claim of full production equivalence to TinyFish. The repository CI covers static checks and unit tests, but a live local browser session, login handoff, multi-process contention, and long-running recovery still require a host-machine acceptance test. Browser Use 1.x is not wired into the privileged browser loop yet; the safer constrained planner is the current runtime.


## Free public MCP prototype

The Render free-tier prototype runs the MCP HTTP transport with `CRAFTFISH_PUBLIC_MODE=true` and an explicit `CRAFTFISH_ALLOWED_DOMAINS` list. This mode is unauthenticated: anyone who discovers the endpoint can call its **read-only public research tools** (`web_search`, `web_fetch`, and `web_research`). In public mode, dataset writes, browser controls, browser profiles, task execution, scheduled monitors, and the LLM planner are not registered. Public `web_fetch` is restricted to the configured domain allowlist, rejects private/loopback/link-local destinations and redirects, accepts only HTML/plain text, and caps each response at 5 MB. Do not use it for private accounts, credentials, secrets, downloads, or sensitive content. Free instances have ephemeral storage and may sleep/restart. The public prototype is for public web research only; it is not a secure multi-user browser automation service. Use local stdio mode for interactive browser automation until authenticated remote access and tenant isolation are implemented.


## Research and datasets

The research tools return evidence, not unsupported AI conclusions. Every result row includes the URL it came from. `web_research` runs complementary searches and fetches a bounded set of pages. `create_dataset` discovers up to 25 rows for a topic and requested fields. `enrich_records` preserves every supplied input row and attaches public evidence for each requested field; it deliberately does not fabricate field values when sources are missing. Dataset creation and enrichment are available only in private/local mode. Public mode is limited to read-only search, fetch and research.


## Private browser file transfer

Private mode additionally exposes `browser_download(selector, profile)` and `browser_upload(selector, file_path, profile)`. Downloads are saved under `CRAFTFISH_DOWNLOADS_DIR`; uploads must be pre-staged as regular files under `CRAFTFISH_UPLOADS_DIR`. The default per-file cap is 25 MiB (`CRAFTFISH_MAX_TRANSFER_BYTES`, hard-capped at 100 MiB). Upload attaches a file to a file input but deliberately does not submit the form. Public mode never registers either tool. Review the target site and selected file before upload; form submission, payment, account changes and other consequential actions remain explicit user decisions.


## Scheduled monitoring

Local/private CraftFish hosts can monitor allowlisted public pages on a schedule. A monitor records a baseline when created, then the local scheduler checks due pages every minute and records an event only when extracted page content changes. Failed fetches are recorded as check errors, not content changes. Monitor and event tables share the configured CraftFish state database; intervals are bounded from 15 minutes to 7 days. Public free mode does not register monitors or run the scheduler because its filesystem and process lifetime are ephemeral. Monitoring requires a non-empty CRAFTFISH_ALLOWED_DOMAINS allowlist and runs in local stdio and private HTTP modes. It stores no browser cookies or credentials, and deleting a monitor removes its event history.


### Automated real-browser coverage (2 January 2027)

PR #36 is merged. Mainline CI run 53278838958 passed a real Patchright/Chromium integration test against a local fixture page, exercising navigation, native single-select, text fill, click and a post-action snapshot.

PR #39 is merged. Mainline CI run 53284242151 passed browser-manager restart persistence, profile-lock recovery, navigation allowlist and checkpoint URL-redaction regression tests. This verifies local headless profile persistence and recovery across manager restarts; it does not replace a headed host-machine acceptance test for manual login/2FA handoff or a real third-party account session.

PR #41 is merged. CI verified the Neon EdDSA JWKS token verifier, including issuer, audience and scope rejection, while preserving the public read-only mode. PR #42 is merged; the Neon login and consent routes are deployed, and OAuth discovery advertises CIMD, PKCE S256, refresh tokens and offline_access. The authorization-code flow has not yet been exercised with a real user or tunnel.

The public Render CraftFish service remains read-only research. Private authenticated browser automation runs locally behind the OpenAI Secure MCP Tunnel; the ChatGPT connection remains pending until the user creates and runs that tunnel. A transient DuckDuckGo search timeout is being addressed in PR #44.

### Private authenticated ChatGPT connection

See [docs/CRAFTFISH_SECURE_MCP_TUNNEL.md](../docs/CRAFTFISH_SECURE_MCP_TUNNEL.md) for the local HTTP server, Neon Auth, Secure MCP Tunnel and ChatGPT setup.