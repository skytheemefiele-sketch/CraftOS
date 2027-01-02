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

For local HTTP MCP, set `CRAFTFISH_MCP_TRANSPORT=http`, generate a high-entropy token and place it in `CRAFTFISH_MCP_AUTH_TOKEN`. The server binds to `127.0.0.1:8000` by default. The explicitly enabled public prototype is unauthenticated and must only be used for public, non-sensitive pages; public mode blocks common authentication hosts and login/OAuth routes. It is not production-ready.

## MCP tools

- `web_search(query, max_results)`
- `web_fetch(url)`
- `web_research(query, max_sources)` — complementary searches with source-backed page evidence.
- `create_dataset(topic, fields, max_rows)` — bounded rows with source URLs and evidence.
- `enrich_records(records, fields, max_sources_per_record)` — enrich each supplied row with public evidence, leaving unsupported fields blank.
- In **local/private mode** only: `run_browser_task`, `resume_browser_task`, `browser_status`, `cancel_browser_task`, direct `browser_*` controls, and scheduled monitor tools (`create_monitor`, `list_monitors`, `check_monitor_now`, `list_monitor_events`, `delete_monitor`).

The unauthenticated **public mode registers only read-only research tools**: `web_search`, `web_fetch`, `web_research`, `create_dataset`, and `enrich_records`. Public fetches are restricted to the configured domain allowlist. Browser profiles, browser control, and the LLM planner are not exposed by the public MCP endpoint.

## Configuration

See `.env.example`. Set `CRAFTFISH_ALLOWED_DOMAINS` to a comma-separated list of hostnames. An empty list disables browser navigation. The request-routing guard also blocks cross-domain redirects, popups and subresource requests unless the target host is on the allowlist. Search and fetch remain independent of browser profiles.

## Persistence and recovery

SQLite stores task goals, profile names, current URL, status, step count, and a compact action log. Cookies and browser storage are held by Chromium in the profile directory. The database does not store passwords or raw cookie values.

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

The Render free-tier prototype runs the MCP HTTP transport with `CRAFTFISH_PUBLIC_MODE=true` and an explicit `CRAFTFISH_ALLOWED_DOMAINS` list. This mode is unauthenticated: anyone who discovers the endpoint can call its **read-only public research tools** (`web_search` and `web_fetch`). In public mode, browser controls, browser profiles, task execution, and the LLM planner are not registered. Public `web_fetch` is restricted to the configured domain allowlist, rejects private/loopback/link-local destinations and redirects, accepts only HTML/plain text, and caps each response at 5 MB. Do not use it for private accounts, credentials, secrets, downloads, or sensitive content. Free instances have ephemeral storage and may sleep/restart. The public prototype is for public web research only; it is not a secure multi-user browser automation service. Use local stdio mode for interactive browser automation until authenticated remote access and tenant isolation are implemented.


## Research and datasets

The research tools return evidence, not unsupported AI conclusions. Every result row includes the URL it came from. `web_research` runs complementary searches and fetches a bounded set of pages. `create_dataset` discovers up to 25 rows for a topic and requested fields. `enrich_records` preserves every supplied input row and attaches public evidence for each requested field; it deliberately does not fabricate field values when sources are missing. In public mode, page fetches are restricted to `CRAFTFISH_ALLOWED_DOMAINS`; use local/private mode with an operator-reviewed allowlist for broader research.


## Scheduled monitoring

Local/private CraftFish hosts can monitor allowlisted public pages on a schedule. A monitor records a baseline when it is created, then the local scheduler checks due pages every minute and records an event only when the extracted page content changes. The SQLite monitor and event tables share the configured CraftFish state database. Intervals are bounded from 15 minutes to 7 days. The public free deployment does not run a background scheduler because its filesystem and uptime are not durable; use a continuously running local/private host for scheduled checks. Notifications are currently surfaced as monitor events for the connected assistant to retrieve, not pushed as email or phone alerts.


## Scheduled monitoring (private mode)

Private CraftFish can register URL monitors with intervals from 15 minutes to 7 days. A lightweight in-process scheduler checks due public pages and records changed-content events in SQLite; call the monitor event-list tool to retrieve them. The process must remain running for scheduled checks, and alerts are currently retrievable MCP events rather than email or push notifications. Public free mode does not register the scheduler because its filesystem and process lifetime are ephemeral.
