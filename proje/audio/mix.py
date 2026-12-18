# §10 MİKS — yataklar, efektler, müzik ve konuşma; -14 LUFS / -1 dBTP master.
import os, json, subprocess, numpy as np
import wavio, dsp, sfx
from wavio import SR

HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
TOTAL = 60.0
N = int(TOTAL * SR)
BE = json.load(open('../src/timeline/beats.json'))
T_DOOR = BE.get('t_door', 1.30)

def st(n): return np.zeros((n, 2))

def seg(gen, t0, t1, seed, xf=0.8):
    """Bir bölüm yatağını t0..t1 arasına çapraz geçişle yerleştir."""
    n = int((t1 - t0 + 2 * xf) * SR)
    y = gen(n, seed)
    w = np.ones(n); k = int(xf * SR)
    w[:k] = np.linspace(0, 1, k) ** 0.6
    w[-k:] = np.linspace(1, 0, k) ** 0.6
    return y * w, max(0.0, t0 - xf)

# ============================== ORTAM (AMB) ==============================
amb = st(N)
# her yerde var olan oda tabanı: dijital sessizlik yok (§10)
base = sfx.room_tone(N, 501, fc=150.0)
dsp.place(amb, dsp.to_stereo(base * dsp.db(-3.0), 0.0), 0.0)
base2 = sfx.room_tone(N, 507, fc=220.0)
amb[:, 0] += base2 * dsp.db(-9.0); amb[:, 1] += base2[::-1] * dsp.db(-9.0)

BEDS = [
    # (üretici, t0, t1, dB, pan genişliği, tohum)
    (sfx.fire_crackle, 0.0, 26.0, -6.0, 0.55, 511),      # ateş çıtırtısı + oda
    (sfx.wind_howl,   23.5, 34.0, -5.0, 0.85, 521),      # hava: uğultu
    (sfx.underwater,  32.5, 42.5, -4.0, 0.70, 531),      # su: alçak gürlenme
    (sfx.deep_rumble, 41.5, 56.5, -8.0, 0.35, 541),      # toprak: 40-60 Hz
    (sfx.fire_crackle, 41.5, 56.5, -16.0, 0.4, 517),     # kandil hâlâ yanıyor
    (sfx.room_tone,   55.5, 60.0, -10.0, 0.3, 551),
]
for gen, t0, t1, g, pan, sd in BEDS:
    y, at = seg(gen, t0, t1, sd)
    dsp.place(amb, dsp.to_stereo(y * dsp.db(g), -pan * 0.5), at)
    y2, _ = seg(gen, t0, t1, sd + 1000)
    dsp.place(amb, dsp.to_stereo(y2 * dsp.db(g), pan * 0.5), at)

# ============================== EFEKTLER (SFX) ==============================
fx = st(N)
def P(y, t, g=0.0, pan=0.0):
    dsp.place(fx, dsp.to_stereo(y * dsp.db(g), pan), t)

P(sfx.door_slam(301), T_DOOR, -1.5, -0.25)                 # kapı çarpar
P(sfx.sword_stone(323, heavy=0.45), 2.35, -17.0, 0.18)     # kılıç ucu taşa değer
P(sfx.shutter_creak(381, 1.4), 3.10, -22.0, 0.55)          # kepenk gıcırdar

# ateş bölümü: her alkış vuruşunda pul eklenir -> küçük tık (§4, §10)
def beat_times(t0, t1, bpm0, bpm1, tramp):
    ts, t, ph = [], t0, 0.0
    while t < t1:
        w = min(1.0, max(0.0, (t - t0) / max(tramp, 1e-6)))
        bpm = bpm0 + (bpm1 - bpm0) * w
        ts.append(t); t += 60.0 / bpm
    return ts

