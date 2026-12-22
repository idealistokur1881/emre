# Kuğulu Park

Ankara Kuğulu Park'ın kuğularının dört mevsimi, 96 saniyelik dikey film (1080×1920, 30 fps).
Aynı göl, aynı kadraj: her mevsim suya değen bir şeyin (tüy, yavru, yaprak, kar tanesi) açtığı halkanın içinden doğar.

Bitmiş film: [`../video/kugulu-park.mp4`](../video/kugulu-park.mp4) · altyazı: `../video/kugulu-park.srt` · kapak: `kapak.jpg`

## Nasıl yapıldı

| Parça | Dosya |
|---|---|
| Kuğu, yavru, tüy, yumurta (eğrilerden çizilen iskelet) | `src/swan.js` |
| Park: ağaçlar, kulübe, bina siluetleri, mevsim paletleri | `src/park.js` |
| Su, buz, halka geçişi ve renk (WebGL gölgelendiricileri) | `src/gl.js`, `src/engine.js` |
| 16 sahne ve kurgu | `src/scenes.js`, `src/film.js` |
| Müzik: "Kuğu Valsi", 3/4, 90 bpm, nota nota kodda | `ses/muzik.py` |
| Efektler: su, kuş, rüzgâr, kanat, buz, çatlayan yumurta (hepsi sentez) | `ses/efekt.py` |
| Karışım, yankı, anlatım sırasında müziği kısma | `ses/miks.py` |
| Anlatımın filmdeki yerleri (altyazı ve karışım buradan okur) | `ses/zaman.py` |

Her kare yalnızca zamana bağlı bir fonksiyondur, bu yüzden kareler paralel çizilir ve tek bir sahne ayrıca yenilenebilir.

## Yeniden üretmek

Gerekenler: Node + Playwright (Chromium), ffmpeg, fluidsynth, `musescore-general-soundfont`, Python'da `numpy scipy mido`.

```bash
mkdir -p /tmp/kugu/stem
python3 ses/altyazi.py
python3 ses/muzik.py /tmp/kugu/stem
python3 ses/miks.py /tmp/kugu/stem /tmp/kugu/mix.wav
node render.cjs /tmp/kugu/govde.mp4 4
bash bitir.sh /tmp/kugu/govde.mp4 /tmp/kugu/mix.wav ../video/kugulu-park.mp4 3700
```

Tek kareye bakmak için: `node kare.cjs /tmp/kugu 26.7 45.2`

## Kaynaklar

- Anlatım: ElevenLabs yapay sesi ("Mert"), `ses/anlatim.mp3`.
- Çalgı sesleri: MuseScore General SoundFont (MIT). Beste ve efektler bu projeye özgü.
- Yazı tipleri: Marcellus, Alegreya, Alegreya Sans (SIL OFL).
