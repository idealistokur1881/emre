"""GÖLGE — 9:16 Blender kısa animasyon.

Kullanım (bpy venv ile):
  python film.py build  OUT.blend            # sahneyi kurar, animasyonu bake eder, .blend + events.json yazar
  python film.py stills OUT_DIR t1 t2 ...    # belirli saniyelerden düşük çözünürlüklü test kareleri
"""
import sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector, Matrix
import common
from common import toon_mat, flat_mat, shadow_mat, add_outline, PALETTE, SHADOW_K
from character import build_character, build_shadow_eyes, ellipsoid_mesh

FPS = 24
DUR = 26.4
N = int(round(DUR * FPS))
SC = 0.92          # karakter ölçeği
CUP_DX = -3.6      # fincanı 17.2'deki masadan 13.6'daki masaya taşı
CUP_X = 17.2 + CUP_DX
HERE = os.path.dirname(os.path.abspath(__file__))

# ------------------------------------------------------------------ yardımcılar
def clamp01(x): return 0.0 if x < 0 else 1.0 if x > 1 else x
def seg(t, a, b): return clamp01((t - a) / (b - a))
def sm(x): x = clamp01(x); return x * x * (3 - 2 * x)
def eo(x): x = clamp01(x); return 1 - (1 - x) ** 3
def ei(x): x = clamp01(x); return x ** 3
def lerp(a, b, u): return a + (b - a) * u
def back(x, s=1.9):
    x = clamp01(x) - 1
    return x * x * ((s + 1) * x + s) + 1
def spring(x, f=3.0, d=4.0):
    """0→1 aşan ve oturan yay eğrisi (x saniye cinsinden)."""
    if x <= 0: return 0.0
    return 1 - math.exp(-d * x) * math.cos(2 * math.pi * f * x)
def keys(t, ks, ease=sm):
    if t <= ks[0][0]: return ks[0][1]
    for (t0, v0), (t1, v1) in zip(ks, ks[1:]):
        if t <= t1:
            return lerp(v0, v1, ease((t - t0) / (t1 - t0)) if t1 > t0 else 1)
    return ks[-1][1]
def plin(t, ks):
    return keys(t, ks, ease=lambda x: x)
R = math.radians

DEF = dict(x=0, y=0, z=0, yaw=0, pitch=0, hip_z=0, spine=0, spine_twist=0, spine_roll=0,
           neck_p=0, neck_y=0, neck_r=0,
           sh_n=0, sh_f=0, out_n=6, out_f=6, el_n=-12, el_f=-12,
           hip_n=0, hip_f=0, kn_n=4, kn_f=4, an_n=0, an_f=0,
           brow=0, mouth=0, sweat=0, ground=1,
           # yalnız gölge
           plane=0, base_rx=90, base_sz=1.19, sx=1.0, arm_s_n=1.0, arm_s_f=1.0, eyes=0, eyes_w=1.0, face=1.0)

def P(**kw):
    d = dict(DEF); d.update(kw); return d

def mix(a, b, w):
    if w <= 0: return dict(a)
    if w >= 1: return dict(b)
    return {k: a[k] * (1 - w) + b[k] * w for k in DEF}

def add(p, **kw):
    q = dict(p)
    for k, v in kw.items(): q[k] = q[k] + v
    return q

def setp(p, **kw):
    q = dict(p); q.update(kw); return q

# ------------------------------------------------------------------ yer temas çözücü
SHOE_PTS = [(-0.10, -0.035), (-0.03, -0.088), (0.15, -0.088), (0.22, -0.035)]
def sole_min(p):
    best = 9.0
    for s in ("n", "f"):
        a1 = R(p['pitch'] + p['hip_' + s]); a2 = a1 + R(p['kn_' + s]); a3 = a2 + R(p['an_' + s])
        hx, hz = 0.0, 0.86
        kx, kz = hx - 0.38 * math.sin(a1), hz - 0.38 * math.cos(a1)
        ax, az = kx - 0.39 * math.sin(a2), kz - 0.39 * math.cos(a2)
        for px, pz in SHOE_PTS:
            z = az + (-px * math.sin(a3) + pz * math.cos(a3))
            best = min(best, z)
    return best

def grounded(p):
    """hip_z'yi en alçak taban yere değecek şekilde düzelt (ground ağırlığıyla)."""
    q = dict(p)
    q['hip_z'] = p['hip_z'] + (-sole_min(p)) * p['ground']
    return q

def flat_feet(p, toe_n=0, toe_f=0):
    q = dict(p)
    q['an_n'] = -(p['pitch'] + p['hip_n'] + p['kn_n']) + toe_n
    q['an_f'] = -(p['pitch'] + p['hip_f'] + p['kn_f']) + toe_f
    return q

# ------------------------------------------------------------------ poz kütüphanesi
def stand(**kw):
    return P(**kw)

def walk(ph, A=22, K=42, arm=30, lean=8, elbow=-28, twist=6, toe=12, bounce=0.0, drag=0.0):
    s = math.sin(2 * math.pi * ph); c = math.cos(2 * math.pi * ph)
    p = P()
    p['hip_n'] = -A * s; p['hip_f'] = A * s
    p['kn_n'] = 5 + K * max(0, c) ** 1.4 * (1 - drag * 0.6)
    p['kn_f'] = 5 + K * max(0, -c) ** 1.4 * (1 - drag * 0.6)
    p = flat_feet(p, toe_n=-toe * max(0, s) ** 4 + drag * 25 * max(0, c),
                  toe_f=-toe * max(0, -s) ** 4 + drag * 25 * max(0, -c))
    p['sh_n'] = arm * s; p['sh_f'] = -arm * s
    p['el_n'] = elbow - 18 * max(0, -s); p['el_f'] = elbow - 18 * max(0, s)
    p['spine'] = lean
    p['spine_twist'] = twist * s
    p['neck_y'] = -twist * 0.5 * s
    p['hip_z'] = bounce * (1 + math.cos(4 * math.pi * ph)) * 0.5
    return p

def cycle_len(A):
    return 4 * 0.86 * SC * math.sin(R(A)) * 0.92

# =================================================================== ZAMAN ÇİZELGESİ
# --- Karakter hız profili (m/s)
VC = [(0, 1.9), (2.2, 1.9), (2.5, 2.3), (5.42, 2.3), (5.47, -1.4), (5.6, 0), (7.72, 0), (7.8, 1.3), (7.95, 0),
      (8.52, 0), (8.6, 1.5), (8.75, 0), (9.22, 0), (9.3, 1.7), (9.45, 1.5), (11.45, 1.5), (11.65, 0),
      (12.3, 0), (12.38, 2.0), (12.5, 2.0), (12.56, 0), (15.8, 0), (15.85, 2.2), (16.05, 1.6), (16.3, 0),
      (16.9, 0), (16.95, 1.6), (17.25, 1.6), (17.3, 0), (17.55, 0), (17.6, 1.6), (17.9, 1.6), (17.95, 0),
      (18.65, 0), (18.7, 1.2), (19.2, 1.2), (19.25, 2.4), (19.7, 2.4), (19.8, 0), (DUR, 0)]

def build_C_track():
    xs = [0.0] * N
    sub = 20
    x = -1.0
    xs[0] = x
    for i in range(1, N):
        for k in range(sub):
            t = (i - 1 + (k + 0.5) / sub) / FPS
            x += plin(t, VC) / FPS / sub
        xs[i] = x
    return xs

def Cx(t):
    i = min(N - 1, max(0, int(round(t * FPS))))
    return CX[i]

CX = None

def phase_track(rate_fn):
    ph = [0.0] * N
    p = 0.0
    for i in range(1, N):
        t = i / FPS
        p += rate_fn(t, i) / FPS
        ph[i] = p
    return ph

# ------------------------------------------------------------------ KARAKTER pozu
def C_rate(t, i):
    v = abs(CX[i] - CX[i - 1]) * FPS
    A = C_walkA(t)
    virt = 0.0
    if 12.56 <= t < 15.8: virt = 1.55       # tasma gergin: yerinde yürüme
    return (v + virt) / cycle_len(A)

def C_walkA(t):
    if t < 2.2: return 24
    if t < 5.5: return 26
    if t < 12.0: return 20
    if t < 16.4: return 24
    return 22

