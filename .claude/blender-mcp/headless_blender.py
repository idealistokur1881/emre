"""Serve the Blender MCP add-on from Blender's Python module, without a window.

Usage: headless_blender.py ADDON_DIR PORT
"""
import sys

import bpy

addon_dir, port = sys.argv[1:3]
sys.path.insert(0, addon_dir)

from blender_mcp_addon.cli import cli_execute  # noqa: E402

bpy.ops.wm.read_homefile(use_factory_startup=True)
# There is no GPU here: Cycles on the CPU is the engine that can render.
bpy.context.scene.render.engine = "CYCLES"
sys.exit(cli_execute(["--host", "127.0.0.1", "--port", port]))
