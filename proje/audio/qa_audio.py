# §13 SES DENETİMİ
import os, sys, json, numpy as np, wavio
from wavio import SR
HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
f = sys.argv[1] if len(sys.argv) > 1 else 'master.wav'
x = wavio.read(f, ch=2)
dur = len(x) / SR
mono = x.mean(1)
W = int(0.1 * SR)
nw = len(mono) // W
rms = np.array([np.sqrt(np.mean(mono[i*W:(i+1)*W] ** 2)) for i in range(nw)])
db = 20 * np.log10(np.maximum(rms, 1e-12))
sil = db < -60.0
last = int((dur - 0.30) / 0.1)
viol = [i for i in np.where(sil)[0] if i < last]
print(f'süre: {dur:.3f} s  ({round(dur*30)} kare)')
print(f'-60 dB altı pencere: {sil.sum()}/{nw}  — kapanış dışı ihlal: {len(viol)}')
if viol: print('  ihlal zamanları:', [round(i*0.1, 1) for i in viol[:20]])
print(f'ortam tabanı (en sessiz %5 pencere): {np.percentile(db[:last], 5):.1f} dBFS')
# 20-160 Hz bandı doluluk
nf = 1 << 16
step = nf // 2
low = []
for s in range(0, len(mono) - nf, step):
    sp = np.abs(np.fft.rfft(mono[s:s+nf] * np.hanning(nf)))
    fr = np.fft.rfftfreq(nf, 1 / SR)
    b = sp[(fr >= 20) & (fr <= 160)].mean()
    a = sp[(fr >= 20) & (fr <= 16000)].mean()
    low.append(20 * np.log10(max(b / max(a, 1e-12), 1e-9)))
print(f'20-160 Hz / tam bant oranı: ortalama {np.mean(low):.1f} dB, en düşük {np.min(low):.1f} dB')
# altyazı başlangıç kontrolü
be = json.load(open('../src/timeline/beats.json'))
print('replik başlangıçları (kare):', [int(round(l['speech'][0]*30)) for l in be['lines']])
