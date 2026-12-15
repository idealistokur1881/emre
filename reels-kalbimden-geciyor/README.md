# Kalbimden Geçiyor — 9:16 mikro-drama (61,6 sn)

Bir hadis etrafında kurulmuş, kodla üretilmiş Reels filmi. Yapay zekâ video
üretimi yok: her kare `<canvas>` üzerine çizilir, ses ve müzik Python/numpy ile
sentezlenir, seslendirme ElevenLabs TTS'tir.

## Kaynak

- Kısa lafız: **Müslim, Birr 33**
- Filmde ekranda gösterilen uzun rivayet: **Müslim, Birr 34** —
  «Allah sizin suretlerinize ve mallarınıza bakmaz; kalplerinize ve
  amellerinize bakar.» (Sahîh-i Müslim, hadis no. **2564**)

Hz. Peygamber hiçbir biçimde canlandırılmaz; hadis yalnızca metin ve ses
olarak, künyesi ekranda görünerek geçer.

## Teslim dosyaları (`out/`)

| Dosya | Açıklama |
|---|---|
| `KALBIMDEN-GECIYOR.mp4` | FINAL — altyazılı, sesli (1080×1920, 30 fps, h264+aac, ~4,1 Mbps, 31 MB) |
| `KALBIMDEN-GECIYOR-altyazisiz.mp4` | Altyazısız kopya (yeniden altyazılamak / dublaj için) |
| `KALBIMDEN-GECIYOR.srt` | Altyazı dosyası |
| `kapak.jpg` | Kapak karesi (sarılma anı, altyazısız) |
| `sahne-listesi.csv` | 20 planın zaman kodlu dökümü |

## Ölçümler (QA)

| Ölçüt | Hedef | Sonuç |
|---|---|---|
| Entegre ses yüksekliği | −14 LUFS | **−14,1 LUFS** |
| Gerçek tepe | ≤ −1 dBTP | **−1,1 dBTP** |
| Dinamik aralık (LRA) | 9–15 LU hedef | **7,0 LU** (müzik film boyunca sürdüğü için hedefin altında) |
| Dijital sessizlik | %0 | **%0,0** |
| Kesme sayısı | yoğun kurgu | **19 kesme / 61,6 sn** (ort. 3,1 sn plan) |
| Türkçe glifler | ĞÜŞİÖÇğüşıöç | tam |

## Kurgu

12 replik, 65 diyalog kelimesi, 20 plan. Durağan kare yok: her planda kamera
kayması/zoom'u, el kamerası titreşimi, nefes-omuz hareketi, göz kırpma ve
sesten sürülen dudak senkronu çalışır. Telefon eklemesi ile kapı arasında
kasıtlı ~4 sn sessizlik (müzik sürer, diyalog susar) vardır.

## Ses

- **Seslendirme:** ElevenLabs `eleven_v4`, dört Türkçe ses.
  Ela küçük kardeş olarak yazılmıştı; kütüphanede Türkçe çocuk sesi
  bulunmadığı için **genç/ergen abla** tonuna çekildi — replikler aynen korundu.
- **Müzik ve efektler:** tamamen özgün, `tools/score.py` içinde numpy ile
  sentezlenir (telif riski yok). Pluck arpej, detuned pad, sub kalp atışı,
  FFT konvolüsyon reverb; oda tonu, sayfa hışırtısı, kapı zili, gıcırtı,
  kumaş sesleri.
- Müzik, seslendirme zarfıyla **ducking** uygulanarak bastırılır.

## Üretim zinciri

```
script/senaryo.json      replikler + sesler (TTS metni / altyazı metni ayrı)
   ↓ ElevenLabs
audio/*.mp3              12 replik
   ↓ tools/build_audio.py
script/timeline.json     her kelimenin saniyesi + dudak zarfı
build/vo_mix.wav
   ↓ tools/score.py
build/mix_final.wav      müzik + efekt + ducking + loudnorm + limiter
   ↓ src/main.js (canvas) + tools/render.mjs (Playwright)
build/frames/*.jpg       1848 kare
   ↓ ffmpeg
out/*.mp4
```

### Yeniden üretmek

```bash
npm i
python3 tools/build_audio.py          # ses yerleşimi + zaman çizelgesi
python3 tools/score.py                # müzik, efekt, miks
node tools/render.mjs from=0 to=1848 out=build/frames
ffmpeg -y -framerate 30 -i build/frames/f%05d.jpg -c:v libx264 -crf 23 \
  -preset slow -pix_fmt yuv420p build/govde.mp4
ffmpeg -y -i build/govde.mp4 -i build/mix_final.wav -map 0:v -map 1:a \
  -c:v copy -c:a aac -b:a 192k -movflags +faststart -shortest \
  out/KALBIMDEN-GECIYOR.mp4
```

Altyazısız kopya için render'a `nosub=1` ekleyin.

## Kaynak kod

```
src/main.js        film: 20 plan, kamera, kartlar, kurgu
src/lib/chars.js   4 karakter kuklası (ağız/göz/kaş/kol katmanları)
src/lib/sets.js    koridor, oda, kitap sayfası, telefon, sahanlık, kartlar
src/lib/subs.js    kelime kelime patlayan altyazı
src/lib/style.js   kesik-kâğıt gece paleti + kâğıt taneciği
src/lib/util.js    easing, eğri, renk yardımcıları
```

## Yayın notu

Senaryo bayramlaşma üzerine kurulu. Bayram dışında yayınlanacaksa sahne
"pazar kahvaltısı"na çevrilebilir: değişmesi gereken tek replik
1 numaralı replik ve koridor yerine mutfak dekorudur.
