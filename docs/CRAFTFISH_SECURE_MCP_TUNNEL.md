# CraftFish private ChatGPT connection

This runbook connects the **local, private CraftFish browser** to ChatGPT through OpenAI's Secure MCP Tunnel. It does not turn the public Render service into a browser-control service.

## Security boundary

- The public Render CraftFish service stays unauthenticated and **read-only** (allowlisted research/search/fetch).
- Private browser automation runs on the user's own computer, bound to `127.0.0.1`.
- Browser profiles, cookies and local downloads stay on that computer.
- The OpenAI tunnel client makes an outbound connection; do not expose port 8000 to the public internet.
- Neon Managed Auth is the public OAuth authorization server. The MCP resource is `http://127.0.0.1:8000/mcp`; this is a stable loopback resource identifier carried through the tunnel, not a public browser URL.
- Never paste a password, browser cookie, Neon secret, or `CONTROL_PLANE_API_KEY` into ChatGPT or a GitHub issue.

## Requirements and account eligibility

1. A ChatGPT **Business or Enterprise/Edu** workspace that supports custom MCP connections, accessed on ChatGPT web. Business setup requires a workspace owner/admin; Enterprise/Edu requires an admin or an authorized role.
2. An OpenAI Platform organization with permission to create/associate a tunnel (Tunnels Read+Manage) and a runtime key with Tunnels Read+Use.
3. The tunnel must be associated with the same ChatGPT workspace that will install the custom app.
4. A computer that can run Python, Chromium and the OpenAI `tunnel-client`.

If the ChatGPT workspace does not support custom MCP connections, this tunnel cannot be added to that workspace. Mobile apps do not provide the custom MCP setup flow.

Official references:
- [Secure MCP Tunnel](https://developers.openai.com/codex/mcp-tunnels/secure-mcp-tunnel)
- [Tunnel client onboarding](https://github.com/openai/tunnel-client/blob/master/docs/onboarding.md)
- [Tunnel client releases](https://github.com/openai/tunnel-client/releases/latest)
- [ChatGPT developer mode and custom MCP apps](https://help.openai.com/en/articles/12584461-developer-mode-apps-and-connectors)

## Install CraftFish locally

From the repository:

```bash
cd craftfish
python -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -e .
python -m patchright install chromium
cp .env.example .env
```

On Windows, activate the virtual environment with `.venv\\Scripts\\Activate.ps1` and run the same Python commands from PowerShell.

Edit `.env` and set:

```dotenv
CRAFTFISH_PUBLIC_MODE=false
CRAFTFISH_MCP_TRANSPORT=http
CRAFTFISH_MCP_HOST=127.0.0.1
CRAFTFISH_MCP_PORT=8000

NEON_AUTH_BASE_URL=https://ep-rough-cloud-bhrai870.neonauth.c-10.eu-central-1.aws.neon.tech/craftos/auth
NEON_AUTH_JWKS_URL=https://ep-rough-cloud-bhrai870.neonauth.c-10.eu-central-1.aws.neon.tech/craftos/auth/.well-known/jwks.json

CRAFTFISH_MCP_BASE_URL=http://127.0.0.1:8000
CRAFTFISH_MCP_RESOURCE=http://127.0.0.1:8000/mcp

# Explicitly allow only the sites this private browser should visit.
CRAFTFISH_ALLOWED_DOMAINS=github.com,openai.com,google.com
```

The Neon URLs are public issuer/JWKS metadata, not credentials. Keep the resource URL exactly aligned with the Neon OAuth MCP resource. If the local port or MCP path changes, update both the CraftFish environment and Neon Auth resource configuration together.

## Start the private MCP server

In terminal 1:

```bash
bash run-private-http.sh
```

The server listens only on `127.0.0.1:8000`. Private HTTP refuses to start without a configured Neon OAuth verifier or the legacy HS256 verifier. The public Render service is not involved.

## Create and run the Secure MCP Tunnel

1. In the OpenAI Platform organization, create a Secure MCP Tunnel and associate it with the target ChatGPT workspace.
2. Create a runtime key with **Tunnels Read+Use**. Do not use a broad admin key for the running tunnel client.
3. Install the latest `tunnel-client` release from the official releases page.
4. In terminal 2, enter the runtime key locally and set the tunnel ID copied from Platform:

```bash
export CONTROL_PLANE_API_KEY='[enter the runtime key locally]'
export CONTROL_PLANE_TUNNEL_ID='[your tunnel ID]'
```

5. Initialize an OAuth-capable HTTP MCP profile and point it at the loopback CraftFish endpoint:

```bash
tunnel-client init \
  --sample sample_mcp_with_dcr \
  --profile craftfish-private \
  --tunnel-id "$CONTROL_PLANE_TUNNEL_ID" \
  --mcp-server-url "http://127.0.0.1:8000/mcp"

tunnel-client doctor --profile craftfish-private --explain
tunnel-client run --profile craftfish-private
```

Keep both terminals running while ChatGPT uses CraftFish. The tunnel client handles protected-resource discovery through the tunnel; Neon Auth remains the public authorization server. Its OAuth discovery must advertise refresh-token support and `offline_access`.

The tunnel client exposes local health/readiness endpoints on its local admin/health listener (default port 8080). Use the CLI's `doctor` output as the primary setup check; do not expose the admin UI or health listener publicly.

## Enable the ChatGPT connection

The Neon OAuth login and consent pages are:

- Login: `https://craftos-mrdk-mrdk.onrender.com/auth/sign-in`
- Consent: `https://craftos-mrdk-mrdk.onrender.com/auth/consent`

These routes are deployed and the Neon OAuth server is enabled. Discovery has been verified to advertise CIMD, authorization-code and refresh-token grants, PKCE S256, EdDSA signing, and the `offline_access` scope. The OAuth resource must be exactly `http://127.0.0.1:8000/mcp`; the server verifies the issuer, EdDSA signature, audience and `openid` scope.

On ChatGPT web, open the workspace's Apps/Connectors settings, add a custom MCP app, choose the Tunnel connection, select/paste the tunnel ID, and configure OAuth. The authorization server should be discovered from the MCP protected-resource metadata and point to Neon Auth. Review the requested scopes and tool permissions before creating the app.

The first user must create the dedicated CraftFish access account through the deployed login page. This is separate from the normal CraftOS application account. After that account is created, tell the project maintainer so public sign-up can be disabled; do not share the password.

## Acceptance checks

Do not call the integration complete until all of these are verified:

- `tunnel-client doctor` passes and the tunnel reports ready.
- ChatGPT completes Neon Auth sign-in and consent, then obtains/refreshes a token.
- The token issuer is the provisioned Neon Auth issuer; the audience is exactly `http://127.0.0.1:8000/mcp`; the required scope is present.
- ChatGPT can call `browser_status`, open an allowlisted test page, fill a test form, click a test control and retrieve a snapshot.
- A browser profile survives a CraftFish process restart on the local machine.
- A disallowed hostname is rejected.
- The public Render CraftFish endpoint remains read-only and exposes no browser-control tools.

Until these checks pass, describe the ChatGPT private browser connection as **pending**, not complete.