def watch_look(p, w, lift=1.0):
    if w <= 0: return p
    q = dict(p)
    tgt = dict(sh_n=-72, out_n=28, el_n=-118, neck_p=24, neck_y=-18, spine_twist=-8)
    for k, v in tgt.items():
        q[k] = lerp(p[k], v, w)
    return q

def leash(pull=0.0, lean=10, step=0.0):
    """Gölgeye dönük, iki elle görünmez tasmayı tutup geriye asılma."""
    p = P(sh_n=-48 + 40 * pull, sh_f=-56 + 40 * pull, out_n=-14, out_f=-10,
          el_n=-28 - 70 * pull, el_f=-24 - 70 * pull,
          spine=lean - 30 * pull, neck_p=8 - 16 * pull, brow=-26, mouth=0.25 + 0.5 * pull)
    p['hip_f'] = 18 * step; p['kn_f'] = 4 + 10 * step
    p['hip_n'] = -14 * step; p['kn_n'] = 4 + 14 * step
    return flat_feet(p)

def haul(lean=26):
    """Tasmayı omuzdan geçirip sürükleme kolları."""
    return dict(sh_n=-108, sh_f=-100, out_n=-12, out_f=-8, el_n=-118, el_f=-112, neck_p=-6, brow=-24)

def C_pose(t, ph):
    yaw_walk = -18
    # ---------------- A + B başı: koşturma yürüyüşü
    if t < 5.45:
        A = C_walkA(t)
        p = walk(ph, A=A, K=48, arm=34, lean=12, toe=14)
        p['yaw'] = yaw_walk
        w = sm(seg(t, 0.95, 1.25)) * (1 - sm(seg(t, 2.05, 2.35)))
        p = watch_look(p, w)
        p['brow'] = 14 + 14 * sm(seg(t, 2.0, 2.15))
        p['mouth'] = 0.1 + 0.8 * (sm(seg(t, 2.0, 2.12)) * (1 - sm(seg(t, 2.5, 2.9))))
        p['sweat'] = sm(seg(t, 2.05, 2.3))
        if 2.0 < t < 2.5:   # panik sıçraması
            p['hip_z'] += 0.06 * math.sin(math.pi * seg(t, 2.0, 2.5))
        if t > 4.6:
            p['neck_y'] += 0
        return grounded(p)
    # ---------------- B: tasma gerilip geri çekilme, geriye bakma, ayak vurma
    if t < 7.5:
        base = walk(ph, A=26, K=48, arm=34, lean=12, toe=14); base['yaw'] = yaw_walk
        base['brow'] = 28; base['sweat'] = 1
        yank = P(yaw=yaw_walk, spine=-18, pitch=0, sh_n=-60, sh_f=-70, out_n=40, out_f=40, el_n=-30, el_f=-30,
                 hip_n=-14, kn_n=4, hip_f=10, brow=35, mouth=0.9, sweat=1, neck_p=-15)
        yank = flat_feet(yank)
        hips = P(sh_n=18, sh_f=18, out_n=42, out_f=42, el_n=-118, el_f=-118, brow=-26, mouth=0.15, sweat=0.6,
                 neck_p=22, neck_y=-25, spine=6)
        look = setp(hips, yaw=-128)
        w1 = sm(seg(t, 5.45, 5.58))
        p = mix(base, yank, w1)
        w2 = sm(seg(t, 5.75, 6.15))
        p = mix(p, look, w2)
        # saate bakış 6.15-6.5
        ww = sm(seg(t, 6.15, 6.3)) * (1 - sm(seg(t, 6.5, 6.7)))
        p = watch_look(p, ww)
        # ayak vurma: 6.4, 6.75, 7.1, 7.45
        tap = 0.0
        for tt in (6.4, 6.75, 7.1, 7.45):
            d = t - tt
            if -0.15 < d < 0.05:
                tap = max(tap, math.sin(math.pi * (d + 0.15) / 0.2))
        p['an_n'] += -16 * tap
        if t > 5.75:   # dönerken ayak kaydırma küçük
            sh = math.sin(math.pi * seg(t, 5.75, 6.15))
            p['hip_n'] += -10 * sh; p['kn_n'] += 18 * sh
            p = flat_feet(p)
            p['an_n'] += -16 * tap
        return grounded(p)
    # ---------------- C: görünmez tasma çekiştirme
    if t < 9.45:
        prev = P(sh_n=18, sh_f=18, out_n=42, out_f=42, el_n=-118, el_f=-118, brow=-26, mouth=0.15, sweat=0.6,
                 neck_p=22, neck_y=-25, spine=6, yaw=-128)
        pull = 0.0; step = 0.0
        for tt in (7.8, 8.6, 9.3):
            d = t - tt
            if -0.06 < d < 0.6:
                pull = max(pull, eo((d + 0.06) / 0.12) * (1 - sm((d - 0.12) / 0.45)))
                step = max(step, sm((d + 0.06) / 0.15) * (1 - sm((d - 0.15) / 0.4)))
        p = leash(pull, lean=8, step=step)
        p['yaw'] = -148
        p['sweat'] = 0.8
        p = mix(prev, p, sm(seg(t, 7.45, 7.7)))
        # sürüklemeye dönüş
        if t > 9.3:
            wk = walk(ph, A=20, K=36, arm=0, lean=26, toe=8)
            for k, v in haul().items():
                wk[k] = v
            wk['yaw'] = yaw_walk; wk['sweat'] = 1; wk['mouth'] = 0.45
            p = mix(p, wk, sm(seg(t, 9.3, 9.45)))
        return grounded(p)
    # ---------------- C2: sürükleme yürüyüşü
    if t < 12.3:
        wk = walk(ph, A=20, K=36, arm=0, lean=26, toe=8)
        for k, v in haul().items():
            wk[k] = v + (4 * math.sin(2 * math.pi * ph * 2) if k in ('sh_n', 'sh_f') else 0)
        wk['yaw'] = yaw_walk; wk['sweat'] = 1
        wk['mouth'] = 0.45
        stop = P(yaw=yaw_walk, brow=24, sweat=1, mouth=0.1)
        stop = watch_look(stop, 1.0)
        w = sm(seg(t, 11.5, 11.75))
        p = mix(wk, stop, w)
        if t > 11.9:
            p['mouth'] = 0.1 + 0.7 * sm(seg(t, 11.95, 12.05)) * (1 - sm(seg(t, 12.2, 12.3)))
            p['hip_z'] += 0.05 * math.sin(math.pi * seg(t, 11.95, 12.25))
        return grounded(p)
    # ---------------- D: yeniden koşturma -> gergin tasmada yerinde yürüme
    if t < 15.8:
        wk = walk(ph, A=24, K=46, arm=34, lean=12, toe=14); wk['yaw'] = yaw_walk
        wk['brow'] = 24; wk['sweat'] = 1
        strain = walk(ph, A=26, K=50, arm=0, lean=34, toe=6)
        for k, v in haul().items():
            strain[k] = v + 5 * math.sin(2 * math.pi * ph * 2) * (k in ('sh_n', 'sh_f'))
        strain['yaw'] = yaw_walk; strain['mouth'] = 0.55; strain['sweat'] = 1
        start = watch_look(P(yaw=yaw_walk, brow=24, sweat=1), 1.0)
        p = mix(start, wk, sm(seg(t, 12.3, 12.45)))
        jerk = sm(seg(t, 12.55, 12.62)) * (1 - sm(seg(t, 12.62, 12.9)))
        p = mix(p, strain, sm(seg(t, 12.6, 12.85)))
        p['spine'] -= 22 * jerk
        p['mouth'] = max(p['mouth'], 0.9 * jerk)
        return grounded(p)
    # ---------------- D2: aniden serbest kalma, tökezleme, toparlanma
    if t < 16.6:
        st = walk(ph, A=30, K=55, arm=0, lean=40 - 34 * sm(seg(t, 16.0, 16.35)), toe=8)
        wind = math.sin(2 * math.pi * 3.2 * (t - 15.8))
        st['sh_n'] = -60 + 110 * wind; st['sh_f'] = -60 - 110 * wind
        st['out_n'] = 30; st['out_f'] = 30; st['el_n'] = -20; st['el_f'] = -20
        st['yaw'] = yaw_walk; st['mouth'] = 0.9; st['brow'] = 30; st['sweat'] = 1
        rec = P(yaw=yaw_walk, brow=-20, mouth=0.15, sweat=0.7, sh_n=8, sh_f=8, out_n=14, out_f=14, el_n=-40,
                el_f=-40, spine=-4)
        p = mix(st, rec, sm(seg(t, 16.15, 16.5)))
        p = grounded(p)
        if t < 15.92:
            p = mix(C_pose(15.7999, ph), p, sm(seg(t, 15.8, 15.92)))
        return p
    # ---------------- E: dönüş, tepinme x2, çelme, düşüş
    if t < 19.25:
        yaw_back = -18
        angry = P(brow=-34, mouth=0.25, sweat=0, neck_p=26, sh_n=10, sh_f=10, out_n=26, out_f=26, el_n=-100,
                  el_f=-100, spine=10)
        if t < 16.9:   # öfkelenme: yumruklar sıkılı, titreme
            rec = P(yaw=-18, brow=-20, mouth=0.15, sweat=0.7, sh_n=8, sh_f=8, out_n=14, out_f=14, el_n=-40,
                    el_f=-40, spine=-4)
            p = P(yaw=yaw_back, brow=-36, mouth=0.35, sh_n=10, sh_f=10, out_n=26, out_f=26, el_n=-105,
                  el_f=-105, neck_p=20, spine=10, sweat=0.3)
            shake = math.sin(2 * math.pi * 8 * t) * sm(seg(t, 16.65, 16.75))
            p['sh_n'] += 7 * shake; p['sh_f'] -= 7 * shake; p['spine'] += 2 * shake
            p = mix(rec, p, sm(seg(t, 16.6, 16.75)))
            return grounded(p)
        wk = walk(ph, A=24, K=46, arm=0, lean=12, toe=10)
        pump = math.sin(2 * math.pi * ph)
        for k in ('brow', 'mouth', 'neck_p', 'out_n', 'out_f'):
            wk[k] = angry[k]
        wk['sh_n'] = -30 + 30 * pump; wk['sh_f'] = -30 - 30 * pump
        wk['el_n'] = -100; wk['el_f'] = -100
        wk['yaw'] = yaw_back
        p = wk
        for (tt, side) in ((17.5, 'n'), (18.2, 'f')):
            other = 'f' if side == 'n' else 'n'
            lift = sm(seg(t, tt - 0.25, tt - 0.08)) * (1 - eo(seg(t, tt - 0.08, tt)))
            hold = sm(seg(t, tt - 0.25, tt - 0.12)) * (1 - sm(seg(t, tt + 0.08, tt + 0.3)))
            if hold > 0:
                stp = P(yaw=yaw_back, brow=-38, mouth=0.6 + 0.3 * lift, neck_p=34, spine=14 - 10 * lift,
                        sh_n=-120 * lift - 20, sh_f=-120 * lift - 20, out_n=30, out_f=30, el_n=-60, el_f=-60)
                stp['hip_' + side] = -(25 + 55 * lift); stp['kn_' + side] = 10 + 85 * lift
                stp['hip_' + other] = 8; stp['kn_' + other] = 6
                stp = flat_feet(stp)
                p = mix(p, stp, hold)
                if lift > 0.01:
                    p['ground'] = 1.0
        if t < 17.02:
            p = mix(grounded(C_pose(16.8999, ph)), grounded(p), sm(seg(t, 16.9, 17.02)))
        if 18.25 < t < 18.65:   # yumruk sallama
            f = math.sin(2 * math.pi * 6 * (t - 18.25))
            w = math.sin(math.pi * seg(t, 18.25, 18.65))
            p['sh_n'] = lerp(p['sh_n'], -150 + 12 * f, w); p['sh_f'] = lerp(p['sh_f'], -150 - 12 * f, w)
            p['el_n'] = lerp(p['el_n'], -50, w); p['el_f'] = lerp(p['el_f'], -50, w)
            p['mouth'] = lerp(p['mouth'], 1.0, w); p['neck_p'] = lerp(p['neck_p'], 10, w)
        return grounded(p)
    # ---------------- E2: düşüş + yerde yatış + kafayı kaldırma
    yaw_back = -18
    u = seg(t, 19.25, 19.8)
    fall = P(yaw=lerp(yaw_back, -4, u), brow=30, mouth=1.0, ground=0)
    fall['pitch'] = 92 * ei(u) ** 0.8 if u < 1 else 92
    fall['hip_z'] = 0.25 * math.sin(math.pi * min(1, u * 1.15)) - 0.58 * ei(u) ** 0.7
    fall['sh_n'] = lerp(-40, -172, eo(u * 1.4)); fall['sh_f'] = lerp(-50, -168, eo(u * 1.4))
    fall['out_n'] = 22; fall['out_f'] = 22; fall['el_n'] = -10; fall['el_f'] = -10
    fall['hip_n'] = lerp(-30, 6, u); fall['hip_f'] = lerp(10, -4, u); fall['kn_n'] = lerp(40, 8, u)
    fall['kn_f'] = lerp(30, 14, u)
    fall['neck_p'] = lerp(0, -25, u)
    if t < 19.8:
        if t < 19.34:
            fall = mix(C_pose(19.2499, ph), fall, sm(seg(t, 19.25, 19.34)))
        return fall
    lie = dict(fall)
    lie['pitch'] = 92; lie['hip_z'] = -0.58
    b = t - 19.8
    lie['hip_z'] += 0.07 * abs(math.sin(math.pi * clamp01(b / 0.22))) * (1 - clamp01(b / 0.22)) ** 0.5 if b < 0.22 else 0
    lie['pitch'] += -5 * math.sin(math.pi * clamp01(b / 0.3)) * (1 - clamp01(b / 0.3))
    lie['mouth'] = 0.6; lie['brow'] = 20
    lift = sm(seg(t, 24.0, 24.45))
    look = math.sin(2 * math.pi * 0.9 * (t - 24.45)) * sm(seg(t, 24.45, 24.7))
    lie['neck_p'] = lerp(-25, -78, lift)
    lie['neck_y'] = 28 * look * (1 - sm(seg(t, 25.4, 25.7)))
    lie['brow'] = lerp(20, 30, lift)
    lie['mouth'] = lerp(0.6, 0.35, lift)
    return lie

