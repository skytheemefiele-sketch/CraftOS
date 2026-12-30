# CraftFish hosting and ChatGPT connection plan

Status: architecture prepared; no new Render service, persistent disk, OAuth provider, or deployment has been created.

## Target architecture

CraftFish should be a dedicated CraftOS service, not a process bolted into the existing CraftOS web server.

- **CraftFish MCP web service:** FastMCP streamable HTTP at `/mcp`, in its own Docker-based Render web service.
- **Browser runtime:** Patchright Chromium, one active service instance, persistent profile directories and SQLite task state.
- **Persistent storage:** Render disk mounted at `/var/data`; set `CRAFTFISH_HOME=/var/data`, `CRAFTFISH_PROFILES_DIR=/var/data/profiles`, and `CRAFTFISH_STATE_DB=/var/data/state/craftfish.sqlite3`.
- **ChatGPT orchestration:** ChatGPT uses CraftFish's direct browser tools (`browser_open`, `browser_navigate`, `browser_snapshot`, `browser_screenshot`, `browser_click`, `browser_fill`, `browser_press`, `browser_scroll`, `browser_close`). ChatGPT itself supplies the reasoning and action plan; CraftFish does not need a second hosted LLM.
- **CraftOS integration:** Other CraftOS services can call the same restricted service API after service-to-service authentication is added.

Keep the existing CraftOS Render services unchanged. Render's own guidance recommends separate services for separate apps and states that a persistent disk is attached to only one instance.

## Hosting requirements

The current CraftFish runtime is not ready for public deployment:

1. The static bearer-token verifier is development-only. FastMCP explicitly documents static token verification as unsuitable for production because tokens are stored in plaintext.
2. Public HTTP binding is deliberately blocked in the current code.
3. The CLI login handoff only works with a visible local desktop. A hosted browser needs a protected remote login surface (for example, a short-lived authenticated browser handoff) so the user can complete sign-in without sending passwords through ChatGPT.
4. The browser tools now let ChatGPT inspect pages and perform non-password actions directly. Password fields are blocked from MCP fill/press operations.
5. A production ChatGPT connection needs OAuth 2.1 or OpenAI-managed mTLS, with the required protected-resource and authorization-server discovery, PKCE, issuer/audience checks, token expiry/refresh, and TLS. The existing CraftOS app has its own users/JWT/session system; Neon Auth is not enabled on its production branch. Do not silently replace the existing identity system.
6. The current browser domain allowlist must be explicitly configured. Leave it empty until approved sites are chosen.

## Render sizing and cost estimate

Render's current pricing page lists:

- Web service plan `1c-2g`: 1 CPU / 2 GB RAM, **$25/month**.
- Persistent disk: **$0.25 per GB per month**.
- A 1 GB disk therefore gives an indicative starting total of **$25.25/month**, excluding bandwidth or other usage.

This is the proposed baseline for one browser session and one persistent disk. A 512 MB free instance cannot attach a persistent disk; free services also sleep when idle. Chromium may require more memory for heavier pages or multiple tabs. The disk is single-instance only and disables zero-downtime deploys. These constraints are why I am not creating a free/ephemeral service and pretending it can preserve browser sign-ins.

Sources:
- Render pricing: https://render.com/pricing
- Render persistent disks: https://render.com/docs/disks
- Render compute plans: https://render.com/docs/compute-plans
- Render service types: https://render.com/docs/service-types

## ChatGPT connection requirements

OpenAI's current Help Center says custom MCP server connections are available on ChatGPT Business and Enterprise/Edu on the web, subject to workspace permissions. It documents the flow as Plugins → plus → Add custom MCP server → public HTTPS MCP URL (typically ending in `/mcp`) or Secure MCP Tunnel → configure authentication → review risk warning → create and review tools.

The connection is not something CraftFish can silently install into a ChatGPT conversation. The user must create/approve the custom connection in ChatGPT. If the account/workspace does not expose that option, use an available supported tunnel or wait for access; do not claim the custom MCP app is connected.

Sources:
- ChatGPT custom MCP connection availability and setup: https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt
- OpenAI MCP endpoint/authentication requirements: https://developers.openai.com/plugins/build/mcp-server
- OpenAI OAuth 2.1 requirements: https://developers.openai.com/plugins/build/auth

## Approval gates before hosting

No Render infrastructure has been created. Before creating a paid service and disk, the owner must approve the recurring cost. After the plan is reviewed and approved, deploy and verify the service; do not treat a queued deploy as live.

The next user actions will be:
- Approve or decline the estimated **$25.25/month** baseline plus possible usage.
- Confirm whether ChatGPT web shows **Plugins → Add custom MCP server** in this account/workspace.
- After the protected browser handoff is ready, complete the first browser sign-in directly in that hosted browser window. Never paste passwords or cookies into chat.

## Current maturity

The branch has a self-hosted MCP foundation, hardened public URL fetching, browser allowlist enforcement, persistent profiles, SQLite task checkpoints, and direct ChatGPT-driven browser tools. CI is being rerun after the direct-browser-control and production-auth boundary changes. It is not yet a deployed or production-authenticated TinyFish replacement.
