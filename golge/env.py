"""env.py -- sunny city sidewalk with a cafe (toon style) for the 9:16 short.

Usage:
    import sys; sys.path.insert(0, '/home/user/emre/golge')
    import env
    objs = env.build_environment(scene)   # -> dict of the important objects

Rules followed (see common.py):
  * no lights, every surface is toon_mat (3-band emission) or flat_mat
  * every free-standing prop gets a fake flat ground shadow (make_flat_shadow, called
    BEFORE add_outline) ; facades / awnings / wall signs cast none
  * inverted-hull outlines on props and architectural pieces, never on the ground
  * keep-clear zones: walking lane Y in [-0.9, 0.9] and shadow lane Y in [-2.7, 0]
    contain only the lamp, the three cafe tables + chairs and the cup set.

Layout (m, Z up): sidewalk Y -4..3 (top z=0), curb Y -4.25..-4, road z=-0.15,
facades at Y=+3.  Everything is created inside a collection named "ENV".
"""
import bpy
import bmesh
import math
import os
import random
import sys

from mathutils import Vector, Matrix, Euler

_HERE = '/home/user/emre/golge'
if _HERE not in sys.path:
    sys.path.insert(0, _HERE)
_HERE2 = os.path.dirname(os.path.abspath(__file__))
if _HERE2 not in sys.path:
    sys.path.insert(0, _HERE2)

import common as C  # noqa: E402
from common import (toon_mat, flat_mat, add_outline, make_flat_shadow,  # noqa: E402
                    PALETTE, SHADOW_Z, SHADOW_K)

FONT_SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"

# --------------------------------------------------------------------------- colours
COL = {
    "white": "#FAF7F0", "cream": "#FFF4E2", "trim": "#FBF8F1",
    "glass": "#A9D7E6", "glass_hi": "#EAF7FB", "glass_cafe": "#5F969E",
    "lamp": "#2A4237", "gold": "#D8B24A", "lamp_glass": "#FFE7A1",
    "cafe_wall": "#8CC7C0", "coral": "#F07F6E", "coral_dark": "#E0604F", "awn_white": "#FCF6EC",
    "furn": "#2E5D58", "seat": "#F08A6E", "table_top": "#C8915E",
    "cup": "#FFFBF3", "coffee": "#5B3824", "coffee_hi": "#8C5B3B", "steam": "#FFFFFF",
    "leaf": "#7CBF6A", "leaf_dark": "#5DA35A", "pot": "#D98A5F", "pot_dark": "#B96E48",
    "wood": "#C98D5E", "wood_dark": "#9C6A44", "metal": "#3A3F4A", "silver": "#C9CED6",
    "tire": "#2E2C33", "bike": "#E25D50", "wicker": "#D7A15F",
    "pigeon": "#A9AFBF", "pigeon_dark": "#868DA0", "pigeon_neck": "#86AE9F", "beak": "#E7A65C",
    "chalk": "#2F3433", "curb_joint": "#B4AC9E", "gutter": "#596069", "manhole": "#A8A296",
    "manhole_dark": "#8E897E", "base_strip": "#E2CFAE", "roof": "#B9AFA3",
}
FLOWERS = ["#E8505B", "#F28DB2", "#F7D154", "#FFFFFF", "#A77BD1", "#F39A3D"]

# NOTE: common.add_outline keeps the outline ON the original surface and shrinks the visible surface
# inward by the thickness -> parts thinner than 2x the outline collapse. Keep thickness < half of
# the thinnest wall of an object.
OUT_PROP = 0.012     # outline thickness for props
OUT_ARCH = 0.016     # outline for architectural trims
OUT_WALL = 0.03      # outline for big wall boxes
FY = 3.0             # facade front plane
CUP_H = 0.16         # mug height
CUP_RI = 0.059       # mug inner radius (outer radius 0.07)
CUP_FLOOR = 0.02     # inner floor height above the mug bottom
CUP_OUTLINE = 0.004
SAUCER_TOP = 0.0125  # saucer well height (mug bottom sits here)
# storefront layout (kept low so the signs stay in frame with close cameras)
AWN_TOP, AWN_DROP, AWN_DEPTH, AWN_VAL = 3.12, 0.36, 0.95, 0.27
SIGN_Z0, SIGN_Z1 = 3.26, 3.80
STRING_Z = 4.0


def T(hexc):
    return toon_mat("T_" + hexc.lstrip('#').upper(), hexc)


def F(hexc):
    return flat_mat("F_" + hexc.lstrip('#').upper(), hexc)


def shade_hex(h, f):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) for i in (0, 2, 4)]
    c = [max(0, min(255, int(round(v * f)))) for v in c]
    return "#%02X%02X%02X" % tuple(c)


def mix_hex(a, b, t):
    a = a.lstrip('#'); b = b.lstrip('#')
    ca = [int(a[i:i + 2], 16) for i in (0, 2, 4)]
    cb = [int(b[i:i + 2], 16) for i in (0, 2, 4)]
    return "#%02X%02X%02X" % tuple(int(round(x + (y - x) * t)) for x, y in zip(ca, cb))


# --------------------------------------------------------------------------- geometry
class Geo:
    """Accumulates verts/faces (with per-face material + smooth flag) for one object."""

    def __init__(self):
        self.v, self.f, self.fm, self.fs, self.mats = [], [], [], [], []

    def _mi(self, m):
        for i, x in enumerate(self.mats):
            if x == m:
                return i
        self.mats.append(m)
        return len(self.mats) - 1

    def add(self, verts, faces, mat, smooth=False, M=None):
        b = len(self.v)
        if M is not None:
            verts = [tuple(M @ Vector(p)) for p in verts]
        self.v.extend(tuple(p) for p in verts)
        if isinstance(mat, (list, tuple)):
            idx = [self._mi(m) for m in mat]
        else:
            idx = None
            mi = self._mi(mat)
        for k, fc in enumerate(faces):
            self.f.append(tuple(b + i for i in fc))
            self.fm.append(idx[k] if idx is not None else mi)
            self.fs.append(bool(smooth))
        return self

    def empty(self):
        return not self.f

    def ntris(self):
        return sum(len(f) - 2 for f in self.f)

    def to_mesh(self, name, sharp_deg=40.0):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        for m in self.mats:
            me.materials.append(m)
        if self.f:
            me.polygons.foreach_set("material_index", self.fm)
            me.polygons.foreach_set("use_smooth", self.fs)
            if any(self.fs):
                me.set_sharp_from_angle(angle=math.radians(sharp_deg))
        me.validate(clean_customdata=False)
        me.update()
        return me


def mat4(loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    return (Matrix.Translation(Vector(loc)) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
            @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0)))


_BOX_F = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (3, 0, 4, 7), (1, 2, 6, 5)]


def box_vf(x0, y0, z0, x1, y1, z1):
    return ([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
             (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], _BOX_F)


def _bm_vf(bm):
    bm.verts.index_update()
    v = [tuple(x.co) for x in bm.verts]
    f = [tuple(x.index for x in fc.verts) for fc in bm.faces]
    return v, f


def bevel_box_vf(x0, y0, z0, x1, y1, z1, b, segs=1):
    v, f = box_vf(x0, y0, z0, x1, y1, z1)
    bm = bmesh.new()
    bv = [bm.verts.new(p) for p in v]
    for fc in f:
        bm.faces.new([bv[i] for i in fc])
    b = min(b, 0.45 * min(x1 - x0, y1 - y0, z1 - z0))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=b, offset_type='OFFSET', segments=segs,
                    profile=0.5, affect='EDGES', clamp_overlap=True)
    out = _bm_vf(bm)
    bm.free()
    return out


def box(g, mat, x0, y0, z0, x1, y1, z1, bevel=0.0, segs=1, smooth=False, M=None):
    if x0 > x1: x0, x1 = x1, x0
    if y0 > y1: y0, y1 = y1, y0
    if z0 > z1: z0, z1 = z1, z0
    if bevel > 0:
        v, f = bevel_box_vf(x0, y0, z0, x1, y1, z1, bevel, segs)
    else:
        v, f = box_vf(x0, y0, z0, x1, y1, z1)
    g.add(v, f, mat, smooth, M)


