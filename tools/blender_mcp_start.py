# Blender acilisinda MCP addon'unu etkinlestirip soket sunucusunu baslatir.
import bpy, addon_utils

addon_utils.enable("blender_mcp", default_set=True, persistent=True)
bpy.ops.wm.save_userpref()

def _start():
    try:
        bpy.ops.blendermcp.start_server()
        print("[mcp] sunucu baslatildi")
    except Exception as e:
        print("[mcp] baslatma hatasi:", e)
    return None

bpy.app.timers.register(_start, first_interval=1.0)