# ------------------------------------------------------------------ GÖLGE
SX_KEYS = None
S_LAND = 16.4

def build_S_track():
    xs = [0.0] * N
    lamp_x = 8.02
    for i in range(N):
        t = i / FPS
        if t < 3.6:
            x = CX[i]
        elif t < 5.3:
            x = plin(t, [(3.6, CX[int(3.6 * FPS)]), (4.2, 7.2), (4.8, 7.72), (5.3, 8.02)])
            # yumuşak geçiş
            x = lerp(CX[i], x, sm(seg(t, 3.6, 3.75)))
        elif t < 7.75:
            x = lamp_x
        elif t < 9.3:
            x = lamp_x + 0.12 * eo(seg(t, 7.78, 7.92)) + 0.14 * eo(seg(t, 8.58, 8.72))
        elif t < 11.7:
            target = CX[i] - 2.4
            x0 = lamp_x + 0.26
            x = lerp(x0, target, eo(seg(t, 9.3, 9.6)))
        elif t < 12.1:
            x = CX[int(11.7 * FPS)] - 2.4
        elif t < 15.8:
            x0 = CX[int(11.7 * FPS)] - 2.4
            x = lerp(x0, 12.2, sm(seg(t, 12.1, 12.45)))
        elif t < 16.6:
            x = lerp(12.2, S_LAND, back(seg(t, 15.8, 16.25), 1.3))
        elif t < 17.42:
            x = S_LAND
        else:
            x = S_LAND + 0.7 * eo(seg(t, 17.42, 17.56)) + 0.7 * eo(seg(t, 18.1, 18.24))
            if t > 20.45:
                x -= 0.6 * eo(seg(t, 20.45, 20.7))
            if t > 21.3:
                x -= 1.1 * (t - 21.3) * sm(seg(t, 21.3, 21.8))
        xs[i] = x
    return xs

SX = None

def S_rate(t, i):
    v = abs(SX[i] - SX[i - 1]) * FPS
    if t < 3.6:
        return C_rate(t, i)
    if t < 5.4:
        return v / cycle_len(14) * 0.95
    if 12.1 <= t < 12.5:
        return v / cycle_len(18)
    if t >= 21.3:
        return v / cycle_len(20)
    return 0.0

