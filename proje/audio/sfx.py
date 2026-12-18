# §10 SES TASARIMI — her şey prosedürel sentez (dış kaynak ses dosyası yok).
import numpy as np, dsp
from wavio import SR

def _n(seed): return dsp.nrng(seed)

def env_exp(n, a=0.002, d=0.25, p=1.0):
    t = np.arange(n) / SR
    at = np.clip(t / max(a, 1e-5), 0, 1)
    de = np.exp(-t / max(d, 1e-5)) ** p
    return at * de

def dsine(f, n, d=0.3, ph=0.0, bend=0.0):
    t = np.arange(n) / SR
    ff = f * (1.0 + bend * np.exp(-t / max(d * 0.4, 1e-5)))
    return np.sin(2 * np.pi * np.cumsum(ff) / SR + ph) * np.exp(-t / max(d, 1e-5))

def noise(n, seed): return _n(seed).normal(0, 1, n).astype(np.float64)

# ---------------------------------------------------------------- vuruşlar
def door_slam(seed=301):
    n = int(1.9 * SR)
    y = np.zeros(n)
    k = noise(n, seed) * env_exp(n, 0.0004, 0.055, 1.0)
    y += dsp.bp(k, 900, 1.1) * 0.9                      # ahşap çatırtısı
    y += dsp.lp(noise(n, seed + 1) * env_exp(n, 0.0008, 0.16), 420, order=2) * 1.5
    y += dsine(78, n, 0.28, bend=0.35) * 0.95           # gövde
    y += dsine(49, n, 0.55, bend=0.20) * 0.80           # oda
    y += dsine(196, n, 0.10, bend=0.6) * 0.35           # demir halka
    y += dsine(1180, n, 0.06) * 0.14
    y = dsp.reverb(y, 0.26, decay=1.05, fc=2400, seed=seed + 7)
    return y / max(1e-9, np.abs(y).max())

def door_knock(seed=311, hits=3, gap=0.34):
    n = int((gap * hits + 1.4) * SR)
    y = np.zeros(n)
    r = _n(seed)
    for i in range(hits):
        m = int(0.6 * SR)
        h = dsp.bp(noise(m, seed + i) * env_exp(m, 0.0004, 0.035), 760, 1.0) * 0.8
        h += dsine(120, m, 0.12, bend=0.3) * 0.7
        h += dsine(62, m, 0.22, bend=0.15) * 0.5
        dsp.place(y, h * float(r.uniform(0.75, 1.0)), i * gap * float(r.uniform(0.94, 1.06)))
    y = dsp.reverb(y, 0.24, decay=0.9, fc=2200, seed=seed + 3)
    return y / max(1e-9, np.abs(y).max())

def sword_stone(seed=321, heavy=1.0):
    """Kılıç taşa: keskin metal çınlama + taş tozu."""
    n = int(2.2 * SR)
    y = np.zeros(n)
    y += dsp.bp(noise(n, seed) * env_exp(n, 0.0002, 0.018), 5200, 0.8) * 1.0
    for f, d, g in [(2340, 0.55, 0.55), (3170, 0.42, 0.40), (4610, 0.30, 0.28),
                    (6950, 0.20, 0.16), (1180, 0.70, 0.30)]:
        y += dsine(f, n, d * heavy) * g
    y += dsp.lp(noise(n, seed + 2) * env_exp(n, 0.0006, 0.09), 500, order=2) * 0.9
    y += dsine(88, n, 0.18, bend=0.3) * 0.45
    y = dsp.reverb(y, 0.34, decay=1.25, fc=5200, seed=seed + 5)
    return y / max(1e-9, np.abs(y).max())

def sparks(seed=331, dur=1.1, count=26):
    n = int(dur * SR); y = np.zeros(n); r = _n(seed)
    for k in range(count):
        m = int(0.05 * SR)
        s = dsp.bp(noise(m, seed + k) * env_exp(m, 0.0002, 0.006), float(r.uniform(4000, 9000)), 0.6)
        dsp.place(y, s * float(r.uniform(0.3, 1.0)), float(r.uniform(0, dur * 0.55)) ** 1.4)
    return y / max(1e-9, np.abs(y).max())

def hot_metal(seed=341):
    """Kızgın demirin suya girişi: cısss."""
    n = int(2.6 * SR)
    t = np.arange(n) / SR
    g = np.clip(t / 0.02, 0, 1) * np.exp(-t / 0.75)
    y = dsp.bp(noise(n, seed), 5600, 1.6) * g
    y += dsp.bp(noise(n, seed + 1), 2200, 1.2) * g * 0.6
    y += dsp.lp(noise(n, seed + 2) * np.exp(-t / 0.35), 300, order=2) * 0.8   # su yutuşu
    y *= (1.0 + 0.25 * np.sin(2 * np.pi * 7.0 * t))
    return y / max(1e-9, np.abs(y).max())

