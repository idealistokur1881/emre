"""Kareleri render eder: python render.py SAHNE.blend CIKTI_DIZINI [baslangic bitis]"""
import sys, os, bpy
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
blend, outdir = argv[0], argv[1]
bpy.ops.wm.open_mainfile(filepath=blend)
sc = bpy.context.scene
if len(argv) >= 4:
    sc.frame_start, sc.frame_end = int(argv[2]), int(argv[3])
sc.render.engine = 'CYCLES'
sc.cycles.samples = int(os.environ.get("SAMPLES", "16"))
sc.render.resolution_x, sc.render.resolution_y = 1080, 1920
sc.render.resolution_percentage = int(os.environ.get("PCT", "100"))
sc.render.use_persistent_data = True
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGB'
sc.render.image_settings.compression = 15
sc.render.use_overwrite = False      # kaldığı yerden devam
sc.render.use_placeholder = True
os.makedirs(outdir, exist_ok=True)
sc.render.filepath = os.path.join(os.path.abspath(outdir), "f_####")
bpy.ops.render.render(animation=True)
