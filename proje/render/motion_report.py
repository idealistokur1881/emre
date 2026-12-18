import json, sys, numpy as np
f = sys.argv[1] if len(sys.argv) > 1 else 'out/hareket_P1P5.json'
d = json.load(open(f))
FPS = 30
print(f'--- §13 HAREKET ÖLÇÜMÜ ({f}) ---')
print('Ölçüm: karaktere sabitlenmiş maske kamerası; sahne kamerasının hareketi ölçüme girmez.')
ok = True
for who, s in d.items():
    r = np.array([x['r'] if x['r'] is not None else 0 for x in s])
    a = np.array([x['area'] for x in s])
    # donma: ardışık karelerde değişim oranı < %0.25
    thr = 0.0025
    frozen = r < thr
    runs, cur = [], 0
    for v in frozen:
        if v: cur += 1
        else:
            if cur: runs.append(cur)
            cur = 0
    if cur: runs.append(cur)
    mx = max(runs) if runs else 0
    print(f'\n{who}:  kare {s[0]["f"]}-{s[-1]["f"]}  maske alanı ort {a.mean():.0f} px')
    print(f'  kare başına değişen piksel oranı: ort %{r.mean()*100:.2f}  ortanca %{np.median(r)*100:.2f}  en düşük %{r.min()*100:.2f}')
    print(f'  eşik altı (%{thr*100:.2f}) kare sayısı: {int(frozen.sum())}/{len(r)}')
    print(f'  en uzun durağan dizi: {mx} kare = {mx/FPS:.2f} s  -> {"GEÇTİ" if mx < FPS else "KALDI"} (sınır 1,00 s)')
    if mx >= FPS: ok = False
print('\nSONUÇ:', 'GEÇTİ' if ok else 'KALDI')