def tick(seed=351):
    """Her eklenen pul için küçük tık."""
    n = int(0.16 * SR)
    y = dsp.bp(noise(n, seed) * env_exp(n, 0.0002, 0.010), 3300, 0.7)
    y += dsine(1750, n, 0.035) * 0.5
    return y / max(1e-9, np.abs(y).max())

def hiss(seed=361, dur=2.4):
    n = int(dur * SR); t = np.arange(n) / SR
    g = np.clip(t / 0.08, 0, 1) * np.clip((dur - t) / 0.5, 0, 1)
    am = 1.0 + 0.35 * np.sin(2 * np.pi * 3.1 * t + 0.6 * np.sin(2 * np.pi * 0.7 * t))
    y = dsp.bp(noise(n, seed), 5200, 1.1) * g * am
    y += dsp.bp(noise(n, seed + 1), 7800, 1.4) * g * 0.5
    return y / max(1e-9, np.abs(y).max())

def paper_peel(seed=371, dur=1.3):
    """Gölgenin yerden kâğıt gibi kalkışı."""
    n = int(dur * SR); t = np.arange(n) / SR; y = np.zeros(n); r = _n(seed)
    for k in range(80):
        m = int(0.03 * SR)
        s = dsp.bp(noise(m, seed + k) * env_exp(m, 0.0003, 0.004), float(r.uniform(2200, 6500)), 0.9)
        dsp.place(y, s * float(r.uniform(0.2, 1.0)), float(r.uniform(0, dur * 0.9)))
    y += dsp.bp(noise(n, seed + 99), 1400, 1.0) * np.clip(t / 0.1, 0, 1) * np.exp(-t / 0.6) * 0.5
    return y / max(1e-9, np.abs(y).max())

def shutter_creak(seed=381, dur=1.8):
    n = int(dur * SR); t = np.arange(n) / SR
    f = 240 + 120 * np.sin(2 * np.pi * 0.8 * t)
    stick = (np.sin(2 * np.pi * np.cumsum(f) / SR) > 0.2).astype(float)
    y = dsp.bp(noise(n, seed) * stick, 1900, 1.3) * np.clip(t / 0.05, 0, 1) * np.exp(-t / 1.0)
    y += dsine(310, n, 0.5, bend=0.1) * 0.25
    y = dsp.reverb(y, 0.2, decay=0.7, fc=3000, seed=seed + 1)
    return y / max(1e-9, np.abs(y).max())

def whoosh(seed=391, dur=0.9, lo=300, hi=3000):
    n = int(dur * SR); t = np.arange(n) / SR
    g = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5
    y = dsp.bp(noise(n, seed), lo, 0.8) * g + dsp.bp(noise(n, seed + 1), hi, 1.2) * g * 0.5
    return y / max(1e-9, np.abs(y).max())

def splash(seed=401, dur=2.2):
    n = int(dur * SR); t = np.arange(n) / SR; y = np.zeros(n); r = _n(seed)
    y += dsp.bp(noise(n, seed) * env_exp(n, 0.001, 0.14), 1800, 0.8) * 1.0
    y += dsp.lp(noise(n, seed + 1) * env_exp(n, 0.002, 0.30), 420, order=2) * 0.9
    for k in range(34):                                   # damlalar
        m = int(0.25 * SR)
        f0 = float(r.uniform(500, 2200))
        d = dsine(f0, m, 0.05, bend=float(r.uniform(0.6, 1.8))) * float(r.uniform(0.1, 0.45))
        dsp.place(y, d, float(r.uniform(0.05, dur * 0.6)))
    return y / max(1e-9, np.abs(y).max())

# ---------------------------------------------------------------- yataklar
def room_tone(n, seed=501, fc=140.0, g=1.0):
    y = dsp.lp(noise(n, seed), fc, order=2)
    y += dsp.bp(noise(n, seed + 1), 55, 2.0) * 1.6
    t = np.arange(n) / SR
    y *= (1.0 + 0.18 * np.sin(2 * np.pi * 0.07 * t) + 0.10 * np.sin(2 * np.pi * 0.23 * t + 1.0))
    return y / max(1e-9, np.abs(y).max()) * g

