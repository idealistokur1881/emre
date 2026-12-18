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
