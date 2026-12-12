# emre
## three.js çalışma alanı

three.js (r187) npm bağımlılığı olarak kuruludur.

```bash
npm install     # bağımlılıklar
npm run dev     # http://localhost:5173
npm run build   # dist/ üretimi
```

- Başlangıç sahnesi: `src/main.js`
- Addon'lar (OrbitControls, loader'lar vb.): `three/addons/...`
- Resmî örnekleri incelemek için depoyu ayrıca klonlayabilirsiniz:
  `git clone --depth 1 https://github.com/mrdoob/three.js.git` (klasör git'e dahil edilmez)

## MCP for Blender

[mcp-for-blender](https://github.com/ahujasid/mcp-for-blender) (v2.5.2) `uv` ile
kuruludur ve `.mcp.json` içinde `blender` adıyla kayıtlıdır; yeni oturumlarda
ortamın setup script'i tarafından otomatik kurulur.

```bash
uv tool install mcp-for-blender   # kurulum / yeniden kurulum
uvx mcp-for-blender --help        # komutlar
```

Çalışması için Blender'ın **sunucunun koştuğu makinede** açık olması ve
addon'un kurulu/etkin olması gerekir (varsayılan soket: `localhost:9876`):

```bash
uvx mcp-for-blender setup
```

Blender bulunmayan bir ortamda sunucu başlar ama "Failed to connect to Blender"
hatası verir — bu beklenen davranıştır.

Kaynak kopyası `mcp-for-blender/` klasöründedir (git'e dahil edilmez).
