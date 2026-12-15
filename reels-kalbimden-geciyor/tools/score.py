#!/usr/bin/env python3
"""Özgün müzik + efektler (numpy ile sentez). Telif riski yok, zamanlama birebir kurguya oturur."""
import numpy as np, subprocess, os, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
SR = 48000
TOTAL = 61.6
N = int(TOTAL * SR) + SR
rng = np.random.default_rng(20261215)

def buf(): return np.zeros(N, dtype=np.float64)
def idx(t): return int(t * SR)
def place(dst, sig, t, g=1.0):
    i = idx(t); j = min(i + len(sig), N)
    if i >= N: return
    dst[i:j] += sig[:j - i] * g

def adsr(n, a, d, s, r):
    env = np.zeros(n)
    a, d, r = max(int(a*SR),1), max(int(d*SR),1), max(int(r*SR),1)
    sus = max(n - a - d - r, 0)
    env[:a] = np.linspace(0, 1, a)**1.6
    env[a:a+d] = np.linspace(1, s, d)
    env[a+d:a+d+sus] = s
    e = a+d+sus
    env[e:e+r] = np.linspace(s, 0, min(r, n-e))
    return env

def lp1(x, fc):
    """tek kutuplu alçak geçiren"""
    a = np.exp(-2*np.pi*fc/SR)
    y = np.empty_like(x); acc = 0.0
    # vektörleştirilemeyen IIR -> blok blok lfilter benzeri
    b = 1 - a
    for i in range(len(x)):
        acc = b*x[i] + a*acc
        y[i] = acc
    return y

def lp_fast(x, fc):
    """FFT ile tek kutuplu yaklaşım (hızlı)"""
    n = len(x)
    f = np.fft.rfftfreq(n, 1/SR)
    H = 1.0/(1.0 + 1j*f/fc)
    return np.fft.irfft(np.fft.rfft(x)*H, n)

def hp_fast(x, fc):
    n = len(x)
    f = np.fft.rfftfreq(n, 1/SR)
    H = (1j*f/fc)/(1.0 + 1j*f/fc)
    return np.fft.irfft(np.fft.rfft(x)*H, n)

# ---------- enstrümanlar ----------
def pluck(f, dur, amp=1.0, bright=1.0, detune=0.004):
    n = int(dur*SR); t = np.arange(n)/SR
    parts = [(1,1.0,3.2),(2,0.42*bright,2.4),(3,0.22*bright,2.0),(4,0.12*bright,1.7),(6,0.05*bright,1.4)]
    y = np.zeros(n)
    for k,a,dec in parts:
        y += a*np.sin(2*np.pi*f*k*t + rng.random())*np.exp(-dec*t)
        y += 0.5*a*np.sin(2*np.pi*f*k*(1+detune)*t)*np.exp(-dec*t)
    y *= np.minimum(1, np.arange(n)/ (0.004*SR))      # tık yok
    # çekiç gürültüsü
    nz = rng.normal(0, 1, n)*np.exp(-60*t)*0.05
    return (y*0.5 + nz)*amp

def pad(freqs, dur, amp=1.0, fc=900, a=1.2, r=1.8):
    n = int(dur*SR); t = np.arange(n)/SR
    y = np.zeros(n)
    for f in freqs:
        for d in (-0.006, 0.0, 0.007):
            ph = rng.random()*6.28
            # sınırlı testere
            for h in range(1, 9):
                y += (1.0/h)*np.sin(2*np.pi*f*(1+d)*h*t + ph + 0.3*np.sin(2*np.pi*0.17*t))
    y /= (len(freqs)*3*3)
    y = lp_fast(y, fc)
    return y*adsr(n, a, 0.4, 0.78, r)*amp

def sub(f, dur, amp=1.0, dec=6.0):
    n = int(dur*SR); t = np.arange(n)/SR
    y = np.sin(2*np.pi*f*t*(1-0.18*np.exp(-9*t)))*np.exp(-dec*t)
    return y*amp

def noise_burst(dur, fc_lo, fc_hi, dec, amp=1.0):
    n = int(dur*SR); t = np.arange(n)/SR
    y = rng.normal(0, 1, n)
    y = hp_fast(lp_fast(y, fc_hi), fc_lo)
    return y*np.exp(-dec*t)*amp

def mix_add(*sigs):
    n = max(len(s) for s in sigs)
    out = np.zeros(n)
    for s in sigs: out[:len(s)] += s
    return out

def reverb(x, rt=1.5, mix=0.3, pre=0.02):
    n_ir = int(rt*SR)
    t = np.arange(n_ir)/SR
    ir = rng.normal(0, 1, n_ir)*np.exp(-4.5*t/rt)
    ir = lp_fast(ir, 3200)
    ir[:int(pre*SR)] = 0
    ir /= np.sqrt((ir**2).sum())
    L = len(x)+n_ir-1; M = 1 << (L-1).bit_length()
    wet = np.fft.irfft(np.fft.rfft(x, M)*np.fft.rfft(ir, M), M)[:len(x)]
    return x*(1-mix) + wet*mix*2.2

