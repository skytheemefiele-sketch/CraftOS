# CraftFish hosting and ChatGPT connection

> **SUPERSEDED for private ChatGPT access.** This document retains historical deployment notes only. The current private connection is Neon OAuth (EdDSA) plus the OpenAI Secure MCP Tunnel. Follow [CRAFTFISH_SECURE_MCP_TUNNEL.md](CRAFTFISH_SECURE_MCP_TUNNEL.md). Do not use the legacy HS256 remote bearer-token instructions below as the production ChatGPT connection path. The public Render endpoint remains read-only research.

## Current deployment

- Render service: `craftfish-public` (free web service).
- MCP endpoint: `https://craftfish-public.onrender.com/mcp`.
- Deployment source: the CraftOS repository's `craftfish/` directory.
- Transport: FastMCP Streamable HTTP.
- Public mode is unauthenticated by design. Treat the endpoint as public.
- Free Render instances sleep while idle and use ephemeral storage. Do not rely on browser profiles, cookies, SQLite checkpoints, or local files surviving sleep, restart, or redeploy.

A plain GET to `/mcp` may return HTTP 406 because Streamable HTTP expects MCP negotiation headers and an initialize request. That response alone is not an MCP connection test.

## Public-mode tool boundary

When `CRAFTFISH_PUBLIC_MODE=true`, CraftFish registers only read-only public research tools:

- `web_search(query, max_results)`
- `web_fetch(url)`
- `web_research(query, max_sources)`

The public endpoint does **not** register browser controls, browser profiles, task execution, resume/cancel operations, or the LLM planner. This keeps the unauthenticated endpoint limited to public research.

Public `web_fetch`:
- is restricted to `CRAFTFISH_ALLOWED_DOMAINS` (exact hosts and subdomains);
- rejects private, loopback, link-local, credential-bearing and nonstandard-port URLs;
- validates every redirect;
- accepts HTML/plain text only;
- caps response bodies at 5 MB and extracted text at 30,000 characters;
- applies a shared 60-requests-per-minute process limit;
- disables environment proxy inheritance.

DNS preflight alone cannot completely prevent DNS rebinding. A production deployment still needs outbound network egress controls. Public users must not send private URLs, account links, credentials, tokens, or sensitive content.

## Local browser automation

Run CraftFish in local/private mode (`CRAFTFISH_PUBLIC_MODE=false`) with a local stdio MCP client to use the constrained planner and direct Patchright browser controls. The local mode supports persistent profiles and human-visible login handoff. Keep profiles, cookies, and the SQLite database on a trusted machine with appropriate OS permissions and disk encryption.

Do not expose local browser controls on the unauthenticated public endpoint. Hosted multi-user browser automation requires authentication, per-user profile isolation, audit trails, request limits, and a protected human login handoff.

## ChatGPT connection

A private plugin can connect to the verified Streamable HTTP endpoint using `mcp.json`:

```json
{
  "$schema": "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
  "mcpServers": {
    "craftfish": {
      "type": "streamable-http",
      "url": "https://craftfish-public.onrender.com/mcp"
    }
  }
}
```

The user must explicitly install/connect the private plugin in ChatGPT. Creating a plugin does not silently attach it to an existing conversation. After connection, verify that only `web_search`, `web_fetch` and `web_research` are exposed before claiming success.

This public connector is for public web research only. It does not provide browser automation, private-account access, login, or authenticated multi-tenant service access. The current private mode uses a single-owner short-lived bearer JWT. A multi-user production browser-automation connector still needs OAuth 2.1 (or an equivalent managed identity flow), per-user profile isolation, audit trails, token rotation and TLS.

## Free-plan constraints

- Do not upgrade the Render service or add a paid disk.
- Expect cold starts and idle sleep.
- Do not promise durable profile/session persistence.
- Keep public data handling explicit and disclose that fetched page content is untrusted input.
- Respect site terms, robots.txt, rate limits, and applicable law.

## Verification status

- The Render service is deployed and its FastMCP process has been observed starting successfully.
- HTTP GET to `/mcp` returned 406, consistent with an endpoint awaiting MCP negotiation; this is not a successful MCP initialize handshake.
- The source branch has unit tests for domain restrictions, public-mode tool exposure, response limits, and browser security controls.
- A live ChatGPT plugin connection has **not** yet been verified. Do not describe CraftFish as connected to this assistant until the user completes the plugin connection and tool discovery succeeds.


## Authenticated remote private mode

The public Render endpoint remains read-only and unauthenticated. Do not change its CRAFTFISH_PUBLIC_MODE=true setting.

A separate private HTTP deployment can expose the full browser toolset behind a signed, short-lived HS256 JWT. Configure CRAFTFISH_PUBLIC_MODE=false, CRAFTFISH_MCP_TRANSPORT=http, CRAFTFISH_MCP_HOST=0.0.0.0, CRAFTFISH_MCP_JWT_SECRET (a randomly generated secret of at least 32 bytes), CRAFTFISH_MCP_JWT_ISSUER (the exact issuer used in tokens), and CRAFTFISH_MCP_JWT_AUDIENCE (craftfish-mcp unless deliberately changed).

A non-loopback private HTTP listener refuses to start without the JWT secret. Tokens are signed with HS256 and checked for issuer, audience, expiry and the craftfish:use scope. Generate a 24-hour owner token on a trusted machine with craftfish-token --hours 24; do not put the signing secret in the MCP client. Rotate the secret to revoke every outstanding token.

This is a single-owner bearer-JWT setup, not a multi-tenant OAuth authorization server. Do not expose it to multiple users without per-user identity, profile isolation and audit controls. Keep the public and private services separate. Browser profiles and the task database on Render Free remain ephemeral; local stdio mode is preferred when persistent browser sessions are required.

A remote MCP client must send Authorization: Bearer followed by the short-lived JWT over HTTPS. The current public CraftFish connector remains limited to public research; a successful authenticated ChatGPT connection and browser-tool discovery must be verified separately before calling it connected.
