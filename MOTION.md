# MOTION.md

Herhangi bir yapay zekânın, benim için bir şey tasarlamadan / animasyon yapmadan
önce okuyacağı dosya.

> Kaynak: `video/ahmed-duzeltilmis-1080p.mp4` içinden alınan 8 kare (2, 12, 26, 40,
> 54, 68, 82, 92. saniyeler). Hex kodları bu karelerden örneklendi; örneklenen renk
> birkaç puan kayabilir, yazılı marka kodu verildiğinde o kazanır.

## 1. Renkler

Palet kirli, kırık ve soluk. Hiçbir renk tam doygun değil. Tek bir tablo:

| Hex | Nerede kullanılır |
|---|---|
| `#26271F` | En koyu zemin, gece, gölge, kontur |
| `#2E352A` | Koyu yeşil-gri, asker üniforması gölgesi, orman |
| `#443928` | Ahşap koyu, istasyon kirişleri, toprak |
| `#59462E` | Ahşap orta ton |
| `#6A674B` | Zeytin gri, orta plan araziler |
| `#5A6150` | Üniforma yeşili |
| `#657C7D` | Soğuk mavi-gri, uzak dağ, cam |
| `#80938F` | Sis, uzak katman |
| `#8D9990` | Kar, açık arka plan |
| `#9F9E84` | Gökyüzü alt bandı, puslu ışık |
| `#A8A488` | Gökyüzü üst bandı |
| `#B7B49B` | En açık zemin, kar yüzeyi |
| `#B9A684` | Ten rengi ve açık ahşap |
| `#704434` | Kırmızı-kahve. **Tek vurgu rengi.** Kadının elbisesi, duygunun taşındığı yer |

Kurallar:
- Tek vurgu `#704434`. Bir karede ikinci bir vurgu rengi olmaz.
- Arka plan her zaman dikey bir degrade: üstte `#A8A488`, altta `#6A674B` civarı.
  Degrade sadece arka planda; yazıda asla.
- Beyaz kullanılmaz. En açık ton `#B7B49B`. Altyazı beyazı tek istisna (#F2F2EE civarı).

## 2. Font ve punto

ASK ME — font dosyaları verilmedi, bu yüzden font adı yazmıyorum. Karelerden
okunan yapı (1080x1920 üzerinden):

- Üst etiket: büyük harf, geniş harf aralığı (~0.25em), ~30px, `#26271F`, %70 opaklık.
  Örnek: `ANADOLU · 1918`
- Başlık: koyu serif/slab, ~86px, iki satır, satır aralığı 1.05, `#26271F`
- Alt başlık: sade sans, ~28px, %60 opaklık
- Altyazı: sade sans, ~34px, ortalanmış, en fazla iki satır, alt kenardan 120px yukarıda,
  arkasında kutu yok, hafif gölge var

Yazı asla kutu içine alınmaz, asla gradyan almaz, asla dış çizgi (stroke) almaz.

## 3. Zamanlama

- Film 30fps. Dikey 1080x1920.
- Bir sahne 6 ila 12 saniye. Kesme hızlı değil.
- Yazı girişi: 500ms yumuşak açılma (fade) + 24px aşağıdan yukarı. Zıplama yok.
- Yazı duruşu: en az 2 saniye okunabilir kalır. Altyazı cümlesi bitmeden kesilmez.
- Çıkış: 400ms sönme. Yazı asla uçarak çıkmaz.
- Sahne geçişi: kararma (`#26271F` üzerinden) ya da doğrudan kesme. Kaydırma, çevirme,
  silme efekti yok.

## 4. Hareket

- Karakter hareketi **ikilide** (24fps hissi için her pozu 2 kare tut). Bu el yapımı
  hissini veren şey; düzeltilmemiş sürümle düzeltilmiş sürüm arasındaki fark da bu.
- Kamera çok yavaş: 10 saniyede en fazla %4 yakınlaşma ya da 40px kaydırma. Kamera asla
  hızlanıp yavaşlamaz, sabit hızda gider.
- Nefes: duran bir karakter bile 4 saniyelik döngüde 6px aşağı yukarı gider.
- Easing: `cubic-bezier(0.4, 0.0, 0.2, 1)`. Yay (spring), sekme (bounce), aşma
  (overshoot) yok.
- Katmanlı derinlik (parallax): ön plan, karakter, orta plan, dağ, gökyüzü — her katman
  bir öncekinin %60'ı hızında.

## 5. Doku ve bitiş

- Her kare düz vektör: dolu alanlar, yumuşak dairesel gölgeler, ince koyu kontur.
- Üstte hafif bir film grenliği (~%4 opaklık) ve çok yumuşak bir kenar karartması
  (vignette) var. İkisi de fark edilmeyecek kadar az.
- Keskin gölge yok, parlama (glow) yok, lens parlaması yok, bokeh yok.
- Kar ve toz: küçük, yavaş, seyrek. Kareyi doldurmaz.

## 6. Asla yapılmayacak beş şey

1. **Parlama ve neon yok.** Hiçbir yerde `glow`, `box-shadow` parlaması, neon kenar.
2. **Daktilo yazısı yok.** Harf harf yazılan metin kullanılmaz.
3. **Zıplama ve yay yok.** Hiçbir şey hedefini aşıp geri gelmez.
4. **Yazıda gradyan yok.** Degrade sadece arka planda.
5. **Doygun renk yok.** Saf kırmızı, saf mavi, mor-mavi arka plan, stok renk paleti yok.

## 7. Doğru yapılmış bir örnek, plan plan

`video/ahmed-duzeltilmis-1080p.mp4`, 0. saniyeden 12. saniyeye:

1. **0.0s** — Kare açılır: istasyon peronu, sabit. Gökyüzü `#A8A488`'den `#6A674B`'ye
   dikey degrade. Kadın ortada, hafif sol. Üç asker ve lokomotif arka planda.
2. **0.3s** — Üst etiket `ANADOLU · 1918` 24px aşağıdan yukarı, 500ms fade.
3. **0.9s** — Başlık `Benim Ahmed'i gördünüz mü?` aynı hareketle, iki satır halinde.
4. **1.6s** — Alt başlık `Tarihî-edebî bir 2D canlandırma`, %60 opaklıkta.
5. **2.0s – 10.0s** — Kamera çok yavaş yakınlaşır (8 saniyede %3). Lokomotif bacasından
   duman ikilide çıkar. Kadın nefes alır, 4 saniyelik döngü. Başka hiçbir şey oynamaz.
6. **4.0s** — Altyazı belirir: `İstasyonda bir kadın durmuş, gelene geçene:` — cümle
   bitene kadar durur.
7. **11.0s** — Başlık bloğu 400ms söner. Altyazı kalır.
8. **12.0s** — `#26271F` üzerinden kararma, sonraki sahneye kesme.

## Açık sorular (ASK ME)

- Font dosyaları (başlık serif ve altyazı sans). Dosya gelmeden font adı yazılmayacak.
- Logo var mı, varsa dosyası.
- Bu palet **bu filmin** paleti mi, yoksa **markanın** kalıcı paleti mi? 1918 Anadolu
  filmi için doğru, ama bir sonraki iş farklı bir dönemde geçiyorsa palet değişir.
- Ses ve müzik kuralları. Mevcut videoda ses yok, altyazı var.
- Marka adı ve tanıtılacak link.