# ---------- MÜZİK ----------
music = buf()
A2,C3,D3,E3,F3,G3,A3,C4,D4,E4,F4,G4,A4,C5,D5,E5 = (110.0,130.81,146.83,164.81,174.61,196.0,220.0,
                                                   261.63,293.66,329.63,349.23,392.0,440.0,523.25,587.33,659.26)
# 1) alt dron (filmin başından sonuna, "dijital sessizlik yok")
t_all = np.arange(N)/SR
drone = (np.sin(2*np.pi*55*t_all) + 0.5*np.sin(2*np.pi*82.4*t_all + 1.1)
         + 0.3*np.sin(2*np.pi*110*t_all + 2.2))
drone *= 0.013*(0.75 + 0.25*np.sin(2*np.pi*0.07*t_all))
drone *= np.clip(np.interp(t_all, [0,1.5,12.8,13.5,39.8,43.4,57.0,61.6],
                                  [0,1.0,1.0,0.55,0.8,1.0,0.85,0.0]), 0, 1)
music += drone

# 2) başlık kartı vuruşu
place(music, reverb(mix_add(sub(60, 1.6, 0.5, 2.4), noise_burst(1.1, 60, 2600, 4.0, 0.1)), 1.6, 0.35), 13.52)
place(music, pad([A3, E4], 1.0, 0.07, 1400, 0.05, 0.5), 13.56)

# 3) annenin sorusundan sonra: yalnız iki nota
for tt, f in [(19.6, E4), (20.9, C4)]:
    place(music, reverb(pluck(f, 3.2, 0.10, 0.7), 2.2, 0.4), tt)

# 4) Ela bölümü: sade arpej (Am - F - C - G)
chords = [(22.4, [A3, C4, E4]), (26.4, [F3, A3, C4]), (30.4, [C4, E4, G4]), (34.4, [G3, D4, G4])]
for t0, ch in chords:
    place(music, pad(ch, 4.4, 0.055, 760, 1.0, 1.4), t0)
    for i, f in enumerate(ch + [ch[0]*2]):
        place(music, reverb(pluck(f, 2.6, 0.085 - i*0.012, 0.8), 2.0, 0.42), t0 + 0.35 + i*0.78)

# 5) telefon sessizliği: kalp vuruşu + tek yüksek nota
for tt in (40.6, 41.0, 41.9, 42.3):
    place(music, sub(48, 0.6, 0.42, 7.5), tt)
place(music, reverb(pluck(E5, 3.0, 0.055, 0.5), 2.6, 0.5), 41.5)

# 6) sahanlık: yükselen yay yatağı
place(music, pad([A2, E3, A3], 5.0, 0.07, 620, 2.2, 1.6), 43.3)
place(music, pad([F3, C4, F4], 4.6, 0.075, 700, 1.8, 1.4), 47.4)

# 7) doruk: tema (sarılma + kart)
place(music, pad([F3, A3, C4, F4], 4.6, 0.150, 1050, 1.1, 1.6), 52.3)
place(music, pad([C3, G3, C4, E4], 4.4, 0.155, 1050, 1.0, 1.6), 56.3)
place(music, pad([A2, E3, A3, C4], 2.6, 0.10, 900, 1.0, 1.4), 59.6)
mel = [(52.9, A4, 1.1), (53.7, C5, 0.9), (54.4, E5, 1.6), (55.6, D5, 1.0),
       (56.5, C5, 1.4), (57.6, A4, 1.2), (58.5, G4, 1.0), (59.3, E4, 2.0), (60.3, A4, 1.8)]
for t0, f, d in mel:
    place(music, reverb(pluck(f, d + 1.6, 0.155, 1.0), 2.4, 0.42), t0)
# alt oktav destek
for t0, f in [(52.4, F3), (56.4, C3), (59.6, A2)]:
    place(music, reverb(pluck(f/2, 4.0, 0.09, 0.5), 2.0, 0.3), t0)

# ---------- EFEKTLER ----------
sfx = buf()
# oda tonu: mekâna göre renk değişen çok kısık gürültü
def roomtone(t0, t1, fc, amp):
    n = idx(t1) - idx(t0)
    y = rng.normal(0, 1, n)
    y = lp_fast(y, fc)
    y = y / (np.abs(y).max() + 1e-9)
    fade = np.minimum(np.minimum(np.arange(n), n - np.arange(n)) / (0.4*SR), 1.0)
    place(sfx, y*amp*fade, t0)
place(sfx, lp_fast(rng.normal(0,1,N), 1400)*0.0055, 0.0)   # sürekli taban
roomtone(0.0, 22.0, 420, 0.0085)      # koridor
roomtone(21.8, 39.9, 300, 0.0065)     # oda
roomtone(39.8, 43.4, 240, 0.0050)     # telefon / nefes kesilmesi
roomtone(43.3, 56.5, 520, 0.0090)     # sahanlık (daha boş)
roomtone(56.3, 61.6, 200, 0.0045)     # kart
# uzak trafik (odada pencere)
place(sfx, lp_fast(rng.normal(0,1,int(18*SR)), 160)*0.004, 22.0)