def tired_walk(ph, k):
    p = walk(ph, A=lerp(24, 13, k), K=lerp(46, 18, k), arm=lerp(30, 6, k), lean=lerp(12, 30, k), toe=4,
             drag=k, bounce=0.0)
    p['neck_p'] = lerp(0, 32, k)
    p['out_n'] = 3; p['out_f'] = 3
    p['el_n'] = lerp(-28, -6, k); p['el_f'] = lerp(-28, -6, k)
    return p

def arm_reach(p, side, theta, s):
    q = dict(p)
    q['sh_' + side] = theta; q['el_' + side] = 0; q['arm_s_' + side] = s; q['out_' + side] = 0
    return q

REACH = {}   # ikinci geçişte doldurulur: frame -> (theta, s)

def S_pose(t, ph, cpose):
    if t < 3.6:
        p = dict(cpose); p['yaw'] = 0
        p['eyes'] = 0
        for k in ('plane', 'base_rx', 'base_sz', 'sx', 'arm_s_n', 'arm_s_f'):
            p[k] = DEF[k]
        return p
    # ---- B: yorgunluk
    if t < 5.3:
        k = sm(seg(t, 3.6, 4.6))
        p = tired_walk(ph, k)
        sync = dict(cpose); sync['yaw'] = 0
        p = mix(sync, p, sm(seg(t, 3.6, 3.9)))
        p['eyes'] = sm(seg(t, 3.7, 3.85)); p['eyes_w'] = lerp(1.0, 0.45, sm(seg(t, 3.9, 4.6)))
        return grounded(p)
    if t < 7.75:
        lean = P(neck_p=28, spine=22, sh_n=6, out_n=2, el_n=-4, sh_f=-128, out_f=0, el_f=-30,
                 hip_n=-6, hip_f=8, kn_n=12, kn_f=6, eyes=1, eyes_w=0.35)
        lean = flat_feet(lean)
        u = sm(seg(t, 5.3, 5.6))
        prev = tired_walk(ph, 1.0); prev['eyes'] = 1; prev['eyes_w'] = 0.45
        p = mix(prev, lean, u)
        p['plane'] = 13 * u
        # nefes nefese
        f = lerp(2.3, 1.5, seg(t, 5.6, 7.7))
        br = math.sin(2 * math.pi * f * (t - 5.3)) * sm(seg(t, 5.4, 5.7))
        p['spine'] += 4 * br; p['neck_p'] += 5 * br; p['hip_z'] += 0.0
        p['sh_n'] += 3 * br
        p = grounded(p)
        return p
    if t < 9.3:
        # çekiştirmeler: lamba gölgesine tutunma
        hug = P(neck_p=10, spine=8, sh_n=-112, sh_f=-122, out_n=0, out_f=0, el_n=-20, el_f=-26,
                hip_n=12, hip_f=18, kn_n=6, kn_f=6, eyes=1, eyes_w=1.15)
        hug = flat_feet(hug)
        prev = P(neck_p=28, spine=22, sh_n=6, sh_f=-128, el_f=-30, eyes=1, eyes_w=0.35)
        p = mix(prev, hug, sm(seg(t, 7.76, 7.9)))
        wob = 0.0
        for tt in (7.8, 8.6):
            wob += math.exp(-6 * max(0, t - tt)) * math.sin(2 * math.pi * 3 * max(0, t - tt)) * (t > tt)
        p['plane'] = lerp(13, 3, sm(seg(t, 7.78, 7.95))) - 4 * sm(seg(t, 8.58, 8.7)) + 8 * wob
        p['arm_s_n'] = 1 + 0.25 * sm(seg(t, 8.58, 8.8)) + 0.15 * sm(seg(t, 8.9, 9.25))
        p['arm_s_f'] = 1 + 0.22 * sm(seg(t, 8.58, 8.8)) + 0.18 * sm(seg(t, 8.9, 9.25))
        p['eyes_w'] = 1.25
        return grounded(p)
    if t < 11.7:
        # kopma + sırtüstü sürüklenme (baş -X yönünde)
        u = seg(t, 9.3, 9.6)
        drag = P(sh_n=172, sh_f=166, out_n=0, out_f=0, el_n=10, el_f=6, hip_n=-6, hip_f=8, kn_n=10, kn_f=4,
                 neck_p=-14, eyes=1, eyes_w=0.3, ground=0)
        bump = math.sin(2 * math.pi * 2.6 * t) * 0.5 + math.sin(2 * math.pi * 4.1 * t + 1) * 0.5
        drag['sh_n'] += 8 * bump; drag['sh_f'] += 6 * bump
        drag['plane'] = -90 + 4 * bump
        pre = P(sh_n=-112, sh_f=-122, el_n=-20, el_f=-26, plane=-1, eyes=1, eyes_w=1.3)
        p = mix(pre, drag, eo(u))
        p['arm_s_n'] = lerp(1.4, 1.0, eo(seg(t, 9.3, 9.42)))
        p['arm_s_f'] = lerp(1.4, 1.0, eo(seg(t, 9.3, 9.42)))
        # düşüşte zıplama
        if t < 9.75:
            p['plane'] = lerp(-1, -90, back(seg(t, 9.3, 9.6), 1.2))
        return p
    if t < 12.4:
        # kalkış, tembel adım, fincanı fark etme
        up = back(seg(t, 11.7, 12.05), 1.6)
        lying = P(sh_n=170, sh_f=164, el_n=10, plane=-90, neck_p=-14, eyes=1, eyes_w=0.4, ground=0)
        stand_ = P(eyes=1, eyes_w=1.0, neck_p=-6)
        p = mix(lying, stand_, clamp01(up))
        p['plane'] = lerp(-90, 0, up)
        if t > 12.1:
            wk = walk(ph, A=18, K=30, arm=14, lean=-2, toe=6)
            wk['eyes'] = 1
            w = math.sin(math.pi * seg(t, 12.1, 12.45))
            p = mix(p, wk, w)
            p['eyes_w'] = lerp(1.0, 1.35, sm(seg(t, 12.15, 12.3)))
            p['neck_p'] = lerp(-6, -16, sm(seg(t, 12.15, 12.35)))
        p['ground'] = clamp01(up)
        return grounded(p)
    if t < 15.8:
        # kahve hırsızlığı (kol açısı/uzaması ikinci geçişte REACH ile yazılır)
        p = P(eyes=1, eyes_w=1.3, neck_p=-16, spine=-2, sh_f=8, el_f=-60, out_f=10)
        sip = sm(seg(t, 13.55, 13.75)) * (1 - sm(seg(t, 14.75, 15.0)))
        p['neck_p'] = lerp(-16, -30, sip) + 3 * math.sin(2 * math.pi * 3 * t) * sip
        p['spine'] = lerp(-2, -8, sip) - 6 * sm(seg(t, 14.7, 14.85)) * (1 - sm(seg(t, 15.0, 15.3)))
        p['eyes_w'] = lerp(1.3, 0.18, sm(seg(t, 13.6, 13.7))) if t < 15.0 else lerp(0.18, 1.0, sm(seg(t, 15.0, 15.15)))
        p['sh_f'] = lerp(8, -50, sip); p['el_f'] = lerp(-60, -100, sip)   # elini karnına
        p = grounded(p)
        i = int(round(t * FPS))
        if i in REACH:
            th, s = REACH[i]
            p = arm_reach(p, 'n', th, s)
        return p
    if t < 16.6:
        # boing: tasma gölgeyi karaktere doğru fırlatır
        u = t - 15.8
        fly = P(eyes=1, eyes_w=1.4, sh_n=150, sh_f=140, el_n=0, el_f=0, hip_n=12, hip_f=20, spine=-10,
                neck_p=-10)
        rest = P(eyes=1, eyes_w=0.6, sh_n=-30, sh_f=-30, el_n=-100, el_f=-100, out_n=10, out_f=10, spine=-6)
        p = mix(fly, rest, sm(seg(t, 16.05, 16.4)))
        p['face'] = math.cos(math.pi * seg(t, 16.42, 16.6))
        p['sx'] = 1 + 0.45 * math.sin(math.pi * clamp01(u / 0.25)) - 0.15 * math.sin(math.pi * seg(t, 16.05, 16.3))
        p['plane'] = -18 * math.sin(math.pi * clamp01(u / 0.3)) + 10 * math.sin(math.pi * seg(t, 16.08, 16.4))
        p = grounded(p)
        if t < 15.9:
            p = mix(S_pose(15.7999, ph, cpose), p, sm(seg(t, 15.8, 15.9)))
        return p
    if t < 19.65:
        p = P(eyes=1, eyes_w=1.0, sh_n=-30, sh_f=-30, el_n=-100, el_f=-100, out_n=10, out_f=10, spine=-6, face=-1)
        p['eyes_w'] = lerp(0.6, 1.4, sm(seg(t, 16.75, 16.9)))
        # kaçışlar
        for tt in (17.42, 18.1):
            d = t - tt
            if -0.05 < d < 0.5:
                w = math.sin(math.pi * clamp01((d + 0.05) / 0.55))
                p['plane'] += -18 * w
                p['sh_n'] = lerp(p['sh_n'], 120, w); p['sh_f'] = lerp(p['sh_f'], 100, w)
                p['el_n'] = lerp(p['el_n'], 0, w); p['el_f'] = lerp(p['el_f'], 0, w)
        # alay dansı 17.6-18.05
        tz = sm(seg(t, 17.6, 17.7)) * (1 - sm(seg(t, 17.95, 18.05)))
        p['plane'] += 9 * math.sin(2 * math.pi * 3 * t) * tz
        p['sh_n'] = lerp(p['sh_n'], -160 + 22 * math.sin(2 * math.pi * 3 * t), tz)
        p['el_n'] = lerp(p['el_n'], -40, tz)
        p['eyes_w'] = lerp(p['eyes_w'], 0.5, tz)
        # hazırlık çömelme
        cr = sm(seg(t, 18.3, 18.55)) * (1 - sm(seg(t, 18.55, 18.7)))
        p['hip_n'] -= 25 * cr; p['hip_f'] -= 25 * cr; p['kn_n'] += 50 * cr; p['kn_f'] += 50 * cr
        p['spine'] += 15 * cr
        # ayağa kalkma (yerden kopma) 18.55-18.85
        upu = seg(t, 18.55, 18.88)
        p['base_rx'] = lerp(90, 4, back(upu, 1.4)) if t < 19.4 else lerp(4, 90, eo(seg(t, 19.4, 19.62)))
        p['base_sz'] = lerp(1.19, 1.08, sm(upu)) if t < 19.4 else lerp(1.08, 1.19, sm(seg(t, 19.4, 19.62)))
        # çelme: ön bacağı ileri uzat 18.95-19.15, kollar kavuşturulmuş (ellerde bel)
        tr = sm(seg(t, 18.95, 19.12)) * (1 - sm(seg(t, 19.45, 19.6)))
        p['hip_n'] = lerp(p['hip_n'], -78, tr); p['kn_n'] = lerp(p['kn_n'], 0, tr)
        p['hip_f'] = lerp(p['hip_f'], 6, tr); p['spine'] = lerp(p['spine'], -12, tr)
        p['sh_n'] = lerp(p['sh_n'], 20, tr); p['out_n'] = lerp(p['out_n'], 0, tr)
        p['el_n'] = lerp(p['el_n'], -120, tr)
        p['eyes_w'] = lerp(p['eyes_w'], 0.55, tr)
        p['hip_z'] = 0
        p = flat_feet(p)
        if tr > 0.01:
            p['an_n'] -= 30 * tr
        p['ground'] = 1.0
        p = grounded(p)
        return p
    if t < 21.3:
        # yatıp sırıtma, kopma, toz silkeleme
        p = P(eyes=1, eyes_w=0.6, sh_n=20, sh_f=20, el_n=-120, el_f=-120, out_n=0, out_f=0, spine=-8, face=-1)
        p['plane'] = 5 * math.sin(2 * math.pi * 1.5 * t) * (1 - sm(seg(t, 20.4, 20.5)))
        hop = math.sin(math.pi * seg(t, 20.45, 20.7))
        p['sx'] = 1 + 0.2 * hop
        p['hip_n'] = -15 * hop; p['kn_n'] = 4 + 30 * hop
        dust = sm(seg(t, 20.75, 20.85)) * (1 - sm(seg(t, 21.15, 21.3)))
        pat = math.sin(2 * math.pi * 5 * t)
        p['sh_n'] = lerp(p['sh_n'], -40 + 15 * pat, dust); p['sh_f'] = lerp(p['sh_f'], -40 - 15 * pat, dust)
        p['el_n'] = lerp(p['el_n'], -70, dust); p['el_f'] = lerp(p['el_f'], -70, dust)
        p['eyes_w'] = lerp(p['eyes_w'], 0.3, dust)
        p = flat_feet(p)
        p = grounded(p)
        if t < 19.8:
            p = mix(S_pose(19.6499, ph, cpose), p, sm(seg(t, 19.65, 19.8)))
        return p
    # ---- F: ıslık çalarak tek başına uzaklaşma
    wk = walk(ph, A=20, K=40, arm=0, lean=-6, toe=10, bounce=0.03)
    wk['sh_n'] = 168; wk['sh_f'] = 162; wk['el_n'] = -120; wk['el_f'] = -120   # eller ensede
    wk['out_n'] = 0; wk['out_f'] = 0
    wk['neck_p'] = -8 + 6 * math.sin(2 * math.pi * 1.7 * t)
    wk['eyes'] = 1; wk['eyes_w'] = 0.35; wk['face'] = -1
    prev = flat_feet(P(eyes=1, eyes_w=0.6, sh_n=20, sh_f=20, el_n=-120, el_f=-120, out_n=0, out_f=0, spine=-8,
                       face=-1))
    p = mix(prev, wk, sm(seg(t, 21.3, 21.6)))
    return grounded(p)

