#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Gölge -- procedural SFX + ambience renderer (numpy only, no samples).

Usage:
    python sfx.py events.json out.wav [--seed N] [--target-lufs -16] [--ceiling -1]
                                      [--no-master] [--quiet] [--list]

events.json:
    {"duration": 26.0, "seed": 7,
     "events": [{"t": 0.25, "type": "footstep", "gain": 1.0, "pan": 0.0, "var": 0.3},
                {"t": 3.8, "end": 5.2, "type": "shadow_rustle", "gain": 0.8}]}

Output: 48 kHz, 16-bit, stereo WAV of exactly `duration` seconds.

Keys understood by every event:
    t        start time in seconds (transients: the moment of impact)
    end      end time (sustained types; `dur` is accepted as an alternative)
    gain     linear gain (default 1)
    pan      -1 (left) .. 1 (right), default 0
    pan_end  optional; pan glides linearly from `pan` to `pan_end` over the sound
    send     reverb-send multiplier (default 1)
Unknown keys are ignored, unknown types are skipped with a warning. Run with --list to
see every type and its optional parameters. Rendering is deterministic: every event
gets its own RNG seeded from (seed, event index, type).
"""
import argparse
import json
import math
import os
import sys
import time
import wave
import zlib

# Single-threaded BLAS: nothing here benefits from it, and spinning OpenBLAS workers make the
# render crawl when the CPU is busy (e.g. Blender rendering in parallel). Must precede numpy.
for _v in ('OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS', 'MKL_NUM_THREADS'):
    os.environ.setdefault(_v, '1')

import numpy as np  # noqa: E402

SR = 48000
TWO_PI = 2.0 * np.pi


# ----------------------------------------------------------------------------- helpers
def ns(sec):
    return max(1, int(round(sec * SR)))


def tv(n):
    return np.arange(n, dtype=np.float64) / SR


def dbl(d):
    return 10.0 ** (np.asarray(d, dtype=np.float64) / 20.0)


def clamp(v, lo, hi):
    return lo if v < lo else hi if v > hi else v


def p2(n):
    return 1 << int(math.ceil(math.log2(max(2, n))))


def peak_norm(x, to=1.0):
    m = np.max(np.abs(x)) if x.size else 0.0
    return x * (to / m) if m > 1e-12 else x


def rms_norm(x, to=1.0, mask=None):
    v = x if mask is None else x[mask]
    r = math.sqrt(float(np.mean(v * v))) if v.size else 0.0
    return x * (to / r) if r > 1e-12 else x


def squash(x, drive=3.0):
    """Energy-preserving soft saturation: lowers the crest factor of very short transients
    (clicks, smacks) so they stay crisp after mastering instead of being eaten by the limiter."""
    pk = np.max(np.abs(x))
    if pk < 1e-12:
        return x
    xn = x / pk
    y = np.tanh(drive * xn) / np.tanh(drive)
    return y * math.sqrt(float(np.mean(xn * xn)) / max(1e-20, float(np.mean(y * y))))


def fade(x, fin=0.002, fout=0.01):
    """Raised-cosine fades. First sample becomes exactly 0, last sample exactly 0."""
    n = x.shape[0]
    a = min(ns(fin), n // 2) if fin > 0 else 0
    b = min(ns(fout), n // 2) if fout > 0 else 0
    shp = (-1,) + (1,) * (x.ndim - 1)
    if a > 0:
        x[:a] *= (0.5 - 0.5 * np.cos(np.pi * np.arange(a) / a)).reshape(shp)
    if b > 0:
        x[n - b:] *= (0.5 + 0.5 * np.cos(np.pi * np.arange(1, b + 1) / b)).reshape(shp)
    return x


def smoothstep(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3.0 - 2.0 * x)


# magnitude responses (f in Hz, broadcastable; fc may be arrays too)
def lp(f, fc, order=2):
    return 1.0 / np.sqrt(1.0 + (f / fc) ** (2 * order))


def hp(f, fc, order=2):
    return 1.0 / np.sqrt(1.0 + (fc / np.maximum(f, 1e-6)) ** (2 * order))


def res(f, fc, bw):
    """Resonance peak (Lorentzian), unity at fc, -3 dB at fc +- bw/2."""
    return 1.0 / np.sqrt(1.0 + ((f - fc) / (0.5 * bw)) ** 2)


def ci(tc, tt, vv):
    """np.interp that keeps the (column) shape of tc -- for STFT gain functions."""
    return np.interp(np.ravel(tc), tt, vv).reshape(np.shape(tc))


def cnoise(rng, n, resp=None):
    """Unit-RMS noise with magnitude response `resp(f)`, generated in the frequency domain."""
    m = p2(n)
    nb = m // 2 + 1
    spec = rng.standard_normal(nb) + 1j * rng.standard_normal(nb)
    if resp is not None:
        spec *= resp(np.fft.rfftfreq(m, 1.0 / SR))
    spec[0] = 0.0
    x = np.fft.irfft(spec, m)[:n]
    return rms_norm(x)


def fconv(x, k):
    """Linear convolution via FFT (1-D), truncated to len(x) (causal: output[i] uses x[<=i])."""
    n = len(x) + len(k) - 1
    m = p2(n)
    return np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(k, m), m)[:len(x)]


def ffilt(x, resp, pad=8192):
    """Zero-phase FFT filter of a (1-D or n x ch) signal."""
    n = x.shape[0]
    m = p2(n + pad)
    X = np.fft.rfft(x, m, axis=0)
    H = resp(np.fft.rfftfreq(m, 1.0 / SR))
    if x.ndim == 2:
        H = H[:, None]
    return np.fft.irfft(X * H, m, axis=0)[:n]


_WIN = {}


def stft_filter(x, gfunc, nfft=1024, hop=256):
    """Time-varying zero-phase filter. gfunc(tc[:,None], f[None,:]) -> gains (frames x bins).
    tc = frame-centre time in seconds relative to x[0]."""
    n = len(x)
    if nfft not in _WIN:
        _WIN[nfft] = np.sqrt(0.5 - 0.5 * np.cos(TWO_PI * np.arange(nfft) / nfft))
    win = _WIN[nfft]
    pad = nfft
    xp = np.concatenate([np.zeros(pad), x, np.zeros(pad + nfft)])
    nfr = (len(xp) - nfft) // hop + 1
    idx = np.arange(nfft)[None, :] + hop * np.arange(nfr)[:, None]
    spec = np.fft.rfft(xp[idx] * win, axis=1)
    tc = ((hop * np.arange(nfr) + nfft / 2 - pad) / SR)[:, None]
    f = np.fft.rfftfreq(nfft, 1.0 / SR)[None, :]
    spec *= gfunc(tc, f)
    fr = np.fft.irfft(spec, nfft, axis=1) * win
    k = nfft // hop
    y = np.zeros((nfr + k) * hop)
    fr = fr.reshape(nfr, k, hop)
    for j in range(k):
        y[j * hop:(j + nfr) * hop] += fr[:, j, :].reshape(-1)
    y *= hop * 2.0 / nfft          # sqrt-Hann^2 = Hann, overlap sum = nfft / (2 hop)
    return y[pad:pad + n]


def smooth_noise(rng, n, rate):
    """Smooth random curve (Catmull-Rom through N(0,1) points spaced 1/rate s)."""
    npts = int(math.ceil(n / SR * rate)) + 4
    pts = rng.standard_normal(npts)
    pos = np.arange(n) / SR * rate
    i = np.floor(pos).astype(np.int64)
    u = pos - i
    p0, p1, p2_, p3 = pts[i], pts[i + 1], pts[i + 2], pts[i + 3]
    return 0.5 * ((2 * p1) + (-p0 + p2_) * u + (2 * p0 - 5 * p1 + 4 * p2_ - p3) * u * u
                  + (-p0 + 3 * p1 - 3 * p2_ + p3) * u * u * u)


def phase(f):
    return TWO_PI * np.cumsum(f) / SR


def mode(n, f, tau, amp=1.0, ph=0.0, fenv=None):
    """Exponentially damped sinusoid (modal resonance); fenv = pitch-multiplier curve."""
    t = tv(n)
    if fenv is None:
        s = np.sin(TWO_PI * f * t + ph)
    else:
        s = np.sin(phase(f * fenv) + ph)
    return amp * np.exp(-t / tau) * s


def env_exp(n, att, tau, delay=0.0):
    t = tv(n) - delay
    e = np.exp(-np.maximum(t - att, 0.0) / tau)
    if att > 0:
        r = t < att
        e[r] = 0.5 - 0.5 * np.cos(np.pi * np.clip(t[r] / att, 0.0, 1.0))
    e[t < 0] = 0.0
    return e


def env_pts(n, pts, smooth=True):
    tt, vv = zip(*pts)
    t = tv(n)
    if not smooth:
        return np.interp(t, tt, vv)
    tt = np.asarray(tt, float)
    vv = np.asarray(vv, float)
    j = np.clip(np.searchsorted(tt, t, side='right') - 1, 0, len(tt) - 2)
    seg = np.maximum(tt[j + 1] - tt[j], 1e-9)
    u = smoothstep((t - tt[j]) / seg)
    out = vv[j] + (vv[j + 1] - vv[j]) * u
    out[t <= tt[0]] = vv[0]
    out[t >= tt[-1]] = vv[-1]
    return out


def additive(f, amps, fmax=14000.0):
    """Band-limited harmonic oscillator following the instantaneous frequency f."""
    ph = phase(f)
    y = np.zeros(len(f))
    fpk = float(np.max(f))
    for k, a in enumerate(amps, 1):
        if a == 0:
            continue
        if k * fpk > fmax * 1.25 and k * float(np.min(f)) > fmax:
            break
        m = np.clip((fmax - k * f) / (0.2 * fmax), 0.0, 1.0)
        if not m.any():
            continue
        y += a * m * np.sin(k * ph)
    return y


def grains(rng, n, rate, flo, fhi, tlo, thi, amp=None, chirp=0.0, gamma=1.0):
    """Sparse damped-sine grains (crackle, grit, bubbles). rate: grains/s (scalar or array)."""
    r = np.broadcast_to(np.asarray(rate, float), (n,))
    pos = np.nonzero(rng.random(n) < r / SR)[0]
    y = np.zeros(n)
    for p in pos:
        f0 = flo * (fhi / flo) ** rng.random()
        tau = tlo * (thi / tlo) ** rng.random()
        L = min(n - p, int(tau * 5 * SR) + 2)
        tt = np.arange(L) / SR
        if chirp:
            fi = f0 * (1.0 + chirp * (1.0 - np.exp(-tt / (tau * 1.5))))
            ph = TWO_PI * np.cumsum(fi) / SR
        else:
            ph = TWO_PI * f0 * tt
        a = rng.random() ** gamma
        if amp is not None:
            a *= amp[p]
        y[p:p + L] += a * np.exp(-tt / tau) * np.sin(ph)
    return y


def impulse_train(rng, n, rate, jitter=0.3, jrate=300.0):
    """Irregular impulse train (stick-slip / zipper / tape crackle). rate in Hz (array)."""
    r = np.asarray(rate, float) * (1.0 + jitter * smooth_noise(rng, n, jrate))
    ph = np.cumsum(np.maximum(r, 0.0)) / SR
    tick = np.diff(np.floor(ph), prepend=0.0) > 0
    y = np.zeros(n)
    y[tick] = 0.4 + 0.6 * rng.random(int(tick.sum()))
    return y


def pan_gains(p):
    th = (np.clip(p, -1.0, 1.0) + 1.0) * np.pi / 4.0
    return np.cos(th), np.sin(th)


def sdur(ev, default, lo=0.05):
    t = float(ev.get('t', 0.0))
    e = ev.get('end')
    d = float(e) - t if e is not None else float(ev.get('dur', default))
    return max(lo, d)


def fnum(ev, key, default, lo=None, hi=None):
    try:
        v = float(ev.get(key, default))
    except (TypeError, ValueError):
        v = float(default)
    if lo is not None:
        v = max(lo, v)
    if hi is not None:
        v = min(hi, v)
    return v


def fbool(ev, key, default):
    v = ev.get(key, default)
    if isinstance(v, str):
        return v.strip().lower() in ('1', 'true', 'yes', 'on')
    return bool(v)


# ----------------------------------------------------------------------------- footsteps
def step_core(rng, var, h, click_amt=1.0):
    """Hard leather-sole dress shoe on stone: heel click + 'tok' body + sole slap + grit."""
    p = 2.0 ** (rng.uniform(-1.0, 1.0) * 0.20 * var)            # pitch variation
    n = ns(0.34 + 0.32 * h)
    t = tv(n)

    # 1) heel click -- bright, very short, a few stiff high modes
    cl = cnoise(rng, n, lambda f: hp(f, 1500, 2) * lp(f, 12500, 2)) * np.exp(-t / (0.0012 * (1 + 0.9 * h)))
    cl = peak_norm(cl)
    md = np.zeros(n)
    for f0, tau, a in ((1650, .0075, .50), (2450, .0065, .55), (3700, .0046, .45), (5150, .0032, .32),
                       (7300, .0020, .18)):
        md += mode(n, f0 * p * rng.uniform(0.95, 1.05), tau * (1 + 0.5 * var * rng.uniform(-0.3, 0.3)),
                   a, ph=rng.uniform(0, TWO_PI))
    click = squash(peak_norm(0.85 * cl + peak_norm(md)), 3.0) * 1.5 * click_amt * (1.0 - 0.45 * h)

    # 2) 'tok' body -- low damped mode with a tiny pitch drop + hollow heel-block mids
    fl = (185.0 - 55.0 * h) * p * rng.uniform(0.97, 1.03)
    body = mode(n, fl, 0.024 + 0.045 * h, 1.0, fenv=1.0 + 0.35 * np.exp(-t / 0.006))
    body += mode(n, fl * 2.07, 0.011 + 0.010 * h, 0.30)
    fm = 830.0 * p * rng.uniform(0.93, 1.07) * (1.0 - 0.18 * h)
    body += mode(n, fm, 0.0095, 0.85) + mode(n, fm * 1.57, 0.0055, 0.40)
    body *= 1.0 - np.exp(-t / 0.0005)
    body = peak_norm(body)

    y = click + (0.45 + 0.30 * h) * body

    # 3) sole slap (front of the shoe lands)
    d = (0.050 + 0.040 * h) * (1.0 + rng.uniform(-0.25, 0.25) * var)
    i0 = ns(d)
    if i0 < n - 10:
        m = n - i0
        tt = tv(m)
        sl = peak_norm(cnoise(rng, m, lambda f: hp(f, 380) * lp(f, 4200)) * env_exp(m, 0.0012, 0.010 + 0.010 * h))
        sl += 0.5 * mode(m, 290 * p, 0.013, 1.0) * (1.0 - np.exp(-tt / 0.0008))
        y[i0:] += (0.22 + 0.12 * h) * rng.uniform(0.8, 1.2) * peak_norm(sl)

    # 4) gritty scuff (sand grains under the sole)
    grit = grains(rng, n, 2200.0 * np.exp(-t / (0.028 + 0.03 * h)), 2600, 9500, 0.00012, 0.0005, gamma=2.0)
    hiss = cnoise(rng, n, lambda f: hp(f, 3200) * lp(f, 11000)) * env_exp(n, 0.002, 0.016 + 0.02 * h)
    y += 0.11 * peak_norm(grit) + 0.05 * peak_norm(hiss)

    # 5) effort: dragging scuff + low weight thud
    if h > 0:
        drag = cnoise(rng, n, lambda f: hp(f, 900) * lp(f, 6500))
        drag *= env_pts(n, [(0, 0), (0.04, 0.0), (0.10, 1.0), (0.18 + 0.1 * h, 0.35), (0.30 + 0.12 * h, 0.0)])
        drag *= 1.0 + 0.6 * np.clip(smooth_noise(rng, n, 60), -1, 1)
        y += 0.13 * h * peak_norm(drag)
        th = mode(n, 72 * p, 0.060, 1.0, fenv=1.0 + 0.5 * np.exp(-t / 0.010)) * (1.0 - np.exp(-t / 0.0015))
        y += 0.42 * h * np.tanh(1.6 * th) / np.tanh(1.6)
    y = peak_norm(y)
    y = np.tanh(1.6 * y) / np.tanh(1.6)
    return fade(peak_norm(y), 0.0002, 0.02)


def gen_footstep(ev, rng, ctx):
    var = fnum(ev, 'var', 0.3, 0.0, 1.0)
    heavy = fnum(ev, 'heavy', 0.0, 0.0, 1.0)
    y = step_core(rng, var, heavy)
    return y * float(dbl(rng.uniform(-1, 1) * 3.0 * var)) * (1.0 + 0.21 * heavy), 1.0


def gen_foot_tap(ev, rng, ctx):
    var = fnum(ev, 'var', 0.3, 0.0, 1.0)
    p = 2.0 ** (rng.uniform(-1.0, 1.0) * 0.15 * var)
    n = ns(0.16)
    t = tv(n)
    tap = peak_norm(cnoise(rng, n, lambda f: hp(f, 800) * lp(f, 8000)) * np.exp(-t / 0.0014))
    md = (mode(n, 1300 * p, 0.0060, 0.55) + mode(n, 2450 * p, 0.0040, 0.40)
          + mode(n, 3900 * p, 0.0024, 0.25, ph=rng.uniform(0, TWO_PI)))
    low = mode(n, 255 * p, 0.014, 1.0, fenv=1.0 + 0.2 * np.exp(-t / 0.005)) * (1.0 - np.exp(-t / 0.0006))
    grit = grains(rng, n, 1200.0 * np.exp(-t / 0.015), 3000, 9000, 0.0001, 0.0004, gamma=2.0)
    y = 1.4 * squash(0.8 * tap + peak_norm(md) * 0.7, 3.0) + 0.55 * peak_norm(low) + 0.08 * peak_norm(grit)
    y = fade(peak_norm(y), 0.0002, 0.02)
    return y * float(dbl(rng.uniform(-1, 1) * 2.0 * var)), 1.0


def gen_stomp(ev, rng, ctx):
    var = fnum(ev, 'var', 0.3, 0.0, 1.0)
    p = 2.0 ** (rng.uniform(-1.0, 1.0) * 0.12 * var)
    n = ns(0.75)
    t = tv(n)
    core = step_core(rng, var, 1.0, click_amt=0.8)
    y = np.zeros(n)
    y[:len(core)] += 0.7 * core[:n]
    smack = peak_norm(cnoise(rng, n, lambda f: hp(f, 250) * lp(f, 7000)) * env_exp(n, 0.0007, 0.012))
    thud = mode(n, 68 * p, 0.12, 1.0, fenv=1.0 + 1.0 * np.exp(-t / 0.012)) * (1.0 - np.exp(-t / 0.0012))
    thud = np.tanh(2.2 * thud) / np.tanh(2.2) + mode(n, 155 * p, 0.045, 0.45) * (1.0 - np.exp(-t / 0.001))
    lown = peak_norm(cnoise(rng, n, lambda f: lp(f, 450, 2) * hp(f, 30)) * env_exp(n, 0.002, 0.045))
    grit = grains(rng, n, 2600.0 * np.exp(-t / 0.05), 2200, 9000, 0.00012, 0.0006, gamma=2.0)
    mid = mode(n, 310 * p, 0.022, 1.0) * (1.0 - np.exp(-t / 0.0008))
    y += 1.6 * squash(smack, 3.0) + 0.9 * peak_norm(thud) + 0.3 * mid + 0.45 * lown + 0.14 * peak_norm(grit)
    return fade(peak_norm(y), 0.0002, 0.03), 1.0


# ----------------------------------------------------------------------------- shadow
def gen_shadow_rustle(ev, rng, ctx):
    dur = sdur(ev, 1.5, 0.15)
    speed = fnum(ev, 'speed', 0.5, 0.0, 1.0)
    tail = 0.25
    n = ns(dur + tail)
    t = tv(n)
    rate = 0.6 + 2.0 * speed                                   # swells / second
    sw = (smooth_noise(rng, n, rate) + 0.6 * smooth_noise(rng, n, rate * 2.3)
          + 0.5 * np.sin(TWO_PI * rate * 0.5 * t + rng.uniform(0, TWO_PI)))
    sw = (sw - sw.min()) / max(1e-9, np.ptp(sw))
    e = (0.10 + 0.90 * sw ** 2.0) * env_pts(n, [(0, 0), (0.18, 1), (max(0.19, dur - 0.05), 1), (dur + tail, 0)])

    # soft papery/cloth hiss whose band moves up when the drag swells
    def g(tc, f):
        ec = ci(tc, t, e)
        fc = 900.0 + 2600.0 * ec
        return ec * hp(f, fc * 0.45, 1) * lp(f, fc * 2.2, 2)
    hiss = rms_norm(stft_filter(rng.standard_normal(n), g))
    crk = peak_norm(grains(rng, n, 25 + 320 * e ** 2, 1800, 7500, 0.0002, 0.0012, amp=e, gamma=1.8))
    cloth = rms_norm(cnoise(rng, n, lambda f: hp(f, 250) * lp(f, 1400)) * e ** 1.2)
    k = ns(0.25)
    win = np.hanning(k)
    es = fconv(np.concatenate([e, np.zeros(k // 2)]), win / win.sum())[k // 2:]      # centred smoothing
    whoomph = cnoise(rng, n, lambda f: hp(f, 38) * lp(f, 170, 3)) * es
    whoomph = rms_norm(whoomph)
    y = 0.55 * hiss + 0.30 * crk + 0.22 * cloth + 0.40 * whoomph
    return fade(rms_norm(y, 0.25), 0.01, 0.05), 1.0


def breath_burst(rng, dur, formants, hiss, kind):
    n = ns(dur)
    t = tv(n)
    fx = rng.uniform(0.93, 1.07)

    def resp(f):
        r = 0.03 + hiss * hp(f, 2200) * lp(f, 7000)
        for fc, bw, a in formants:
            r = r + a * res(f, fc * fx, bw)
        return r * hp(f, 120)
    x = cnoise(rng, n, resp) * (1.0 + 0.25 * smooth_noise(rng, n, 45))
    if kind == 'in':
        u = t / dur
        e = np.sin(np.pi * np.clip(u, 0, 1) ** 0.75) ** 1.6
    else:
        e = (1.0 - np.exp(-t / 0.014)) * np.exp(-t / (0.40 * dur))
        e = fade(e, 0, min(0.06, dur * 0.3))
    return fade(x * e, 0.003, 0.01)


def gen_pant(ev, rng, ctx):
    dur = sdur(ev, 2.0, 0.3)
    r0 = fnum(ev, 'rate', 2.2, 0.3, 6.0)
    r1 = fnum(ev, 'rate_end', r0 * 0.62, 0.3, 6.0)
    n = ns(dur + 0.5)
    y = np.zeros(n)
    c = rng.uniform(0.0, 0.04)
    while c < dur - 0.12:
        u = c / dur
        T = 1.0 / (r0 + (r1 - r0) * u) * rng.uniform(0.93, 1.07)
        tired = 1.0 - 0.35 * u
        li = 0.36 * T
        seg = breath_burst(rng, li, [(1650, 500, 0.8), (2750, 700, 0.55), (950, 400, 0.35)], 0.30, 'in')
        i0 = ns(c)
        m = min(len(seg), n - i0)
        y[i0:i0 + m] += 0.42 * tired * rng.uniform(0.85, 1.1) * seg[:m]
        lo = 0.55 * T
        seg = breath_burst(rng, lo, [(780, 180, 1.0), (1250, 230, 0.75), (2550, 330, 0.40), (3500, 500, 0.2)],
                           0.12, 'out')
        i0 = ns(c + li + 0.03 * T)
        m = min(len(seg), n - i0)
        if m > 0:
            y[i0:i0 + m] += tired * rng.uniform(0.85, 1.1) * seg[:m]
        c += T
    return fade(rms_norm(y, 0.22, mask=np.abs(y) > 1e-4), 0.005, 0.05), 1.0


def gen_stretch(ev, rng, ctx):
    dur = sdur(ev, 0.4, 0.08)
    f0 = fnum(ev, 'f0', 240.0, 40.0, 4000.0)
    f1 = fnum(ev, 'f1', 780.0, 40.0, 6000.0)
    n = ns(dur + 0.04)
    t = tv(n)
    u = np.clip(t / dur, 0.0, 1.0)
    jit = 0.013 * smooth_noise(rng, n, 30) + 0.010 * smooth_noise(rng, n, 7)
    f = f0 * (f1 / f0) ** (u ** 0.85) * (1.0 + jit)
    amps = [(1.0 / k ** 0.8) * (1.0 if k % 2 else 0.7) for k in range(1, 41)]
    src = additive(f, amps, 11000.0)
    sl = smooth_noise(rng, n, 60)
    src *= 1.0 - (0.65 - 0.40 * u) * np.clip(0.5 + 0.7 * sl, 0.0, 1.0)     # stick-slip creak

    def g(tc, fr):
        uc = np.clip(tc / dur, 0.0, 1.0)
        return (res(fr, 1150 * (1 + 0.7 * uc), 600) + 0.8 * res(fr, 2400 * (1 + 0.45 * uc), 900)
                + 0.35 * res(fr, 4200, 1500) + 0.06) * lp(fr, 9000) * hp(fr, 150)
    sq = rms_norm(stft_filter(src, g))
    fric = rms_norm(cnoise(rng, n, lambda fr: hp(fr, 1200) * lp(fr, 6000)) * (0.4 + 0.6 * np.clip(sl, 0, None)))
    crk = grains(rng, n, 80.0 * (1.0 - u), 1500, 5000, 0.0004, 0.0015, gamma=1.5)
    y = sq + 0.16 * fric + 0.25 * rms_norm(crk) * (1.0 - u)
    e = (0.7 + 0.3 * u) * env_pts(n, [(0, 0), (0.02, 1), (dur - 0.01, 1), (dur + 0.035, 0)])
    return fade(peak_norm(y * e), 0.002, 0.01), 1.0


def gen_tug(ev, rng, ctx):
    n = ns(0.40)
    t = tv(n)

    def g(tc, f):
        fc = 700.0 * 4.5 ** np.clip(tc / 0.12, 0.0, 1.0)
        return res(f, fc, fc * 0.9) + 0.15 * hp(f, fc) * lp(f, 12000)
    wh = rms_norm(stft_filter(rng.standard_normal(n), g)) * env_pts(n, [(0, 0), (0.05, 1), (0.16, 0.3), (0.30, 0)])
    d = ns(0.035)
    m = n - d
    tt = tv(m)
    fth = 330.0 + 1300.0 * (1.0 - np.exp(-tt / 0.03))
    ph = phase(fth)
    th = np.sin(ph) + 0.3 * np.sin(2 * ph)
    th = np.tanh(1.6 * th) / np.tanh(1.6) * (1.0 - np.exp(-tt / 0.003)) * np.exp(-tt / 0.05)
    tw = (mode(m, 112, 0.07, 1.0) + mode(m, 226, 0.04, 0.4) + mode(m, 341, 0.025, 0.2)) * (1 - np.exp(-tt / 0.002))
    y = 0.45 * peak_norm(wh)
    y[d:] += 0.8 * th + 0.35 * peak_norm(tw)
    return fade(peak_norm(y), 0.002, 0.02), 1.0


def pop_core(rng, n):
    t = tv(n)
    sq = peak_norm(cnoise(rng, n, lambda f: hp(f, 250) * lp(f, 1600))
                   * env_pts(n, [(0, 0), (0.008, 1), (0.02, 0.2), (0.028, 0)]))
    d = ns(0.02)
    m = n - d
    tt = tv(m)
    fp = 980.0 - 700.0 * np.exp(-tt / 0.006)
    ph = phase(fp)
    pp = np.sin(ph) * (1.0 - np.exp(-tt / 0.0008)) * np.exp(-tt / 0.030)
    pp += 0.35 * np.sin(2.1 * ph) * np.exp(-tt / 0.015)
    pp += 0.4 * peak_norm(cnoise(rng, m, lambda f: hp(f, 2000)) * np.exp(-tt / 0.0006))
    pp += 0.4 * mode(m, 95, 0.025, 1.0)
    y = 0.25 * sq
    y[d:] += pp
    return peak_norm(y)


def gen_pop(ev, rng, ctx):
    return fade(pop_core(rng, ns(0.25)), 0.001, 0.02), 1.0


def gen_slurp(ev, rng, ctx):
    dur = sdur(ev, 1.0, 0.35)
    ahh = fbool(ev, 'ahh', True)
    voice = fnum(ev, 'voice', 0.15, 0.0, 1.0)
    tail = 0.12
    n = ns(dur + tail)
    t = tv(n)
    s_end = dur * (0.60 if ahh else 1.0)
    npul = int(clamp(int(fnum(ev, 'pulses', 3 if s_end >= 0.45 else 2)), 1, 5))
    base = [0.8, 0.65, 1.25, 0.7, 1.0]
    w = np.array([base[i % len(base)] for i in range(npul)]) * rng.uniform(0.85, 1.15, npul)
    gap = 0.045
    avail = max(0.1, s_end - gap * (npul - 1))
    L = w / w.sum() * avail
    A = np.zeros(n)
    F1 = np.full(n, 400.0)
    F2 = np.full(n, 1200.0)
    F3 = np.full(n, 2800.0)
    s = 0.0
    for i in range(npul):
        i0, i1 = ns(s), min(n, ns(s + L[i]))
        uu = np.clip((t[i0:i1] - s) / L[i], 0.0, 1.0)
        a = (1.0 - np.exp(-uu / 0.12)) * (0.8 + 0.2 * uu) * (0.75 + 0.25 * (i + 1) / npul)
        rel = np.clip((L[i] - (t[i0:i1] - s)) / 0.018, 0.0, 1.0)          # lips close: abrupt end
        A[i0:i1] = np.maximum(A[i0:i1], a * rel)
        F1[i0:i1] = 330 + 320 * uu
        F2[i0:i1] = 900 + 1500 * uu ** 0.8
        F3[i0:i1] = 2600 + 700 * uu
        s += L[i] + gap
    fl_rate = rng.uniform(24, 32)
    flutter = (0.5 + 0.5 * np.sin(phase(fl_rate * (1.0 + 0.15 * smooth_noise(rng, n, 8))))) ** 1.5
    rough = np.clip(0.5 + 0.6 * smooth_noise(rng, n, 90), 0.0, 1.3)
    am = A * (0.35 + 0.65 * flutter * rough)

    def g(tc, f):
        f1, f2, f3 = ci(tc, t, F1), ci(tc, t, F2), ci(tc, t, F3)
        return (res(f, f1, 160) + 0.9 * res(f, f2, 260) + 0.5 * res(f, f3, 420)
                + 0.25 * hp(f, 3500) * lp(f, 11000) + 0.05) * hp(f, 150)
    air = rms_norm(stft_filter(rng.standard_normal(n), g)) * am
    bub = grains(rng, n, 150 * A, 450, 1900, 0.004, 0.012, amp=A, chirp=0.6, gamma=1.5)
    slosh = cnoise(rng, n, lambda f: hp(f, 120) * lp(f, 600)) * am
    y = 0.6 * peak_norm(air) + 0.45 * peak_norm(bub) + 0.22 * peak_norm(slosh)
    if ahh:
        a0 = dur * 0.66
        ia = ns(a0)
        m = n - ia
        la = (n - ia) / SR
        ta = tv(m)
        ea = (1.0 - np.exp(-ta / 0.05)) * np.exp(-ta / (la * 0.42))
        ea = fade(ea, 0, 0.04)
        g1 = lambda tc: 760 - 120 * np.clip(tc / la, 0, 1)
        g2 = lambda tc: 1180 - 130 * np.clip(tc / la, 0, 1)
        g3 = lambda tc: 2550 - 150 * np.clip(tc / la, 0, 1)

        def ga(tc, f):
            return (res(f, g1(tc), 170) + 0.75 * res(f, g2(tc), 220) + 0.35 * res(f, g3(tc), 320)
                    + 0.15 * hp(f, 2500) * lp(f, 9000) + 0.03) * hp(f, 150)
        br = peak_norm(rms_norm(stft_filter(rng.standard_normal(m), ga)) * ea)
        ahh_sig = br
        if voice > 0:
            f0 = 150.0 * (1.0 - 0.22 * ta / la) * (1.0 + 0.01 * np.sin(TWO_PI * 5.0 * ta))
            vs = additive(f0, [1.0 / k ** 1.5 for k in range(1, 30)], 5000.0)
            vs = stft_filter(vs, lambda tc, f: ga(tc, f) - 0.15 * hp(f, 2500) * lp(f, 9000))
            ahh_sig = br + voice * peak_norm(vs * ea ** 1.4)
        y[ia:] += 0.6 * peak_norm(ahh_sig)
    return fade(peak_norm(y), 0.003, 0.03), 1.0


def gen_boing(ev, rng, ctx):
    dur = fnum(ev, 'dur', 0.85, 0.2, 3.0)
    f0 = fnum(ev, 'f0', 165.0, 40.0, 1000.0)
    n = ns(dur)
    t = tv(n)
    wob = 7.0 * (1.0 + 0.1 * t)
    depth = 0.28 * np.exp(-t / 0.30) + 0.02
    f = f0 * (1.0 + 0.35 * np.exp(-t / 0.025)) * (1.0 + depth * np.sin(phase(wob)))
    src = additive(f, [1.0 / k for k in range(1, 40)], 12000.0)
    ph0 = rng.uniform(0, 1)

    def g(tc, fr):
        fc = 850.0 * 2.0 ** (1.3 * np.sin(TWO_PI * 7.0 * tc + 1.0 + ph0) * np.exp(-np.maximum(tc, 0) / 0.45))
        return res(fr, fc, fc * 0.45) ** 2 + 0.2 * res(fr, fc * 2.2, fc) ** 2 + 0.01
    sw = peak_norm(stft_filter(src, g))
    body = np.sin(phase(f))
    pl = peak_norm(cnoise(rng, n, lambda fr: hp(fr, 1500)) * np.exp(-t / 0.002))
    e = (1.0 - np.exp(-t / 0.003)) * np.exp(-t / (0.38 * dur))
    y = (sw + 0.15 * body) * e + 0.3 * pl
    return fade(peak_norm(y), 0.0005, 0.05), 1.0


def gen_dodge(ev, rng, ctx):
    dur = fnum(ev, 'dur', 0.30, 0.08, 2.0)
    n = ns(dur + 0.04)
    t = tv(n)
    u = np.clip(t / dur, 0.0, 1.0)
    e = np.sin(np.pi * u ** 0.6) ** 2

    def g(tc, f):
        uc = np.clip(tc / dur, 0.0, 1.0)
        fc = 600.0 * 6.0 ** np.sin(np.pi * uc ** 0.7)
        return res(f, fc, fc * 1.1) + 0.2 * hp(f, fc) * lp(f, 12000)
    wh = rms_norm(stft_filter(rng.standard_normal(n), g)) * e
    air = cnoise(rng, n, lambda f: hp(f, 60) * lp(f, 300)) * e
    y = peak_norm(wh) + 0.3 * peak_norm(air)
    meta = {}
    if 'pan_end' not in ev:
        pan = fnum(ev, 'pan', 0.0, -1, 1)
        meta['pan_end'] = clamp(pan + 0.5 * (1 if fnum(ev, 'dir', 1.0) >= 0 else -1), -1.0, 1.0)
    return fade(peak_norm(y), 0.002, 0.02), 1.0, meta


def gen_peel(ev, rng, ctx):
    dur = fnum(ev, 'dur', 0.5, 0.15, 3.0)
    n = ns(dur + 0.08)
    t = tv(n)
    u = np.clip(t / dur, 0.0, 1.0)
    rate = 90.0 * (1500.0 / 90.0) ** (u ** 1.3)
    imp = impulse_train(rng, n, rate, 0.4, 200.0)
    kn = ns(0.0015)
    ker = rng.standard_normal(kn) * np.exp(-np.arange(kn) / (0.0003 * SR))
    ker += np.sin(TWO_PI * 3200 * np.arange(kn) / SR) * np.exp(-np.arange(kn) / (0.0004 * SR))
    rasp = fconv(imp, ker)
    rasp = ffilt(rasp, lambda f: hp(f, 600))
    rasp *= np.clip(u, 0, 1) ** 0.5 * np.clip((dur - t) / 0.03, 0, 1) * (t < dur)
    fw = 450.0 * (2700.0 / 450.0) ** (u ** 1.6)
    ew = env_pts(n, [(0, 0), (0.6 * dur, 0.6), (0.88 * dur, 1.0), (dur, 0.0)])
    tone = np.sin(phase(fw)) * ew

    def g(tc, f):
        fc = ci(tc, t, fw)
        return ci(tc, t, ew) * res(f, fc, 0.2 * fc)
    breath = rms_norm(stft_filter(rng.standard_normal(n), g))
    schl = peak_norm(cnoise(rng, n, lambda f: hp(f, 900) * lp(f, 3000)) * env_pts(n, [(0, 0), (0.01, 1), (0.04, 0)]))
    y = 0.5 * peak_norm(rasp) + 0.5 * tone + 0.06 * breath + 0.3 * schl
    i0 = ns(dur)
    if i0 < n:
        m = n - i0
        y[i0:] += 0.25 * peak_norm(cnoise(rng, m, lambda f: hp(f, 2000)) * np.exp(-tv(m) / 0.0005))
    return fade(peak_norm(y), 0.002, 0.02), 1.0


def slide_whistle(rng, n, L, f_base=620.0, up=15.0, down=-6.0, rise=0.38):
    t = tv(n)
    uu = np.clip(t / L, 0.0, 1.0)
    semi = np.where(uu < rise, up * (1.0 - (1.0 - np.minimum(uu, rise) / rise) ** 2),
                    up + (down - up) * (np.maximum(uu - rise, 0.0) / (1.0 - rise)) ** 1.6)
    vib = 0.006 * np.clip(t / 0.25, 0, 1) * np.sin(TWO_PI * 6.0 * t)
    f = f_base * 2.0 ** (semi / 12.0) * (1.0 + vib)
    ph = phase(f)
    tone = np.sin(ph) + 0.06 * np.sin(2 * ph) + 0.02 * np.sin(3 * ph)
    e = env_pts(n, [(0, 0), (0.02, 1), (0.7 * L, 1), (L, 0)])

    def g(tc, fr):
        fc = ci(tc, t, f)
        return res(fr, fc, 0.25 * fc) + 0.05 * hp(fr, 3000) * lp(fr, 10000)
    br = rms_norm(stft_filter(rng.standard_normal(n), g))
    return (tone + 0.12 * br) * e


def gen_trip(ev, rng, ctx):
    L = fnum(ev, 'dur', 0.6, 0.2, 3.0)
    n = ns(0.07 + L + 0.03)
    t = tv(n)
    nz = ns(0.10)
    tz = tv(nz)
    rz = 250.0 * (1400.0 / 250.0) ** np.clip(tz / 0.08, 0, 1)
    imp = impulse_train(rng, nz, rz, 0.25, 400.0)
    kn = ns(0.001)
    ker = rng.standard_normal(kn) * np.exp(-np.arange(kn) / (0.00025 * SR))
    zipb = ffilt(fconv(imp, ker), lambda f: hp(f, 1200))

    def gz(tc, f):
        fc = 1200.0 * 4.0 ** np.clip(tc / 0.08, 0, 1)
        return res(f, fc, fc)
    zn = rms_norm(stft_filter(rng.standard_normal(nz), gz))
    ez = (1.0 - np.exp(-tz / 0.003)) * np.exp(-tz / 0.05)
    zipsig = fade((peak_norm(zipb) + 0.5 * peak_norm(zn)) * ez, 0.0005, 0.01)
    y = np.zeros(n)
    y[:nz] += 0.6 * peak_norm(zipsig)
    d = ns(0.07)
    y[d:] += slide_whistle(rng, n - d, L)
    return fade(peak_norm(y), 0.0005, 0.02), 1.0


def tweet(n, f_lo, f_hi, vib_rate=28.0, vib_depth=0.04):
    t = tv(n)
    u = t / (n / SR)
    f = (f_lo + (f_hi - f_lo) * np.sin(0.5 * np.pi * u)) * (1.0 + vib_depth * np.sin(TWO_PI * vib_rate * t))
    ph = phase(f)
    return (np.sin(ph) + 0.12 * np.sin(2 * ph)) * np.sin(np.pi * u) ** 2


def gen_fall(ev, rng, ctx):
    stars = fbool(ev, 'stars', False)
    n = ns(2.0 if stars else 0.9)
    t = tv(n)
    thud = mode(n, 80, 0.13, 1.0, fenv=1.0 + 0.8 * np.exp(-t / 0.012)) * (1.0 - np.exp(-t / 0.001))
    thud = peak_norm(np.tanh(2.0 * thud) + mode(n, 190, 0.05, 0.4) * (1.0 - np.exp(-t / 0.001)))
    body = peak_norm(cnoise(rng, n, lambda f: lp(f, 1200) * hp(f, 40)) * env_exp(n, 0.002, 0.045))
    slap = peak_norm(cnoise(rng, n, lambda f: hp(f, 900) * lp(f, 6000)) * env_exp(n, 0.0006, 0.008, 0.006))
    cloth = peak_norm(cnoise(rng, n, lambda f: hp(f, 1500) * lp(f, 6000)) * env_exp(n, 0.01, 0.07))
    y = 1.0 * thud + 0.55 * body + 0.7 * squash(slap, 3.0) + 0.12 * cloth
    # little bounce
    b0 = ns(0.20)
    m = n - b0
    tb = tv(m)
    bnc = mode(m, 95, 0.06, 1.0, fenv=1.0 + 0.5 * np.exp(-tb / 0.01)) * (1 - np.exp(-tb / 0.001))
    bnc += 0.4 * peak_norm(cnoise(rng, m, lambda f: lp(f, 900)) * env_exp(m, 0.001, 0.025))
    y[b0:] += 0.33 * bnc
    # cartoon 'bonk' ring
    k0 = ns(0.012)
    m = n - k0
    tk = tv(m)
    fb = 560.0 * (1.0 + 0.25 * np.exp(-tk / 0.015)) * (1.0 - 0.18 * (1.0 - np.exp(-tk / 0.12)))
    pb = phase(fb)
    trem = 1.0 + 0.15 * np.exp(-tk / 0.2) * np.sin(TWO_PI * 11 * tk)
    bonk = (0.6 * np.exp(-tk / 0.30) * np.sin(pb) + 0.25 * np.exp(-tk / 0.12) * np.sin(2.31 * pb)
            + 0.12 * np.exp(-tk / 0.05) * np.sin(3.98 * pb)) * trem * (1.0 - np.exp(-tk / 0.0007))
    y[k0:] += 0.75 * peak_norm(bonk)
    y = peak_norm(fade(y, 0.0002, 0.03))
    st = np.stack([y, y], 1) * 0.7071
    send = np.ones(n)
    if stars:
        pairs = int(clamp(int(fnum(ev, 'star_pairs', 3)), 1, 8))
        s0 = 0.45
        for k in range(pairs):
            for j in range(2):
                tt0 = s0 + k * 0.45 + j * 0.125 + rng.uniform(-0.01, 0.01)
                i0 = ns(tt0)
                m = ns(0.075 + rng.uniform(-0.008, 0.008))
                if i0 + m >= n:
                    continue
                tw = tweet(m, 2300 * rng.uniform(0.96, 1.04), 3700 * rng.uniform(0.96, 1.04)) * (1.0 - 0.17 * k)
                pnt = 0.55 * math.sin(TWO_PI * (tt0 - s0) / 0.9)
                gl, gr = pan_gains(pnt)
                st[i0:i0 + m, 0] += 0.32 * gl * tw
                st[i0:i0 + m, 1] += 0.32 * gr * tw
                send[i0:i0 + m] = 2.5
    return fade(st, 0.0002, 0.03), send


def gen_snap(ev, rng, ctx):
    n = ns(0.65)
    t = tv(n)
    crack = peak_norm(cnoise(rng, n, lambda f: hp(f, 1200)) * np.exp(-t / 0.0012))
    crack += 0.6 * peak_norm(mode(n, 3200, 0.003, 1.0) + mode(n, 5100, 0.002, 0.7, ph=1.0))
    f0 = 210.0 * (1.0 + 0.08 * np.exp(-t / 0.03)) * (1.0 + 0.03 * np.exp(-t / 0.25) * np.sin(TWO_PI * 9 * t))
    ph = phase(f0)
    tw = np.zeros(n)
    for k in range(1, 15):
        tw += (1.0 / k) * np.exp(-t / (0.32 / k ** 0.7)) * np.sin(k * ph)
    tw = np.tanh(1.5 * peak_norm(tw)) * (1.0 - np.exp(-t / 0.001))

    def g(tc, f):
        fc = 3000.0 * (700.0 / 3000.0) ** np.clip(tc / 0.1, 0, 1)
        return res(f, fc, fc)
    wh = rms_norm(stft_filter(rng.standard_normal(n), g)) * env_pts(n, [(0, 0), (0.01, 1), (0.10, 0.2), (0.16, 0)])
    pp = np.zeros(n)
    d = ns(0.008)
    pc = pop_core(rng, ns(0.25))
    pp[d:d + len(pc)] += pc[:n - d]
    y = 1.5 * squash(crack, 3.0) + 0.75 * peak_norm(tw) + 0.5 * pp + 0.3 * peak_norm(wh)
    return fade(peak_norm(y), 0.0002, 0.03), 1.0


# ----------------------------------------------------------------------------- whistle
# Original lazy tune in C major (G5..A6, ~0.8-1.8 kHz), ~100 BPM, swung eighths (0.67 / 0.33 beats).
# (midi note or None for a breath, beats, flags)
WHISTLE_TUNE = [
    (79, 0.5, ''),                                                     # pickup G5
    (84, 0.67, ''), (86, 0.33, ''), (88, 1.0, ''), (91, 1.5, 'glide'), (88, 0.5, ''),
    (89, 0.67, ''), (88, 0.33, ''), (86, 0.67, ''), (84, 0.33, ''), (86, 1.6, ''), (None, 0.4, ''),
    (84, 0.67, ''), (86, 0.33, ''), (88, 1.0, ''), (91, 0.67, ''), (93, 0.33, ''), (91, 1.0, 'glide'),
    (88, 0.67, ''), (84, 0.33, ''), (86, 0.67, ''), (83, 0.33, ''), (84, 1.6, ''), (None, 0.4, ''),
    (91, 0.67, ''), (93, 0.33, ''), (91, 0.67, ''), (88, 0.33, ''), (89, 1.0, 'glide'), (86, 1.0, ''),
    (88, 0.67, ''), (86, 0.33, ''), (84, 0.67, ''), (81, 0.33, ''), (79, 1.6, ''), (None, 0.4, ''),
    (81, 0.67, ''), (84, 0.33, ''), (86, 1.0, ''), (88, 0.67, ''), (91, 0.33, ''), (88, 1.0, 'glide'),
    (86, 0.67, ''), (83, 0.33, ''), (84, 2.6, ''), (None, 1.4, ''),
]


def gen_whistle(ev, rng, ctx):
    dur = sdur(ev, 4.0, 0.3)
    beat = 60.0 / fnum(ev, 'bpm', 100.0, 40.0, 220.0)
    trans = fnum(ev, 'transpose', 0.0, -24.0, 24.0)
    recede = fbool(ev, 'recede', False)
    rdb = fnum(ev, 'recede_db', -18.0, -60.0, 0.0)
    n = ns(dur)
    CR = 1000
    nc = int(dur * CR) + 2
    tc = np.arange(nc) / CR
    notes = []
    tcur, idx = 0.0, 0
    while tcur < dur + 0.1:
        mm, b, fl = WHISTLE_TUNE[idx % len(WHISTLE_TUNE)]
        L = b * beat * (1.0 + rng.uniform(-0.04, 0.04))
        notes.append((tcur, L, mm, fl))
        tcur += L
        idx += 1
    tgt_semi = np.zeros(nc)
    tgt_amp = np.zeros(nc)
    glide = np.full(nc, 0.03)
    art = np.ones(nc)
    vibd = np.zeros(nc)
    reset = np.full(nc, np.nan)
    last = 84.0
    prev = None
    for s, L, mm, fl in notes:
        a, b = int(s * CR), min(nc, int((s + L) * CR) + 1)
        if a >= nc:
            break
        if mm is None:
            tgt_semi[a:b] = last - 1.0
            tgt_amp[a:b] = 0.0
        else:
            m = mm + trans
            tgt_semi[a:b] = m
            tgt_amp[a:b] = 0.80 + 0.20 * (mm - 79) / 14.0
            glide[a:b] = 0.085 if 'glide' in fl else 0.028
            if prev is None:
                reset[a] = m - 1.3                                         # scoop up after a breath
            elif 'glide' not in fl and (prev == mm or rng.random() < 0.55):
                d = min(b - a, int(0.05 * CR))
                art[a:a + d] = np.minimum(art[a:a + d], 0.38 + 0.62 * smoothstep(np.arange(d) / max(1, d)))
            tt = tc[a:b] - s
            vibd[a:b] = np.clip((tt - 0.22) / 0.3, 0, 1) * (14.0 + 10.0 * min(1.0, L / 1.0))
            last = m
        prev = mm
    semi = np.empty(nc)
    amp = np.empty(nc)
    s1 = s2 = tgt_semi[0] - 1.3
    a1 = 0.0
    for i in range(nc):
        if not np.isnan(reset[i]):
            s1 = s2 = reset[i]
        k = 1.0 - math.exp(-1.0 / (CR * glide[i]))
        s1 += (tgt_semi[i] - s1) * k
        s2 += (s1 - s2) * k
        semi[i] = s2
        ta = tgt_amp[i]
        ka = 1.0 - math.exp(-1.0 / (CR * (0.025 if ta > a1 else 0.06)))
        a1 += (ta - a1) * ka
        amp[i] = a1
    amp *= art
    ts = tv(n)
    semi_a = np.interp(ts, tc, semi)
    amp_a = np.interp(ts, tc, amp)
    vd_a = np.interp(ts, tc, vibd)
    vr = 5.4 * (1.0 + 0.06 * smooth_noise(rng, n, 0.7))
    vib = np.sin(phase(vr)) * vd_a / 100.0
    drift = 0.06 * smooth_noise(rng, n, 1.5)
    f = 440.0 * 2.0 ** ((semi_a + vib + drift - 69.0) / 12.0)
    ph = phase(f)
    tone = (np.sin(ph) + 0.025 * np.sin(2 * ph + 0.3) + 0.008 * np.sin(3 * ph))
    tone *= amp_a * (1.0 + 0.05 * smooth_noise(rng, n, 25))

    def g(tcf, fr):
        fc = ci(tcf, ts, f)
        return ci(tcf, ts, amp_a) * res(fr, fc, 0.12 * fc)
    breath = rms_norm(stft_filter(rng.standard_normal(n), g), mask=amp_a > 0.3)
    chiff = np.clip(np.gradient(amp_a) * SR / 30.0, 0.0, 1.0)
    hiss = cnoise(rng, n, lambda fr: hp(fr, 2500) * lp(fr, 10000)) * (0.6 * amp_a + 2.5 * chiff)
    y = tone + 0.05 * breath + 0.012 * hiss
    send = np.ones(n)
    if recede:
        u = np.clip(ts / dur, 0.0, 1.0)
        gdb = rdb * u ** 1.25

        def gl(tcf, fr):
            uc = np.clip(tcf / dur, 0.0, 1.0)
            return lp(fr, 14000.0 * (1800.0 / 14000.0) ** uc, 2)
        y = stft_filter(y, gl) * dbl(gdb)
        send = dbl(-gdb * 0.5)                      # wet/dry ratio rises as it moves away
    return fade(y, 0.01, min(0.25, dur * 0.2)), send


# ----------------------------------------------------------------------------- ambience
def bird_phrase(rng):
    kind = rng.choice(3, p=[0.5, 0.25, 0.25])
    out = []
    if kind == 0:                                               # sparrow-ish chirps
        f0 = rng.uniform(3400, 4600)
        for _ in range(rng.integers(2, 6)):
            m = ns(rng.uniform(0.04, 0.085))
            t = tv(m)
            u = t / (m / SR)
            f = f0 * (1.0 + 0.35 * (1 - u) ** 2 - 0.1 * u) * rng.uniform(0.95, 1.05)
            ph = phase(f)
            out.append((np.sin(ph) + 0.15 * np.sin(2 * ph)) * np.sin(np.pi * u) ** 1.5)
            out.append(np.zeros(ns(rng.uniform(0.05, 0.11))))
    elif kind == 1:                                             # two-note whistle
        fa = rng.uniform(3500, 4200)
        for fn in (fa, fa * rng.uniform(0.8, 0.88)):
            m = ns(rng.uniform(0.18, 0.27))
            t = tv(m)
            u = t / (m / SR)
            f = fn * (1.0 - 0.03 * u) * (1.0 + 0.006 * np.sin(TWO_PI * 30 * t))
            out.append(np.sin(phase(f)) * np.sin(np.pi * u) ** 0.8)
            out.append(np.zeros(ns(0.06)))
    else:                                                       # quick trill
        fa = rng.uniform(4500, 5600)
        k = rng.integers(6, 11)
        for _ in range(k):
            m = ns(0.035)
            t = tv(m)
            u = t / (m / SR)
            f = fa * (1.15 - 0.3 * u)
            out.append(np.sin(phase(f)) * np.sin(np.pi * u) ** 2)
            out.append(np.zeros(ns(rng.uniform(0.022, 0.03))))
    return np.concatenate(out)


def gen_ambience(ev, rng, ctx):
    t0 = float(ev.get('t', 0.0))
    end = ev.get('end')
    dur = max(0.5, (float(end) if end is not None else ctx['duration']) - t0)
    birds = fnum(ev, 'birds', 1.0, 0.0, 4.0)
    traffic = fnum(ev, 'traffic', 1.0, 0.0, 4.0)
    n = ns(dur)
    t = tv(n)
    out = np.zeros((n, 2))
    rumble_resp = lambda f: hp(f, 28, 2) * lp(f, 420, 2) * np.sqrt(60.0 / np.maximum(f, 60.0))
    common = cnoise(rng, n, rumble_resp)
    swell = np.clip(0.72 + 0.28 * smooth_noise(rng, n, 0.15), 0.3, 1.2)
    for ch in range(2):
        out[:, ch] += traffic * (0.8 * common + 0.45 * cnoise(rng, n, rumble_resp)) * swell
    # distant cars passing by
    c = rng.uniform(0.5, 3.0)
    while c < dur:
        L = rng.uniform(3.5, 6.0)
        i0 = ns(c)
        m = min(ns(L), n - i0)
        if m > ns(0.5):
            fs, fe = rng.uniform(550, 700), rng.uniform(320, 420)

            def g(tc, f, L=L, fs=fs, fe=fe):
                uc = np.clip(tc / L, 0, 1)
                fc = fs + (fe - fs) * smoothstep(uc)
                return hp(f, 110) * lp(f, fc * 2.0, 2) * res(f, fc, fc * 2.2)
            car = rms_norm(stft_filter(rng.standard_normal(m), g))
            uu = np.arange(m) / ns(L)
            car *= np.sin(np.pi * np.clip(uu, 0, 1)) ** 2 * rng.uniform(0.35, 0.6) * traffic
            dirn = 1 if rng.random() < 0.5 else -1
            gl, gr = pan_gains(dirn * (-0.7 + 1.4 * uu))
            out[i0:i0 + m, 0] += car * gl
            out[i0:i0 + m, 1] += car * gr
        c += rng.uniform(4.0, 9.0)
    # gentle air / breeze
    br = np.clip(0.6 + 0.4 * smooth_noise(rng, n, 0.2), 0.1, 1.2)
    for ch in range(2):
        out[:, ch] += 0.13 * cnoise(rng, n, lambda f: hp(f, 1500) * lp(f, 9000)) * br
        out[:, ch] += 0.07 * cnoise(rng, n, lambda f: hp(f, 300) * lp(f, 1800))
    # birds
    if birds > 0:
        c = rng.uniform(0.3, 2.0)
        while c < dur - 0.5:
            ph = bird_phrase(rng)
            ph = ffilt(ph, lambda f, fc=rng.uniform(5000, 9000): lp(f, fc, 2))
            i0 = ns(c)
            m = min(len(ph), n - i0)
            a = rng.uniform(0.25, 0.6) * birds
            gl, gr = pan_gains(rng.uniform(-0.8, 0.8))
            out[i0:i0 + m, 0] += a * gl * ph[:m]
            out[i0:i0 + m, 1] += a * gr * ph[:m]
            c += rng.uniform(1.8, 5.0) / max(0.25, birds)
    return fade(out, 0.05 if t0 <= 0 else 0.4, 0.4), 1.0


# ----------------------------------------------------------------------------- registry
# type: (generator, level dB, reverb send, optional params doc)
TYPES = {
    'footstep':      (gen_footstep, -4.0, 0.10, 'var (0..1, 0.3), heavy (0..1, 0)'),
    'foot_tap':      (gen_foot_tap, -2.3, 0.08, 'var (0..1, 0.3)'),
    'stomp':         (gen_stomp, 2.2, 0.12, 'var (0..1, 0.3)'),
    'shadow_rustle': (gen_shadow_rustle, -16.0, 0.08, 'end; speed (0..1, 0.5)'),
    'pant':          (gen_pant, -9.7, 0.10, 'end; rate (breaths/s, 2.2), rate_end (rate*0.62)'),
    'stretch':       (gen_stretch, -9.6, 0.10, 'end; f0 (Hz, 240), f1 (Hz, 780)'),
    'tug':           (gen_tug, -3.1, 0.10, '-'),
    'pop':           (gen_pop, -1.6, 0.10, '-'),
    'slurp':         (gen_slurp, -3.6, 0.08, 'end; ahh (bool, true), pulses (2-3 auto), voice (0..1, 0.15)'),
    'boing':         (gen_boing, -6.1, 0.12, 'dur (0.85), f0 (Hz, 165)'),
    'dodge':         (gen_dodge, -5.9, 0.10, 'dur (0.30), dir (+1/-1: pan sweep direction if no pan_end)'),
    'peel':          (gen_peel, -7.3, 0.10, 'dur (0.5)'),
    'trip':          (gen_trip, -12.1, 0.12, 'dur (0.6, slide-whistle length)'),
    'fall':          (gen_fall, -1.4, 0.12, 'stars (bool, false), star_pairs (3)'),
    'snap':          (gen_snap, -6.7, 0.12, '-'),
    'whistle':       (gen_whistle, -15.3, 0.15, 'end; recede (bool), recede_db (-18), pan_end, bpm (100), '
                                                'transpose (semitones, 0)'),
    'ambience':      (gen_ambience, -30.9, 0.04, 'end (default: track end); birds (0..4, 1), traffic (0..4, 1)'),
}

SUSTAINED_DEFAULT = {'shadow_rustle', 'pant', 'stretch', 'slurp', 'whistle', 'ambience'}


# ----------------------------------------------------------------------------- reverb
def make_ir(rng, sec=0.75, rt60=0.55):
    n = ns(sec)
    t = tv(n)
    tau = rt60 / 6.91
    ir = np.zeros((n, 2))
    for ch in range(2):
        lo = cnoise(rng, n, lambda f: lp(f, 4500, 2) * hp(f, 150))
        hi = cnoise(rng, n, lambda f: hp(f, 4500, 2))
        tail = lo * np.exp(-t / tau) + 0.5 * hi * np.exp(-t / (tau * 0.45))
        tail *= smoothstep((t - 0.008) / 0.02)
        er = np.zeros(n)
        for d, a in ((0.011, 0.55), (0.017, 0.42), (0.024, 0.35), (0.031, 0.3), (0.043, 0.22), (0.057, 0.16)):
            i = ns(d * rng.uniform(0.9, 1.1))
            er[i] += a * (1 if rng.random() < 0.5 else -1)
        er = ffilt(er, lambda f: lp(f, 6000, 1))
        ir[:, ch] = 0.35 * tail / np.sqrt(np.sum(tail ** 2)) + er
    ir /= np.sqrt(np.mean(np.sum(ir ** 2, axis=0)))
    return fade(ir, 0.0, 0.05)


def fft_convolve(x, ir):
    n = len(x) + len(ir) - 1
    m = p2(n)
    X = np.fft.rfft(x, m)
    return np.stack([np.fft.irfft(X * np.fft.rfft(ir[:, c], m), m)[:len(x)] for c in range(ir.shape[1])], 1)


# ----------------------------------------------------------------------------- mastering
_KS = ([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585])
_KH = ([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621])


def _kweight(x):
    n = x.shape[0]
    m = p2(n + 4096)
    w = np.fft.rfftfreq(m, 1.0 / SR) * TWO_PI / SR
    z = np.exp(-1j * w)
    H = np.ones_like(z)
    for b, a in (_KS, _KH):
        H *= (b[0] + b[1] * z + b[2] * z * z) / (a[0] + a[1] * z + a[2] * z * z)
    return np.fft.irfft(np.fft.rfft(x, m, axis=0) * H[:, None], m, axis=0)[:n]


def loudness(x):
    """ITU-R BS.1770-4 integrated loudness (LUFS) + max momentary loudness."""
    y = _kweight(x)
    blk, hop = ns(0.4), ns(0.1)
    cs = np.concatenate([np.zeros((1, 2)), np.cumsum(y * y, axis=0)])
    starts = np.arange(0, len(y) - blk + 1, hop)
    ms = ((cs[starts + blk] - cs[starts]) / blk).sum(axis=1)
    lj = -0.691 + 10.0 * np.log10(ms + 1e-20)
    g = ms[lj > -70.0]
    if g.size == 0:
        return -99.0, -99.0
    rel = -0.691 + 10.0 * np.log10(g.mean()) - 10.0
    g2 = ms[(lj > -70.0) & (lj > rel)]
    return float(-0.691 + 10.0 * np.log10(g2.mean())), float(lj.max())


def true_peak_db(x, os_=4):
    n = x.shape[0]
    X = np.fft.rfft(x, axis=0)
    m = n * os_
    Y = np.zeros((m // 2 + 1, x.shape[1]), dtype=complex)
    Y[:X.shape[0]] = X
    y = np.fft.irfft(Y, m, axis=0) * os_
    return float(20 * np.log10(np.max(np.abs(y)) + 1e-12))


def sliding_min(x, w):
    n = len(x)
    padn = (-n) % w
    xp = np.concatenate([x, np.full(padn, np.inf)])
    b = xp.reshape(-1, w)
    pre = np.minimum.accumulate(b, axis=1).ravel()
    suf = np.minimum.accumulate(b[:, ::-1], axis=1)[:, ::-1].ravel()
    m = n - w + 1
    return np.minimum(suf[:m], pre[w - 1:w - 1 + m])


def compress(x, thr_db=-24.0, ratio=2.0, att=0.006, rel=0.15, knee=6.0, block=64):
    n = len(x)
    nb = (n + block - 1) // block
    xp = np.zeros((nb * block, x.shape[1]))
    xp[:n] = x
    ms = (xp ** 2).mean(axis=1).reshape(nb, block).mean(axis=1)
    lvl = 10.0 * np.log10(ms + 1e-12)
    aa, ar = math.exp(-block / (att * SR)), math.exp(-block / (rel * SR))
    env = np.empty(nb)
    e = float(lvl[0])
    for i in range(nb):
        v = float(lvl[i])
        a = aa if v > e else ar
        e = a * e + (1.0 - a) * v
        env[i] = e
    over = env - thr_db
    s = 1.0 - 1.0 / ratio
    gr = np.where(over <= -knee / 2, 0.0,
                  np.where(over >= knee / 2, over * s, s * (over + knee / 2) ** 2 / (2 * knee)))
    centres = (np.arange(nb) + 0.5) * block
    g = dbl(-np.interp(np.arange(n), centres, gr))
    return x * g[:, None], float(gr.max())


def oversampled_peak(x, os_=4):
    """Per-sample peak including inter-sample peaks (FFT oversampling), stereo-linked."""
    n = x.shape[0]
    X = np.fft.rfft(x, axis=0)
    Y = np.zeros((n * os_ // 2 + 1, x.shape[1]), dtype=complex)
    Y[:X.shape[0]] = X
    y = np.fft.irfft(Y, n * os_, axis=0) * os_
    return np.abs(y).reshape(n, os_, x.shape[1]).max(axis=(1, 2))


def limiter(x, ceil_lin, look=0.003, rel=0.08, block=16, pk=None):
    """Look-ahead brick-wall limiter (stereo-linked, true-peak detector). Output peak <= ceil_lin.
    pk: optional precomputed per-sample peak of x."""
    n = len(x)
    if pk is None:
        pk = np.maximum(np.max(np.abs(x), axis=1), oversampled_peak(x))
    g = np.minimum(1.0, ceil_lin / np.maximum(pk, 1e-12))
    W = ns(look)
    gmin = sliding_min(np.concatenate([np.ones(W), g, np.ones(W)]), 2 * W + 1)
    nb = (n + block - 1) // block
    gp = np.ones(nb * block)
    gp[:n] = gmin
    bm = gp.reshape(nb, block).min(axis=1)
    a = math.exp(-block / (rel * SR))
    out = np.empty(nb)
    s = 1.0
    for i in range(nb):
        v = float(bm[i])
        s = min(v, a * s + (1.0 - a) * v)
        out[i] = s
    stair = np.repeat(out, block)[:n]
    h = W // 2
    sp = np.concatenate([np.ones(h), stair, np.ones(h)])
    cs = np.concatenate([[0.0], np.cumsum(sp)])
    sm = (cs[2 * h + 1:] - cs[:-2 * h - 1]) / (2 * h + 1)
    y = x * sm[:n, None]
    return np.clip(y, -ceil_lin, ceil_lin), float(-20 * np.log10(max(1e-9, sm.min())))


def master(mix, target_lufs=-16.0, ceiling_db=-1.0, log=print):
    mix = mix - mix.mean(axis=0)
    mix = ffilt(mix, lambda f: hp(f, 22.0, 2))
    L0, _ = loudness(mix)
    if L0 < -90:
        return mix, {}
    mix = mix * dbl(-22.0 - L0)
    mix, comp_gr = compress(mix, thr_db=-25.0, ratio=2.0, att=0.006, rel=0.15, knee=6.0)
    ceil_lin = float(dbl(ceiling_db - 0.1))                     # small margin for inter-sample peaks
    L1, _ = loudness(mix)
    g = target_lufs - L1
    y, lim_gr = mix, 0.0
    pk = np.maximum(np.max(np.abs(mix), axis=1), oversampled_peak(mix))
    for _ in range(6):
        y, lim_gr = limiter(mix * dbl(g), ceil_lin, pk=pk * float(dbl(g)))
        L, _ = loudness(y)
        err = target_lufs - L
        if abs(err) < 0.05:
            break
        g += err
    y = y - y.mean(axis=0)                                     # remove DC left by gain riding
    tp = true_peak_db(y)
    if tp > ceiling_db:
        y *= dbl(ceiling_db - tp - 0.02)
    return y, {'comp_gr_max_db': comp_gr, 'limiter_gr_max_db': lim_gr}


# ----------------------------------------------------------------------------- render
def render(cfg, seed=None, do_master=True, target_lufs=-16.0, ceiling_db=-1.0, quiet=False):
    log = (lambda *a: None) if quiet else (lambda *a: print(*a, file=sys.stderr))
    D = float(cfg.get('duration', 26.0))
    N = ns(D)
    if seed is None:
        seed = int(cfg.get('seed', 7))
    ctx = {'duration': D}
    dry = np.zeros((N, 2))
    send = np.zeros(N)
    counts = {}
    for i, ev in enumerate(cfg.get('events', [])):
        if not isinstance(ev, dict):
            continue
        typ = ev.get('type')
        spec = TYPES.get(typ)
        if spec is None:
            log(f"warning: unknown event type {typ!r} (event #{i}) -- skipped")
            continue
        fn, lvl, snd_base, _ = spec
        try:
            t0 = float(ev.get('t', 0.0))
        except (TypeError, ValueError):
            log(f"warning: bad 't' in event #{i} -- skipped")
            continue
        if t0 >= D:
            continue
        rng = np.random.default_rng([int(seed) & 0xffffffff, i, zlib.crc32(str(typ).encode())])
        out = fn(ev, rng, ctx)
        sig, snd = out[0], out[1]
        meta = out[2] if len(out) > 2 else {}
        sig = fade(np.array(sig, dtype=np.float64), 0.0002, 0.003)       # guarantee zero boundaries
        g = fnum(ev, 'gain', 1.0, 0.0) * float(dbl(lvl))
        i0 = int(round(t0 * SR))
        s0, s1 = max(0, -i0), min(len(sig), N - i0)
        if s1 <= s0:
            continue
        seg = sig[s0:s1] * g
        if s0 > 0:
            fade(seg, 0.005, 0)
        if s1 < len(sig):
            fade(seg, 0, 0.005)
        pan = fnum(ev, 'pan', 0.0, -1.0, 1.0)
        pe = meta.get('pan_end', ev.get('pan_end', None))
        if seg.ndim == 1:
            if pe is not None and float(pe) != pan:
                pc = np.linspace(pan, clamp(float(pe), -1.0, 1.0), len(sig))[s0:s1]
            else:
                pc = pan
            gl, gr = pan_gains(pc)
            st = np.stack([seg * gl, seg * gr], 1)
            mono = seg
        else:
            st = seg * np.array([min(1.0, 1.0 - pan), min(1.0, 1.0 + pan)])
            mono = seg.mean(axis=1)
        dry[i0 + s0:i0 + s1] += st
        sa = np.asarray(snd, dtype=np.float64)
        sm = sa[s0:s1] if sa.ndim else sa
        send[i0 + s0:i0 + s1] += mono * sm * snd_base * fnum(ev, 'send', 1.0, 0.0)
        counts[typ] = counts.get(typ, 0) + 1
    log('events: ' + ', '.join(f'{k}x{v}' for k, v in sorted(counts.items())))
    ir = make_ir(np.random.default_rng([int(seed) & 0xffffffff, 99991]))
    mix = dry + fft_convolve(send, ir)
    stats = {}
    if do_master:
        mix, stats = master(mix, target_lufs, ceiling_db, log)
    fade(mix, 0.003, 0.02)
    return mix, stats


def write_wav(path, y, seed=0):
    rng = np.random.default_rng([int(seed) & 0xffffffff, 4242])
    dither = (rng.random(y.shape) - rng.random(y.shape)) / 32768.0       # TPDF, +-1 LSB
    pcm = np.clip(np.round((y + dither * (np.abs(y) > 0)) * 32767.0), -32768, 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def main(argv=None):
    ap = argparse.ArgumentParser(description='Gölge procedural SFX renderer')
    ap.add_argument('events', nargs='?')
    ap.add_argument('out', nargs='?')
    ap.add_argument('--seed', type=int, default=None, help='overrides "seed" in the JSON (default 7)')
    ap.add_argument('--target-lufs', type=float, default=-16.0)
    ap.add_argument('--ceiling', type=float, default=-1.0, help='true-peak ceiling, dBFS')
    ap.add_argument('--no-master', action='store_true', help='skip compression / loudness / limiting')
    ap.add_argument('--quiet', action='store_true')
    ap.add_argument('--list', action='store_true', help='list event types and their parameters')
    a = ap.parse_args(argv)
    if a.list:
        for k, (_, lvl, snd, doc) in TYPES.items():
            print(f'{k:14s} {"sustained" if k in SUSTAINED_DEFAULT else "one-shot ":9s}  {doc}')
        return 0
    if not a.events or not a.out:
        ap.error('events.json and out.wav are required')
    with open(a.events, 'r', encoding='utf-8') as fh:
        cfg = json.load(fh)
    t0 = time.time()
    mix, stats = render(cfg, a.seed, not a.no_master, a.target_lufs, a.ceiling, a.quiet)
    seed = a.seed if a.seed is not None else int(cfg.get('seed', 7))
    write_wav(a.out, mix, seed)
    if not a.quiet:
        L, Mmax = loudness(mix)
        pk = 20 * np.log10(np.max(np.abs(mix)) + 1e-12)
        rms = 20 * np.log10(np.sqrt(np.mean(mix ** 2)) + 1e-12)
        print(f'wrote {a.out}: {len(mix) / SR:.3f} s, peak {pk:.2f} dBFS, true-peak {true_peak_db(mix):.2f} dBTP, '
              f'RMS {rms:.2f} dBFS, {L:.2f} LUFS-I (max momentary {Mmax:.2f}), '
              + ', '.join(f'{k} {v:.1f}' for k, v in stats.items())
              + f' -- {time.time() - t0:.1f} s', file=sys.stderr)
    return 0


if __name__ == '__main__':
    sys.exit(main())