# kulaklık çıkarma
place(sfx, noise_burst(0.12, 900, 6000, 46, 0.10), 4.18)
place(sfx, noise_burst(0.3, 200, 1800, 16, 0.05), 4.26)
# "Reels'ten" sonrası komik duraklama vuruşu
n = int(0.35*SR); tt = np.arange(n)/SR
blip = np.sin(2*np.pi*np.cumsum(np.linspace(520, 120, n))/SR)*np.exp(-9*tt)
place(sfx, blip*0.07, 13.38)
# başlık kartı whoosh
place(sfx, noise_burst(0.7, 300, 5200, 5.0, 0.085), 13.44)
# sayfa hışırtıları
for tt2, a in [(22.25, 0.085), (25.95, 0.10), (28.28, 0.075)]:
    place(sfx, noise_burst(0.45, 1400, 9000, 9.0, a), tt2)
# telefon dokunma tıkı
place(sfx, noise_burst(0.06, 1800, 7000, 70, 0.05), 41.80)
# ayak sesleri (merdiven)
for tt2 in (43.55, 44.0):
    place(sfx, reverb(noise_burst(0.22, 90, 2400, 24, 0.12), 1.4, 0.4), tt2)
# kapı zili: iki ton
def chime(f, dur, amp):
    nn = int(dur*SR); t2 = np.arange(nn)/SR
    y = (np.sin(2*np.pi*f*t2) + 0.5*np.sin(2*np.pi*f*2.76*t2) + 0.25*np.sin(2*np.pi*f*5.4*t2))
    return y*np.exp(-3.4*t2)*amp
place(sfx, reverb(chime(659.26, 1.6, 0.17), 1.8, 0.45), 44.30)
place(sfx, reverb(chime(523.25, 2.2, 0.17), 1.8, 0.45), 44.78)
# kapı açılışı: gıcırtı + sıcak hava
nn = int(0.9*SR); t2 = np.arange(nn)/SR
creak = np.sin(2*np.pi*np.cumsum(np.linspace(190, 240, nn))/SR)*np.exp(-2.2*t2)
creak *= (0.6 + 0.4*np.sin(2*np.pi*23*t2))
place(sfx, reverb(mix_add(creak*0.055, noise_burst(0.9, 120, 2200, 3.2, 0.05)), 1.6, 0.4), 45.62)
# sarılma: kumaş
place(sfx, noise_burst(0.8, 300, 3000, 5.5, 0.055), 53.1)
place(sfx, noise_burst(0.5, 200, 2200, 7.0, 0.04), 53.9)

# ---------- MİKS ----------
raw_vo = subprocess.run(['ffmpeg','-v','error','-i','build/vo_mix.wav','-ac','1','-ar',str(SR),
                         '-f','f32le','-'], capture_output=True, check=True).stdout
vo = np.frombuffer(raw_vo, dtype='<f4').astype(np.float64)
vo = np.pad(vo, (0, max(0, N-len(vo))))[:N]

# diyalog varken müziği aşağı al (yan zincir benzeri)
env = np.abs(vo)
win = int(0.25*SR)
env = np.convolve(env, np.ones(win)/win, mode='same')
env = env/ (env.max()+1e-9)
env = lp_fast(env, 2.0)
duck = 1.0 - 0.52*np.clip(env*2.6, 0, 1)

mix = vo*1.0 + music*duck*1.9 + sfx*1.0

# yalnız tepe noktalarında yumuşak sınırlama (dinamiği ezme)
def soft_limit(x, thr=0.80):
    a = np.abs(x)
    over = a > thr
    x = x.copy()
    x[over] = np.sign(x[over]) * (thr + (1-thr)*np.tanh((a[over]-thr)/(1-thr)))
    return x
mix = soft_limit(mix, 0.80)
mix *= 0.80 / (np.abs(mix).max() + 1e-9)

st = np.stack([mix, mix], axis=1)
wide = np.stack([music*duck*1.9, np.roll(music*duck*1.9, 240)], axis=1)*0.22
st = np.clip(st + wide, -0.98, 0.98)

os.makedirs('build', exist_ok=True)
subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','2','-i','-',
                '-c:a','pcm_s24le','build/mix_raw.wav'],
               input=st.astype('<f4').tobytes(), check=True)

# iki geçişli loudnorm (linear=true -> dinamik aralık korunur)
import re
p1 = subprocess.run(['ffmpeg','-hide_banner','-nostats','-i','build/mix_raw.wav',
                     '-af','loudnorm=I=-14:TP=-1.0:LRA=16:print_format=json','-f','null','-'],
                    capture_output=True, text=True).stderr
j = json.loads(p1[p1.rindex('{'):p1.rindex('}')+1])
af = (f"loudnorm=I=-14:TP=-1.0:LRA=16:linear=true:measured_I={j['input_i']}:"
      f"measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:"
      f"offset={j['target_offset']}")
subprocess.run(['ffmpeg','-y','-v','error','-i','build/mix_raw.wav','-af',af,
                '-ar','48000','-c:a','pcm_s24le','build/mix.wav'], check=True)
print('ölçüm:', j['input_i'], 'LUFS /', j['input_lra'], 'LRA ->', 'build/mix.wav')
