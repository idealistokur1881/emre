# §3 SES ÜRETİMİ — karakter işlemesi, gölgeler korosu, kalabalık, zarf çıkarımı.
import os, json, numpy as np
import wavio, dsp
from wavio import SR

HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
FPS = 30
TOTAL_S = 60.0
T_DOOR = 1.30            # kapının çarptığı an (P2) — kalabalık burada kesilir (§3)
N = int(TOTAL_S * SR)

def L(name): 
    x = wavio.read(f'proc/{name}.wav')
    return x / max(1e-9, np.abs(x).max()) * 0.9

def resample(x, ratio):
    """ratio<1 => daha pes ve daha yavaş (perde kaydırma, süre değişir)"""
    n = int(len(x) / ratio)
    idx = np.arange(n) * ratio
    i0 = np.floor(idx).astype(int); f = idx - i0
    i0 = np.clip(i0, 0, len(x) - 2)
    return x[i0] * (1 - f) + x[i0 + 1] * f

def delay_mix(x, ms, g):
    d = int(ms / 1000 * SR)
    y = np.zeros(len(x) + d)
    y[:len(x)] += x
    y[d:] += x * g
    return y

# ---- alt oktav seviyesi: ejderhanın boyuna bağlı (§3) ----
def sub_level(t):
    if t < 12: return 0.0
    if t < 24: return 0.6 * (t - 12) / 12.0
    if t < 38.5: return 0.6
    if t < 40.0: return 0.6 * (1 - (t - 38.5) / 1.5)
    return 0.0

def fix_bizimi(x):
    """#3 kaydı iki seslendirme öbeği içeriyor (0,01-0,72 ve 1,37-1,90).
    Birinci öbek üç heceli tam 'Bizi mi?'; ikinci öbek iki heceli yarım tekrar.
    Birinciyi replik olarak kullan, ikincisini kısılmış bir mırıltı olarak
    0,20 s sonra ekle: 'Bizi... mi?' okunuşu her iki yorumda da doğru kalır."""
    a = x[int(0.00 * SR):int(0.80 * SR)]
    b = x[int(1.30 * SR):int(1.98 * SR)]
    b = dsp.lp(b, 2200, order=2) * dsp.db(-11.0)
    gap = int(0.20 * SR)
    y = np.zeros(len(a) + gap + len(b))
    y[:len(a)] += a * wavio_fade(len(a))
    y[len(a) + gap:] += b * wavio_fade(len(b))
    return y

