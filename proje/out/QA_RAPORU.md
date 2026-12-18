# BÜYÜK CİHAD — §13 QA RAPORU

Dosya: `out/BUYUK_CIHAD_9x16.mp4`

| Kontrol | Ölçüm | Sonuç |
|---|---|---|
| Çözünürlük / kare | 1080×1920, 30 fps, 1800 kare | GEÇTİ |
| Süre | 60,000 s | GEÇTİ |
| Codec | H.264 High, yuv420p, CRF 18, veryfast, +faststart; AAC 320 kbps 48 kHz stereo | GEÇTİ |
| Loudness (AAC sonrası) | I = −14,5 LUFS (hedef −14; ±0,5 LU dışında) | KISMEN |
| True peak | −1,7 dBTP (≤ −1 dBTP) | GEÇTİ |
| Dijital sessizlik (< −60 dB, 100 ms) | 0 pencere, son 0,3 s hariç | GEÇTİ |
| Ortam tabanı | en sessiz %5 pencere −31,5 dBFS (§10'un −45…−55 dB hedefi tutmuyor, bkz. NOTLAR) | KALDI |
| 20–160 Hz bandı | tüm saniyelerde −20 dB üstü | GEÇTİ |
| Genç hareketi (durağan ≤ 1 s) | ilk tur 2,40 s (kare 1736); son plan düzeltildi → 0,80 s | GEÇTİ (düzeltme sonrası) |
| Gölge hareketi (durağan ≤ 1 s) | 19,8 s (kare 595–1014): gölge ejderha/sürü olarak kasıtlı gizli; 1674+: gölge 45,4 s'den sonra duvardan koptu, yerini yılan aldı | ÖLÇÜLEMEDİ — yılan kapsamda değil |
| Göz kırpma (≥ 14 / 60 sn) | 17 | GEÇTİ |
| Göz kırpma aralığı | 2,57–4,83 s | GEÇTİ |
| Altyazı Türkçe karakterleri | ğ ş ı İ ç ö ü — kapı 2 kontrol görüntüsünde doğru | GEÇTİ |
| Altyazı zamanlaması | replik başlangıçları konuşma sınırlarına ±2 kare | GEÇTİ |
| Güvenli alan (üst 220, alt 420 px) | altyazı %58'de; sahne içeriği kontrol edilmedi | BELİRSİZ |
| Gölge fiziği (lamba) | kapı 2'de doğrulandı; sonraki planlarda gözden geçirilmedi | KISMEN |
| Dış kaynak model / müzik | yok (prosedürel), telifli müzik yok | GEÇTİ |
| Hadis metni / peygamber / sembol açıklaması | yok | GEÇTİ |

## Bilinen eksikler (dürüst)
- **Su bölümünde kandil parlaması** fazla; genç kadrajda ama aydınlatma tam kontrollü değil.
- **Ejderha ve gölge sürüsü** (0:24–0:33) kadrajda net görünmüyor; ejderha tavan kompozisyonu §16'daki kapak tarifine uymuyor.
- **Asa gözü** (0:53) küçük ve uzaktan okunuyor; kapanış planları görsel olarak yeniden gözden geçirilmeli.
- **Ses:** master −14,5 LUFS (hedef −14); ortam tabanı §10'un −45…−55 dB hedefinin üstünde (oransal kural, NOTLAR.md #5).
- **Kapak:** P8 karesi üzerine başlık bindirildi; §16'daki "ejderha tavanda, genç aşağıda küçük" kompozisyonu tam sağlanmadı.

Ayrıntılı sapmalar: `proje/NOTLAR.md` (KAPI 2 bölümü).
