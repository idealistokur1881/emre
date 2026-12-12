#!/bin/bash
# Blender'i sanal ekranda (Xvfb) acar ve MCP soket sunucusunu (localhost:9876) baslatir.
set -e
cd "$(dirname "$0")/.."
if (echo > /dev/tcp/127.0.0.1/9876) 2>/dev/null; then
  echo "Blender MCP zaten calisiyor (port 9876)"; exit 0
fi
LOG="${TMPDIR:-/tmp}/blender-mcp.log"
nohup xvfb-run -a -s "-screen 0 1280x800x24" blender --python tools/blender_mcp_start.py > "$LOG" 2>&1 &
for i in $(seq 1 30); do
  sleep 1
  if (echo > /dev/tcp/127.0.0.1/9876) 2>/dev/null; then
    echo "Blender MCP hazir: localhost:9876 (log: $LOG)"; exit 0
  fi
done
echo "Blender MCP baslamadi, log: $LOG" >&2; exit 1
