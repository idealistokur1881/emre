"""Karakter (aceleci iş adamı) ve onun canlı gölgesi için obje-hiyerarşisi rig'i.
Karakter +X yönüne bakar, ayak tabanı orijinde. Eklemler Empty, parçalar mesh."""
import bpy, bmesh, math
from mathutils import Vector, Matrix
from common import toon_mat, flat_mat, shadow_mat, add_outline, PALETTE

OUT = 0.011  # kontur kalınlığı


def _link(ob, col):
    col.objects.link(ob)
    return ob


def ellipsoid_mesh(name, rx, ry, rz, center=(0, 0, 0), segs=20, rings=12, flatten_below=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    for v in bm.verts:
        v.co.x = v.co.x * rx + center[0]
        v.co.y = v.co.y * ry + center[1]
        v.co.z = v.co.z * rz + center[2]
        if flatten_below is not None and v.co.z < flatten_below:
            v.co.z = flatten_below
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return me


def capsule_mesh(name, r, length, segs=18, rings=12, sx=1.0, sy=1.0):
    """Üst küre merkezi z=0'da, alt küre merkezi z=-length'te; -Z boyunca uzanır."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=r)
    for v in bm.verts:
        if v.co.z < 0:
            v.co.z -= length
        v.co.x *= sx
        v.co.y *= sy
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return me


def cone_mesh(name, r, h, segs=12):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=0.0, depth=h)
    for v in bm.verts:
        v.co.z += h / 2
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return me


class Rig:
    def __init__(self, prefix, shadow, col):
        self.p = prefix
        self.shadow = shadow
        self.col = col
        self.j = {}      # eklemler / animasyonlu objeler

    def mat(self, key):
        if self.shadow:
            return shadow_mat()
        return toon_mat("M_" + key, PALETTE[key])

    def empty(self, name, parent=None, loc=(0, 0, 0)):
        e = bpy.data.objects.new(self.p + name, None)
        e.empty_display_size = 0.05
        _link(e, self.col)
        if parent is not None:
            e.parent = parent
        e.location = loc
        self.j[name] = e
        return e

    def part(self, name, me, parent, loc=(0, 0, 0), key="suit", outline=True, rot=(0, 0, 0), thick=OUT):
        ob = bpy.data.objects.new(self.p + name, me)
        _link(ob, self.col)
        ob.parent = parent
        ob.location = loc
        ob.rotation_euler = rot
        me.materials.append(self.mat(key))
        if outline and not self.shadow:
            add_outline(ob, thick)
        self.j[name] = ob
        return ob


def build_character(prefix, shadow=False, col=None):
    col = col or bpy.context.scene.collection
    R = Rig(prefix, shadow, col)
    root = R.empty("root")
    hips = R.empty("hips", root, (0, 0, 0.86))

    # ---- bacaklar ----
    for side, sy in (("n", -0.10), ("f", 0.10)):
        hj = R.empty("hip_" + side, hips, (0, sy, 0))
        R.part("thigh_" + side, capsule_mesh("thigh", 0.088, 0.36), hj, key="suit_dark" if side == "f" else "suit")
        kn = R.empty("knee_" + side, hj, (0, 0, -0.38))
        R.part("shin_" + side, capsule_mesh("shin", 0.075, 0.33), kn, key="suit_dark" if side == "f" else "suit")
        an = R.empty("ankle_" + side, kn, (0, 0, -0.39))
        R.part("shoe_" + side, ellipsoid_mesh("shoe", 0.16, 0.075, 0.065, center=(0.06, 0, -0.035),
                                               flatten_below=-0.088), an, key="shoe")

    # ---- gövde ----
    spine = R.empty("spine", hips, (0, 0, 0))
    R.part("torso", capsule_mesh("torso", 0.21, 0.40, segs=24, rings=14, sx=0.82), spine, (0, 0, 0.42), key="suit")
    R.part("shirt", ellipsoid_mesh("shirt", 0.05, 0.085, 0.13, center=(0, 0, 0)), spine, (0.15, 0, 0.47), key="shirt",
           thick=0.006)
    R.part("tie", ellipsoid_mesh("tie", 0.035, 0.04, 0.17), spine, (0.175, 0, 0.30), key="tie", rot=(0, -0.12, 0),
           thick=0.006)
    R.part("neckm", capsule_mesh("neck", 0.065, 0.06), spine, (0.0, 0, 0.66), key="skin", outline=False)

    # ---- kafa ----
    neck = R.empty("neck", spine, (0.0, 0, 0.64))
    head = R.empty("head", neck, (0.03, 0, 0.25))
    R.part("skull", ellipsoid_mesh("skull", 0.25, 0.24, 0.26, segs=28, rings=18), head, key="skin")
    R.part("nose", ellipsoid_mesh("nose", 0.075, 0.055, 0.055), head, (0.255, -0.0, -0.03), key="skin", thick=0.008)
    R.part("ear_n", ellipsoid_mesh("ear", 0.045, 0.03, 0.06), head, (-0.01, -0.235, 0.0), key="skin", thick=0.007)
    R.part("ear_f", ellipsoid_mesh("ear", 0.045, 0.03, 0.06), head, (-0.01, 0.235, 0.0), key="skin", thick=0.007)
    R.part("hair", ellipsoid_mesh("hair", 0.245, 0.25, 0.16, center=(0, 0, 0)), head, (-0.05, 0, 0.13), key="hair")
    for i, (x, ang, h) in enumerate(((0.06, 0.35, 0.16), (-0.05, -0.1, 0.19), (-0.15, -0.5, 0.15))):
        R.part("tuft%d" % i, cone_mesh("tuft", 0.06, h), head, (x, 0, 0.24), key="hair", rot=(0, ang, 0), thick=0.008)
    if not shadow:
        for side, sy in (("n", -0.095), ("f", 0.095)):
            d = Vector((0.88, sy * 4.2, 0.26)).normalized()
            R.part("eye_" + side, ellipsoid_mesh("eye", 0.035, 0.055, 0.07), head, tuple(d * 0.225), key="shirt",
                   thick=0.006)
            R.part("pupil_" + side, ellipsoid_mesh("pupil", 0.02, 0.024, 0.03), head, tuple(d * 0.262), key="glass",
                   outline=False)
            br = R.empty("brow_" + side, head, tuple(d * 0.235 + Vector((0.0, 0, 0.095))))
            R.part("browm_" + side, capsule_mesh("brow", 0.017, 0.07), br, (0, -0.035 if side == "n" else 0.035, 0),
                   key="hair", rot=(math.radians(90 if side == "n" else -90), 0, 0), outline=False)
        mo = R.empty("mouth", head, (0.225, -0.02, -0.12))
        R.part("mouthm", ellipsoid_mesh("mouth", 0.03, 0.065, 0.022), mo, key="outline", outline=False)
        sw = R.empty("sweat", head, (0.02, -0.27, 0.16))
        swm = ellipsoid_mesh("sweat", 0.03, 0.02, 0.045)
        R.part("sweatm", swm, sw, key="shirt", thick=0.005)
        R.j["sweatm"].data.materials[0] = flat_mat("M_Sweat", "#8FD3F5")

    # ---- kollar ----
    for side, sy in (("n", -0.235), ("f", 0.235)):
        sh = R.empty("sh_" + side, spine, (0.0, sy, 0.55))
        R.part("uarm_" + side, capsule_mesh("uarm", 0.062, 0.26), sh, key="suit_dark" if side == "f" else "suit")
        el = R.empty("el_" + side, sh, (0, 0, -0.28))
        R.part("farm_" + side, capsule_mesh("farm", 0.056, 0.22), el, key="suit_dark" if side == "f" else "suit")
        R.part("cuff_" + side, ellipsoid_mesh("cuff", 0.06, 0.06, 0.03), el, (0, 0, -0.25), key="shirt", thick=0.006)
        hd = R.empty("hand_" + side, el, (0, 0, -0.29))
        R.part("handm_" + side, ellipsoid_mesh("hand", 0.07, 0.06, 0.075), hd, (0.0, 0, -0.03), key="skin")
        if side == "n":
            R.part("watch", ellipsoid_mesh("watch", 0.066, 0.066, 0.028), el, (0, 0, -0.205), key="watch", thick=0.006)
            R.part("watchface", ellipsoid_mesh("wface", 0.03, 0.012, 0.03), el, (0, -0.066, -0.205), key="shirt",
                   thick=0.005)
    return R


def build_shadow_eyes(R):
    """Gölgenin canlandığında beliren beyaz gözleri (iki takım: yatarken üst yüz ve ayaktayken ön yüz için)."""
    head = R.j["head"]
    white = flat_mat("M_ShadowEyeW", "#FFFFFF")
    dark = flat_mat("M_ShadowEyeP", "#2A2638")
    eyes = R.empty("eyes", head, (0, 0, 0))
    for k, ysign in (("a", 1), ("b", -1)):
        for i, (x, z) in enumerate(((0.065, 0.075), (0.205, 0.07))):
            me = ellipsoid_mesh("seye", 0.062, 0.004, 0.088, segs=20, rings=10)
            ob = bpy.data.objects.new(R.p + f"seye_{k}{i}", me)
            R.col.objects.link(ob); ob.parent = eyes
            ob.location = (x, ysign * 0.9, z)
            me.materials.append(white)
            pm = ellipsoid_mesh("spup", 0.03, 0.004, 0.04, segs=14, rings=7)
            po = bpy.data.objects.new(R.p + f"spup_{k}{i}", pm)
            R.col.objects.link(po); po.parent = ob
            po.location = (0.022, ysign * 0.08, -0.008)
            pm.materials.append(dark)
    return eyes