# =================================================================== SAHNE
def fallback_env():
    col = bpy.data.collections.new("ENV"); bpy.context.scene.collection.children.link(col)
    import bmesh
    def box(name, size, loc, hexc):
        me = bpy.data.meshes.new(name); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts: v.co.x *= size[0]; v.co.y *= size[1]; v.co.z *= size[2]
        bm.to_mesh(me); bm.free()
        ob = bpy.data.objects.new(name, me); col.objects.link(ob); ob.location = loc
        me.materials.append(toon_mat("M_" + name, hexc)); return ob
    box("Sidewalk", (60, 7, 0.1), (15, -0.5, -0.05), PALETTE["sidewalk"])
    box("Road", (60, 8, 0.1), (15, -8.25, -0.2), PALETTE["road"])
    box("Wall", (60, 0.3, 8), (15, 3.15, 4), "#F3B9A0")
    lamp = box("LampPost", (0.14, 0.14, 4.2), (8.6, 1.6, 2.1), "#2E3B36")
    common.make_flat_shadow(lamp, "LampShadow", collection=col)
    out = {"LampPost": lamp}
    for x in (13.6, 17.2, 21.4):
        tb = box("Table%.1f" % x, (0.64, 0.64, 0.05), (x, -1.1, 0.75), "#F4F1EA")
        common.make_flat_shadow(tb, collection=col)
        if x == 17.2: out["CupTable"] = tb
    cup = box("Cup", (0.14, 0.14, 0.16), (17.2, -1.33, 0.86), "#FFFFFF")
    cs = common.make_flat_shadow(cup, "CupShadow", collection=col)
    cs.location.z += 0.001
    co = box("CoffeeSurface", (0.12, 0.12, 0.01), (17.2, -1.33, 0.93), "#5A3A28")
    out.update(Cup=cup, CupShadow=cs, CoffeeSurface=co)
    return out

def origin_to_centroid(ob):
    me = ob.data
    if not len(me.vertices): return
    c = sum((v.co for v in me.vertices), Vector()) / len(me.vertices)
    me.transform(Matrix.Translation(-c))
    ob.location = ob.location + (ob.matrix_world.to_3x3() @ c)

