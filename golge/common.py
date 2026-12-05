"""Ortak yardımcılar: palet, toon (cel) materyal, düz gölge materyali, sahte gölge projeksiyonu.

Stil kuralları:
- Gerçek ışık/gölge YOK. Tüm materyaller emission tabanlı "toon" materyal (sabit 3 bant).
- Bantlar, dünya uzayındaki normal ile sabit bir anahtar ışık yönünün nokta çarpımından gelir.
- Tüm yer gölgeleri, güneş yönüne göre zemine yassılaştırılmış opak düz mesh'lerdir.
- Güneş arkadan (+Y) gelir: gölgeler kameraya doğru (-Y) düşer.
  Zemindeki gölge noktası: (x, y - z*SHADOW_K, SHADOW_Z)
"""
import bpy, math

SUN_ELEV_DEG = 40.0
SHADOW_K = 1.0 / math.tan(math.radians(SUN_ELEV_DEG))   # ~1.19
SHADOW_Z = 0.004
# Cel bantları için anahtar ışık yönü (yüzeyden ışığa doğru). Kamera tarafı sol-üst.
KEY_DIR = (-0.45, -0.30, 0.84)

PALETTE = {
    "sidewalk":   "#E9D9BD",
    "sidewalk_line": "#CDBB9B",
    "curb":       "#C9C3B8",
    "road":       "#4A4E57",
    "road_line":  "#F2EEE4",
    "shadow":     "#6E6A86",   # tüm yer gölgeleri (opak)
    "outline":    "#1E1B26",
    # karakter
    "skin":       "#F2C29B",
    "suit":       "#2F4E86",
    "suit_dark":  "#243C68",
    "shirt":      "#FAF7F0",
    "tie":        "#D9433B",
    "hair":       "#3A2A22",
    "shoe":       "#2A2320",
    "watch":      "#E7B83B",
    "glass":      "#1E1B26",
}


def hex_to_lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    def lin(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(lin(v) for v in c)


def _mul(c, m):
    return tuple(min(1.0, v * m) for v in c)


_mat_cache = {}


def toon_mat(name, hex_color, shade=0.70, mid=0.88, hi=1.0):
    """3 bantlı, ışıksız (emission) cel materyal. hex_color sRGB."""
    key = (name, hex_color, shade, mid, hi)
    if key in _mat_cache and _mat_cache[key].name in bpy.data.materials:
        return _mat_cache[key]
    base = hex_to_lin(hex_color)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    dot = nt.nodes.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'
    l = math.sqrt(sum(v * v for v in KEY_DIR))
    dot.inputs[1].default_value = tuple(v / l for v in KEY_DIR)
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'CONSTANT'
    els = ramp.color_ramp.elements
    els[0].position = 0.0; els[0].color = (*_mul(base, shade), 1)
    els[1].position = 0.12; els[1].color = (*_mul(base, mid), 1)
    e = els.new(0.50); e.color = (*_mul(base, hi), 1)
    nt.links.new(geo.outputs['Normal'], dot.inputs[0])
    nt.links.new(dot.outputs['Value'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], em.inputs['Color'])
    nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
    m.diffuse_color = (*base, 1)
    _mat_cache[key] = m
    return m


def flat_mat(name, hex_color):
    """Tek renk, ışıksız materyal (gölgeler, çizgiler, tabelalar için)."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (*hex_to_lin(hex_color), 1)
    nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
    m.diffuse_color = (*hex_to_lin(hex_color), 1)
    return m


def shadow_mat():
    return flat_mat("M_Shadow", PALETTE["shadow"])


def outline_mat():
    """Ters kabuk konturu: arka yüzler şeffaf (Cycles + EEVEE uyumlu), ön yüzler koyu."""
    m = bpy.data.materials.get("M_Outline")
    if m:
        return m
    m = bpy.data.materials.new("M_Outline")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (*hex_to_lin(PALETTE["outline"]), 1)
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(geo.outputs['Backfacing'], mx.inputs['Fac'])
    nt.links.new(em.outputs['Emission'], mx.inputs[1])
    nt.links.new(tr.outputs['BSDF'], mx.inputs[2])
    nt.links.new(mx.outputs['Shader'], out.inputs['Surface'])
    m.use_backface_culling = True
    m.diffuse_color = (*hex_to_lin(PALETTE["outline"]), 1)
    return m


def add_outline(obj, thickness=0.012):
    """Ters kabuk (inverted hull) kontur. Objeye son materyal slotu olarak kontur ekler."""
    if obj.type != 'MESH':
        return
    om = outline_mat()
    if om.name not in [s.material.name for s in obj.material_slots if s.material]:
        obj.data.materials.append(om)
    idx = [s.material.name if s.material else None for s in obj.material_slots].index(om.name)
    mod = obj.modifiers.new("Outline", 'SOLIDIFY')
    mod.thickness = -abs(thickness)
    mod.offset = 1.0
    mod.use_flip_normals = True
    mod.use_rim = False
    mod.material_offset = idx
    mod.material_offset_rim = idx
    for s in obj.material_slots:
        if s.material and s.material != om:
            s.material.use_backface_culling = False


def make_flat_shadow(obj, name=None, z=SHADOW_Z, collection=None):
    """Objenin (modifier'sız) mesh'ini güneş yönünde zemine yassılaştırıp düz gölge objesi döndürür.
    Statik objeler içindir. Obje dünya transformu uygulanmış haliyle projekte edilir."""
    bpy.context.view_layer.update()   # yeni yaratılan objelerde matrix_world güncel olsun
    me = obj.data.copy()
    me.transform(obj.matrix_world)
    for v in me.vertices:
        x, y, zz = v.co
        v.co = (x, y - max(zz, 0.0) * SHADOW_K, z)
    me.materials.clear()
    me.materials.append(shadow_mat())
    sh = bpy.data.objects.new(name or (obj.name + "_Shadow"), me)
    (collection or bpy.context.scene.collection).objects.link(sh)
    return sh


def setup_render(scene, res=(1080, 1920), samples=16, engine='CYCLES'):
    scene.render.engine = 'BLENDER_EEVEE_NEXT' if engine == 'EEVEE' else 'CYCLES'
    cy = scene.cycles
    cy.device = 'CPU'
    cy.samples = samples
    cy.use_adaptive_sampling = False
    cy.use_denoising = False
    cy.max_bounces = 8
    cy.diffuse_bounces = 0
    cy.glossy_bounces = 0
    cy.transmission_bounces = 0
    cy.volume_bounces = 0
    cy.transparent_max_bounces = 8
    cy.caustics_reflective = False
    cy.caustics_refractive = False
    scene.render.use_persistent_data = True
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    scene.eevee.taa_render_samples = samples
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.display_settings.display_device = 'sRGB'
    world = scene.world or bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs['Color'].default_value = (*hex_to_lin("#BFE3F2"), 1)
        bg.inputs['Strength'].default_value = 1.0
    scene.render.fps = 24