def vquad(g, mat, x0, z0, x1, z1, y, M=None):
    """Vertical quad in plane y, facing -Y (toward the camera)."""
    g.add([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [(0, 1, 2, 3)], mat, False, M)


def hquad(g, mat, x0, y0, x1, y1, z, M=None):
    """Horizontal quad at height z, facing +Z."""
    g.add([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [(0, 1, 2, 3)], mat, False, M)


def vpoly(g, mat, pts, y, M=None):
    """Flat polygon in plane y facing -Y; pts = [(x,z),...] counter-clockwise (x right, z up)."""
    g.add([(x, y, z) for x, z in pts], [tuple(range(len(pts)))], mat, False, M)


def hpoly(g, mat, pts, z, M=None):
    """Flat polygon at height z facing +Z; pts = [(x,y),...] counter-clockwise."""
    g.add([(x, y, z) for x, y in pts], [tuple(range(len(pts)))], mat, False, M)


def extrude_xz(g, mat, pts, y0, y1, smooth=False, M=None):
    """Polygon (x,z) CCW extruded from y0 (front) to y1 (back), closed solid."""
    n = len(pts)
    v = [(x, y0, z) for x, z in pts] + [(x, y1, z) for x, z in pts]
    f = [tuple(range(n)), tuple(n + i for i in reversed(range(n)))]
    for i in range(n):
        j = (i + 1) % n
        f.append((i, n + i, n + j, j))
    g.add(v, f, mat, smooth, M)


def frame_ring(g, mat, x0, z0, x1, z1, t, y0, y1, M=None):
    """Rectangular picture-frame solid (outer rect x0..x1/z0..z1, bar width t), front y0, back y1."""
    O = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    I = [(x0 + t, z0 + t), (x1 - t, z0 + t), (x1 - t, z1 - t), (x0 + t, z1 - t)]
    v = ([(x, y0, z) for x, z in O] + [(x, y0, z) for x, z in I] +
         [(x, y1, z) for x, z in O] + [(x, y1, z) for x, z in I])
    fo, fi, bo, bi = 0, 4, 8, 12
    f = []
    for k in range(4):
        k2 = (k + 1) % 4
        f.append((fo + k, fo + k2, fi + k2, fi + k))            # front ring
        f.append((bo + k, bi + k, bi + k2, bo + k2))            # back ring
        f.append((fo + k, bo + k, bo + k2, fo + k2))            # outer sides
        f.append((fi + k2, bi + k2, bi + k, fi + k))            # inner sides
    g.add(v, f, mat, False, M)


def lathe_vf(profile, segs=24, rot=0.0):
    """Surface of revolution around Z. profile = [(r,z)] ordered bottom-axis -> outward -> top-axis
    (counter-clockwise in the r-z half plane) so that normals point outward.
    Returns verts, faces, seg_index_per_face."""
    verts, rings = [], []
    for r, z in profile:
        if r <= 1e-9:
            rings.append([len(verts)])
            verts.append((0.0, 0.0, z))
        else:
            ring = []
            for j in range(segs):
                a = rot + 2 * math.pi * j / segs
                ring.append(len(verts))
                verts.append((r * math.cos(a), r * math.sin(a), z))
            rings.append(ring)
    faces, segi = [], []
    for i in range(len(rings) - 1):
        A, B = rings[i], rings[i + 1]
        if len(A) == 1 and len(B) == 1:
            continue
        for j in range(segs):
            j2 = (j + 1) % segs
            if len(A) == 1:
                fc = (A[0], B[j2], B[j])
            elif len(B) == 1:
                fc = (A[j], A[j2], B[0])
            else:
                fc = (A[j], A[j2], B[j2], B[j])
            faces.append(fc)
            segi.append(i)
    return verts, faces, segi


def lathe(g, mat, profile, segs=24, M=None, smooth=True, rot=0.0, mat_fn=None):
    """mat_fn(seg_index, (r0,z0), (r1,z1)) -> material, optional per-segment material."""
    v, f, si = lathe_vf(profile, segs, rot)
    if mat_fn is not None:
        mats = [mat_fn(i, profile[i], profile[i + 1]) for i in si]
        g.add(v, f, mats, smooth, M)
    else:
        g.add(v, f, mat, smooth, M)


def sphere(g, mat, c, r, segs=12, rings=8, scale=(1, 1, 1), rot=(0, 0, 0), smooth=True):
    prof = [(r * math.sin(math.pi * k / rings), -r * math.cos(math.pi * k / rings)) for k in range(rings + 1)]
    prof[0] = (0.0, -r); prof[-1] = (0.0, r)
    lathe(g, mat, prof, segs, M=mat4(c, rot, scale), smooth=smooth)


def cyl(g, mat, c, r, h, segs=16, r2=None, M=None, smooth=True):
    """Closed cylinder / frustum standing at c=(x,y,z_bottom)."""
    r2 = r if r2 is None else r2
    prof = [(0, 0), (r, 0), (r2, h), (0, h)]
    MM = Matrix.Translation(Vector(c))
    if M is not None:
        MM = M @ MM
    lathe(g, mat, prof, segs, M=MM, smooth=smooth)


def catmull(pts, n=4, closed=False):
    P = [Vector(p) for p in pts]
    if len(P) < 3:
        return [tuple(p) for p in P]
    out = []
    m = len(P)
    rng = range(m) if closed else range(m - 1)
    for i in rng:
        p0 = P[(i - 1) % m] if closed else P[max(i - 1, 0)]
        p1 = P[i]
        p2 = P[(i + 1) % m] if closed else P[i + 1]
        p3 = P[(i + 2) % m] if closed else P[min(i + 2, m - 1)]
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            q = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
                       (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
            out.append(tuple(q))
    if not closed:
        out.append(tuple(P[-1]))
    return out


def sweep_vf(pts, r, sides=8, closed=False, caps=True, radii=None):
    P = [Vector(p) for p in pts]
    n = len(P)
    T = []
    for i in range(n):
        if closed:
            d = P[(i + 1) % n] - P[(i - 1) % n]
        else:
            d = P[min(i + 1, n - 1)] - P[max(i - 1, 0)]
        T.append(d.normalized())
    a = Vector((0, 0, 1)) if abs(T[0].z) < 0.9 else Vector((1, 0, 0))
    N = (a - a.dot(T[0]) * T[0]).normalized()
    verts, rings = [], []
    for i in range(n):
        if i > 0:
            N = (N - N.dot(T[i]) * T[i])
            if N.length < 1e-8:
                N = (a - a.dot(T[i]) * T[i])
            N.normalize()
        B = T[i].cross(N)
        rr = radii[i] if radii else r
        ring = []
        for k in range(sides):
            ang = 2 * math.pi * k / sides
            ring.append(len(verts))
            verts.append(tuple(P[i] + rr * (math.cos(ang) * N + math.sin(ang) * B)))
        rings.append(ring)
    faces = []
    m = n if closed else n - 1
    for i in range(m):
        A, Bq = rings[i], rings[(i + 1) % n]
        for k in range(sides):
            k2 = (k + 1) % sides
            faces.append((A[k], A[k2], Bq[k2], Bq[k]))
    if caps and not closed:
        faces.append(tuple(reversed(rings[0])))
        faces.append(tuple(rings[-1]))
    return verts, faces


def sweep(g, mat, pts, r, sides=8, closed=False, caps=True, radii=None, smooth=True, M=None):
    v, f = sweep_vf(pts, r, sides, closed, caps, radii)
    g.add(v, f, mat, smooth, M)


def ring_pts(c, R, n=24, axis='Z', a0=0.0, a1=2 * math.pi, closed=True, rv=None):
    """Points on a circle/ellipse arc around centre c. axis = normal of the circle plane."""
    pts = []
    cnt = n if closed else n + 1
    rv = R if rv is None else rv
    for k in range(cnt):
        a = a0 + (a1 - a0) * k / n
        ca, sa = math.cos(a), math.sin(a)
        if axis == 'Z':
            p = (c[0] + R * ca, c[1] + rv * sa, c[2])
        elif axis == 'Y':
            p = (c[0] + R * ca, c[1], c[2] + rv * sa)
        else:
            p = (c[0], c[1] + R * ca, c[2] + rv * sa)
        pts.append(p)
    return pts


def fixed_normals(verts, faces):
    """Recalculate face winding for a closed solid (returns new faces)."""
    bm = bmesh.new()
    bv = [bm.verts.new(p) for p in verts]
    for fc in faces:
        try:
            bm.faces.new([bv[i] for i in fc])
        except ValueError:
            pass
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    out = _bm_vf(bm)
    bm.free()
    return out


def band_xy(g, mat, pts, z0, z1, th, M=None, smooth=True):
    """Curved vertical band following a polyline in XY, thickness th, from z0 to z1."""
    P = [Vector((p[0], p[1], 0)) for p in pts]
    n = len(P)
    verts = []
    for i in range(n):
        d = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized()
        nrm = Vector((-d.y, d.x, 0))
        a, b = P[i] - nrm * th / 2, P[i] + nrm * th / 2
        verts += [(a.x, a.y, z0), (a.x, a.y, z1), (b.x, b.y, z0), (b.x, b.y, z1)]
    faces = []
    for i in range(n - 1):
        o, q = 4 * i, 4 * (i + 1)
        faces += [(o + 0, q + 0, q + 1, o + 1), (o + 2, o + 3, q + 3, q + 2),
                  (o + 1, q + 1, q + 3, o + 3), (o + 0, o + 2, q + 2, q + 0)]
    faces += [(0, 1, 3, 2), (4 * (n - 1), 4 * (n - 1) + 2, 4 * (n - 1) + 3, 4 * (n - 1) + 1)]
    v, f = fixed_normals(verts, faces)
    g.add(v, f, mat, smooth, M)


# --------------------------------------------------------------------------- text
def _font(path):
    if path and os.path.exists(path):
        try:
            return bpy.data.fonts.load(path, check_existing=True)
        except Exception:
            return None
    return None


def text_vf(body, size, font_path=FONT_SANS, space=1.0, res=3):
    """Returns verts/faces of a flat text mesh lying in XY, centred on its bbox."""
    cu = bpy.data.curves.new("_tmp_txt", 'FONT')
    cu.body = body
    cu.size = size
    cu.align_x = 'CENTER'
    cu.align_y = 'CENTER'
    cu.space_character = space
    cu.resolution_u = res
    f = _font(font_path)
    if f:
        cu.font = f
    ob = bpy.data.objects.new("_tmp_txt", cu)
    bpy.context.scene.collection.objects.link(ob)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    verts = [tuple(v.co) for v in me.vertices]
    faces = [tuple(p.vertices) for p in me.polygons]
    bpy.data.objects.remove(ob)
    bpy.data.curves.remove(cu)
    bpy.data.meshes.remove(me)
    if verts:
        xs = [p[0] for p in verts]; ys = [p[1] for p in verts]
        cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
        w, h = max(xs) - min(xs), max(ys) - min(ys)
        verts = [(p[0] - cx, p[1] - cy, 0.0) for p in verts]
    else:
        w = h = 0.0
    return verts, faces, w, h


def facade_text(g, mat, body, cx, cz, y, size, max_w=None, font=FONT_SANS, space=1.0):
    """Text standing on a facade-parallel plane at y, facing -Y, centred at (cx, cz)."""
    v, f, w, h = text_vf(body, size, font, space)
    s = 1.0
    if max_w and w > max_w:
        s = max_w / w
    M = Matrix.Translation((cx, y, cz)) @ Matrix.Rotation(math.radians(90), 4, 'X') @ Matrix.Scale(s, 4)
    g.add(v, f, mat, False, M)
    return w * s, h * s


# --------------------------------------------------------------------------- env container
class _Env:
    def __init__(self, scene):
        self.scene = scene
        self.coll = bpy.data.collections.new("ENV")
        scene.collection.children.link(self.coll)
        self.objects = {}

    def obj(self, name, g, loc=None, rotz=0.0, outline=None, shadow=False, shadow_name=None,
            shadow_z=SHADOW_Z, sharp=40.0):
        if g is None or g.empty():
            return None, None
        me = g.to_mesh(name, sharp)
        ob = bpy.data.objects.new(name, me)
        self.coll.objects.link(ob)
        if loc is not None or rotz:
            ob.matrix_world = (Matrix.Translation(Vector(loc if loc is not None else (0, 0, 0))) @
                               Matrix.Rotation(rotz, 4, 'Z'))
        sh = None
        if shadow:
            sh = make_flat_shadow(ob, name=shadow_name, z=shadow_z, collection=self.coll)
        if outline:
            add_outline(ob, outline)
        self.objects[ob.name] = ob
        return ob, sh


def _set_origin(ob, origin):
    """Move the object origin to the world point `origin` without moving the geometry."""
    o = Vector(origin)
    mw = ob.matrix_world.copy()
    local = mw.inverted() @ o
    ob.data.transform(Matrix.Translation(-local))
    ob.matrix_world = mw @ Matrix.Translation(local)


def _area_centroid_xy(ob, res=0.002):
    """Area centroid (union of all faces) of a flat object, in world XY."""
    import numpy as np
    me = ob.data
    mw = ob.matrix_world
    me.calc_loop_triangles()
    co = np.array([(mw @ v.co)[:2] for v in me.vertices])
    tris = np.array([t.vertices[:] for t in me.loop_triangles], dtype=np.int64)
    mn = co.min(0) - res
    mx = co.max(0) + res
    nx = int((mx[0] - mn[0]) / res) + 1
    ny = int((mx[1] - mn[1]) / res) + 1
    xs = mn[0] + (np.arange(nx) + 0.5) * res
    ys = mn[1] + (np.arange(ny) + 0.5) * res
    mask = np.zeros((ny, nx), dtype=bool)
    for t in tris:
        a, b, c = co[t[0]], co[t[1]], co[t[2]]
        lo = np.minimum(np.minimum(a, b), c); hi = np.maximum(np.maximum(a, b), c)
        i0 = max(int((lo[0] - mn[0]) / res) - 1, 0); i1 = min(int((hi[0] - mn[0]) / res) + 2, nx)
        j0 = max(int((lo[1] - mn[1]) / res) - 1, 0); j1 = min(int((hi[1] - mn[1]) / res) + 2, ny)
        if i1 <= i0 or j1 <= j0:
            continue
        X, Y = np.meshgrid(xs[i0:i1], ys[j0:j1])
        d1 = (X - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (Y - b[1])
        d2 = (X - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (Y - c[1])
        d3 = (X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])
        neg = (d1 < 0) | (d2 < 0) | (d3 < 0)
        pos = (d1 > 0) | (d2 > 0) | (d3 > 0)
        mask[j0:j1, i0:i1] |= ~(neg & pos)
    jj, ii = np.nonzero(mask)
    return float(xs[ii].mean()), float(ys[jj].mean())


def _clean_material_cache():
    """common.toon_mat caches materials; drop entries that were freed (e.g. factory reset)."""
    cache = getattr(C, "_mat_cache", None)
    if not cache:
        return
    for k in list(cache.keys()):
        try:
            nm = cache[k].name
            if nm not in bpy.data.materials:
                del cache[k]
        except ReferenceError:
            del cache[k]


# =========================================================================== GROUND
def build_ground(E):
    sw = T(PALETTE["sidewalk"])
    g = Geo()
    box(g, sw, -15, -4.0, -0.3, 45, 3.6, 0.0)
    E.obj("Sidewalk", g)

    # subtle tile grid (1 m tiles), lines are flat strips just above the slab
    g = Geo()
    lm = F(PALETTE["sidewalk_line"])
    w, z = 0.018, 0.0015
    for x in range(-15, 46):
        hquad(g, lm, x - w / 2, -3.97, x + w / 2, 2.55, z)
    for y in (-3.5, -2.5, -1.5, -0.5, 0.5, 1.5):
        hquad(g, lm, -15, y - w / 2, 45, y + w / 2, z)
    # darker strip of small stones along the building base
    hquad(g, F(COL["base_strip"]), -15, 2.55, 45, 3.0, 0.0012)
    hquad(g, lm, -15, 2.55 - w / 2, 45, 2.55 + w / 2, z)
    for k in range(-30, 90):
        x = k * 0.5
        hquad(g, lm, x - 0.008, 2.55, x + 0.008, 3.0, z)
    E.obj("SidewalkLines", g)

    # curb + joints
    g = Geo()
    box(g, T(PALETTE["curb"]), -15, -4.25, -0.32, 45, -4.0, 0.0, bevel=0.025)
    E.obj("Curb", g)
    g = Geo()
    jm = F(COL["curb_joint"])
    for k in range(0, 51):
        x = -15 + k * 1.2
        hquad(g, jm, x - 0.01, -4.225, x + 0.01, -4.0, 0.0012)
        vquad(g, jm, x - 0.01, -0.15, x + 0.01, -0.025, -4.2512)
    E.obj("CurbJoints", g)

    # road
    g = Geo()
    box(g, T(PALETTE["road"]), -15, -20.0, -0.5, 45, -4.25, -0.15)
    E.obj("Road", g)
    g = Geo()
    hquad(g, F(COL["gutter"]), -15, -4.6, 45, -4.25, -0.1488)
    rl = F(PALETTE["road_line"])
    x = -15.0
    while x < 45:
        hquad(g, rl, x, -7.06, min(x + 2.0, 45), -6.94, -0.1485)
        x += 3.5
    # solid edge line of the parking lane + zebra crossing at X 29.5..32.5
    hquad(g, rl, -15, -5.66, 29.2, -5.58, -0.1485)
    hquad(g, rl, 32.8, -5.66, 45, -5.58, -0.1485)
    y = -4.75
    while y > -14.0:
        hquad(g, rl, 29.5, y - 0.5, 32.5, y, -0.1484)
        y -= 1.0
    # a few subtle asphalt patches
    pm = F(shade_hex(PALETTE["road"], 1.1))
    rng = random.Random(21)
    for k in range(14):
        px, py = rng.uniform(-12, 40), rng.uniform(-6.9, -4.9)
        if 28.5 < px < 33.5:
            continue
        w, h = rng.uniform(0.5, 1.3), rng.uniform(0.25, 0.5)
        hpoly(g, pm, [(px, py), (px + w, py + 0.04), (px + w * 1.05, py + h), (px + 0.08, py + h * 0.95)], -0.1487)
    E.obj("RoadMarkings", g)

    # manhole cover near the curb (flat)
    g = Geo()
    c = (2.7, -3.35)
    hpoly(g, F(COL["manhole_dark"]), [(c[0] + 0.34 * math.cos(a), c[1] + 0.34 * math.sin(a))
                                       for a in [2 * math.pi * k / 24 for k in range(24)]], 0.0016)
    hpoly(g, F(COL["manhole"]), [(c[0] + 0.29 * math.cos(a), c[1] + 0.29 * math.sin(a))
                                  for a in [2 * math.pi * k / 24 for k in range(24)]], 0.0019)
    for k in (-2, -1, 0, 1, 2):
        hw = math.sqrt(max(0.0, 0.29 ** 2 - (k * 0.1) ** 2)) * 0.8
        hquad(g, F(COL["manhole_dark"]), c[0] - hw, c[1] + k * 0.1 - 0.012, c[0] + hw, c[1] + k * 0.1 + 0.012, 0.0022)
    E.obj("Manhole", g)


# =========================================================================== FACADE PIECES
def glass_hl(g, m, x0, z0, x1, z1, y, big=True):
    w, h = x1 - x0, z1 - z0
    bands = [(0.10, 0.11, 0.42, 0.88), (0.27, 0.05, 0.48, 0.82)] if big else [(0.12, 0.14, 0.45, 0.85)]
    for fx, fw, fz0, fz1 in bands:
        za, zb = z0 + fz0 * h, z0 + fz1 * h
        xa, wa = x0 + fx * w, fw * w
        s = min((zb - za) * 0.6, x1 - (xa + wa) - 0.03 * w)
        if s <= 0:
            continue
        vpoly(g, m, [(xa, za), (xa + wa, za), (xa + wa + s, zb), (xa + s, zb)], y)


def flower_box(G, x0, x1, ztop, rng, y_front=2.74, box_col=None):
    """Window flower box with blossoms; attached to the wall."""
    bc = box_col or COL["pot"]
    box(G["plant"], T(bc), x0, y_front, ztop - 0.22, x1, FY, ztop, bevel=0.015)
    n = max(3, int((x1 - x0) / 0.2))
    leaf = T(COL["leaf"])
    for k in range(n):
        x = x0 + (k + 0.5) * (x1 - x0) / n
        y = y_front + 0.09 + rng.uniform(-0.02, 0.02)
        sphere(G["plant"], leaf, (x, y, ztop + 0.03), 0.085, segs=6, rings=4, scale=(1, 1, 0.8))
        if k % 2 == 0 or rng.random() < 0.4:
            fc = T(rng.choice(FLOWERS))
            sphere(G["plant"], fc, (x + rng.uniform(-0.03, 0.03), y - 0.03, ztop + 0.1 + rng.uniform(0, 0.04)),
                   0.045, segs=6, rings=4)


def window(G, cx, z0, w, h, trim_m, style="plain", accent="#3E8C8A", rng=None, curtain="#F6C9C2",
           sill_box=False):
    x0, x1 = cx - w / 2, cx + w / 2
    ft = 0.08
    frame_ring(G["trim"], trim_m, x0 - ft, z0, x1 + ft, z0 + h + ft, ft, 2.93, FY)
    box(G["trim"], trim_m, x0 - ft - 0.07, 2.85, z0 - 0.07, x1 + ft + 0.07, FY, z0 + 0.005, bevel=0.012)
    gm = T(COL["glass"])
    vquad(G["glass"], gm, x0, z0, x1, z0 + h, 2.99)
    # mullions
    box(G["trim"], trim_m, cx - 0.022, 2.955, z0, cx + 0.022, 2.99, z0 + h)
    zm = z0 + h * 0.64
    box(G["trim"], trim_m, x0, 2.955, zm - 0.022, x1, 2.99, zm + 0.022)
    if style == "curtain":
        cm = F(curtain)
        vpoly(G["deco"], cm, [(x0, z0 + h * 0.30), (x0 + w * 0.16, z0 + h * 0.36), (x0 + w * 0.30, z0 + h),
                              (x0, z0 + h)], 2.987)
        vpoly(G["deco"], cm, [(x1 - w * 0.16, z0 + h * 0.36), (x1, z0 + h * 0.30), (x1, z0 + h),
                              (x1 - w * 0.30, z0 + h)], 2.987)
    glass_hl(G["deco"], F(COL["glass_hi"]), x0, z0, x1, z0 + h, 2.986, big=(w > 1.2))
    if style == "shutters":
        am = T(accent)
        dm = F(shade_hex(accent, 0.75))
        sw = w * 0.5
        for sx0 in (x0 - ft - 0.03 - sw, x1 + ft + 0.03):
            box(G["door"], am, sx0, 2.95, z0, sx0 + sw, FY, z0 + h + ft, bevel=0.01)
            for k in range(1, 7):
                zz = z0 + k * (h + ft) / 7
                vquad(G["deco"], dm, sx0 + 0.05, zz - 0.01, sx0 + sw - 0.05, zz + 0.01, 2.947)
    if style == "flowers" and rng is not None:
        flower_box(G, x0 - 0.05, x1 + 0.05, z0 - 0.07, rng)
    if style == "plant" and rng is not None:
        px = cx + rng.uniform(-w * 0.25, w * 0.25)
        cyl(G["plant"], T(COL["pot"]), (px, 2.92, z0), 0.07, 0.13, segs=10, r2=0.085)
        sphere(G["plant"], T(COL["leaf"]), (px, 2.92, z0 + 0.22), 0.12, segs=8, rings=5, scale=(1, 0.8, 1))


def door(G, cx, w, h, trim_m, leaf_hex, glass=True, transom=True, step=False, knob="#D8B24A"):
    x0, x1 = cx - w / 2, cx + w / 2
    ft = 0.09
    top = h + (0.38 if transom else 0.0)
    extrude_xz(G["trim"], trim_m, [(x0 - ft, 0), (x0, 0), (x0, top), (x1, top), (x1, 0), (x1 + ft, 0),
                                   (x1 + ft, top + ft), (x0 - ft, top + ft)], 2.93, FY)
    lm = T(leaf_hex)
    box(G["door"], lm, x0, 2.965, 0.0, x1, FY, h)
    if transom:
        box(G["trim"], trim_m, x0, 2.95, h, x1, FY, h + 0.06)
        vquad(G["glass"], T(COL["glass"]), x0, h + 0.06, x1, top, 2.99)
        glass_hl(G["deco"], F(COL["glass_hi"]), x0, h + 0.06, x1, top, 2.986, big=False)
    dm = F(shade_hex(leaf_hex, 0.78))
    if glass:
        gx0, gx1, gz0, gz1 = x0 + 0.13, x1 - 0.13, h * 0.47, h - 0.14
        vquad(G["glass"], T(COL["glass"]), gx0, gz0, gx1, gz1, 2.962)
        glass_hl(G["deco"], F(COL["glass_hi"]), gx0, gz0, gx1, gz1, 2.958, big=False)
        # lower panel
        for (a, b, c_, d) in [(x0 + 0.13, 0.15, x1 - 0.13, h * 0.40)]:
            frame_ring(G["deco_o"], dm, a, b, c_, d, 0.025, 2.958, 2.966)
    else:
        for (a, b, c_, d) in [(x0 + 0.12, 0.15, x1 - 0.12, h * 0.45), (x0 + 0.12, h * 0.52, x1 - 0.12, h - 0.15)]:
            frame_ring(G["deco_o"], dm, a, b, c_, d, 0.025, 2.958, 2.966)
    sphere(G["door"], T(knob), (x1 - 0.12, 2.945, h * 0.47), 0.035, segs=10, rings=6)
    if step:
        box(G["trim"], T(PALETTE["curb"]), x0 - 0.2, 2.68, 0.0, x1 + 0.2, FY, 0.12, bevel=0.015)


def wall_lamp(G, x, z):
    lm = T(COL["lamp"])
    box(G["door"], lm, x - 0.06, 2.97, z - 0.12, x + 0.06, FY, z + 0.12, bevel=0.01)       # back plate
    box(G["door"], lm, x - 0.018, 2.80, z - 0.018, x + 0.018, 2.97, z + 0.018)             # arm
    lathe(G["door"], lm, [(0, -0.02), (0.06, -0.02), (0.07, 0.0), (0, 0.0)], 4, M=mat4((x, 2.78, z - 0.22)),
          smooth=False, rot=math.pi / 4)
    lathe(G["door"], T(COL["lamp_glass"]), [(0, 0.0), (0.06, 0.0), (0.085, 0.2), (0, 0.2)], 4,
          M=mat4((x, 2.78, z - 0.22)), smooth=False, rot=math.pi / 4)
    lathe(G["door"], lm, [(0, 0.2), (0.11, 0.2), (0.11, 0.22), (0.02, 0.3), (0, 0.3)], 4,
          M=mat4((x, 2.78, z - 0.22)), smooth=False, rot=math.pi / 4)


def awning(G, x0, x1, mA, mB, z_top=AWN_TOP, depth=AWN_DEPTH, drop=AWN_DROP, val_h=AWN_VAL, stripe=0.32,
           valance_mat=None, scallop=True, text=None, text_mat=None, text_font=FONT_SANS, text_size=None):
    g = G["awning"]
    n = max(2, int(round((x1 - x0) / stripe)))
    sw = (x1 - x0) / n
    yb, yf = FY, FY - depth
    zb, zf = z_top, z_top - drop
    th = 0.04
    v, f, fm = [], [], []
    for i in range(n + 1):
        x = x0 + i * sw
        v += [(x, yb, zb), (x, yf, zf), (x, yb, zb - th), (x, yf, zf - th)]   # TB TF BB BF
    for i in range(n):
        a, b = 4 * i, 4 * (i + 1)
        m = mA if i % 2 == 0 else mB
        f += [(a + 1, b + 1, b + 0, a + 0),       # top
              (a + 3, a + 2, b + 2, b + 3),       # bottom
              (a + 3, b + 3, b + 1, a + 1),       # front strip
              (b + 2, a + 2, a + 0, b + 0)]       # back strip
        fm += [m, m, m, m]
    f += [(2, 3, 1, 0)]
    fm += [mA]
    e = 4 * n
    f += [(e + 2, e + 0, e + 1, e + 3)]
    fm += [mA if (n - 1) % 2 == 0 else mB]
    g.add(v, f, fm, False)
    # valance (one island per stripe, scalloped bottom)
    yv0, yv1 = yf - 0.026, yf + 0.006
    for i in range(n):
        xa, xb = x0 + i * sw, x0 + (i + 1) * sw
        m = valance_mat or (mA if i % 2 == 0 else mB)
        if scallop:
            bulge = min(0.07, sw * 0.28)
            zv = zf - th - val_h + bulge
            arc = [((xa + xb) / 2 - (sw / 2) * math.cos(t), zv - bulge * math.sin(t))
                   for t in [math.pi * k / 6 for k in range(7)]]
            pts = arc + [(xb, zf - th + 0.002), (xa, zf - th + 0.002)]
        else:
            zv = zf - th - val_h
            pts = [(xa, zv), (xb, zv), (xb, zf - th + 0.002), (xa, zf - th + 0.002)]
        extrude_xz(g, m, pts, yv0, yv1)
    if text:
        bulge = min(0.07, sw * 0.28) if scallop else 0.0
        zc = zf - th - (val_h - bulge) * 0.5 - bulge * 0.3
        facade_text(G["text"], text_mat, text, (x0 + x1) / 2, zc, yv0 - 0.003,
                    text_size or (val_h - bulge) * 1.15, max_w=(x1 - x0) * 0.8, font=text_font, space=1.1)
    return yf, zf - th - val_h


def sign_board(G, cx, w, z0, z1, bg, fg, txt, font=FONT_SANS, border=None, size=None, y=2.9, space=1.05):
    box(G["sign"], T(bg), cx - w / 2, y, z0, cx + w / 2, FY - 0.005, z1, bevel=0.03)
    if border:
        frame_ring(G["sign"], T(border), cx - w / 2 + 0.05, z0 + 0.05, cx + w / 2 - 0.05, z1 - 0.05, 0.035,
                   y - 0.016, y + 0.016)
    s = size or (z1 - z0) * 0.62
    facade_text(G["text"], F(fg), txt, cx, (z0 + z1) / 2, y - 0.004, s, max_w=w * 0.8, font=font, space=space)


def brick_patches(G, x0, x1, z0, z1, wall_hex, rng, n=4):
    m = F(shade_hex(wall_hex, 0.9))
    for _ in range(n):
        bx = rng.uniform(x0 + 0.4, x1 - 0.9)
        bz = rng.uniform(z0, z1)
        for r in range(rng.choice((2, 3))):
            off = 0.0 if r % 2 == 0 else 0.13
            for c in range(rng.choice((2, 3))):
                xa = bx + off + c * 0.27
                vquad(G["deco"], m, xa, bz + r * 0.11, xa + 0.23, bz + r * 0.11 + 0.08, 2.996)


# =========================================================================== BUILDINGS
BUILDINGS = [
    dict(x0=-20.0, x1=-12.0, h=7.0, wall="#E3D3EC", kind="res", door="#7A63A8", door_x=-15.0),
    dict(x0=-12.0, x1=-5.5, h=7.4, wall="#BFE3CF", kind="res", door="#3E8C8A", door_x=-8.75),
    dict(x0=-5.5, x1=0.5, h=6.8, wall="#F6DFA0", kind="shop", name="FIRIN", font=FONT_SERIF,
         awnA="#E9A93F", awnB="#FFF6E3", sign_bg="#7A4E2D", sign_fg="#FFF1D6", sign_border="#E9A93F",
         door="#8A5A35", door_side="right", display="bread", kick="#8A5A35"),
    dict(x0=0.5, x1=4.5, h=8.2, wall="#B8D4EE", kind="res", door="#E86E5A", door_x=2.5),
    dict(x0=4.5, x1=9.5, h=7.0, wall="#F4BFC4", kind="shop", name="ÇİÇEKÇİ",
         awnA="#6DB57A", awnB="#FFFDF7", sign_bg="#FFFDF7", sign_fg="#3F8F55", sign_border="#6DB57A",
         door="#4E9A62", door_side="left", display="flowers", kick="#4E9A62"),
    dict(x0=9.5, x1=14.0, h=7.8, wall="#CFC3E8", kind="shop", name="KİTAP",
         awnA="#3F5185", awnB="#3F5185", sign_bg="#34446F", sign_fg="#FFF1D6", sign_border="#E7C35A",
         door="#3F5185", door_side="right", display="books", kick="#3F5185", awn_val="#E7C35A", val_fg="#34446F"),
    dict(x0=14.0, x1=22.0, h=7.2, wall=COL["cafe_wall"], kind="cafe"),
    dict(x0=22.0, x1=27.0, h=8.0, wall="#F7C9A3", kind="shop", name="MANAV",
         awnA="#F2B33D", awnB="#FFFDF5", sign_bg="#3E7D4F", sign_fg="#FFFDF5", sign_border="#F2B33D",
         door="#3E7D4F", door_side="right", display="fruit", kick="#3E7D4F"),
    dict(x0=27.0, x1=33.0, h=6.8, wall="#EBC7B5", kind="res", door="#5B6FB0", door_x=31.6),
    dict(x0=33.0, x1=40.0, h=7.6, wall="#CDE5A8", kind="shop", name="BAKKAL",
         awnA="#5B8DD6", awnB="#FFFFFF", sign_bg="#FFFFFF", sign_fg="#3F6DB5", sign_border="#5B8DD6",
         door="#3F6DB5", door_side="center", display="cans", kick="#3F6DB5"),
    dict(x0=40.0, x1=48.0, h=7.2, wall="#F3E3B0", kind="res", door="#C9604E", door_x=43.0),
]


def _new_G():
    return {k: Geo() for k in ("wall", "trim", "glass", "deco", "deco_o", "door", "plant", "awning",
                               "sign", "text")}


def _flush_G(E, G, prefix):
    E.obj(prefix + "_Wall", G["wall"], outline=OUT_WALL)
    E.obj(prefix + "_Trim", G["trim"], outline=OUT_ARCH)
    E.obj(prefix + "_Glass", G["glass"])
    E.obj(prefix + "_Deco", G["deco"])
    E.obj(prefix + "_DecoLines", G["deco_o"])
    E.obj(prefix + "_Doors", G["door"], outline=OUT_PROP)
    E.obj(prefix + "_Plants", G["plant"], outline=0.009)
    E.obj(prefix + "_Awning", G["awning"], outline=0.011)
    E.obj(prefix + "_Sign", G["sign"], outline=0.011)
    E.obj(prefix + "_Text", G["text"])


def _building_shell(G, b, rng):
    x0, x1, h, wall = b["x0"], b["x1"], b["h"], b["wall"]
    trim_m = T(b.get("trim", COL["trim"]))
    wm = T(wall)
    box(G["wall"], wm, x0, FY, 0.0, x1, 10.0, h)
    box(G["wall"], T(shade_hex(wall, 0.82)), x0, FY - 0.04, 0.0, x1, FY, 0.3)         # plinth
    box(G["wall"], T(COL["roof"]), x0, FY + 0.15, h, x1, 10.0, h + 0.05)              # roof cap
    # string course + cornice
    box(G["trim"], trim_m, x0, 2.91, STRING_Z, x1, FY, STRING_Z + 0.15, bevel=0.012)
    box(G["trim"], trim_m, x0, 2.92, h - 0.46, x1, FY, h - 0.36)
    box(G["trim"], trim_m, x0, 2.83, h - 0.24, x1, FY, h, bevel=0.02)
    # brackets under the cornice
    nb = max(3, int((x1 - x0) / 1.1))
    for k in range(nb + 1):
        bx = x0 + 0.18 + k * (x1 - x0 - 0.36) / nb
        box(G["trim"], trim_m, bx - 0.06, 2.86, h - 0.36, bx + 0.06, FY, h - 0.24)
    # chimney
    if rng.random() < 0.7:
        cx = rng.uniform(x0 + 0.8, x1 - 0.8)
        box(G["wall"], T(shade_hex(wall, 0.9)), cx - 0.25, 6.0, h, cx + 0.25, 6.5, h + 0.8)
        box(G["wall"], T(COL["roof"]), cx - 0.3, 5.95, h + 0.8, cx + 0.3, 6.55, h + 0.9)
    # upper floor windows
    W = x1 - x0
    n = max(2, int(round(W / 1.9)))
    sp = W / n
    style_pool = ["flowers", "shutters", "curtain", "plain", "plant"]
    style = b.get("upper_style") or rng.choice(style_pool)
    acc = b.get("door", "#3E8C8A")
    z0 = 4.95
    wh = min(1.45, h - 0.75 - z0)
    for k in range(n):
        cx = x0 + sp * (k + 0.5)
        st = style if rng.random() < 0.75 else rng.choice(style_pool)
        ww = 0.9 if sp > 1.6 else 0.75
        if st == "shutters" and sp < 1.75:
            st = "curtain"
        window(G, cx, z0, ww, wh, trim_m, st, acc, rng, curtain=mix_hex(acc, "#FFFFFF", 0.55))
    brick_patches(G, x0, x1, 0.6, h - 1.0, wall, rng, n=3)
    return trim_m


def build_residential(E, b, idx, rng):
    G = _new_G()
    trim_m = _building_shell(G, b, rng)
    x0, x1 = b["x0"], b["x1"]
    dx = b["door_x"]
    dw = 1.1
    door(G, dx, dw, 2.35, trim_m, b["door"], glass=False, transom=True, step=True)
    wall_lamp(G, dx + dw / 2 + 0.35, 2.45)
    # house number plaque
    box(G["door"], T("#3F6DB5"), dx - dw / 2 - 0.42, 2.975, 2.2, dx - dw / 2 - 0.2, FY, 2.36, bevel=0.01)
    # ground floor windows either side of the door
    for (a, c) in ((x0, dx - dw / 2 - 0.1), (dx + dw / 2 + 0.1, x1)):
        span = c - a
        if span < 1.0:
            continue
        nw = 1 if span < 3.4 else 2
        ww = min(0.95, span / nw - 0.45)
        for k in range(nw):
            cx = a + span * (k + 0.5) / nw
            window(G, cx, 0.95, ww, 1.45, trim_m, "flowers" if rng.random() < 0.6 else "curtain", b["door"],
                   rng, curtain=mix_hex(b["door"], "#FFFFFF", 0.55))
    _flush_G(E, G, "Bldg%02d" % idx)


def _shop_display(G, kind, x0, x1, zsill, rng):
    """Small things standing on the inner window ledge, just in front of the glass."""
    yb = 2.93
    box(G["trim"], T(COL["wood"]), x0, 2.86, zsill, x1, FY, zsill + 0.035)
    if kind == "bread":
        cols = ["#D99A4E", "#C9813D", "#E8B46A"]
        x = x0 + 0.2
        while x < x1 - 0.2:
            c = rng.choice(cols)
            if rng.random() < 0.5:
                sphere(G["plant"], T(c), (x, yb, zsill + 0.09), 0.1, segs=10, rings=6, scale=(1.3, 0.7, 0.6))
                for s in (-0.05, 0.0, 0.05):
                    vquad(G["deco"], F(shade_hex(c, 0.8)), x + s - 0.008, zsill + 0.1, x + s + 0.008, zsill + 0.14,
                          yb - 0.071)
                x += 0.32
            else:
                sphere(G["plant"], T(c), (x + 0.1, yb, zsill + 0.07), 0.07, segs=10, rings=6,
                       scale=(3.0, 0.8, 0.8))
                x += 0.5
    elif kind == "flowers":
        x = x0 + 0.25
        while x < x1 - 0.2:
            cyl(G["plant"], T(COL["pot"]), (x, yb, zsill + 0.035), 0.08, 0.16, segs=10, r2=0.1)
            sphere(G["plant"], T(COL["leaf"]), (x, yb, zsill + 0.3), 0.15, segs=8, rings=5)
            for _ in range(3):
                sphere(G["plant"], T(rng.choice(FLOWERS)), (x + rng.uniform(-0.1, 0.1), yb - 0.1,
                                                            zsill + 0.3 + rng.uniform(-0.05, 0.1)), 0.05,
                       segs=6, rings=4)
            x += 0.45
    elif kind == "books":
        x = x0 + 0.12
        while x < x1 - 0.12:
            bw = rng.uniform(0.04, 0.07)
            bh = rng.uniform(0.22, 0.34)
            c = rng.choice(["#E8505B", "#3F6DB5", "#F7D154", "#6DB57A", "#A77BD1", "#F39A3D", "#FAF7F0"])
            box(G["plant"], T(c), x, yb - 0.1, zsill + 0.035, x + bw, yb, zsill + 0.035 + bh)
            x += bw + 0.005
            if rng.random() < 0.08:
                x += 0.15
    elif kind == "fruit":
        x = x0 + 0.2
        while x < x1 - 0.2:
            box(G["plant"], T(COL["wood"]), x - 0.16, yb - 0.18, zsill + 0.035, x + 0.16, yb, zsill + 0.14)
            c = rng.choice(["#F39A3D", "#E8505B", "#F7D154", "#9BCB5B"])
            for k in range(3):
                sphere(G["plant"], T(c), (x - 0.09 + k * 0.09, yb - 0.09, zsill + 0.16), 0.05, segs=6, rings=4)
            x += 0.4
    elif kind == "cans":
        x = x0 + 0.15
        while x < x1 - 0.15:
            c = rng.choice(["#E8505B", "#3F6DB5", "#F7D154", "#6DB57A", "#FAF7F0"])
            cyl(G["plant"], T(c), (x, yb - 0.05, zsill + 0.035), 0.05, 0.15, segs=8)
            if rng.random() < 0.4:
                cyl(G["plant"], T(c), (x, yb - 0.05, zsill + 0.185), 0.05, 0.15, segs=8)
            x += 0.14


def build_shop(E, b, idx, rng):
    G = _new_G()
    trim_m = _building_shell(G, b, rng)
    x0, x1 = b["x0"], b["x1"]
    sx0, sx1 = x0 + 0.3, x1 - 0.3
    # pilasters
    for a in (x0 + 0.04, x1 - 0.3):
        box(G["trim"], trim_m, a, 2.9, 0.0, a + 0.26, FY, AWN_TOP + 0.08, bevel=0.015)
    dw = 1.1
    side = b.get("door_side", "right")
    if side == "right":
        dx = sx1 - 0.15 - dw / 2
    elif side == "left":
        dx = sx0 + 0.15 + dw / 2
    else:
        dx = (sx0 + sx1) / 2
    door(G, dx, dw, 2.3, trim_m, b["door"], glass=True, transom=False)
    # shop windows
    zs, zt = 0.55, 2.38
    km = T(b.get("kick", b["door"]))
    segs = []
    if dx - dw / 2 - 0.09 - sx0 > 0.6:
        segs.append((sx0 + 0.02, dx - dw / 2 - 0.09))
    if sx1 - (dx + dw / 2 + 0.09) > 0.6:
        segs.append((dx + dw / 2 + 0.09, sx1 - 0.02))
    for a, c in segs:
        box(G["door"], km, a, 2.95, 0.0, c, FY, zs, bevel=0.01)
        frame_ring(G["deco_o"], F(shade_hex(b.get("kick", b["door"]), 0.78)), a + 0.1, 0.1, c - 0.1, zs - 0.1, 0.025,
                   2.947, 2.953)
        frame_ring(G["trim"], trim_m, a, zs, c, zt + 0.1, 0.09, 2.93, FY)
        nm = max(1, int((c - a) / 1.5))
        for k in range(1, nm + 1):
            mx = a + (c - a) * k / (nm + 1)
            box(G["trim"], trim_m, mx - 0.03, 2.94, zs, mx + 0.03, 2.99, zt + 0.1)
        vquad(G["glass"], T(COL["glass"]), a + 0.09, zs + 0.09, c - 0.09, zt + 0.01, 2.99)
        for k in range(nm + 1):
            pa = a + 0.09 + (c - a - 0.18) * k / (nm + 1)
            pb = a + 0.09 + (c - a - 0.18) * (k + 1) / (nm + 1)
            glass_hl(G["deco"], F(COL["glass_hi"]), pa, zs + 0.09, pb, zt + 0.01, 2.986)
        _shop_display(G, b.get("display"), a + 0.1, c - 0.1, zs + 0.09, rng)
    # awning + sign
    val_hex = b.get("awn_val") or b["awnA"]
    awning(G, sx0 - 0.08, sx1 + 0.08, T(b["awnA"]), T(b["awnB"]), valance_mat=T(val_hex),
           text=b["name"], text_mat=F(b.get("val_fg") or b["awnB"]), text_font=b.get("font", FONT_SANS))
    sw = min(3.3, (sx1 - sx0) * 0.78)
    sign_board(G, (x0 + x1) / 2, sw, SIGN_Z0, SIGN_Z1, b["sign_bg"], b["sign_fg"], b["name"],
               font=b.get("font", FONT_SANS), border=b.get("sign_border"))
    wall_lamp(G, dx + (dw / 2 + 0.28) * (-1 if side == "right" else 1), 2.25)
    _flush_G(E, G, "Bldg%02d" % idx)


def build_cafe(E, b, idx, rng):
    G = _new_G()
    b = dict(b)
    b["door"] = "#2E5D58"
    b["upper_style"] = "flowers"
    trim_m = _building_shell(G, b, rng)
    x0, x1 = b["x0"], b["x1"]
    coral, white = T(COL["coral"]), T(COL["awn_white"])
    teal = T("#2E5D58")
    for a in (x0 + 0.04, x1 - 0.3):
        box(G["trim"], trim_m, a, 2.9, 0.0, a + 0.26, FY, AWN_TOP + 0.08, bevel=0.015)
    dx, dw = 18.1, 1.2
    DH = 2.36
    # glass door (dark teal frame)
    ft = 0.09
    extrude_xz(G["trim"], trim_m, [(dx - dw / 2 - ft, 0), (dx - dw / 2, 0), (dx - dw / 2, DH), (dx + dw / 2, DH),
                                   (dx + dw / 2, 0), (dx + dw / 2 + ft, 0), (dx + dw / 2 + ft, DH + ft),
                                   (dx - dw / 2 - ft, DH + ft)], 2.93, FY)
    frame_ring(G["door"], teal, dx - dw / 2, 0.0, dx + dw / 2, DH, 0.1, 2.955, FY)
    box(G["door"], teal, dx - dw / 2 + 0.1, 2.96, 0.0, dx + dw / 2 - 0.1, FY, 0.42)
    box(G["door"], teal, dx - 0.025, 2.96, 0.42, dx + 0.025, FY, DH - 0.1)
    vquad(G["glass"], T(COL["glass_cafe"]), dx - dw / 2 + 0.1, 0.42, dx + dw / 2 - 0.1, DH - 0.1, 2.985)
    glass_hl(G["deco"], F(COL["glass_hi"]), dx - dw / 2 + 0.1, 0.42, dx, DH - 0.1, 2.98, big=False)
    glass_hl(G["deco"], F(COL["glass_hi"]), dx, 0.42, dx + dw / 2 - 0.1, DH - 0.1, 2.98, big=False)
    for kx in (dx - 0.1, dx + 0.1):
        box(G["door"], T(COL["gold"]), kx - 0.015, 2.92, 1.0, kx + 0.015, 2.955, 1.5, bevel=0.006)
    # little "open" plaque on the door glass
    box(G["door"], T(COL["cream"]), dx - 0.42, 2.95, 1.62, dx - 0.18, 2.97, 1.76, bevel=0.008)
    facade_text(G["text"], F(COL["coral_dark"]), "AÇIK", dx - 0.3, 1.69, 2.947, 0.08, max_w=0.2)
    # big windows
    zs, zt = 0.5, 2.4
    for a, c in ((x0 + 0.34, dx - dw / 2 - ft - 0.05), (dx + dw / 2 + ft + 0.05, x1 - 0.34)):
        box(G["door"], teal, a, 2.95, 0.0, c, FY, zs, bevel=0.01)
        frame_ring(G["deco_o"], F("#24504B"), a + 0.1, 0.1, c - 0.1, zs - 0.1, 0.025, 2.947, 2.953)
        frame_ring(G["trim"], trim_m, a, zs, c, zt + 0.1, 0.1, 2.93, FY)
        mx = (a + c) / 2
        box(G["trim"], trim_m, mx - 0.035, 2.94, zs, mx + 0.035, 2.99, zt + 0.1)
        box(G["trim"], trim_m, a, 2.94, 1.95 - 0.03, c, 2.99, 1.95 + 0.03)
        vquad(G["glass"], T(COL["glass_cafe"]), a + 0.1, zs + 0.1, c - 0.1, zt, 2.99)
        for pa, pb in ((a + 0.1, mx - 0.035), (mx + 0.035, c - 0.1)):
            glass_hl(G["deco"], F(COL["glass_hi"]), pa, zs + 0.1, pb, 1.92, 2.986)
            # hanging pendant lamps seen through the glass (flat silhouettes)
            px = (pa + pb) / 2
            vquad(G["deco"], F("#2F5A57"), px - 0.006, 1.66, px + 0.006, 1.92, 2.987)
            vpoly(G["deco"], F("#FFE7A1"), [(px - 0.12, 1.52), (px + 0.12, 1.52), (px + 0.055, 1.66),
                                            (px - 0.055, 1.66)], 2.987)
            sphere(G["deco"], F("#FFF6D0"), (px, 2.986, 1.505), 0.035, segs=8, rings=4, scale=(1, 0.2, 1))
        # window ledge with tiny cups / cake on it
        box(G["trim"], T(COL["wood"]), a + 0.1, 2.86, zs + 0.1, c - 0.1, FY, zs + 0.135)
        for k in range(3):
            ux = a + 0.35 + k * (c - a - 0.7) / 2
            cyl(G["plant"], T(COL["cup"]), (ux, 2.93, zs + 0.135), 0.05, 0.08, segs=10)
    # window lettering, centred on the outer panes (clear of mullions, planters and the menu board)
    la, lc = x0 + 0.34, dx - dw / 2 - ft - 0.05
    ra, rc = dx + dw / 2 + ft + 0.05, x1 - 0.34
    lp = ((la + 0.1) + ((la + lc) / 2 - 0.035)) / 2
    rp = (((ra + rc) / 2 + 0.035) + (rc - 0.1)) / 2
    facade_text(G["text"], F("#FCE9B8"), "taze kahve", lp, 0.98, 2.984, 0.2, max_w=1.05, font=FONT_SERIF)
    facade_text(G["text"], F("#FCE9B8"), "ev tatlıları", rp, 0.98, 2.984, 0.2, max_w=1.05, font=FONT_SERIF)
    # striped awning, solid coral valance with lettering
    awning(G, x0 + 0.2, x1 - 0.2, coral, white, stripe=0.3, valance_mat=coral,
           text="KAFE  •  KAHVE  •  TATLI", text_mat=F(COL["awn_white"]))
    # sign board KAFE + cup icon
    sx = 18.0
    sw = 3.2
    sz0, sz1 = SIGN_Z0 - 0.02, SIGN_Z1 + 0.04
    szc = (sz0 + sz1) / 2
    box(G["sign"], T(COL["cream"]), sx - sw / 2, 2.9, sz0, sx + sw / 2, FY - 0.005, sz1, bevel=0.035)
    frame_ring(G["sign"], coral, sx - sw / 2 + 0.06, sz0 + 0.06, sx + sw / 2 - 0.06, sz1 - 0.06, 0.035, 2.884, 2.914)
    facade_text(G["text"], F(COL["coral_dark"]), "KAFE", sx + 0.25, szc, 2.88, 0.44, space=1.12)
    icm = F(COL["coral_dark"])
    ix, iz, y = sx - 0.95, szc - 0.05, 2.88
    vpoly(G["text"], icm, [(ix - 0.13, iz + 0.12), (ix - 0.11, iz - 0.06), (ix - 0.06, iz - 0.11),
                           (ix + 0.06, iz - 0.11), (ix + 0.11, iz - 0.06), (ix + 0.13, iz + 0.12)], y)
    sweep(G["text"], icm, ring_pts((ix + 0.13, y, iz + 0.025), 0.055, 16, 'Y', -math.pi / 2, math.pi / 2,
                                   closed=False, rv=0.06), 0.017, sides=6)
    vpoly(G["text"], icm, [(ix - 0.19, iz - 0.15), (ix + 0.19, iz - 0.15), (ix + 0.15, iz - 0.12),
                           (ix - 0.15, iz - 0.12)], y)
    for sxo in (-0.05, 0.04):
        pts = [(ix + sxo + 0.025 * math.sin(t * 2.2 * math.pi), y, iz + 0.15 + t * 0.14) for t in
               [k / 10 for k in range(11)]]
        sweep(G["text"], icm, pts, 0.011, sides=6)
    # sconces either side of the door
    wall_lamp(G, dx - dw / 2 - 0.42, 2.3)
    wall_lamp(G, dx + dw / 2 + 0.42, 2.3)
    _flush_G(E, G, "Bldg%02d_Cafe" % idx)


def build_buildings(E):
    rng = random.Random(11)
    for i, b in enumerate(BUILDINGS):
        if b["kind"] == "res":
            build_residential(E, b, i, rng)
        elif b["kind"] == "shop":
            build_shop(E, b, i, rng)
        else:
            build_cafe(E, b, i, rng)


# =========================================================================== PROPS
def build_lamp(E):
    body, gold, glass = T(COL["lamp"]), T(COL["gold"]), T(COL["lamp_glass"])
    g = Geo()
    prof = [(0, 0), (0.20, 0), (0.20, 0.07), (0.175, 0.10), (0.165, 0.14), (0.15, 0.40), (0.115, 0.47),
            (0.135, 0.50), (0.135, 0.56), (0.09, 0.60), (0.062, 0.68), (0.058, 1.06), (0.085, 1.09),
            (0.085, 1.15), (0.058, 1.18), (0.052, 3.36), (0.08, 3.39), (0.08, 3.45), (0.055, 3.48),
            (0.06, 3.50), (0.135, 3.555), (0.135, 3.60), (0, 3.60)]
    gold_z = [(0.495, 0.565), (1.085, 1.155), (3.385, 3.455)]

    def mf(i, a, b):
        zm = (a[1] + b[1]) / 2
        return gold if any(lo < zm < hi for lo, hi in gold_z) and abs(a[0] - b[0]) < 1e-6 else body
    lathe(g, body, prof, 20, mat_fn=mf)
    # ladder rest bar
    sweep(g, body, [(-0.24, 0, 3.15), (0.24, 0, 3.15)], 0.016, sides=8)
    for sx in (-0.25, 0.25):
        sphere(g, gold, (sx, 0, 3.15), 0.032, segs=10, rings=6)
    # lantern: 4-sided tapered glass, corner bars, pyramid roof, finial
    lathe(g, glass, [(0, 3.60), (0.125, 3.60), (0.19, 3.97), (0, 3.97)], 4, smooth=False, rot=math.pi / 4)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        sweep(g, body, [(0.127 * math.cos(a), 0.127 * math.sin(a), 3.60), (0.193 * math.cos(a),
                                                                          0.193 * math.sin(a), 3.97)],
              0.014, sides=6)
    lathe(g, body, [(0, 3.955), (0.25, 3.955), (0.25, 3.99), (0.07, 4.09), (0, 4.09)], 4, smooth=False,
          rot=math.pi / 4)
    lathe(g, body, [(0, 4.08), (0.03, 4.08), (0.03, 4.12), (0.012, 4.14), (0, 4.14)], 10)
    sphere(g, gold, (0, 0, 4.168), 0.032, segs=10, rings=6)
    ob, sh = E.obj("LampPost", g, loc=(8.6, 1.6, 0.0), outline=0.014, shadow=True, shadow_name="LampShadow")
    _set_origin(sh, (8.6, 1.6, SHADOW_Z))
    return ob, sh


def table_geo(vase=False, rng=None):
    g = Geo()
    furn, top = T(COL["furn"]), T(COL["table_top"])
    lathe(g, furn, [(0, 0), (0.22, 0), (0.22, 0.022), (0.19, 0.04), (0.08, 0.065), (0.04, 0.09), (0.027, 0.13),
                    (0.027, 0.62), (0.05, 0.67), (0.10, 0.705), (0.10, 0.712), (0, 0.712)], 20)

    def mf(i, a, b):
        return furn if (a[0] >= 0.309 and b[0] >= 0.309) else top
    lathe(g, top, [(0, 0.712), (0.30, 0.712), (0.32, 0.722), (0.32, 0.742), (0.31, 0.75), (0, 0.75)], 36,
          mat_fn=mf)
    if vase:
        vm = T("#9BD2E3")
        lathe(g, vm, [(0, 0.75), (0.026, 0.75), (0.034, 0.78), (0.024, 0.83), (0.014, 0.86), (0.019, 0.875),
                      (0.0, 0.875)], 12)
        sweep(g, T(COL["leaf_dark"]), [(0, 0, 0.86), (0.01, 0, 0.93), (0.02, 0.0, 0.98)], 0.005, sides=5)
        sphere(g, T(rng.choice(["#E8505B", "#F7D154", "#F28DB2"]) if rng else "#E8505B"),
               (0.02, 0, 0.995), 0.026, segs=8, rings=5)
        sphere(g, T(COL["leaf"]), (0.0, -0.012, 0.92), 0.018, segs=6, rings=4, scale=(1.4, 0.5, 0.7))
    return g


def chair_geo():
    """Bistro chair, local frame: seat centred on origin, faces +X (backrest on -X side)."""
    g = Geo()
    furn, seat = T(COL["furn"]), T(COL["seat"])
    lathe(g, seat, [(0, 0.445), (0.185, 0.445), (0.2, 0.455), (0.2, 0.468), (0.188, 0.48), (0, 0.48)], 18)
    for a in (45, 135, 225, 315):
        r = math.radians(a)
        sweep(g, furn, [(0.13 * math.cos(r), 0.13 * math.sin(r), 0.445), (0.175 * math.cos(r),
                                                                         0.175 * math.sin(r), 0.0)],
              0.013, sides=6)
    sweep(g, furn, ring_pts((0, 0, 0.17), 0.158, 16), 0.01, sides=4, closed=True)
    hoop = [(-0.12, 0.12, 0.45), (-0.15, 0.15, 0.56), (-0.175, 0.158, 0.70), (-0.19, 0.12, 0.81),
            (-0.195, 0.0, 0.85), (-0.19, -0.12, 0.81), (-0.175, -0.158, 0.70), (-0.15, -0.15, 0.56),
            (-0.12, -0.12, 0.45)]
    sweep(g, furn, catmull(hoop, 3), 0.013, sides=5)
    inner = [(-0.15, 0.06, 0.47), (-0.17, 0.07, 0.62), (-0.18, 0.0, 0.74), (-0.17, -0.07, 0.62), (-0.15, -0.06, 0.47)]
    sweep(g, furn, catmull(inner, 2), 0.01, sides=4)
    band = [(-0.168 - 0.02 * (1 - (y / 0.15) ** 2), y) for y in [-0.15 + 0.3 * k / 8 for k in range(9)]]
    band_xy(g, seat, band, 0.64, 0.78, 0.022)
    return g


def build_cafe_furniture(E):
    out = {}
    rng = random.Random(5)
    for i, cx in enumerate((13.6, 17.2, 21.4)):
        name = "CupTable" if i == 1 else "CafeTable_%d" % (i + 1)
        tg = table_geo(vase=(i != 1), rng=rng)
        ob, sh = E.obj(name, tg, loc=(cx, -1.1, 0.0), outline=OUT_PROP, shadow=True, shadow_name=name + "_Shadow")
        _set_origin(sh, (cx, -1.1, SHADOW_Z))
        out[name] = ob
        out[name + "_Shadow"] = sh
        for side in (-1, 1):
            cg = chair_geo()
            nm = "%s_Chair%s" % (name, "L" if side < 0 else "R")
            E.obj(nm, cg, loc=(cx + 0.6 * side, -1.1, 0.0), rotz=(0.0 if side < 0 else math.pi),
                  outline=0.006, shadow=True, shadow_name=nm + "_Shadow")
    return out


def build_cup(E, table_shadow):
    cx, cy = 17.2, -1.33
    z_tab = 0.75
    cream, white, coral = T(COL["cup"]), T("#FFFFFF"), T(COL["coral"])
    # saucer
    g = Geo()
    lathe(g, white, [(0, 0.0), (0.05, 0.0), (0.056, 0.005), (0.082, 0.010), (0.094, 0.016), (0.096, 0.021),
                     (0.091, 0.0225), (0.078, 0.0185), (0.062, 0.0135), (0, SAUCER_TOP)], 32)
    saucer, ssh = E.obj("Saucer", g, loc=(cx, cy, z_tab), outline=0.003, shadow=True, shadow_name="_SaucerShadow")
    # merge the saucer shadow into the table shadow
    _join_shadow(table_shadow, ssh)
    # mug (body + handle)
    z0 = z_tab + SAUCER_TOP
    H = CUP_H
    g = Geo()
    ri = CUP_RI
    prof = [(0, 0), (0.062, 0), (0.068, 0.004), (0.070, 0.012), (0.070, 0.098), (0.070, 0.112),
            (0.070, 0.124), (0.070, 0.148), (0.0695, 0.155), (0.067, H), (ri + 0.003, H), (ri + 0.0005, 0.156),
            (ri, 0.15), (ri, CUP_FLOOR + 0.006), (ri - 0.003, CUP_FLOOR), (0, CUP_FLOOR)]

    def mf(i, a, b):
        return coral if (a[0] == 0.070 and b[0] == 0.070 and 0.098 <= a[1] <= 0.124 and 0.098 <= b[1] <= 0.124) else cream
    lathe(g, cream, prof, 32, mat_fn=mf)
    hc = (0.066, 0.0, 0.088)
    hp = [(hc[0] + 0.045 * math.cos(t), 0.0, hc[2] + 0.05 * math.sin(t))
          for t in [math.radians(-95 + 190 * k / 20) for k in range(21)]]
    sweep(g, cream, hp, 0.0115, sides=10)
    cup, csh = E.obj("Cup", g, loc=(cx, cy, z0), outline=CUP_OUTLINE, shadow=True, shadow_name="CupShadow",
                     shadow_z=SHADOW_Z + 0.001)
    # CupShadow: origin at its area centroid
    mx, my = _area_centroid_xy(csh)
    _set_origin(csh, (mx, my, SHADOW_Z + 0.001))
    # coffee surface: separate disc, origin at its own centre
    zc = z0 + H - 0.015
    g = Geo()
    n = 32
    rin = ri + 0.75 * CUP_OUTLINE   # (the outline modifier pushes the visible inner wall out by its thickness)
    hpoly(g, T(COL["coffee"]), [(rin * math.cos(2 * math.pi * k / n), rin * math.sin(2 * math.pi * k / n))
                                 for k in range(n)], 0.0)
    hpoly(g, F(COL["coffee_hi"]), [(-0.022 + 0.016 * math.cos(2 * math.pi * k / 12),
                                    0.018 + 0.008 * math.sin(2 * math.pi * k / 12)) for k in range(12)], 0.0008)
    coffee, _ = E.obj("CoffeeSurface", g, loc=(cx, cy, zc))
    # steam: three wavy white strokes
    g = Geo()
    sm = F(COL["steam"])
    zs = z0 + H + 0.03
    for xo, hh, ph in ((-0.032, 0.11, 0.0), (0.0, 0.15, 1.7), (0.032, 0.12, 3.1)):
        pts = []
        nseg = 14
        for k in range(nseg + 1):
            t = k / nseg
            pts.append((xo + 0.011 * math.sin(t * 2.4 * math.pi + ph), -0.01, t * hh))
        radii = [0.0072 * (0.6 + 0.4 * math.sin(math.pi * k / nseg)) for k in range(nseg + 1)]
        sweep(g, sm, pts, 0.007, sides=6, radii=radii)
    steam, _ = E.obj("Steam", g, loc=(cx, cy, zs), outline=0.0028)
    # coffee + steam follow the cup if it is moved (parent keeps world transform)
    for ch in (coffee, steam):
        mw = ch.matrix_world.copy()
        ch.parent = cup
        ch.matrix_parent_inverse = cup.matrix_world.inverted()
        ch.matrix_world = mw
    return dict(Cup=cup, Saucer=saucer, CoffeeSurface=coffee, CupShadow=csh, Steam=steam)


def _join_shadow(dst, src):
    """Append src shadow geometry (world space) into dst shadow mesh, then delete src."""
    bm = bmesh.new()
    bm.from_mesh(dst.data)
    me2 = src.data.copy()
    me2.transform(dst.matrix_world.inverted() @ src.matrix_world)
    bm.from_mesh(me2)
    bm.to_mesh(dst.data)
    bm.free()
    bpy.data.meshes.remove(me2)
    old = src.data
    bpy.data.objects.remove(src)
    if old.users == 0:
        bpy.data.meshes.remove(old)


# ---------------------------------------------------------------- other street props
def build_bench(E, x0, x1, y_back=2.86):
    g = Geo()
    wood, iron = T(COL["wood"]), T(COL["lamp"])
    yf = y_back - 0.46
    for sx in (x0 + 0.12, x1 - 0.12):
        # cast iron side: front leg, rear leg rising to back, arm rest
        box(g, iron, sx - 0.03, yf + 0.02, 0.0, sx + 0.03, yf + 0.07, 0.62, bevel=0.01)
        box(g, iron, sx - 0.03, y_back - 0.08, 0.0, sx + 0.03, y_back - 0.03, 0.88, bevel=0.01)
        box(g, iron, sx - 0.035, yf + 0.0, 0.58, sx + 0.035, y_back - 0.03, 0.63, bevel=0.012)
        box(g, iron, sx - 0.03, yf + 0.04, 0.36, sx + 0.03, y_back - 0.05, 0.41)
    for k in range(3):
        y0 = yf + 0.03 + k * 0.13
        box(g, wood, x0, y0, 0.41, x1, y0 + 0.11, 0.45, bevel=0.012)
    for k in range(2):
        z = 0.56 + k * 0.15
        box(g, wood, x0, y_back - 0.05, z, x1, y_back + 0.0, z + 0.11, bevel=0.012)
    E.obj("Bench", g, outline=OUT_PROP, shadow=True)


def build_bin(E, x, y):
    g = Geo()
    m, gold = T(COL["lamp"]), T(COL["gold"])
    lathe(g, m, [(0, 0), (0.16, 0), (0.2, 0.05), (0.2, 0.78), (0.215, 0.8), (0.215, 0.86), (0.17, 0.9),
                 (0, 0.9)], 18)
    lathe(g, gold, [(0, 0.55), (0.205, 0.55), (0.205, 0.6), (0, 0.6)], 18)
    E.obj("TrashBin", g, loc=(x, y, 0), outline=OUT_PROP, shadow=True)


def build_bollards(E, xs, y=-3.3):
    for i, x in enumerate(xs):
        g = Geo()
        m, gold = T(COL["lamp"]), T(COL["gold"])
        lathe(g, m, [(0, 0), (0.095, 0), (0.095, 0.03), (0.08, 0.05), (0.08, 0.46), (0.1, 0.48), (0.1, 0.52),
                     (0.075, 0.54), (0.065, 0.58), (0.04, 0.62), (0, 0.63)], 10)
        lathe(g, gold, [(0, 0.32), (0.083, 0.32), (0.083, 0.36), (0, 0.36)], 10)
        E.obj("Bollard_%d" % i, g, loc=(x, y, 0), outline=OUT_PROP, shadow=True)


def build_bicycle(E, x, y):
    """City bike leaning on the wall, wheels in the XZ plane at Y=y."""
    g = Geo()
    tire, frame, metal = T(COL["tire"]), T(COL["bike"]), T(COL["silver"])

    def P(u, v, w=0.0):
        return (x + u, y + w, v)
    R, F_ = (0.0, 0.33), (1.02, 0.33)
    for c in (R, F_):
        sweep(g, tire, ring_pts(P(*c), 0.30, 20, 'Y'), 0.028, sides=6, closed=True)
        sweep(g, metal, ring_pts(P(*c), 0.25, 20, 'Y'), 0.008, sides=4, closed=True)
        for k in range(6):
            a = k * math.pi / 3
            sweep(g, metal, [P(*c), P(c[0] + 0.25 * math.cos(a), c[1] + 0.25 * math.sin(a))], 0.004, sides=4)
        cyl(g, metal, (0, 0, -0.04), 0.03, 0.08, segs=8, M=mat4(P(*c), (math.pi / 2, 0, 0)))
    Bb, S, Hd, Hb = (0.42, 0.30), (0.30, 0.80), (0.86, 0.84), (0.89, 0.70)
    tubes = [(R, Bb), (R, S), (Bb, S), (Bb, Hb), (Hb, Hd), (Hb, F_)]
    for a, b in tubes:
        sweep(g, frame, [P(*a), P(*b)], 0.02, sides=8)
    sweep(g, frame, catmull([P(*S), P(0.55, 0.74), P(0.89, 0.71)], 3), 0.019, sides=8)   # step-through top tube
    sweep(g, metal, [P(0.30, 0.80), P(0.27, 0.90)], 0.013, sides=6)                     # seat post
    sphere(g, T("#6B4630"), P(0.26, 0.93), 0.05, segs=10, rings=6, scale=(2.2, 1.1, 0.55))
    sweep(g, metal, [P(*Hd), P(0.83, 0.97)], 0.013, sides=6)                            # stem
    sweep(g, metal, catmull([P(0.73, 0.98, -0.2), P(0.83, 0.97, -0.08), P(0.83, 0.97, 0.08),
                             P(0.73, 0.98, 0.2)], 3), 0.011, sides=6)
    for w in (-0.2, 0.2):
        sweep(g, T("#6B4630"), [P(0.73, 0.98, w), P(0.66, 0.985, w)], 0.016, sides=6)
    cyl(g, metal, (0, 0, -0.02), 0.08, 0.02, segs=14, M=mat4(P(*Bb), (math.pi / 2, 0, 0)))  # chain ring
    # mudguards
    sweep(g, frame, ring_pts(P(*R), 0.34, 10, 'Y', math.radians(20), math.radians(150), closed=False), 0.012, sides=5)
    sweep(g, frame, ring_pts(P(*F_), 0.34, 10, 'Y', math.radians(30), math.radians(160), closed=False), 0.012,
          sides=5)
    # front basket with flowers
    box(g, T(COL["wicker"]), x + 0.93, y - 0.15, 0.80, x + 1.23, y + 0.15, 1.0, bevel=0.015)
    for k, c in enumerate(["#F28DB2", "#F7D154", "#E8505B", "#FFFFFF"]):
        sphere(g, T(c), (x + 0.98 + 0.07 * k, y - 0.06 + 0.04 * (k % 2), 1.04), 0.045, segs=8, rings=5)
    sphere(g, T(COL["leaf"]), (x + 1.08, y + 0.05, 1.02), 0.07, segs=8, rings=5, scale=(1.4, 1, 0.6))
    E.obj("Bicycle", g, outline=0.007, shadow=True)


def build_potted_tree(E, name, x, y, h=1.35, pot_r=0.22):
    g = Geo()
    lathe(g, T(COL["pot"]), [(0, 0), (pot_r * 0.8, 0), (pot_r, 0.42), (pot_r + 0.03, 0.44), (pot_r + 0.03, 0.48),
                             (0, 0.48)], 16)
    sweep(g, T(COL["wood_dark"]), [(0.0, 0, 0.45), (0.0, 0, h - 0.45)], 0.03, sides=6)
    cr = 0.3
    sphere(g, T(COL["leaf"]), (0, 0, h - cr), cr, segs=12, rings=8)
    sphere(g, T(COL["leaf"]), (-0.18, 0.05, h - cr - 0.12), 0.2, segs=10, rings=6)
    sphere(g, T(COL["leaf"]), (0.18, 0.05, h - cr - 0.1), 0.2, segs=10, rings=6)
    E.obj(name, g, loc=(x, y, 0), outline=0.009, shadow=True)


def build_box_planter(E, name, x, y, w=0.4):
    g = Geo()
    box(g, T(COL["wood"]), -w / 2, -w / 2, 0.0, w / 2, w / 2, 0.45, bevel=0.02)
    for k in range(3):
        vquad(g, F(COL["wood_dark"]), -w / 2 + 0.03, 0.08 + k * 0.13, w / 2 - 0.03, 0.09 + k * 0.13, -w / 2 - 0.001)
    sphere(g, T(COL["leaf"]), (0, 0, 0.64), 0.25, segs=12, rings=8)
    sphere(g, T(COL["leaf"]), (0.12, -0.08, 0.55), 0.15, segs=8, rings=5)
    for k in range(5):
        a = k * 1.3
        sphere(g, T("#FFFFFF" if k % 2 else "#F7D154"), (0.2 * math.cos(a), -0.12 + 0.08 * math.sin(a) - 0.06,
                                                       0.62 + 0.12 * math.sin(a * 2)), 0.035, segs=6, rings=4)
    E.obj(name, g, loc=(x, y, 0), outline=0.009, shadow=True)


def build_aframe(E, x, y):
    """Cafe chalkboard menu stand (faces -Y)."""
    g = Geo()
    wood, chalk = T(COL["wood"]), T(COL["chalk"])
    h, w, d = 0.95, 0.56, 0.24
    ang = math.atan2(d, h)
    for side in (-1, 1):
        M = mat4((x, y + side * d, 0.0), (side * ang, 0, 0))
        # frame and board in a local frame where the board stands in the XZ plane
        frame_ring(g, wood, -w / 2, 0.0, w / 2, h / math.cos(ang), 0.05, -0.02, 0.02, M=M)
        box(g, chalk, -w / 2 + 0.05, -0.012, 0.05, w / 2 - 0.05, 0.012, h / math.cos(ang) - 0.05, M=M)
    E.obj("MenuBoard", g, outline=OUT_PROP, shadow=True)
    # chalk writing on the front face (flat, no shadow)
    g = Geo()
    cm = F("#F4F1E8")
    M = mat4((x, y - d, 0.0), (-ang, 0, 0))
    yv = -0.0135
    txt_g = Geo()
    facade_text(txt_g, cm, "MENÜ", 0.0, 0.78, yv, 0.11, max_w=0.36)
    g.add(txt_g.v, txt_g.f, cm, False, M)
    for k, ww in enumerate((0.3, 0.24, 0.32, 0.2, 0.28)):
        zz = 0.62 - k * 0.09
        vquad(g, cm, -ww / 2, zz, ww / 2, zz + 0.014, yv, M=M)
    # little chalk coffee cup
    vpoly(g, F("#F7C8A0"), [(-0.05, 0.13), (-0.04, 0.05), (0.04, 0.05), (0.05, 0.13)], yv, M=M)
    E.obj("MenuBoard_Chalk", g)


def build_flower_stand(E, x0, x1, y_back=2.9):
    g = Geo()
    wood = T(COL["wood"])
    rng = random.Random(3)
    tiers = [(0.28, y_back - 0.55, y_back - 0.37), (0.52, y_back - 0.37, y_back - 0.19), (0.76, y_back - 0.19, y_back - 0.01)]
    for zt, ya, yb in tiers:
        box(g, wood, x0, ya, zt - 0.04, x1, yb, zt, bevel=0.01)
    for sx in (x0 + 0.03, x1 - 0.06):
        box(g, T(COL["wood_dark"]), sx, y_back - 0.55, 0.0, sx + 0.04, y_back - 0.5, 0.28)
        box(g, T(COL["wood_dark"]), sx, y_back - 0.05, 0.0, sx + 0.04, y_back - 0.01, 0.76)
        box(g, T(COL["wood_dark"]), sx, y_back - 0.55, 0.0, sx + 0.04, y_back - 0.01, 0.04)
    for zt, ya, yb in tiers:
        n = int((x1 - x0) / 0.34)
        for k in range(n):
            bx = x0 + (k + 0.5) * (x1 - x0) / n
            by = (ya + yb) / 2
            lathe(g, T(COL["silver"]), [(0, zt), (0.07, zt), (0.09, zt + 0.17), (0.095, zt + 0.18), (0, zt + 0.18)],
                  8, M=Matrix.Translation((bx, by, 0)), smooth=True)
            col = rng.choice(FLOWERS)
            sphere(g, T(COL["leaf"]), (bx, by, zt + 0.24), 0.1, segs=8, rings=5, scale=(1, 0.9, 0.8))
            for j in range(3):
                a = j * 2 * math.pi / 3 + rng.uniform(0, 0.5)
                sphere(g, T(col), (bx + 0.065 * math.cos(a), by + 0.055 * math.sin(a) - 0.02,
                                   zt + 0.29 + rng.uniform(0, 0.06)), 0.048, segs=6, rings=4)
    E.obj("FlowerStand", g, outline=0.008, shadow=True)


def build_book_cart(E, x0, x1, y0, y1):
    g = Geo()
    wood, dark = T(COL["wood"]), T(COL["wood_dark"])
    rng = random.Random(8)
    box(g, wood, x0, y0, 0.16, x1, y1, 0.2, bevel=0.01)
    box(g, wood, x0, y0, 0.52, x1, y1, 0.56, bevel=0.01)
    for sx in (x0, x1 - 0.05):
        box(g, wood, sx, y0, 0.12, sx + 0.05, y1, 0.85, bevel=0.012)
    box(g, wood, x0, y1 - 0.04, 0.2, x1, y1, 0.85, bevel=0.01)
    for wx in (x0 + 0.15, x1 - 0.15):
        cyl(g, dark, (0, 0, -0.02), 0.08, 0.04, segs=12, M=mat4((wx, y0 + 0.03, 0.08), (math.pi / 2, 0, 0)))
    for zb in (0.2, 0.56):
        x = x0 + 0.07
        while x < x1 - 0.1:
            bw = rng.uniform(0.035, 0.06)
            bh = rng.uniform(0.18, 0.26)
            c = rng.choice(["#E8505B", "#3F6DB5", "#F7D154", "#6DB57A", "#A77BD1", "#F39A3D", "#FAF7F0"])
            box(g, T(c), x, y0 + 0.06, zb, x + bw, y1 - 0.06, zb + bh)
            x += bw + 0.004
    E.obj("BookCart", g, outline=0.008, shadow=True)


def build_fruit_stand(E, x0, x1, y_back=2.95):
    g = Geo()
    wood, dark = T(COL["wood"]), T(COL["wood_dark"])
    fruits = ["#F39A3D", "#E8505B", "#F7D154", "#9BCB5B", "#E8505B", "#F39A3D"]
    rows = [(0.45, y_back - 0.62, y_back - 0.32), (0.72, y_back - 0.32, y_back - 0.02)]
    for sx in (x0, x1 - 0.05):
        box(g, dark, sx, y_back - 0.62, 0.0, sx + 0.05, y_back - 0.57, 0.45)
        box(g, dark, sx, y_back - 0.07, 0.0, sx + 0.05, y_back - 0.02, 0.72)
    k = 0
    for zt, ya, yb in rows:
        n = int((x1 - x0) / 0.5)
        for i in range(n):
            ca = x0 + i * (x1 - x0) / n + 0.02
            cb = x0 + (i + 1) * (x1 - x0) / n - 0.02
            box(g, wood, ca, ya, zt - 0.1, cb, yb, zt + 0.02, bevel=0.01)
            c = T(fruits[k % len(fruits)])
            k += 1
            cols = int((cb - ca) / 0.1)
            for r in range(2):
                for j in range(cols):
                    fx = ca + 0.05 + j * (cb - ca - 0.1) / max(cols - 1, 1)
                    fy = ya + 0.08 + r * 0.13
                    sphere(g, c, (fx, fy, zt + 0.05 + r * 0.02), 0.052, segs=6, rings=4)
            # price tag
            box(g, T("#FFFFFF"), (ca + cb) / 2 - 0.06, ya - 0.02, zt - 0.06, (ca + cb) / 2 + 0.06, ya - 0.005, zt + 0.02)
    E.obj("FruitStand", g, outline=0.008, shadow=True)


def build_pigeon(E, name, x, y, yaw, peck=False):
    g = Geo()
    body, dark, neck, beak = T(COL["pigeon"]), T(COL["pigeon_dark"]), T(COL["pigeon_neck"]), T(COL["beak"])
    sphere(g, body, (0, 0, 0.11), 0.07, segs=10, rings=7, scale=(1.65, 1.0, 0.95))
    for s in (-1, 1):
        sphere(g, dark, (-0.02, s * 0.052, 0.12), 0.05, segs=8, rings=5, scale=(1.7, 0.35, 0.8), rot=(0, -0.2, 0))
    box(g, dark, -0.21, -0.035, 0.1, -0.1, 0.035, 0.125, bevel=0.008)       # tail
    hz = 0.15 if peck else 0.2
    hx = 0.13 if peck else 0.1
    sphere(g, neck, (hx - 0.03, 0, hz - 0.035), 0.042, segs=8, rings=5)
    sphere(g, body, (hx, 0, hz), 0.038, segs=8, rings=6)
    cyl(g, beak, (0, 0, 0), 0.011, 0.035, segs=6, r2=0.002, M=mat4((hx + 0.03, 0, hz - 0.006), (0, math.radians(100), 0)))
    for s in (-1, 1):
        sphere(g, T("#1E1B26"), (hx + 0.022, s * 0.026, hz + 0.01), 0.008, segs=6, rings=4)
        sweep(g, T("#E07A6A"), [(0.0, s * 0.025, 0.05), (0.01, s * 0.025, 0.0)], 0.006, sides=4)
    E.obj(name, g, loc=(x, y, 0.0), rotz=yaw, outline=0.006, shadow=True)


def build_props(E):
    out = {}
    ob, sh = build_lamp(E)
    out["LampPost"], out["LampShadow"] = ob, sh
    out.update(build_cafe_furniture(E))
    out.update(build_cup(E, out["CupTable_Shadow"]))
    # props near the facades (Y 1.8..3.0, < 1.6 m tall, shadows end at Y > 0.9)
    build_potted_tree(E, "PottedTree_Bakery", 0.0, 2.62, h=1.3)
    build_bicycle(E, 3.15, 2.72)
    build_flower_stand(E, 6.2, 7.75)
    build_potted_tree(E, "PottedTree_Florist", 4.3, 2.65, h=1.15, pot_r=0.18)
    build_book_cart(E, 10.0, 11.4, 2.45, 2.88)
    build_box_planter(E, "CafePlanter_L", 17.12, 2.66)
    build_box_planter(E, "CafePlanter_R", 19.08, 2.66)
    build_aframe(E, 20.35, 2.3)
    build_fruit_stand(E, 22.55, 24.55)
    build_bin(E, 26.85, 2.62)
    build_bench(E, 28.6, 30.3)
    build_potted_tree(E, "PottedTree_Bakkal", 34.6, 2.62, h=1.3)
    # low things near the curb (Y -3.0..-3.9, < 0.9 m, not at X in [7,11] or [12,22])
    build_bollards(E, (-7.0, -4.0, 4.6, 24.0, 27.5, 31.0, 34.5, 38.0))
    build_pigeon(E, "Pigeon_1", 0.55, -3.15, math.radians(200))
    build_pigeon(E, "Pigeon_2", 1.35, -3.4, math.radians(-30), peck=True)
    build_pigeon(E, "Pigeon_3", -0.95, -3.25, math.radians(160), peck=True)
    return out


# =========================================================================== API
def build_environment(scene=None):
    """Create the whole environment inside a new collection "ENV".
    Returns a dict with the important objects:
      LampPost, LampShadow, CupTable, Cup, Saucer, CoffeeSurface, CupShadow, Steam
      (+ CupTable_Shadow, ENV collection under key "collection")."""
    scene = scene or bpy.context.scene
    _clean_material_cache()
    E = _Env(scene)
    build_ground(E)
    build_buildings(E)
    out = build_props(E)
    res = {k: out[k] for k in ("LampPost", "LampShadow", "CupTable", "Cup", "Saucer", "CoffeeSurface",
                               "CupShadow", "Steam")}
    res["CupTable_Shadow"] = out["CupTable_Shadow"]
    res["collection"] = E.coll
    return res


if __name__ == "__main__":
    build_environment()