def build_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    common.setup_render(scene, res=(1080, 1920), samples=16)
    scene.frame_start = 1; scene.frame_end = N
    try:
        import env
        envd = env.build_environment(scene)
        print("ENV: env.py kullanıldı")
    except Exception as e:
        import traceback; traceback.print_exc()
        print("ENV: yedek basit çevre", e)
        envd = fallback_env()
    # fincanı soldaki masaya taşı
    moved = []
    for nm in ("Cup", "Saucer", "CoffeeSurface", "Steam", "CupShadow"):
        ob = envd.get(nm) or bpy.data.objects.get(nm)
        if ob is not None:
            moved.append(ob)
    mset = set(moved)
    for ob in moved:
        if ob.parent not in mset:
            ob.location.x += CUP_DX
    for nm in ("CupTable", "CupTable_Shadow", "CupTable_ChairL", "CupTable_ChairR", "CupTable_ChairL_Shadow",
               "CupTable_ChairR_Shadow"):
        ob = bpy.data.objects.get(nm)
        if ob is not None:
            bpy.data.objects.remove(ob, do_unlink=True)
    cs = envd.get("CupShadow") or bpy.data.objects.get("CupShadow")
    if cs is not None and cs.type == 'MESH':
        origin_to_centroid(cs)

    chcol = bpy.data.collections.new("CHAR"); scene.collection.children.link(chcol)
    C = build_character("C_", shadow=False, col=chcol)
    C.j["root"].scale = (SC, SC, SC)
    S = build_character("S_", shadow=True, col=chcol)
    build_shadow_eyes(S)
    base = bpy.data.objects.new("ShadowBase", None); chcol.objects.link(base)
    S.j["root"].parent = base
    S.j["root"].scale = (SC, SC, SC)
    base.scale = (1, 0.01, 1.19)
    base.rotation_euler = (R(90), 0, 0)
    base.location = (0, 0, 0.006)

    # tasma bandı (iki yarım şerit)
    import bmesh
    def strip(name):
        me = bpy.data.meshes.new(name); bm = bmesh.new()
        vs = [bm.verts.new(v) for v in ((0, -0.5, 0), (1, -0.5, 0), (1, 0.5, 0), (0, 0.5, 0))]
        bm.faces.new(vs); bm.to_mesh(me); bm.free()
        me.materials.append(shadow_mat())
        ob = bpy.data.objects.new(name, me); chcol.objects.link(ob); return ob
    bandA = strip("BandA"); bandB = strip("BandB")

    # yıldızlar
    stars = []
    star_mat = toon_mat("M_Star", "#FFD84A")
    for k in range(5):
        me = bpy.data.meshes.new("star"); bm = bmesh.new()
        pts = []
        for j in range(10):
            a = math.pi / 2 + j * math.pi / 5
            r = 0.075 if j % 2 == 0 else 0.032
            pts.append(bm.verts.new((r * math.cos(a), 0, r * math.sin(a))))
        bm.faces.new(pts)
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.02)
        bm.to_mesh(me); bm.free()
        me.materials.append(star_mat)
        ob = bpy.data.objects.new("Star%d" % k, me); chcol.objects.link(ob)
        add_outline(ob, 0.006)
        stars.append(ob)
    # toz bulutları
    puffs = []
    pm = toon_mat("M_Dust", "#FFF6E6")
    for k in range(7):
        me = ellipsoid_mesh("puff", 0.12, 0.12, 0.1)
        me.materials.append(pm)
        ob = bpy.data.objects.new("Puff%d" % k, me); chcol.objects.link(ob)
        add_outline(ob, 0.008)
        puffs.append(ob)

    cam_data = bpy.data.cameras.new("Cam"); cam_data.lens = 30; cam_data.sensor_fit = 'AUTO'
    cam_data.clip_start = 0.5; cam_data.clip_end = 80
    cam = bpy.data.objects.new("Cam", cam_data); scene.collection.objects.link(cam); scene.camera = cam
    return dict(scene=scene, C=C, S=S, base=base, bandA=bandA, bandB=bandB, stars=stars, puffs=puffs, cam=cam,
                env=envd)

# =================================================================== BAKE
class Baker:
    def __init__(self):
        self.data = {}   # (obj, path, idx) -> list
    def set(self, ob, path, idx, f, v):
        self.data.setdefault((ob.name, path, idx), {})[f] = v
    def setv(self, ob, path, f, vec):
        for i, v in enumerate(vec):
            self.set(ob, path, i, f, v)
    def write(self):
        acts = {}
        for (name, path, idx), fv in self.data.items():
            ob = bpy.data.objects[name]
            if name not in acts:
                ob.animation_data_create()
                act = bpy.data.actions.new(name + "_act")
                ob.animation_data.action = act
                acts[name] = act
            act = acts[name]
            fc = act.fcurves.find(path, index=idx) or act.fcurves.new(path, index=idx)
            frames = sorted(fv)
            fc.keyframe_points.add(len(frames))
            co = []
            for f in frames:
                co += [f, fv[f]]
            fc.keyframe_points.foreach_set("co", co)
            fc.keyframe_points.foreach_set("interpolation", [1] * len(frames))  # LINEAR
            fc.update()
        for name, act in acts.items():
            ob = bpy.data.objects[name]
            if ob.animation_data.action_slot is None and len(act.slots):
                ob.animation_data.action_slot = act.slots[0]
        self.data = {}

def apply_pose(B, rig, p, f, is_shadow):
    j = rig.j
    if not is_shadow:
        B.setv(j["root"], "location", f, (p['x'], p['y'], p['z']))
        B.setv(j["root"], "rotation_euler", f, (0, 0, R(p['yaw'])))
    else:
        B.setv(j["root"], "rotation_euler", f, (0, R(p['plane']), 0))
        fx = p['face'] if abs(p['face']) > 0.02 else (0.02 if p['face'] >= 0 else -0.02)
        B.setv(j["root"], "scale", f, (SC * p['sx'] * fx, SC, SC / max(0.4, p['sx']) ** 0.5))
    B.setv(j["hips"], "location", f, (0, 0, 0.86 + p['hip_z']))
    B.setv(j["hips"], "rotation_euler", f, (0, R(p['pitch']), 0))
    B.setv(j["spine"], "rotation_euler", f, (R(p['spine_roll']), R(p['spine']), R(p['spine_twist'])))
    B.setv(j["neck"], "rotation_euler", f, (R(p['neck_r']), R(p['neck_p']), R(p['neck_y'])))
    for s, sg in (("n", -1), ("f", 1)):
        B.setv(j["sh_" + s], "rotation_euler", f, (R(sg * p['out_' + s]), R(p['sh_' + s]), 0))
        B.setv(j["sh_" + s], "scale", f, (1, 1, p['arm_s_' + s] if is_shadow else 1))
        B.setv(j["el_" + s], "rotation_euler", f, (0, R(p['el_' + s]), 0))
        B.setv(j["hip_" + s], "rotation_euler", f, (0, R(p['hip_' + s]), 0))
        B.setv(j["knee_" + s], "rotation_euler", f, (0, R(p['kn_' + s]), 0))
        B.setv(j["ankle_" + s], "rotation_euler", f, (0, R(p['an_' + s]), 0))
    if not is_shadow:
        B.setv(j["brow_n"], "rotation_euler", f, (R(p['brow']), 0, 0))
        B.setv(j["brow_f"], "rotation_euler", f, (R(-p['brow']), 0, 0))
        mo = p['mouth']
        B.setv(j["mouth"], "scale", f, (1, 1 - 0.35 * mo, 1 + 2.4 * mo))
        sw = p['sweat']
        B.setv(j["sweat"], "scale", f, (sw, sw, sw))
    else:
        e = p['eyes']; w = p['eyes_w']
        B.setv(j["eyes"], "scale", f, (e * min(w, 1.2) ** 0.3, 1, e * w))


def bake_all(sd):
    global CX, SX
    CX = build_C_track()
    phC = phase_track(C_rate)
    SX = build_S_track()
    phS = phase_track(S_rate)
    C, S = sd["C"], sd["S"]
    B = Baker()
    cposes, sposes = [], []
    for i in range(N):
        t = i / FPS
        cp = C_pose(t, phC[i]); cp['x'] = CX[i]
        sp = S_pose(t, phS[i], cp)
        cposes.append(cp); sposes.append(sp)
    return B, cposes, sposes, phC, phS

def write_rigs(B, sd, cposes, sposes):
    base = sd["base"]
    for i in range(N):
        f = i + 1
        cp, sp = cposes[i], sposes[i]
        apply_pose(B, sd["C"], cp, f, False)
        apply_pose(B, sd["S"], sp, f, True)
        B.setv(base, "location", f, (SX[i], 0, 0.006))
        B.setv(base, "rotation_euler", f, (R(sp['base_rx']), 0, 0))
        B.setv(base, "scale", f, (1, 0.01, sp['base_sz']))
    B.write()


def world(ob):
    return ob.matrix_world.translation.copy()


