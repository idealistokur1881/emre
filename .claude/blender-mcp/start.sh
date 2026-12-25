#!/usr/bin/env bash
# Runs the official Blender MCP server (https://projects.blender.org/lab/blender_mcp).
#
# On your own computer it connects to the Blender you have open, with the MCP add-on enabled.
# In a Claude Code cloud session there is no Blender window, so a headless one is started first.
# stdout belongs to the MCP protocol: send everything else to stderr or a log file.
set -euo pipefail

REV=dbbf836ad4b1025f14a2b3b504c43903f39e0b04
BPY=5.3.1
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CACHE="${XDG_CACHE_HOME:-$HOME/.cache}/blender-mcp"
SRC="$CACHE/$REV"
PORT="${BLENDER_MCP_PORT:-9876}"

if [ ! -d "$SRC" ]; then
  mkdir -p "$CACHE"
  TMP="$(mktemp -d "$CACHE/tmp.XXXXXX")"
  {
    git -C "$TMP" init -q
    git -C "$TMP" fetch -q --depth 1 https://projects.blender.org/lab/blender_mcp.git "$REV"
    git -C "$TMP" checkout -q FETCH_HEAD
  } >&2
  mv -T "$TMP" "$SRC" 2>/dev/null || rm -rf "$TMP"
fi

if [ "${CLAUDE_CODE_REMOTE:-}" = true ] && ! (exec 3<>"/dev/tcp/127.0.0.1/$PORT") 2>/dev/null; then
  setsid uv run --no-project --python 3.13 --with "bpy==$BPY" \
    python "$HERE/headless_blender.py" "$SRC/addon" "$PORT" \
    </dev/null >"$CACHE/blender.log" 2>&1 &
fi

exec uvx --python 3.13 --from "$SRC/mcp" blender-mcp