def fire_crackle(n, seed=511, rate=16.0):
    y = dsp.bp(noise(n, seed), 420, 0.5) * 0.35           # taban uğultu
    r = _n(seed + 1)
    k = int(n / SR * rate)
    for i in range(k):
        m = int(0.07 * SR)
        p = dsp.bp(noise(m, seed + 10 + i) * env_exp(m, 0.0002, float(r.uniform(0.004, 0.02))),
                   float(r.uniform(1200, 5200)), 0.8)
        dsp.place(y, p * float(r.uniform(0.15, 1.0)), float(r.uniform(0, n / SR - 0.1)))
    t = np.arange(n) / SR
    y *= (1.0 + 0.22 * np.sin(2 * np.pi * 0.31 * t) + 0.12 * np.sin(2 * np.pi * 1.7 * t))
    return y / max(1e-9, np.abs(y).max())

def wind_howl(n, seed=521):
    t = np.arange(n) / SR
    lfo = 0.5 + 0.5 * np.sin(2 * np.pi * 0.13 * t + 0.8 * np.sin(2 * np.pi * 0.047 * t))
    a = dsp.bp(noise(n, seed), 520, 0.7)
    b = dsp.bp(noise(n, seed + 1), 1500, 1.1)
    c = dsp.lp(noise(n, seed + 2), 260, order=2)
    y = c * 0.9 + a * (0.35 + 0.65 * lfo) + b * (0.10 + 0.45 * lfo ** 2)
    y *= (0.45 + 0.55 * lfo)
    return y / max(1e-9, np.abs(y).max())

def underwater(n, seed=531):
    y = dsp.lp(noise(n, seed), 400, order=4)
    y += dsp.bp(noise(n, seed + 1), 48, 2.2) * 2.0
    t = np.arange(n) / SR
    y *= (1.0 + 0.3 * np.sin(2 * np.pi * 0.19 * t))
    r = _n(seed + 2)
    for i in range(int(n / SR * 5)):                      # kabarcıklar
        m = int(0.3 * SR)
        d = dsine(float(r.uniform(300, 900)), m, 0.06, bend=float(r.uniform(1.0, 2.5)))
        dsp.place(y, dsp.lp(d, 1200, order=2) * float(r.uniform(0.1, 0.5)),
                  float(r.uniform(0, n / SR - 0.35)))
    return y / max(1e-9, np.abs(y).max())

def deep_rumble(n, seed=541):
    t = np.arange(n) / SR
    y = np.zeros(n)
    for f, g, ph in [(41.0, 1.0, 0.0), (48.5, 0.7, 1.3), (57.0, 0.5, 2.6), (61.0, 0.35, 0.4)]:
        y += np.sin(2 * np.pi * f * t + ph + 0.4 * np.sin(2 * np.pi * 0.05 * t)) * g
    y += dsp.lp(noise(n, seed), 90, order=2) * 0.5
    y *= (0.75 + 0.25 * np.sin(2 * np.pi * 0.09 * t))
    return y / max(1e-9, np.abs(y).max())

# ---------------------------------------------------------------- müzik
def drone(n, seed=601, root=73.42):
    """Ney nefesi tınısında tek dem: temel + beşli + oktav, üstte nefes gürültüsü."""
    t = np.arange(n) / SR
    y = np.zeros(n)
    for mult, g, det in [(1.0, 1.0, 0.0), (1.5, 0.45, 0.17), (2.0, 0.30, -0.11),
                         (3.0, 0.12, 0.23), (4.0, 0.07, -0.19)]:
        f = root * mult + det
        vib = 1.0 + 0.004 * np.sin(2 * np.pi * 4.6 * t + mult) + 0.002 * np.sin(2 * np.pi * 0.7 * t)
        y += np.sin(2 * np.pi * np.cumsum(f * vib) / SR + mult * 1.7) * g
    br = dsp.bp(noise(n, seed), 1500, 0.55) * 0.5 + dsp.bp(noise(n, seed + 1), 3200, 0.8) * 0.25
    br *= (0.55 + 0.45 * np.sin(2 * np.pi * 0.21 * t + 0.6 * np.sin(2 * np.pi * 0.063 * t)))
    y = y * 0.8 + br * 0.5
    y *= (0.7 + 0.3 * np.sin(2 * np.pi * 0.037 * t))
    y = dsp.reverb(y, 0.3, decay=2.2, fc=3200, seed=seed + 4)[:n]
    return y / max(1e-9, np.abs(y).max())

def kudum(seed=611, low=True):
    """Kudüm benzeri kalp atışı vuruşu."""
    n = int(0.75 * SR)
    f = 58.0 if low else 96.0
    y = dsine(f, n, 0.20, bend=0.55) * 1.0
    y += dsine(f * 1.6, n, 0.09, bend=0.4) * 0.35
    y += dsp.lp(noise(n, seed) * env_exp(n, 0.0004, 0.022), 900, order=2) * 0.55
    y = dsp.reverb(y, 0.18, decay=0.6, fc=1800, seed=seed + 1)
    return y / max(1e-9, np.abs(y).max())