def solve_reach(sd, sposes):
    """Kahve sahnesi: gölgenin kolunu (açı + lastik gibi uzama) fincan gölgesine / ağzına hedefle."""
    scene = sd["scene"]
    S = sd["S"]; cs = bpy.data.objects.get("CupShadow")
    bpy.context.view_layer.update()
    home = world(cs) if cs else Vector((CUP_X, -2.3, 0.01))
    spine = S.j["spine"]; head = S.j["head"]
    res = {}
    cupkeys = {}
    t_reach0, t_grab, t_mouth, t_ret0, t_ret1, t_rest = 12.4, 13.1, 13.6, 15.0, 15.4, 15.75
    for i in range(int(t_reach0 * FPS) - 1, int(t_rest * FPS) + 2):
        t = i / FPS
        scene.frame_set(i + 1)
        M = spine.matrix_world.copy()
        Mi = M.inverted()
        shoulder = Vector((0.0, -0.235, 0.55))
        mouth_w = head.matrix_world @ Vector((0.55, 0, -0.02))
        def solve(target_w):
            pl = Mi @ target_w
            dx, dz = pl.x - shoulder.x, pl.z - shoulder.z
            th = math.degrees(math.atan2(-dx, -dz))
            s = math.hypot(dx, dz) / 0.60
            return th, s
        th_cup, s_cup = solve(home)
        if t < t_grab:
            u = seg(t, t_reach0, t_grab)
            e = sm(u)
            th = lerp(0, th_cup, e)
            s = lerp(1.0, s_cup, ei(u) ** 0.7) + 0.12 * math.sin(math.pi * u)
            hold = None
        elif t < t_mouth:
            u = sm(seg(t, t_grab, t_mouth))
            tgt = home.lerp(mouth_w, u)
            th, s = solve(tgt); hold = tgt
        elif t < t_ret0:
            bob = 0.03 * math.sin(2 * math.pi * 3 * t)
            tgt = mouth_w + Vector((0, bob, 0))
            th, s = solve(tgt); hold = tgt
        elif t < t_ret1:
            u = sm(seg(t, t_ret0, t_ret1))
            tgt = mouth_w.lerp(home, u)
            th, s = solve(tgt); hold = tgt
        else:
            u = seg(t, t_ret1, t_rest)
            th = lerp(th_cup, 0, eo(u))
            s = lerp(s_cup, 1.0, eo(u)) + 0.25 * math.sin(math.pi * 3 * u) * (1 - u)
            hold = None
        res[i] = (th, max(0.35, s))
        if hold is not None:
            tilt = 0.0
            if t_mouth - 0.1 < t < t_ret0 + 0.2:
                tilt = -45 * sm(seg(t, t_mouth - 0.1, t_mouth + 0.15)) - 25 * sm(seg(t, 13.9, 14.3)) * (
                    1 - sm(seg(t, 14.6, 14.9)))
                tilt *= (1 - sm(seg(t, t_ret0, t_ret0 + 0.2)))
            big = 1 + 0.55 * sm(seg(t, t_grab, t_grab + 0.3)) * (1 - sm(seg(t, t_ret0 + 0.1, t_ret1)))
            cupkeys[i] = (Vector((hold.x, hold.y, 0.013)), tilt, big)
    return res, cupkeys, home


def post_objects(sd, cupkeys, home):
    """Tasma bandı, fincan gölgesi, kahve seviyesi, buhar, yıldızlar, toz, kamera."""
    scene = sd["scene"]
    B = Baker()
    C, S = sd["C"], sd["S"]
    cs = bpy.data.objects.get("CupShadow")
    coffee = bpy.data.objects.get("CoffeeSurface")
    steam = bpy.data.objects.get("Steam")
    coffee_z0 = coffee.location.z if coffee else 0
    steam_s0 = tuple(steam.scale) if steam else (1, 1, 1)
    cs_loc0 = cs.location.copy() if cs else None
    cs_rot0 = cs.rotation_euler.z if cs else 0
    head_ws = {}
    for i in range(N):
        t = i / FPS; f = i + 1
        scene.frame_set(f)
        # tasma: C ayaklarının ortası -> gölge ayakları
        a = (world(C.j["shoe_n"]) + world(C.j["shoe_f"])) * 0.5
        a.z = 0.0068
        b = Vector((SX[i], 0, 0.0068))
        d = b - a
        L = d.length
        vis = 1.0 if (3.62 < t < 20.45 and L > 0.06) else 0.0
        snap = 0.0
        if 20.45 <= t < 20.75:
            vis = 1.0; snap = eo(seg(t, 20.45, 20.7))
        ang = math.atan2(d.y, d.x)
        width = 0.075 / max(1.0, L / 0.8) ** 0.5
        half = L * 0.5 * (1 - snap)
        wob = 1.0 + (0.4 * math.sin(2 * math.pi * 9 * t) * (1 - snap) if snap > 0 else 0)
        for ob, origin, dirang in ((sd["bandA"], a, ang), (sd["bandB"], b, ang + math.pi)):
            B.setv(ob, "location", f, (origin.x, origin.y, origin.z))
            B.setv(ob, "rotation_euler", f, (0, 0, dirang))
            sc = (max(0.0001, half + 0.02) * vis, max(0.0001, width * wob) * vis, 1)
            B.setv(ob, "scale", f, sc)
        # fincan gölgesi
        if cs is not None:
            if i in cupkeys:
                loc, tilt, big = cupkeys[i]
                B.setv(cs, "location", f, (loc.x, loc.y, loc.z))
                B.setv(cs, "rotation_euler", f, (0, 0, cs_rot0 + R(tilt)))
                B.setv(cs, "scale", f, (big, big, 1))
            else:
                B.setv(cs, "location", f, tuple(cs_loc0))
                B.setv(cs, "rotation_euler", f, (0, 0, cs_rot0))
                B.setv(cs, "scale", f, (1, 1, 1))
        if coffee is not None:
            B.setv(coffee, "location", f, (coffee.location.x, coffee.location.y,
                                           coffee_z0 - 0.07 * sm(seg(t, 13.75, 14.65))))
        if steam is not None:
            k = 1 - sm(seg(t, 13.7, 14.3))
            ws = 1 + 0.06 * math.sin(2 * math.pi * 1.3 * t)
            B.setv(steam, "scale", f, (steam_s0[0] * max(k, 0.0001) * ws, steam_s0[1] * max(k, 0.0001),
                                       steam_s0[2] * max(k, 0.0001) * ws))
        # yıldızlar
        hw = world(C.j["head"])
        head_ws[i] = hw
        sv = sm(seg(t, 19.85, 20.1)) * (1 - sm(seg(t, 22.3, 22.6)))
        for k, st in enumerate(sd["stars"]):
            a_ = 2 * math.pi * (1.4 * t + k / 5)
            pos = hw + Vector((0.32 * math.cos(a_), 0.22 * math.sin(a_), 0.34 + 0.04 * math.sin(a_ * 2)))
            B.setv(st, "location", f, tuple(pos))
            B.setv(st, "rotation_euler", f, (R(20), 0, a_ * 0.5))
            sc = max(0.0001, sv * (1 + 0.15 * math.sin(a_ * 3)))
            B.setv(st, "scale", f, (sc, sc, sc))
        # toz
        for k, pf in enumerate(sd["puffs"]):
            u = seg(t, 19.78, 20.45)
            x0 = CX[int(19.8 * FPS)] + 0.95 - k * 0.32
            y0 = (0.38 if k % 2 else -0.38) * (1 + 0.3 * (k % 3))
            pos = (x0 + (k - 3) * 0.12 * u, y0 * (1 + 0.8 * u), 0.05 + 0.25 * u)
            sc = max(0.0001, math.sin(math.pi * u) * (0.9 + 0.3 * (k % 2)) if 0 < u < 1 else 0.0001)
            B.setv(pf, "location", f, pos)
            B.setv(pf, "scale", f, (sc, sc, sc))
    B.write()
    return head_ws