def wavio_fade(n, ms=12):
    w = np.ones(n); k = min(int(ms / 1000 * SR), n // 2)
    if k > 1:
        w[:k] = np.linspace(0, 1, k); w[-k:] = np.linspace(1, 0, k)
    return w

def gate_crowd(st, t0, tcut, floor_db=-17.0, fc=700.0):
    """Kapı çarpınca kalabalığı kes: ön plandan çıkar, kapı ardında boğuk kalıntı bırak."""
    n = len(st)
    i = int((tcut - t0) * SR)
    if i <= 0 or i >= n: return st
    out = st.copy()
    tail = out[i:].copy()
    for c in range(2):
        tail[:, c] = dsp.lp(tail[:, c], fc, order=2)
    k = int(0.10 * SR)
    ramp = np.ones((n - i, 1))
    ramp[:k, 0] = np.linspace(1.0, 0.0, k)
    out[i:] = out[i:] * ramp + tail * (1.0 - ramp) * dsp.db(floor_db)
    return out

def golge_process(x, t):
    """GÖLGE: -1,5 yarım ton, fısıltı tonu, 12 ms çift kayıt, kısa oda yankısı."""
    y = resample(x, 2 ** (-1.5 / 12))          # -1,5 st
    y = dsp.hp(y, 150)
    y = dsp.hshelf(y, 4500, 3.5)               # fısıltı havası
    y = dsp.peak(y, 2600, 1.2, 2.0)            # yakınlık
    y = delay_mix(y, 12, 0.72)                 # çift kayıt (doubling)
    if t >= 40.0:                              # gölge küçüldü: incelt
        y = dsp.hp(y, 300, order=2)
        y = dsp.hshelf(y, 3000, 2.0)
    else:
        s = sub_level(t)
        if s > 0.001:
            sub = wavio.pitch_keep_len(x, -12)  # bir alt oktav, süre korunur
            sub = dsp.lp(sub, 900, order=2)
            n = min(len(y), len(sub))
            y[:n] += sub[:n] * s * 0.9
    y = dsp.reverb(y, 0.22, decay=0.32, fc=4200, seed=11)
    return y / max(1e-9, np.abs(y).max()) * 0.9

def genc_process(x):
    """GENÇ: doğal; yalnız odanın kısa yankısı ve hafif yakınlık."""
    y = dsp.hp(x, 90)
    y = dsp.peak(y, 220, 0.9, 1.5)
    y = dsp.reverb(y, 0.17, decay=0.28, fc=5200, seed=5)
    return y / max(1e-9, np.abs(y).max()) * 0.9

# ---- GÖLGELER korosu (#6): 10 kopya, gecikme/perde/seviye dağılımı ----
def golgeler_build(dur=5.0):
    src = [L('vo_04_golge_bensavasi'), L('vo_06_golge_benyaptim')]
    n = int(dur * SR) + SR
    out = np.zeros((n, 2))
    r = dsp.nrng(77)
    COPIES = 10
    for k in range(COPIES):
        s = src[k % 2]
        st = float(r.uniform(-2.0, 2.0))                       # ±2 yarım ton
        y = resample(s, 2 ** (st / 12))
        y = dsp.hp(y, 190)
        y = dsp.hshelf(y, 4000, 2.0)
        base = (k / COPIES) * 2.6                               # kademeli giriş
        jit = float(r.uniform(0.0, 0.4))                        # 0-400 ms gecikme
        gain = dsp.db(float(r.uniform(-14.0, -6.0)))
        pan = float(r.uniform(-0.92, 0.92))
        st2 = dsp.to_stereo(y * gain, pan)
        dsp.place(out, st2, base + jit)
        # ikinci tekrar (üst üste binme)
        if k % 3 == 0:
            dsp.place(out, dsp.to_stereo(y * gain * 0.7, -pan), base + jit + 1.35)
    # oda
    ir = dsp.make_ir(decay=0.75, fc=3600, seed=21)
    for c in range(2):
        w = dsp.convolve(out[:, c], ir)[:n]
        out[:, c] = out[:, c] * 0.82 + w * 0.3
    # son 1,5 sn: ters yankıyla uğultuya erime
    tail_start = int((dur - 1.5) * SR)
    irr = dsp.make_ir(decay=1.6, fc=2600, seed=33)[::-1]
    for c in range(2):
        seg = out[:tail_start, c]
        sw = dsp.convolve(seg, irr)
        sw = sw[-(n - tail_start):] if len(sw) > n - tail_start else np.pad(sw, (0, n - tail_start - len(sw)))
        ramp = np.linspace(0, 1, len(sw)) ** 1.4
        out[tail_start:tail_start + len(sw), c] *= np.linspace(1, 0.18, len(sw))
        out[tail_start:tail_start + len(sw), c] += sw * ramp * 0.5
    # uğultu: alçak frekanslı drone
    t = np.arange(n) / SR
    hum = (np.sin(2*np.pi*58*t) * 0.5 + np.sin(2*np.pi*87*t) * 0.3 + np.sin(2*np.pi*116.3*t) * 0.2)
    hum *= np.clip((t - (dur - 2.2)) / 1.4, 0, 1) ** 2 * np.clip((dur + 0.6 - t) / 0.6, 0, 1)
    out[:, 0] += hum * 0.17; out[:, 1] += hum * 0.17
    m = np.abs(out).max()
    return out / max(1e-9, m) * 0.92

# ---- KALABALIK: 18 kişi, iki kaynaktan ----
def crowd_build(src_names, people=18, spread=0.45, distant=True, seed=99):
    srcs = [L(n) for n in src_names]
    r = dsp.nrng(seed)
    dur = max(len(s) for s in srcs) / SR + 1.2
    n = int(dur * SR)
    out = np.zeros((n, 2))
    for k in range(people):
        s = srcs[k % len(srcs)]
        st = float(r.uniform(-3.5, 3.5))
        y = resample(s, 2 ** (st / 12))
        d = float(r.uniform(0.0, spread))
        g = dsp.db(float(r.uniform(-17.0, -7.0)))
        pan = float(r.uniform(-1.0, 1.0))
        dsp.place(out, dsp.to_stereo(y * g, pan), d)
    if distant:
        for c in range(2):
            out[:, c] = dsp.lp(out[:, c], 2600, order=2)
            out[:, c] = dsp.hp(out[:, c], 170)
        ir = dsp.make_ir(decay=1.1, fc=3000, seed=44)
        for c in range(2):
            out[:, c] = out[:, c] * 0.7 + dsp.convolve(out[:, c], ir)[:n] * 0.45
    m = np.abs(out).max()
    return out / max(1e-9, m) * 0.9

# ============================ ZAMAN ÇİZELGESİ ============================
# §10: zamanlar gerçek replik sürelerine göre kaydırıldı.
EVENTS = []

def add(id, speaker, t, audio, text, sub_chunks):
    b0, b1 = wavio.speech_bounds(audio, thr_db=-34.0)
    EVENTS.append(dict(id=id, speaker=speaker, t=round(t, 3),
                       dur=round(len(audio) / SR, 3),
                       speech=[round(t + b0, 3), round(t + b1, 3)],
                       text=text, subs=sub_chunks, _a=audio))

crowd1 = crowd_build(['vo_01_kalabalik_a', 'vo_01_kalabalik_b'], 18, 0.5, True, 99)
crowd1 = gate_crowd(crowd1, 0.0, T_DOOR)      # §3: kapı kapanınca kesilir
crowd2 = crowd_build(['vo_09_kalabalik_a', 'vo_09_kalabalik_b'], 16, 0.45, True, 123)

g2 = golge_process(L('vo_02_golge_duydunmu'), 3.60)
g3 = genc_process(fix_bizimi(L('vo_03_genc_bizimi')))
g4 = golge_process(L('vo_04_golge_bensavasi'), 9.35)
g5 = golge_process(L('vo_05_golge_vur'), 16.00)
g6 = golgeler_build(5.0)
g7 = golge_process(L('vo_07_golge_oldüremezsin'), 44.80)
g8 = genc_process(L('vo_08_genc_biliyorum'))

add(1, 'kalabalik', 0.00, crowd1[:, 0], 'KAHRAMAN! KAHRAMAN!', [])
add(2, 'golge', 3.60, g2, 'Duydun mu? Bizi alkışlıyorlar.', ['Duydun mu?', 'Bizi alkışlıyorlar.'])
add(3, 'genc', 7.15, g3, 'Bizi mi?', ['Bizi mi?'])
add(4, 'golge', 9.35, g4, 'O savaşı ben kazandım.', ['O savaşı', 'ben kazandım.'])
add(5, 'golge', 16.00, g5, 'Vur! Her öfken bana bir pul.', ['Vur!', 'Her öfken', 'bana bir pul.'])
add(6, 'golgeler', 26.50, g6[:, 0], 'Ben yaptım… ben kazandım… ben… ben…',
    ['Ben yaptım…', 'ben kazandım…', 'ben…', 'ben…'])
add(7, 'golge', 44.80, g7, 'Beni öldüremezsin.', ['Beni öldüremezsin.'])
add(8, 'genc', 47.60, g8, 'Biliyorum. Artık bana asa olacaksın.',
    ['Biliyorum.', 'Artık bana', 'asa olacaksın.'])
add(9, 'kalabalik', 51.80, crowd2[:, 0], 'Kahraman! Çık, seni bekliyoruz!',
    ['Kahraman!', 'Çık, seni bekliyoruz!'])

# ---- konuşmacı yolları (bus) ----
buses = {k: np.zeros(N) for k in ['genc', 'golge', 'golgeler', 'kalabalik']}
st_buses = {'golgeler': np.zeros((N, 2)), 'kalabalik': np.zeros((N, 2))}
for e in EVENTS:
    dsp.place(buses[e['speaker']], e['_a'], e['t'])
dsp.place(st_buses['golgeler'], g6, 26.50)
dsp.place(st_buses['kalabalik'], crowd1, 0.0)
dsp.place(st_buses['kalabalik'], crowd2, 51.80)

for k, v in buses.items():
    wavio.write(f'bus_{k}.wav', v)
for k, v in st_buses.items():
    wavio.write(f'bus_{k}_st.wav', v)

# ---- 30 fps RMS zarfı (§3 son madde) ----
def env30(x):
    e = wavio.rms_env(x, FPS)
    e = e[:1800]
    if len(e) < 1800: e = np.pad(e, (0, 1800 - len(e)))
    m = e.max()
    if m > 0: e = e / m
    # 2 kare yumuşatma
    k = np.array([0.25, 0.5, 0.25])
    e = np.convolve(e, k, mode='same')
    return np.round(e, 4).tolist()

env = {'fps': FPS, 'frames': 1800}
for k, v in buses.items():
    env[k] = env30(v)

os.makedirs('../src/timeline', exist_ok=True)
json.dump(env, open('../src/timeline/vo_envelope.json', 'w'))

beats = {
    'fps': FPS, 't_door': T_DOOR, 'total_frames': 1800,
    'lines': [{k: e[k] for k in ('id', 'speaker', 't', 'dur', 'speech', 'text', 'subs')} for e in EVENTS],
}
json.dump(beats, open('../src/timeline/beats.json', 'w'), ensure_ascii=False, indent=1)

# çakışma denetimi
sp = sorted([(e['speech'][0], e['speech'][1], e['id']) for e in EVENTS])
for a, b in zip(sp, sp[1:]):
    if b[0] < a[1]:
        print(f"UYARI: #{a[2]} ve #{b[2]} çakışıyor ({a[1]:.2f} > {b[0]:.2f})")

print('--- beat_map ---')
for e in EVENTS:
    print(f"#{e['id']} {e['speaker']:10s} {e['t']:6.2f} -> {e['t']+e['dur']:6.2f} "
          f"(ses {e['speech'][0]:5.2f}-{e['speech'][1]:5.2f})  {e['text'][:40]}")
