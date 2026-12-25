# Proje hafızası

Bu depo herkese açık. Buraya kişisel bilgi, şifre ya da anahtar yazma.

## Kullanıcıyla konuşma

- Sade Türkçe, samimi ve kısa konuş; "sen" de.
- 3B programı ve kod bilmediğini varsay. Cevapta kod gösterme, terim kullanacaksan açıkla.
- Başlık yığını, yetenek listesi ve emoji kullanma. Aynı uyarıyı iki kez yazma.
- Denemediğin şeyi yapılmış gibi anlatma.

## 3D sahne işleri

Amaç: Instagram Reels için 3B sahne resmi ya da kısa video.

- Kullanıcı sahneyi anlattıysa soru sormadan kur; eşyaları, renkleri ve ışığı sen seç.
- Dikey 9:16. Son çıktı 1080x1920.
- Ana eşya ortada ve büyük; yuvarlatılmış kenarlı, temiz 3B görünüm.
- Masa ya da zemin, arkada duvar ve duvarda bir şey, yanlarda küçük eşyalar.
- 3-4 renk ve tekrar eden bir canlı vurgu rengi.
- Yandan yumuşak ışık, gerçek gölge.
- Üstte yazı için sakin bir boşluk bırak, resmin içine yazı koyma.
- Gerçek marka logosu, tanınan karakter ya da kişi yapma; markasız benzerini kullan.
- Hareket gerekiyorsa: yaklaşık 4 saniye, kamera yakın ve biraz yana kayık başlar, geniş ve ortalı biter.
- Yazıyı kullanıcı CapCut'ta ekler. CapCut menüleri sürüme göre değişir; emin olmadığın menü adını kesin söyleme, bulamazsa ekran görüntüsü iste.
- Çıkan resme kendin bak, sonra kullanıcıya gönder. Bitirirken tek soru sor: "Neyi değiştireyim: eşyalar, renk, ışık?"

SAHNE PROFİLİ: henüz doldurulmadı. Kullanıcı tercih belirttikçe buraya yaz: video konusu | sevdiği renkler | ışık

## Kurulu araçlar

- **Blender becerileri:** `.claude/skills/` içinde 95 beceri, kaynak github.com/arjun988/blender-skills, sürüm 1.3.0. Karmaşık işte önce `blender-director` becerisini oku. `meshy-3d` ücretli servis kullanır, sormadan çalıştırma.
- **Resmi Blender MCP:** `.mcp.json` içindeki `blender`, kaynak projects.blender.org/lab/blender_mcp. Başlatıcı `.claude/blender-mcp/start.sh`: bulutta ekransız Blender açar, kullanıcının bilgisayarında açık olan Blender'a bağlanır (Blender 5.1+ ve Blender Lab'in MCP eklentisi gerekir; bilgisayarda denenmedi).
- **MCP yoksa:** `projects.blender.org` adresine izin vermeyen ortamlarda MCP açılmaz ("emre (three.js)" ortamı 25 Aralık 2026'da böyleydi). Aynı işi Blender'ın Python modülüyle yap, PyPI yeterli:

  ```bash
  uv run --no-project --python 3.13 --with bpy==5.3.1 python sahne.py
  ```

## Bulutta Blender

- Ekran kartı ve pencere yok: Cycles ile işlemcide render al. Ekran görüntüsü araçları ve adı `_for_cli` ile biten MCP araçları çalışmaz.
- `render_viewport_to_path` resmi verdiğin klasöre değil, Blender'ın geçici klasörüne yazar; gerçek yol cevaptadır.
- Ölçülen hız: basit sahne, 540x960, 48 örnek, 4 çekirdek: resim başına yaklaşık 16 saniye. Videoda önce küçük ve kısa bir deneme al.
- Blender'dan video çıkarma henüz denenmedi. `ffmpeg` kurulu; kareleri resim olarak alıp onunla birleştirebilirsin.