def camera_track(sd):
    """İstenen hedefler -> gauss yumuşatma -> kamera anahtarları."""
    raw = []
    for i in range(N):
        t = i / FPS
        cx, sx = CX[i], SX[i]
        if t < 3.6:
            tx, D, ty = cx + 0.35, 5.0, -0.8
        elif t < 9.45:
            tx, D, ty = (cx + sx) / 2 + 0.15, 6.6, -0.85
        elif t < 11.65:
            tx, D, ty = (cx + sx - 1.0) / 2, 7.2, -0.85
        elif t < 13.5:
            tx, D, ty = 13.7, 6.5, -0.9
        elif t < 15.05:
            tx, D, ty = 12.75, 4.4, -1.45
        elif t < 15.8:
            tx, D, ty = 13.7, 6.5, -0.9
        elif t < 19.3:
            tx, D, ty = (cx + sx) / 2 + 0.1, 5.8, -0.85
        elif t < 21.3:
            tx, D, ty = CX[int(19.8 * FPS)] + 0.25, 5.6, -0.8
        else:
            c0 = CX[int(19.8 * FPS)]
            tx, D, ty = lerp(c0 + 0.25, c0 - 0.7, sm(seg(t, 21.3, 24.2))), lerp(5.6, 6.3, seg(t, 21.3, 26.4)), -0.8
        raw.append((tx, D, ty))
    sig = 9.0
    kr = int(sig * 3)
    w = [math.exp(-0.5 * (k / sig) ** 2) for k in range(-kr, kr + 1)]
    sm_ = []
    for i in range(N):
        acc = [0, 0, 0]; ws = 0
        for k in range(-kr, kr + 1):
            j = min(N - 1, max(0, i + k))
            for c in range(3): acc[c] += raw[j][c] * w[k + kr]
            ws += w[k + kr]
        sm_.append([a / ws for a in acc])
    cam = sd["cam"]
    B = Baker()
    pitch = R(35)
    for i in range(N):
        f = i + 1
        tx, D, ty = sm_[i]
        tgt = Vector((tx, ty, 0.55))
        dirv = Vector((0, math.cos(pitch), -math.sin(pitch)))
        pos = tgt - dirv * D
        # hafif el kamerası titreşimi
        t = i / FPS
        jx = 0.012 * math.sin(2 * math.pi * 0.37 * t) + 0.006 * math.sin(2 * math.pi * 0.83 * t + 1)
        jz = 0.010 * math.sin(2 * math.pi * 0.29 * t + 2)
        B.setv(cam, "location", f, (pos.x + jx, pos.y, pos.z + jz))
        B.setv(cam, "rotation_euler", f, (R(90) - pitch, 0, 0))
    B.write()


def sound_events(phC, cposes):
    ev = [{"t": 0.0, "end": DUR, "type": "ambience", "gain": 0.5}]
    # karakter adımları: faz 0.25/0.75 geçişleri, yürüme bölümlerinde
    walking = [(0.05, 5.45, 1.0, 0.0), (9.45, 11.55, 0.85, 0.8), (12.3, 15.8, 0.8, 0.6), (15.8, 16.35, 1.0, 0.2),
               (16.9, 17.3, 1.0, 0.5), (17.55, 17.95, 1.0, 0.5), (18.65, 19.25, 1.0, 0.5)]
    for i in range(1, N):
        t = i / FPS
        for (a, b, g, heavy) in walking:
            if a <= t < b:
                p0, p1 = phC[i - 1] * 2 - 0.5, phC[i] * 2 - 0.5
                if math.floor(p1) > math.floor(p0):
                    frac = (math.floor(p1) - p0) / max(1e-6, (p1 - p0))
                    tt = (i - 1 + frac) / FPS
                    side = int(math.floor(p1)) % 2
                    ev.append({"t": round(tt, 3), "type": "footstep", "gain": g, "pan": 0.12 if side else -0.12,
                               "var": 0.35, "heavy": heavy})
    for tt in (7.8, 8.6, 9.3):     # çekiştirme adımları
        ev.append({"t": tt + 0.08, "type": "footstep", "gain": 0.8, "heavy": 0.6, "var": 0.3})
    for tt in (6.4, 6.75, 7.1, 7.45):
        ev.append({"t": tt, "type": "foot_tap", "gain": 0.9})
    ev += [
        {"t": 3.8, "end": 5.3, "type": "shadow_rustle", "gain": 0.55, "speed": 0.4},
        {"t": 5.42, "end": 5.62, "type": "stretch", "gain": 0.8},
        {"t": 5.45, "type": "tug", "gain": 0.6},
        {"t": 5.4, "end": 7.75, "type": "pant", "gain": 0.75},
        {"t": 7.8, "type": "tug", "gain": 1.0}, {"t": 7.8, "end": 8.0, "type": "stretch", "gain": 0.6},
        {"t": 8.6, "type": "tug", "gain": 1.0}, {"t": 8.6, "end": 8.85, "type": "stretch", "gain": 0.7},
        {"t": 9.3, "type": "tug", "gain": 1.0}, {"t": 9.32, "type": "pop", "gain": 0.9},
        {"t": 9.45, "end": 11.6, "type": "shadow_rustle", "gain": 1.0, "speed": 0.7},
        {"t": 12.4, "end": 13.1, "type": "stretch", "gain": 0.9},
        {"t": 13.12, "type": "pop", "gain": 0.35},
        {"t": 13.65, "end": 14.75, "type": "slurp", "gain": 1.0, "ahh": True},
        {"t": 15.0, "end": 15.4, "type": "stretch", "gain": 0.6},
        {"t": 15.45, "type": "boing", "gain": 0.5},
        {"t": 12.58, "type": "tug", "gain": 0.7},
        {"t": 15.8, "type": "boing", "gain": 1.0},
        {"t": 15.82, "end": 16.25, "type": "shadow_rustle", "gain": 0.7, "speed": 1.0},
        {"t": 17.5, "type": "stomp", "gain": 1.0}, {"t": 17.4, "type": "dodge", "gain": 0.9},
        {"t": 18.2, "type": "stomp", "gain": 1.0}, {"t": 18.08, "type": "dodge", "gain": 0.9},
        {"t": 18.55, "type": "peel", "gain": 1.0},
        {"t": 19.22, "type": "trip", "gain": 1.0},
        {"t": 19.8, "type": "fall", "gain": 1.0, "stars": True},
        {"t": 20.45, "type": "snap", "gain": 0.9},
        {"t": 21.45, "end": DUR, "type": "whistle", "gain": 0.9, "recede": True, "pan": 0.1, "pan_end": 0.85},
    ]
    ev.sort(key=lambda e: e["t"])
    return {"duration": DUR, "events": ev}


def main_build(out_blend):
    sd = build_scene()
    B, cposes, sposes, phC, phS = bake_all(sd)
    write_rigs(B, sd, cposes, sposes)
    reach, cupkeys, home = solve_reach(sd, sposes)
    # kol anahtarlarını yeniden yaz
    REACH.update(reach)
    B2 = Baker()
    S = sd["S"]
    for i, (th, s) in reach.items():
        t = i / FPS
        if not (12.4 <= t < 15.8):
            continue
        f = i + 1
        sp = S_pose(t, phS[i], cposes[i])
        sposes[i] = sp
        B2.setv(S.j["sh_n"], "rotation_euler", f, (0, R(th), 0))
        B2.setv(S.j["sh_n"], "scale", f, (1, 1, s))
        B2.setv(S.j["el_n"], "rotation_euler", f, (0, 0, 0))
    # mevcut fcurve'lere üzerine yaz
    for (name, path, idx), fv in B2.data.items():
        ob = bpy.data.objects[name]
        fc = ob.animation_data.action.fcurves.find(path, index=idx)
        for kp in fc.keyframe_points:
            fr = int(round(kp.co[0]))
            if fr in fv:
                kp.co[1] = fv[fr]
        fc.update()
    post_objects(sd, cupkeys, home)
    camera_track(sd)
    sd["scene"].frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out_blend), compress=True)
    ev = sound_events(phC, cposes)
    with open(os.path.join(HERE, "sound", "events.json"), "w") as fh:
        json.dump(ev, fh, indent=1, ensure_ascii=False)
    print("BUILD OK frames", N, "events", len(ev["events"]))


def main_stills(blend, outdir, times, res=(540, 960), samples=8):
    bpy.ops.wm.open_mainfile(filepath=blend)
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.eevee.taa_render_samples = samples
    os.makedirs(outdir, exist_ok=True)
    for t in times:
        f = int(round(float(t) * FPS)) + 1
        sc.frame_set(f)
        sc.render.filepath = os.path.join(outdir, "t%05.2f.png" % float(t))
        bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    if argv[0] == "build":
        main_build(argv[1])
    elif argv[0] == "stills":
        main_stills(argv[1], argv[2], argv[3:])
