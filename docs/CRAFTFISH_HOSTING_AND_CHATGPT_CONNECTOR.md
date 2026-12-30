# CraftFish hosting and ChatGPT connection plan

Status: CraftFish has a separate Render free-tier public prototype and a connected CraftOS MCP tool. No paid resource, persistent disk, OAuth provider, or existing CraftOS service has been created or changed.

## Target architecture

CraftFish should be a dedicated CraftOS service, not a process bolted into the existing CraftOS web server.

- **CraftFish MCP web service:** FastMCP streamable HTTP at `/mcp`, in its own Render web service.
- **Browser runtime:** Patchright Chromium with one active service instance.
- **ChatGPT orchestration:** ChatGPT supplies the reasoning and action plan and uses CraftFish's direct browser tools; a second hosted LLM is not required.
- **CraftOS integration:** Other CraftOS services can call the same restricted service API after service-to-service authentication is added.

Keep existing CraftOS Render services unchanged.

## Free-plan decision and limitations

The user explicitly chose to keep CraftFish on Render's free plan. Do not create or upgrade to a paid service or add a paid disk.

Render free web services have an ephemeral filesystem, no persistent disk, limited memory, and sleep when idle. Therefore:
- Chromium profiles, Google sign-in sessions, cookies, and SQLite task checkpoints cannot be relied on to survive restarts, redeploys, or service suspension.
- A free instance is not a reliable persistent browser host and may run out of memory on Chromium pages.
- Free hosting can be used for a stateless MCP/API prototype or lightweight public search/fetch after production authentication is implemented. It must not be presented as a durable TinyFish replacement.
- Do not store user credentials, browser profiles, or session cookies in ephemeral service storage as if they were durable.
- The service must report its degraded/ephemeral mode clearly and avoid promising session persistence.

## Production blockers before any public deployment

The current CraftFish runtime is a limited unauthenticated prototype, not ready for sensitive or production use:

1. The static bearer-token verifier is development-only. FastMCP documents static token verification as unsuitable for production because tokens are stored in plaintext.
2. Public HTTP binding is enabled only by the explicit `CRAFTFISH_PUBLIC_MODE=true` prototype flag; it has no authentication and is restricted to non-sensitive public browsing.
3. The CLI login handoff only works with a visible local desktop. A hosted browser needs a protected remote login surface so the user can complete sign-in without sending passwords through ChatGPT.
4. Browser tools allow page inspection and non-password actions. Password fields are blocked from MCP fill/press operations.
5. A production ChatGPT connection needs OAuth 2.1 or supported OpenAI-managed mTLS, with discovery metadata, PKCE, issuer/audience checks, token expiry/refresh, and TLS. Preserve CraftOS's existing identity system; do not silently replace it.
6. The browser domain allowlist must be explicitly configured. Leave it empty until approved sites are chosen.

No deployment should bypass these controls simply to make a free URL available.

## ChatGPT connection requirements

OpenAI documents custom MCP connections for supported ChatGPT Business and Enterprise/Edu web workspaces, subject to workspace permissions. The user must create and approve the connection in ChatGPT; CraftFish cannot silently install itself into this conversation. The current conversation does not have a verified live CraftFish MCP connection, so do not claim that it is connected.

When the authenticated endpoint is ready, the user can add the custom MCP server from ChatGPT's Plugins / custom MCP connection flow if that capability is available in their workspace. Otherwise, use a supported secure tunnel if available. Never ask the user to paste passwords or browser cookies into chat.

Sources:
- Render pricing and free service details: https://render.com/pricing
- Render persistent disks: https://render.com/docs/disks
- Render service types: https://render.com/docs/service-types
- ChatGPT custom MCP connection setup: https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt
- OpenAI MCP endpoint/authentication requirements: https://developers.openai.com/plugins/build/mcp-server
- OpenAI OAuth 2.1 requirements: https://developers.openai.com/plugins/build/auth

## Next implementation steps

1. Implement and test production-grade OAuth 2.1 against CraftOS's existing user/session identity, or use a supported OpenAI-managed mTLS path.
2. Add a free-tier deployment profile that is stateless by design, disables hosted browser profile persistence, and exposes health/ephemeral-mode diagnostics.
3. Add a protected, short-lived browser login handoff only if a safe free-tier-compatible design can be demonstrated; otherwise keep interactive browser login local.
4. Deploy only after the public auth boundary is verified. Do not spend money or upgrade the Render plan.
5. Connect it in ChatGPT only after the endpoint and account/workspace support are confirmed by the user.

## Current maturity

The branch contains the self-hosted MCP foundation, public URL fetch hardening, browser allowlist enforcement, persistent local profiles, SQLite task checkpoints, and direct ChatGPT-driven browser tools. Its Render free-tier prototype is deployed at `https://craftfish-public.onrender.com/mcp`. The public mode is unauthenticated and must be limited to public, non-sensitive browsing; login/OAuth hosts and routes are now blocked in public mode. Latest verified PR #9 CI run passed on commit `05974a98c8a64168001539dfb8356579c4205b39`. The code is not production-authenticated and is not yet a verified TinyFish replacement.


## Free-tier unauthenticated prototype decision (2026-12-30)

CraftFish is intentionally separate from CraftOS user authentication for the first connection test. Its Render free-tier deployment uses explicit `CRAFTFISH_PUBLIC_MODE=true`, no bearer token, and a strict domain allowlist. This is a public unauthenticated endpoint: do not store credentials, log into Google, or use any private account through it. Free filesystem state is ephemeral; profiles and task state may disappear on sleep/restart/redeploy. The service is intended only for public research and non-sensitive browser workflows. The user must add the public MCP URL to ChatGPT using the account's custom MCP/app connection UI; the assistant cannot silently attach a new MCP server to the current chat. No paid resources, persistent disk, or existing CraftOS service changes are authorized.


## Public-mode browser restrictions (2026-12-30)

The unauthenticated public prototype now rejects common authentication hosts (Google Accounts, Microsoft sign-in, OpenAI auth) and login/sign-in/OAuth/authorization/checkpoint routes before navigation, including redirects and subresource requests. The same policy applies to direct browser controls and the constrained task runner. This is a defence-in-depth restriction only: it does not replace authentication, tenant isolation, or outbound network controls. Keep private-account workflows on a trusted local instance with authentication until a proper OAuth boundary is implemented.
