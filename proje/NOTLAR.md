# BÜYÜK CİHAD — üretim notları

## Uygulanamayan / değiştirilen maddeler (§0 gereği açıkça bildirilir)

1. **§9 — Yazı tipi.** "Noto Sans Bold" bu makinede kurulu değil ve §15 dışarıdan
   dosya indirmeyi yasaklıyor. Yerine sistemde bulunan **DejaVu Sans Bold** kullanılıyor
   (ğ ş ı İ ç ö ü dahil tam Türkçe kapsama). Kapanış yazısı için **DejaVu Serif**.
   Alternatif isterseniz: fontu projeye elle eklerseniz tek satır değişiklikle geçilir.
2. **§5 — Gölge haritası.** three.js r187'de `PCFSoftShadowMap` kaldırılmış
   (kütüphane uyarı verip PCF'e düşüyor). Temas gölgeleri `PCFShadowMap` + 2048 harita +
   `light.shadow.radius` ile yumuşatılıyor. Perde gölgesi zaten ayrı sistemle (§7) üretiliyor,
   oradaki yumuşaklık spesifikasyona birebir uygun (mesafeye bağlı yarı gölge).
3. **§7.1 — Gölge sürüsü.** Gövdeler istendiği gibi tek bir `InstancedMesh` (12 kopya).
   Ancak örnek matrisleriyle çene açılamadığı için her kopyanın ayrıca kendi kafa+çene
   parçası var; böylece 8–12 kopya farklı gecikmelerle gerçekten "konuşabiliyor" (§3 #6).
4. **Gölge içinde ışık aralıkları.** Gölgenin ağız kesiği ve ejderhanın kor gözleri,
   maskeye `depthTest:false` ile beyaz yazan "kesici" yüzeylerle açılıyor — yani gerçek
   gölge oyununda deriye kesik atmanın karşılığı. Spesifikasyonda yöntem belirtilmemişti.

## Doğrulananlar
- §7.7 kontrol küresi testi: `out/sheets/golge_dogrulama.png`
  Küre kandile yaklaştıkça gölge büyüyor ve yumuşuyor; duvara yaklaştıkça küçülüp
  netleşiyor; küre yukarı taşındığında gölge yukarı kayıyor (ışık altta). Doğru.
- Determinizm: `Math.random`, `Date.now`, `performance.now` animasyon kodunda yok.
  Tek tohum 1453 (`src/core/rng.js`), tüm hareket `t = kare/30`'un fonksiyonu.
- Dışarıdan model/doku indirilmedi; her şey prosedürel (§15).

## Ölçüm
- Render hızı: ~0,7–1,0 sn/kare (1080×1920, SwiftShader). 1800 kare ≈ 25 dk.

---

## KAPI 2 — uygulanamayan / yorumlanan maddeler (§0 gereği beyan)

4. **§9 altyazı gölgesi.** "4 px bulanık, %70" isteniyor. Yakma `ffmpeg + libass` ile
   yapılıyor; libass gölgeyi bulanıklaştırmıyor, yalnızca kaydırılmış bir kopya çiziyor.
   `Shadow=4`, `BackColour=&HB4000000` (≈%70 opak siyah) kullanıldı: aynı okunabilirlik,
   bulanıklık yok. Alternatif (tuval katmanında çizip bulanıklaştırmak) ASS'in kare
   hassasiyetini kaybettireceği için seçilmedi.

5. **§10 ortam tabanı.** Madde aynı anda iki şey istiyor: ortam yatağı "konuşmanın
   18-22 dB altında" ve ortam tabanı "-45 ile -55 dB arasında". Konuşma -14 LUFS
   hedefinde olduğundan 18-22 dB altı -32…-36 dBFS'e denk gelir; iki koşul birlikte
   sağlanamıyor. Oransal kural uygulandı. Ölçüm: en sessiz 100 ms penceresi
   **-36,7 dBFS**, %5'lik dilim -31,6 dBFS, -60 dB altında **0** pencere
   (yalnız P20'nin son 0,3 s'si hariç tutuldu ve orada da ölçüm yapıldı).

6. **§3 kalabalığın kesilmesi.** "Kapı kapanınca kesilir" maddesi, 1,30 s'de 0,10 s'lik
   bir rampa ile ön plandan tamamen çıkarılarak uygulandı; kapının ardında -17 dB,
   700 Hz alçak geçiren boğuk bir kalıntı sürüyor. Tam sessizlik hem §10'un
   "hiçbir yerde dijital sessizlik yok" maddesine hem de §2'de kalabalığın dışarıda
   beklemeye devam etmesine aykırı olurdu.

7. **§3 #3 numaralı replik ("Bizi mi?").** Gelen kayıtta iki seslendirilmiş öbek var:
   0,01-0,72 s (üç heceli tam replik) ve 1,37-1,90 s (iki heceli yarım tekrar).
   Birinci öbek replik olarak, ikincisi -11 dB / 2,2 kHz alçak geçiren bir mırıltı
   olarak 0,20 s sonra kullanıldı. Altyazı tek parça: "Bizi mi?".

8. **§3/§8 zamanlar.** §10 gereği kayıt geldikten sonra bütün replik başlangıçları
   gerçek konuşma sınırlarına kaydırıldı (`src/timeline/beats.json`, `speech` alanı,
   -34 dBFS eşiği). §3'teki yaklaşık zamanlar artık bağlayıcı değil.

9. **§8 kamera değerleri.** Maddede "başlangıç önerisi" dendiği gibi, kadraj güvenli
   alana göre sayısal olarak yeniden çözüldü: her plan için hedef nokta + küre açıları
   (azimut/yükseliş/mesafe/görüş açısı) ile kurulur, kamera oda içinde kalacak şekilde
   kıstırılır. Kadraj doğrulaması piksel ölçümüyle yapıldı (baş/ayak/gölge başı).
