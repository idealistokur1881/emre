# §9 ALTYAZI — yakılmış ASS; 1-4 kelimelik parçalar, ses başlangıcına ±2 kare.
import os, json, numpy as np, wavio
from wavio import SR
HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
FPS = 30
BE = json.load(open('../src/timeline/beats.json'))

FONT = 'DejaVu Sans'          # Türkçe tam destek, kalın kesim mevcut
SERIF = 'DejaVu Serif'
Y = round(0.58 * 1920)        # ekran yüksekliğinin %58'i

def ass_time(t):
    t = max(0.0, t)
    h = int(t // 3600); m = int((t % 3600) // 60); s = t % 60
    return f'{h}:{m:02d}:{s:05.2f}'

def split_times(speaker, t0, t1, n):
    """Konuşma penceresini zarf çukurlarına göre n parçaya böl."""
    x = wavio.read(f'bus_{speaker}.wav')
    i0, i1 = int(t0 * SR), int(t1 * SR)
    seg = x[i0:i1]
    if n <= 1 or len(seg) < SR // 5: return [t0]
    e = wavio.rms_env(seg, 100)
    e = np.convolve(e, np.ones(5) / 5, mode='same')
    minlen = max(8, int(len(e) / (n * 2.6)))   # en kısa parça
    cuts = []
    lo, hi = minlen, len(e) - minlen
    for k in range(n - 1):
        a = int(lo + (hi - lo) * (k + 1) / n)
        w = max(6, int((hi - lo) / (n * 2.2)))
        lo2, hi2 = max(lo, a - w), min(hi, a + w)
        if hi2 <= lo2: cuts.append(a); continue
        cuts.append(lo2 + int(np.argmin(e[lo2:hi2])))
    return [t0] + [t0 + c / 100.0 for c in sorted(cuts)]

HEAD = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes
YCbCr Matrix: TV.709

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Rep,{FONT},62,&H00FFFFFF,&H00FFFFFF,&H00000000,&HB4000000,-1,0,0,0,100,100,0,0,1,0,4,5,40,40,40,1
Style: Gol,{FONT},62,&H00FFFFFF,&H00FFFFFF,&H00000000,&HB4000000,-1,-1,0,0,100,100,0,0,1,0,4,5,40,40,40,1
Style: Kap,{SERIF},72,&H00C0DCE9,&H00C0DCE9,&H00000000,&H64000000,0,0,0,0,100,100,2,0,1,0,3,5,60,60,60,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""

rows = []
for L in BE['lines']:
    subs = L['subs']
    if not subs: continue
    sp = L['speaker']
    style = 'Gol' if sp in ('golge', 'golgeler') else 'Rep'
    s, e = L['speech']
    if sp == 'kalabalik': e = min(e, s + 1.4)      # kapı kapanınca kesilir
    starts = split_times(sp, s, e, len(subs))
    for i, txt in enumerate(subs):
        a = starts[i]
        b = starts[i + 1] if i + 1 < len(starts) else e + 0.28
        b = max(b, a + 0.42)
        rows.append((a, b, style, txt))

# §2 kapanış yazısı (P20)
rows.append((56.40, 58.10, 'Kap', 'Küçük savaştan döndün.'))
rows.append((58.10, 59.70, 'Kap', 'Büyük savaş şimdi başlıyor.'))

os.makedirs('../subs', exist_ok=True)
with open('../subs/film.ass', 'w', encoding='utf-8') as f:
    f.write(HEAD)
    for a, b, st, txt in rows:
        yy = Y if st != 'Kap' else 960
        f.write(f'Dialogue: 0,{ass_time(a)},{ass_time(b)},{st},,0,0,0,,'
                f'{{\\pos(540,{yy})}}{txt}\n')

print(f'{len(rows)} altyazı satırı -> subs/film.ass')
for a, b, st, txt in rows[:14]:
    print(f'  kare {round(a*FPS):4d}-{round(b*FPS):4d} {st} {txt}')
