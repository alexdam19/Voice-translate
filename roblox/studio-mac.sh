#!/bin/bash
# Sets everything up on a Mac: builds the place file, opens it in Roblox Studio, connects Claude Code to Studio and
# starts Claude on testing the game there. Safe to run again. Usage: bash roblox/studio-mac.sh
set -e
cd "$(dirname "$0")"
MCP="/Applications/RobloxStudio.app/Contents/MacOS/StudioMCP"

missing=0
need() { if ! eval "$1" >/dev/null 2>&1; then echo "MISSING: $2"; missing=1; fi; }
need "command -v node" "Node.js. Install it from https://nodejs.org"
need "command -v claude" "Claude Code. Install it from https://claude.com/claude-code"
need "[ -x '$MCP' ]" "Roblox Studio in Applications, or it is an old version. Install or update it from https://create.roblox.com"
if [ "$missing" = 1 ]; then echo "Install the above, then run this again."; exit 1; fi

echo "Building the game..."
npm install --no-fund --no-audit
npm run place
open Ironcrawl.rbxlx

claude mcp get Roblox_Studio >/dev/null 2>&1 || claude mcp add --transport stdio Roblox_Studio -- "$MCP"

echo
echo "Studio is opening. In its Assistant panel's settings, find the MCP servers and turn on Studio as an MCP server."
read -r -p "Press Return once the game is open and that is on. " _

exec claude "Read README.md. This is IRONCRAWL for Roblox, a 3D game played from inside a giant moving base. It has only ever run in a homemade stand-in (tools/studio.luau), never in real Studio. Ironcrawl.rbxlx is open in Studio, and you are connected through the Roblox_Studio MCP server. Start a play test, read the Output window, and fix every error. Then check the cabin, helm, guns, lifts, map (M), shipyard (B) and crew (P) with screenshots, and check the frame rate. Make fixes in the TypeScript under src/, not in Studio, because 'npm run place' rebuilds the place file and would lose Studio edits; the place has to be reopened in Studio after a rebuild. Never edit src/shared/sim: it is generated, so changes to it go in tools/patches.mjs. Commit fixes to this branch."
