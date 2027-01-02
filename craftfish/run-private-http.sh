#!/usr/bin/env bash
set -euo pipefail

# Run the private browser-control MCP server on loopback only.
# The OpenAI Secure MCP Tunnel connects to this local endpoint.
cd "$(dirname "$0")"

export CRAFTFISH_PUBLIC_MODE=false
export CRAFTFISH_MCP_TRANSPORT=http
export CRAFTFISH_MCP_HOST=127.0.0.1
export CRAFTFISH_MCP_PORT=8000

exec python -m craftfish.server