CLAPS = beat_times(12.0, 33.0, 60.0, 96.0, 12.0)
r = dsp.nrng(777)
for i, tb in enumerate(CLAPS):
    for j in range(int(r.integers(6, 11)) // 3):           # 2-3 duyulur tık
        P(sfx.tick(351 + i * 7 + j), tb + float(r.uniform(0.0, 0.10)),
          -26.0 + 6.0 * (i / len(CLAPS)), float(r.uniform(-0.8, 0.8)))

for k, tb in enumerate([16.55, 17.70, 18.95]):             # "Vur!" — kılıç taşa
    P(sfx.sword_stone(321 + k), tb, -5.0, [-0.2, 0.25, 0.0][k])
    P(sfx.sparks(331 + k, 1.1, 30), tb + 0.02, -12.0, [-0.2, 0.25, 0.0][k])
P(sfx.whoosh(391, 0.55, 500, 3600), 16.35, -16.0, -0.3)
P(sfx.whoosh(393, 0.55, 500, 3600), 17.50, -16.0, 0.3)
P(sfx.whoosh(395, 0.65, 400, 3000), 18.75, -14.0, 0.0)

P(sfx.shutter_creak(383, 1.8), 23.80, -7.0, 0.6)           # pencere açılır
P(sfx.whoosh(397, 1.4, 260, 2200), 24.00, -8.0, 0.0)       # rüzgâr girer
P(sfx.door_slam(305) * 0.6, 24.05, -14.0, 0.6)             # kepenk duvara vurur

P(sfx.splash(401, 2.2), 33.00, -5.0, 0.0)                  # suya giriş
P(sfx.whoosh(399, 0.9, 200, 900), 32.85, -11.0, 0.0)
P(sfx.hot_metal(341), 38.40, -6.0, -0.15)                  # kızgın nişan suya
P(sfx.splash(403, 1.6), 38.42, -9.0, -0.15)

P(sfx.sword_stone(327, heavy=0.3), 42.10, -20.0, 0.3)      # kandil yere konur
P(sfx.paper_peel(371, 1.3), 45.50, -9.0, 0.0)              # gölge yerden kalkar
P(sfx.hiss(361, 2.4), 45.60, -11.0, -0.2)                  # yılan tıslaması
P(sfx.hiss(363, 1.6), 47.90, -16.0, 0.25)
P(sfx.whoosh(392, 1.2, 180, 1400), 48.60, -13.0, 0.0)      # yılan asa olur
P(sfx.sword_stone(329, heavy=0.25), 49.60, -19.0, 0.0)     # asa yere değer

P(sfx.door_knock(311, 3, 0.34), 51.60, -8.0, -0.45)        # kapı vurulur
P(sfx.whoosh(394, 0.8, 900, 6000), 52.95, -17.0, 0.0)      # göz açılır
P(sfx.tick(357), 53.10, -15.0, 0.0)

# ============================== MÜZİK ==============================
mus = st(N)
dr = sfx.drone(N, 601, root=73.42)
dsp.place(mus, dsp.to_stereo(dr, -0.35), 0.0)
dr2 = sfx.drone(N, 609, root=73.42 * 1.002)
dsp.place(mus, dsp.to_stereo(dr2, 0.35), 0.0)
# kudüm kalp atışı: 0:12'de 60 BPM, 0:24'te 96 BPM, su bölümünde durur, 0:51'de tek vuruş
for i, tb in enumerate(CLAPS):
    g = -13.0 + 5.0 * min(1.0, (tb - 12.0) / 12.0)
    dsp.place(mus, dsp.to_stereo(sfx.kudum(611 + i) * dsp.db(g), 0.0), tb)
dsp.place(mus, dsp.to_stereo(sfx.kudum(699) * dsp.db(-6.0), 0.0), 51.00)

# müzik yalnız kapanışta +8 dB (§10)
t = np.arange(N) / SR
mg = np.ones(N) * dsp.db(-31.0)
k0, k1 = int(55.0 * SR), int(57.0 * SR)
mg[k0:k1] = np.linspace(dsp.db(-31.0), dsp.db(-23.0), k1 - k0)
mg[k1:] = dsp.db(-23.0)
mus *= mg[:, None]

# ============================== KONUŞMA ==============================
vo = st(N)
def bus(name, g, pan=0.0, stereo=False):
    if stereo:
        x = np.stack([wavio.read(f'bus_{name}_st.wav', ch=2)[:, 0],
                      wavio.read(f'bus_{name}_st.wav', ch=2)[:, 1]], 1)
        n = min(len(x), N); vo[:n] += x[:n] * dsp.db(g)
    else:
        x = wavio.read(f'bus_{name}.wav')
        n = min(len(x), N); vo[:n] += dsp.to_stereo(x[:n] * dsp.db(g), pan)[:n]

bus('genc', -2.0, 0.0)
bus('golge', -3.5, 0.0)
bus('golgeler', -8.0, stereo=True)      # stereo alana yayılır
bus('kalabalik', -9.0, stereo=True)

# ============================== TOPLAM ==============================
AMB_G, FX_G, MUS_G = dsp.db(-31.0), dsp.db(-7.5), dsp.db(0.0)
mix = vo + amb * AMB_G + fx * FX_G + mus * MUS_G
# son 0,3 s: kapanışta sessizliğe iniş (§10 istisnası)
tail = int(0.30 * SR)
mix[N - tail:] *= np.linspace(1, 0, tail)[:, None]
mix = dsp.softclip(mix, 0.92)
wavio.write('premaster.wav', mix)
print('premaster yazıldı', mix.shape)
