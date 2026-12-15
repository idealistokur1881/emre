#!/usr/bin/env python3
"""Seslendirmeyi ana zaman çizelgesine yerleştirir, zarf (lip-sync) çıkarır."""
import json, os, subprocess, numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
SR, FPS = 48000, 30

# replik başlangıçları (saniye) — kurgunun omurgası
START = {
 '01_anne_esofman': 0.45,
 '02_emre_hadis':   3.75,
 '03_anne_nereden': 9.95,
 '04_emre_reels':  12.15,
 '05_anne_dede':   14.60,
 '06_emre_kalbimden': 19.45,
 '07_ela_rivayet': 22.30,
 '08_ela_lafiz':   26.35,
 '09_emre_amel':   34.55,
 '10_ela_amel':    36.10,
 '11_emre_kapi':   45.60,
 '12_dede_kilik':  48.90,
}
TOTAL = 61.6

# replik seviyeleri (dB): bağırma ile fısıltı arasındaki fark dinamiği açar
GAIN_DB = {
 '01_anne_esofman':  0.0, '02_emre_hadis':   -3.0, '03_anne_nereden': -4.0,
 '04_emre_reels':   -4.5, '05_anne_dede':    -1.5, '06_emre_kalbimden': -7.0,
 '07_ela_rivayet':  -5.0, '08_ela_lafiz':    -3.5, '09_emre_amel':    -8.0,
 '10_ela_amel':     -4.0, '11_emre_kapi':    -7.0, '12_dede_kilik':   -3.0,
}

def load_mono(path):
    raw = subprocess.run(['ffmpeg','-v','error','-i',path,'-ac','1','-ar',str(SR),
                          '-f','f32le','-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype='<f4').astype(np.float32)

def envelope(a, fps=FPS):
    hop = SR // fps
    n = int(np.ceil(len(a)/hop))
    pad = np.pad(a, (0, n*hop - len(a)))
    rms = np.sqrt((pad.reshape(n, hop)**2).mean(axis=1) + 1e-12)
    db = 20*np.log10(rms + 1e-9)
    e = np.clip((db + 42) / 30.0, 0, 1)          # -42 dB.. -12 dB -> 0..1
    # hafif yumuşatma (ağız zıplamasın)
    k = np.array([0.25, 0.5, 0.25])
    e = np.convolve(e, k, mode='same')
    return (e ** 0.75).round(3).tolist()

meta = json.load(open('script/vo_meta.json', encoding='utf-8'))
mix = np.zeros(int(TOTAL*SR) + SR, dtype=np.float32)
lines = []
for m in meta:
    st = START[m['id']]
    a = load_mono(m['file'])
    peak = np.abs(a).max() or 1.0
    a_norm = a * (0.80/peak)                               # dudak senkronu için eşit seviye
    a = a_norm * (10 ** (GAIN_DB[m['id']]/20.0))           # mikste oyunculuk dinamiği
    i0 = int(st*SR)
    mix[i0:i0+len(a)] += a
    lines.append({
        'id': m['id'], 'kisi': m['kisi'], 'start': st,
        'dur': round(len(a)/SR, 3),
        'env': envelope(a_norm),
        'words': [{'t': round(st+w['start'],3), 'e': round(st+w['end'],3), 'w': w['disp']} for w in m['words']],
    })

os.makedirs('build', exist_ok=True)
raw = (np.clip(mix, -1, 1)).astype('<f4').tobytes()
subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-',
                '-c:a','pcm_s16le','build/vo_mix.wav'], input=raw, check=True)

json.dump({'total': TOTAL, 'fps': FPS, 'lines': lines},
          open('script/timeline.json','w',encoding='utf-8'), ensure_ascii=False)
print('vo_mix.wav yazıldı, toplam %.2f sn, %d replik' % (TOTAL, len(lines)))
for l in lines: print(' ', l['id'], l['start'], '->', round(l['start']+l['dur'],2))
