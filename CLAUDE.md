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

- **Animasyon becerileri:** 16 beceri, kaynak github.com/artemnovitckii/claude-animation-skills (e225238), ortak dosyaları `.claude/kit/` içinde. Blender kullanmaz, videoyu kodla çizer.
  - 13 hazır stil, 4-5 saniyelik sessiz 1080x1920 video verir: `anthropic`, `breakdown`, `dan-koe`, `graph`, `kurzgesagt`, `low-poly`, `map-route`, `minecraft`, `minimalistic-graphics`, `ps2`, `roblox`, `sims`, `vox`.
  - `stick-figure` ve `zach-d-films` (`zach-3d-films` aynısı) seslendirmeli uzun anlatımdır.

## Animasyon becerileri: bilinmesi gerekenler

- Yeni oturumda önce `bash .claude/kit/setup.sh` çalıştır (yaklaşık 11 saniye). Seslendirmeli iş için `--elevenlabs` ekle. `--voice` ekleme: indirdiği ses de kelime zamanlaması da İngilizce, Türkçe bilmiyor.
- Pakete göre değiştirdiklerimiz, güncellerken kaybetme: yazı tipleri ğ ş ı İ içeren sürümlerle değişti; `graph`, `map-route`, `kurzgesagt` içindeki sabit yazılar ve sayılar Türkçe; `roblox` kara tahtasına Türkçe harfler eklendi; GSAP npm'den geliyor; tarayıcı olarak `/opt/pw-browsers/chromium` kullanılıyor; `align.py`, `words.py` ve `make.sh` ElevenLabs'in kelime saniyelerini okuyor; `stick-figure` bulanıklığı `blurred()` ile tek seferde yapılıyor; HyperFrames'in kullanım verisi göndermesi kapalı.
- `low-poly` istasyon tabelası Türkçe harf kabul etmez (IGDIR gibi yaz); alt yazısı kabul eder.
- Önce `--snap` ile tek kare al, bak, sonra videoyu çıkar. Ölçülen: `graph` videosu 11 saniye, `minecraft` videosu 161 saniye; tek kare çoğunda 5-15 saniye, `anthropic` ve `vox` için 80-115 saniye.
- Çıkan dosya büyük olabilir (4 saniye 33 MB); telefona göndermeden önce ffmpeg ile küçült.

## Türkçe seslendirme: ElevenLabs

Kullanıcının claude.ai hesabındaki ElevenLabs bağlayıcısı kullanılır, projede anahtar tutulmaz. Bağlayıcı oturumda yoksa kullanıcıdan bağlamasını iste.

1. `account_get_usage` ile krediye bak, `creative_generate_speech` ile önce `estimate_only` çalıştır. Kabaca harf başına 1 kredi. Metni kullanıcı onaylamadan uzun seslendirme üretme.
2. Ses: `creative_list_voices`, dil `tr`. Denenen: Ahmet Samet, `eleven_v4`.
3. Bitince `creative_get_flow_run_status` cevabındaki `media[0].words` listesini olduğu gibi `audio/vo.el.json` dosyasına yaz. Kelime saniyeleri buradan gelir, ayrıca yazıya dökme gerekmez.
4. Sesi `fallback_download_url` adresinden indir (`elevenlabsusercontent.com` izinli adresler arasında değil).
5. `stick-figure`: `bash .../engine/make.sh <klasör> <ses.mp3>`. Metin değiştiyse `audio/words_ref.json` dosyasını sil. `zach-d-films`: `kit/words.py` ile `audio/vo.words.json` çıkar, sonra `captions.py`.

8 saniyelik seslendirmeli `stick-figure` denemesi 22 saniyede çıktı. `zach-d-films` seslendirmeli olarak baştan sona denenmedi.

## Bulutta Blender

- Ekran kartı ve pencere yok: Cycles ile işlemcide render al. Ekran görüntüsü araçları ve adı `_for_cli` ile biten MCP araçları çalışmaz.
- `render_viewport_to_path` resmi verdiğin klasöre değil, Blender'ın geçici klasörüne yazar; gerçek yol cevaptadır.
- Ölçülen hız: basit sahne, 540x960, 48 örnek, 4 çekirdek: resim başına yaklaşık 16 saniye. Videoda önce küçük ve kısa bir deneme al.
- Blender'dan video çıkarma henüz denenmedi. `ffmpeg` kurulu; kareleri resim olarak alıp onunla birleştirebilirsin.

## Boncuk Atölyesi (örüntü oyunu)

`boncuk-atolyesi/` klasöründe, three.js ile. `index.html` çift tıklayınca internetsiz de açılır; `oyun.js` oyunun kendisi, `three.min.js` npm'deki three 0.186.1'den esbuild ile küçültüldü.

- Hedef: MAT1.6, orta-ağır otizmli, III. kademe (lise yaşı) öğrenci. Bebeksi görünüm, puan, süre, hata sesi, çarpı işareti yok.
- 5 basamak (iki renk, üç renk, ortadaki eksik, kendi örüntüm, sipariş) x 3 zorluk (Basit, Kolay, Karmaşık). Örüntü hep 3 kez tekrar eder.
- Sipariş: karttaki bileklik dizilir, sonra hep aynı dört adım gelir (kutuya koy, kapağı kapat, kartı tak, teslim et). Karmaşık'ta kart örüntüyü bir kez gösterir, "3 kez" yazar. Vitrine bileklik değil kart asılır, çünkü bileklik teslim edildi. Müşteri adları ayarlardan yazılır.
- Yeni bir 3B biçim gerekirse `three.min.js` yeniden derlenmeli; içinde yalnız kullanılan parçalar var.
- Basit'te ipucu başardıkça gecikir (0, 2, 4 saniye), hatada bir adım geri gelir.
- Bileklikler ve kayıt cihazda durur; claude.ai sayfasında açıksa hesaba da yazılır (`data/users/<kimlik>`). Kayıt anahtarları `boncuk.*`, değiştirme.
- Depo herkese açık: öğrenci adı ya da kaydı buraya yazılmaz.
- Bulutta tarayıcı denemesi için: `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.
