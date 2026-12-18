# Prosedürel DSP yardımcıları (numpy). Tohumlu, deterministik.
import numpy as np
from wavio import SR

RNG = np.random.default_rng(1453)

def nrng(seed):
    return np.random.default_rng(1453 + seed)

# ---- filtreler (tek kutuplu / bikuad) ---------------------------------------
def onepole_lp(x, fc, sr=SR):
    a = np.exp(-2 * np.pi * fc / sr)
    y = np.empty_like(x); acc = 0.0
    for i in range(len(x)):
        acc = (1 - a) * x[i] + a * acc
        y[i] = acc
    return y

def biquad(x, b, a):
    y = np.zeros_like(x)
    x1 = x2 = y1 = y2 = 0.0
    for i in range(len(x)):
        xi = x[i]
        yi = b[0]*xi + b[1]*x1 + b[2]*x2 - a[1]*y1 - a[2]*y2
        x2, x1 = x1, xi
        y2, y1 = y1, yi
        y[i] = yi
    return y

def _rbj(kind, fc, q, sr=SR, gain_db=0.0):
    w0 = 2*np.pi*fc/sr; c = np.cos(w0); s = np.sin(w0); alpha = s/(2*q)
    A = 10**(gain_db/40)
    if kind == 'lp':
        b = [(1-c)/2, 1-c, (1-c)/2]; a = [1+alpha, -2*c, 1-alpha]
    elif kind == 'hp':
        b = [(1+c)/2, -(1+c), (1+c)/2]; a = [1+alpha, -2*c, 1-alpha]
    elif kind == 'bp':
        b = [alpha, 0, -alpha]; a = [1+alpha, -2*c, 1-alpha]
    elif kind == 'peak':
        b = [1+alpha*A, -2*c, 1-alpha*A]; a = [1+alpha/A, -2*c, 1-alpha/A]
    elif kind == 'ls':
        b = [A*((A+1)-(A-1)*c+2*np.sqrt(A)*alpha), 2*A*((A-1)-(A+1)*c), A*((A+1)-(A-1)*c-2*np.sqrt(A)*alpha)]
        a = [(A+1)+(A-1)*c+2*np.sqrt(A)*alpha, -2*((A-1)+(A+1)*c), (A+1)+(A-1)*c-2*np.sqrt(A)*alpha]
    elif kind == 'hs':
        b = [A*((A+1)+(A-1)*c+2*np.sqrt(A)*alpha), -2*A*((A-1)+(A+1)*c), A*((A+1)+(A-1)*c-2*np.sqrt(A)*alpha)]
        a = [(A+1)-(A-1)*c+2*np.sqrt(A)*alpha, 2*((A-1)-(A+1)*c), (A+1)-(A-1)*c-2*np.sqrt(A)*alpha]
    b = [v/a[0] for v in b]; a = [v/a[0] for v in a]
    return b, a

# FFT tabanlı hızlı filtreleme (biquad'ı frekans tepkisiyle uygula)
def filt_fft(x, kind, fc, q=0.707, sr=SR, gain_db=0.0, order=1):
    b, a = _rbj(kind, fc, q, sr, gain_db)
    n = 1
    while n < len(x) + 64: n *= 2
    X = np.fft.rfft(x, n)
    w = 2*np.pi*np.fft.rfftfreq(n, 1/sr)/sr
    z = np.exp(-1j*w)
    H = (b[0] + b[1]*z + b[2]*z**2) / (a[0] + a[1]*z + a[2]*z**2)
    H = H ** order
    return np.fft.irfft(X*H, n)[:len(x)]

def lp(x, fc, q=0.707, order=1): return filt_fft(x, 'lp', fc, q, order=order)
def hp(x, fc, q=0.707, order=1): return filt_fft(x, 'hp', fc, q, order=order)
def bp(x, fc, q=1.0, order=1):  return filt_fft(x, 'bp', fc, q, order=order)
def peak(x, fc, q, g):          return filt_fft(x, 'peak', fc, q, gain_db=g)
def hshelf(x, fc, g):           return filt_fft(x, 'hs', fc, 0.707, gain_db=g)
def lshelf(x, fc, g):           return filt_fft(x, 'ls', fc, 0.707, gain_db=g)

# ---- konvolüsyon yankısı -----------------------------------------------------
def make_ir(decay=0.35, pre=0.008, fc=4500, seed=3, sr=SR, dense=1.0):
    n = int(decay * 3 * sr)
    r = nrng(seed)
    t = np.arange(n) / sr
    ir = r.standard_normal(n) * np.exp(-t / decay)
    # erken yansımalar
    for k, (d, g) in enumerate([(0.011, 0.6), (0.019, 0.45), (0.029, 0.35), (0.041, 0.26), (0.057, 0.2)]):
        i = int(d * sr)
        if i < n: ir[i] += g * (1 if k % 2 == 0 else -1)
    ir = lp(ir, fc)
    ir = hp(ir, 120)
    p = int(pre * sr)
    ir = np.concatenate([np.zeros(p), ir])
    ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
    return ir

def convolve(x, ir):
    n = 1
    while n < len(x) + len(ir): n *= 2
    return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n)[:len(x) + len(ir) - 1]

def reverb(x, amount=0.25, **kw):
    ir = make_ir(**kw)
    wet = convolve(x, ir)
    out = np.zeros(len(wet))
    out[:len(x)] += x * (1 - amount * 0.4)
    out += wet * amount
    return out

# ---- zarf / dinamik ----------------------------------------------------------
def adsr(n, a, d, s, r, sr=SR):
    env = np.zeros(n)
    ai, di, ri = int(a*sr), int(d*sr), int(r*sr)
    i = 0
    if ai: env[:ai] = np.linspace(0, 1, ai); i = ai
    if di and i+di <= n: env[i:i+di] = np.linspace(1, s, di); i += di
    hold = max(0, n - i - ri)
    env[i:i+hold] = s; i += hold
    if ri and i < n: env[i:] = np.linspace(env[i-1] if i else s, 0, n - i)
    return env

def fade(x, fin=0.01, fout=0.01, sr=SR):
    y = x.copy()
    a, b = int(fin*sr), int(fout*sr)
    if a: y[:a] *= np.linspace(0, 1, a)
    if b: y[-b:] *= np.linspace(1, 0, b)
    return y

def softclip(x, drive=1.0):
    return np.tanh(x * drive) / np.tanh(drive) * np.tanh(drive) / drive if drive > 0 else x

def db(v): return 10 ** (v / 20.0)

def place(buf, x, t, sr=SR, gain=1.0):
    """buf (mono ya da stereo) üzerine x'i t saniyesinde ekle"""
    i = int(round(t * sr))
    if i >= len(buf): return
    n = min(len(x), len(buf) - i)
    if n <= 0: return
    if buf.ndim == 2 and x.ndim == 1:
        buf[i:i+n, 0] += x[:n] * gain
        buf[i:i+n, 1] += x[:n] * gain
    elif buf.ndim == 2:
        buf[i:i+n] += x[:n] * gain
    else:
        buf[i:i+n] += x[:n] * gain

def to_stereo(x, pan=0.0, width=0.0):
    """pan: -1 sol, +1 sağ"""
    l = np.sqrt((1 - pan) / 2); r = np.sqrt((1 + pan) / 2)
    return np.stack([x * l, x * r], axis=1)
