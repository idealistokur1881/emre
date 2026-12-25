(() => {
'use strict';
const T = window.THREE, $ = id => document.getElementById(id);

/* ---------- Sabitler ---------- */
const RENK = {
  kirmizi: { ad: 'kırmızı', hex: '#d3202b', hz: 262 },
  mavi:    { ad: 'mavi',    hex: '#1559cf', hz: 392 },
  sari:    { ad: 'sarı',    hex: '#ffcf00', hz: 523 },
  yesil:   { ad: 'yeşil',   hex: '#1f9447', hz: 330 },
  beyaz:   { ad: 'beyaz',   hex: '#fbfaf5', hz: 659 },
  turuncu: { ad: 'turuncu', hex: '#f26d12', hz: 294 },
  mor:     { ad: 'mor',     hex: '#7a3fb8', hz: 440 },
  pembe:   { ad: 'pembe',   hex: '#f07fae', hz: 587 },
  siyah:   { ad: 'siyah',   hex: '#26282b', hz: 220 },
};
const BASAMAK = [
  { ad: 'İki renk', ornek: 'ABAB?' },
  { ad: 'Üç renk', ornek: 'ABCA?' },
  { ad: 'Ortadaki eksik', ornek: 'AB?BA' },
  { ad: 'Kendi örüntüm', ornek: '?????' },
];
const ZORLUK = ['Basit', 'Kolay', 'Karmaşık'];
const ACIKLAMA = [
  ['Yalnız son boncuk eksik. Doğru kap parlar; başardıkça ipucu gecikir.',
   'Son tekrar eksik. İpucu 8 saniye sonra gelir.',
   'AAB, ABB, AABB dizileri ve fazladan bir renk. İpucu kendiliğinden gelmez.'],
  ['Yalnız son boncuk eksik, iki seçenek var. Doğru kap parlar; başardıkça ipucu gecikir.',
   'Son tekrar eksik, üç seçenek var. İpucu 8 saniye sonra gelir.',
   'AABC, ABBC, ABCB dizileri ve fazladan bir renk. İpucu kendiliğinden gelmez.'],
  ['İki renkli dizide ortadan bir boncuk eksik. Doğru kap parlar; başardıkça ipucu gecikir.',
   'Üç renkli dizide iki ayrı yer eksik. İpucu 8 saniye sonra gelir.',
   'Ortada yan yana üç boncuk eksik ve fazladan bir renk var. İpucu kendiliğinden gelmez.'],
  ['İki boncuk seçer, sonra iki kez tekrarlar. Doğru kap parlar; başardıkça ipucu gecikir.',
   'Üç boncuk seçer, sonra iki kez tekrarlar. İpucu 8 saniye sonra gelir.',
   'Dört boncuk seçer, sonra iki kez tekrarlar. İpucu kendiliğinden gelmez.'],
];
const DIZI = [
  [['AB'], ['AB'], ['AAB', 'ABB', 'AABB']],
  [['ABC'], ['ABC'], ['AABC', 'ABBC', 'ABCB']],
  [['AB'], ['ABC'], ['AAB', 'ABBC', 'AABB']],
];
const TEKRAR = 3;                    // MAT1.6: üç tekrardan oluşan örüntü
const ADIM = 1.03, KENAR = .75;      // boncuk aralığı, ipin uçta kalan payı

/* ---------- Kayıt: önce bu cihaz, hesap açıksa ayrıca hesap ---------- */
const oku = (k, y) => { try { return JSON.parse(localStorage.getItem(k)) ?? y; } catch { return y; } };
const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const A = Object.assign({ step: 1, diff: 1, colors: ['kirmizi', 'mavi', 'sari', 'yesil'], shape: false, count: 3,
  tone: true, voice: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, fade: [0, 0, 0, 0] }, oku('boncuk.ayar', {}));
let B = oku('boncuk.liste', []), temiz = oku('boncuk.temiz', 0), kol = null;
const ayarYaz = () => yaz('boncuk.ayar', A);
function bilezikYaz(b) { yaz('boncuk.liste', B); kol?.doc(b.id).set(b).catch(() => {}); }
async function esitle() {
  if (!window.claude?.use) return;
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
  const id = db && user && await user.id(); if (!id) return;
  kol = db.collection('data/users/' + id);
  const uzak = (await kol.get()).docs.map(d => d.data());
  temiz = Math.max(temiz, uzak.find(d => d.id === 'temiz')?.t || 0); yaz('boncuk.temiz', temiz);
  const hepsi = new Map(uzak.filter(d => d.seq).map(d => [d.id, { ...d }]));
  for (const b of B) {
    const u = hepsi.get(b.id);
    if (!u) { hepsi.set(b.id, b); if (b.t > temiz) kol.doc(b.id).set(b).catch(() => {}); }
    else if (b.real && !u.real) { u.real = true; kol.doc(b.id).set(u).catch(() => {}); }
  }
  B = [...hepsi.values()].filter(b => b.t > temiz && b.seq.every(c => RENK[c])).sort((a, b) => a.t - b.t);
  yaz('boncuk.liste', B);
  if (S.ekran === 'vitrin') vitrin(S.vit);
}

/* ---------- Ses ---------- */
let ac = null, sesler = [];
function sesAc() { try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch {} }
function ton(renk, guc = .16) {
  if (!A.tone || !ac) return;
  const t = ac.currentTime, hz = RENK[renk]?.hz || 330;
  for (const [k, g, s] of [[1, guc, .7], [3.9, guc * .18, .12]]) {
    const o = ac.createOscillator(), a = ac.createGain();
    o.frequency.value = hz * k; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .008); a.gain.exponentialRampToValueAtTime(.0001, t + s);
    o.connect(a).connect(ac.destination); o.start(t); o.stop(t + s + .05);
  }
}
const synth = window.speechSynthesis;
const sesBul = () => { sesler = synth ? synth.getVoices().filter(v => /^tr/i.test(v.lang)) : []; $('sesNot').hidden = !!sesler.length; };
if (synth) { sesBul(); synth.addEventListener?.('voiceschanged', sesBul); } else $('sesNot').hidden = false;
function soyle(m) {
  if (!A.voice || !sesler.length) return;
  synth.cancel(); const u = new SpeechSynthesisUtterance(m);
  u.voice = sesler[0]; u.lang = 'tr-TR'; u.rate = .9; synth.speak(u);
}

/* ---------- 3B kurulum ---------- */
let R3;
try { R3 = new T.WebGLRenderer({ canvas: $('c'), antialias: true }); }
catch { $('yukle').textContent = 'Bu tarayıcı 3B görüntü açamıyor. Chrome ya da Safari ile dene.'; return; }
R3.toneMapping = T.NeutralToneMapping; R3.toneMappingExposure = 1.02;
R3.shadowMap.enabled = true; R3.shadowMap.type = T.PCFShadowMap;
const cam = new T.PerspectiveCamera(26, 1, .5, 200);
const pm = new T.PMREMGenerator(R3), ortam = pm.fromScene(new T.RoomEnvironment(), .04).texture;
const V = (x, y, z) => new T.Vector3(x, y, z), YUK = V(0, 1, 0);

function doku(boy, taban, oynama, tekrar, ciz) {
  const c = document.createElement('canvas'); c.width = c.height = boy; const g = c.getContext('2d');
  g.fillStyle = taban; g.fillRect(0, 0, boy, boy);
  if (ciz) ciz(g, boy);
  const d = g.getImageData(0, 0, boy, boy);
  for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - .5) * oynama; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; }
  g.putImageData(d, 0, 0);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(tekrar, tekrar); t.anisotropy = 4; return t;
}
const damar = (g, b) => { for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(70,38,16,${.05 + Math.random() * .12})`; g.lineWidth = 1 + Math.random() * 3; const y = Math.random() * b; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(b * .3, y + 7, b * .7, y - 7, b, y); g.stroke(); } };
const M = {
  masa: new T.MeshStandardMaterial({ map: doku(256, '#24585e', 5, 10), roughness: .92 }),
  kece: new T.MeshStandardMaterial({ map: doku(256, '#8d9497', 22, .35), roughness: 1 }),
  oluk: new T.MeshStandardMaterial({ map: doku(128, '#666e72', 18, .5), roughness: 1 }),
  ahsap: new T.MeshStandardMaterial({ map: doku(256, '#b98754', 8, .22, damar), roughness: .6 }),
  kap: new T.MeshPhysicalMaterial({ color: '#dfe3e2', roughness: .35, clearcoat: .5, side: T.DoubleSide }),
  pirinc: new T.MeshStandardMaterial({ color: '#d3a04a', metalness: 1, roughness: .28 }),
  ip: new T.MeshStandardMaterial({ color: '#4b3a33', roughness: .8 }),
  isik: new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
  bos: new T.MeshBasicMaterial({ color: '#e9edee', transparent: true, opacity: .75, toneMapped: false }),
};
const boncukMat = Object.fromEntries(Object.entries(RENK).map(([k, r]) => [k, new T.MeshPhysicalMaterial({ color: r.hex, roughness: .24, clearcoat: .7, clearcoatRoughness: .12 })]));

/* Boncuk biçimleri: delik y ekseninde, yarıçap .5 */
const DELIK = .11;
function torna(dis, bolum = 40) {
  const h = Math.max(...dis.map(p => p[1]));
  const p = [...dis, [DELIK + .015, h - .01], [DELIK, h - .06], [DELIK, -h + .06], [DELIK + .015, -h + .01], dis[0]];
  return new T.LatheGeometry(p.map(q => new T.Vector2(...q)), bolum);
}
function kup() {
  const a = .4, r = .13, s = new T.Shape();
  s.moveTo(-a + r, -a); s.lineTo(a - r, -a); s.quadraticCurveTo(a, -a, a, -a + r); s.lineTo(a, a - r); s.quadraticCurveTo(a, a, a - r, a);
  s.lineTo(-a + r, a); s.quadraticCurveTo(-a, a, -a, a - r); s.lineTo(-a, -a + r); s.quadraticCurveTo(-a, -a, -a + r, -a);
  s.holes.push(new T.Path().absarc(0, 0, DELIK + .05, 0, Math.PI * 2, true));
  const g = new T.ExtrudeGeometry(s, { depth: .76, bevelSize: .06, bevelThickness: .08, bevelSegments: 4, curveSegments: 10 });
  g.translate(0, 0, -.38); g.rotateX(-Math.PI / 2); return g;
}
const yuv = []; { const a0 = Math.asin((DELIK + .03) / .5); for (let i = 0; i <= 26; i++) { const a = a0 + (Math.PI - 2 * a0) * i / 26; yuv.push([Math.sin(a) * .5, -Math.cos(a) * .5]); } }
const fici = [[.16, -.48], [.34, -.48], [.41, -.45], [.44, -.38], [.44, .38], [.41, .45], [.34, .48], [.16, .48]];
const baklava = torna([[.15, -.49], [.24, -.46], [.52, 0], [.24, .46], [.15, .49]], 8).toNonIndexed(); baklava.computeVertexNormals();
const BICIM = [torna(yuv), kup(), torna(fici), baklava];
const bicim = (renk, sekil) => BICIM[sekil ? Math.max(0, Object.keys(RENK).indexOf(renk)) % 4 : 0];
function boncuk(renk, sekil) { const m = new T.Mesh(bicim(renk, sekil), boncukMat[renk]); m.castShadow = m.receiveShadow = true; return m; }
const _m = new T.Matrix4();
function yonel(o, t) { const x = V().crossVectors(t, YUK).normalize(), z = V().crossVectors(x, t); o.quaternion.setFromRotationMatrix(_m.makeBasis(x, t, z)); }

/* İpin iki hâli: tahtadaki kavis ve kapanmış halka */
function yol(n, k) {
  const say = 400, L = [0], pt = i => [-1 + 2 * i / say, k * (1 - (-1 + 2 * i / say) ** 2)];
  for (let i = 1; i <= say; i++) { const a = pt(i - 1), b = pt(i); L.push(L[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const boy = n * ADIM + 2 * KENAR, W = boy / L[say], D = k * W;
  const R = Math.max(1.45, n * ADIM / (2 * (Math.PI - .32))), yari = n * ADIM / 2;
  const kavis = s => {
    const h = Math.min(Math.max(s / W, 0), L[say]); let i = 1; while (i < say && L[i] < h) i++;
    const f = (h - L[i - 1]) / (L[i] - L[i - 1]), x = -1 + 2 * (i - 1 + f) / say, t = V(1, 0, -2 * k * x).normalize();
    return { p: V(x * W, 0, D * (1 - x * x) - D / 2), t };
  };
  const halka = s => {
    const u = s - boy / 2, a = Math.abs(u) <= yari ? u / R : Math.sign(u) * (yari / R + (Math.abs(u) - yari) / KENAR * (Math.PI - yari / R));
    return { p: V(Math.sin(a) * R, 0, Math.cos(a) * R), t: V(Math.cos(a), 0, -Math.sin(a)) };
  };
  return { n, boy, W, D, R, kavis, halka, yer: i => KENAR + ADIM * (i + .5) };
}
/* Tahtaya yatık kalın çizgi (oluk ve tekrar grupları) */
function serit(y, s0, s1, g, h, mat, kay = 0) {
  const a = [], b = [], say = 60, al = s => { const { p, t } = y.kavis(s); p.x -= t.z * kay; p.z += t.x * kay; return { p, t }; }, uc = (s, yon) => { const { p, t } = al(s), r = [], a0 = Math.atan2(-t.z, t.x) + (yon > 0 ? Math.PI / 2 : -Math.PI / 2); for (let i = 1; i < 12; i++) { const q = a0 - Math.PI * i / 12; r.push(new T.Vector2(p.x + Math.cos(q) * g, -p.z + Math.sin(q) * g)); } return r; };
  for (let i = 0; i <= say; i++) { const { p, t } = al(s0 + (s1 - s0) * i / say); a.push(new T.Vector2(p.x + t.z * g, -(p.z - t.x * g))); b.push(new T.Vector2(p.x - t.z * g, -(p.z + t.x * g))); }
  const geo = new T.ShapeGeometry(new T.Shape([...a, ...uc(s1, 1), ...b.reverse(), ...uc(s0, -1)])); geo.rotateX(-Math.PI / 2);
  const m = new T.Mesh(geo, mat); m.position.y = h; m.receiveShadow = true; return m;
}
function levha(w, d, r, h, mat) {
  const x = w / 2, y = d / 2, s = new T.Shape();
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  const g = new T.ExtrudeGeometry(s, { depth: h - .12, bevelSize: .06, bevelThickness: .06, bevelSegments: 4, curveSegments: 14 });
  g.translate(0, 0, -h + .06); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
function sahne() {
  const s = new T.Scene(); s.environment = ortam; s.environmentIntensity = .5; s.background = new T.Color('#1f5257');
  s.add(new T.HemisphereLight('#ffffff', '#6b7f80', .8));
  const g = new T.DirectionalLight('#fffaf2', 2.2); g.castShadow = true; g.shadow.mapSize.set(2048, 2048); g.shadow.radius = 5; g.shadow.normalBias = .03;
  Object.assign(g.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 50 }); s.add(g, g.target); s.userData.gunes = g; return s;
}
const masaS = sahne(), vitS = sahne();
masaS.userData.gunes.position.set(-7, 15, -5); vitS.userData.gunes.position.set(-7, 10, 14);
{ const m = new T.Mesh(new T.PlaneGeometry(160, 160), M.masa); m.rotation.x = -Math.PI / 2; m.position.y = -.62; m.receiveShadow = true; masaS.add(m); }
{ const m = new T.Mesh(new T.PlaneGeometry(160, 160), M.masa); m.position.z = -.7; m.receiveShadow = true; vitS.add(m); }

/* ---------- Hareket ---------- */
let anims = [], kirli = true, aktif = masaS;
const yum = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2, duz = t => t;
function anim(ms, f, e = yum) { return new Promise(ok => anims.push({ t0: performance.now(), ms, f, e, ok })); }
const bekle = ms => anim(ms, () => {}, duz);
const sil = () => { anims = []; };
let nabiz = [], kare = 0;
function don(z) {
  requestAnimationFrame(don); kare++;
  if (anims.length) {
    for (const a of [...anims]) {
      if (!anims.includes(a)) continue;
      const t = Math.min(1, Math.max(0, (z - a.t0) / a.ms)); a.f(a.e(t));
      if (t >= 1) { anims = anims.filter(x => x !== a); a.ok(); }
    }
    kirli = true;
  }
  if (nabiz.length && !A.calm && kare % 2 === 0) { const k = 1 + .05 * Math.sin(z / 380); for (const o of nabiz) if (o.visible) { o.scale.setScalar(k); kirli = true; } }
  if (kirli) { kirli = false; R3.render(aktif, cam); }
}
/* Verilen noktaları ekrandaki kutuya sığdır */
function sigdir(pts, kutu, aci) {
  const w = innerWidth, h = innerHeight, c = V(), y = V(0, Math.sin(aci), Math.cos(aci));
  const mn = V(1e9, 1e9, 1e9), mx = V(-1e9, -1e9, -1e9); pts.forEach(p => { mn.min(p); mx.max(p); }); c.addVectors(mn, mx).multiplyScalar(.5);
  cam.clearViewOffset(); cam.aspect = w / h; cam.updateProjectionMatrix();
  const olc = d => {
    cam.position.copy(c).addScaledVector(y, d); cam.up.set(0, aci > 1.4 ? 0 : 1, aci > 1.4 ? -1 : 0); cam.lookAt(c); cam.updateMatrixWorld();
    let l = 1e9, r = -1e9, t = 1e9, b = -1e9; for (const p of pts) { const q = p.clone().project(cam), X = (q.x + 1) / 2 * w, Y = (1 - q.y) / 2 * h; l = Math.min(l, X); r = Math.max(r, X); t = Math.min(t, Y); b = Math.max(b, Y); } return { l, r, t, b };
  };
  let a = 6, b = 150; for (let i = 0; i < 26; i++) { const m = (a + b) / 2, k = olc(m); if (k.r - k.l > kutu.r - kutu.l || k.b - k.t > kutu.b - kutu.t) a = m; else b = m; }
  const k = olc(b);
  cam.setViewOffset(w, h, Math.round((k.l + k.r - kutu.l - kutu.r) / 2), Math.round((k.t + k.b - kutu.t - kutu.b) / 2), w, h);
  cam.updateMatrixWorld(); kirli = true;
}
const ekranda = p => { const q = p.clone().project(cam); return [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight]; };

/* ---------- Tezgâh ---------- */
let tz = null;
const dikey = () => innerWidth / innerHeight < .85;
function tezgah({ seq, ok, u, kaplar = [], sekil, grup }) {
  if (tz) { masaS.remove(tz.g); tz.g.traverse(o => { if (o.isMesh && !o.userData.ortak && !BICIM.includes(o.geometry)) o.geometry.dispose(); }); }
  const n = seq.length, d = dikey(), y = yol(n, d ? (n > 8 ? 1.15 : .8) : .3), g = new T.Group();
  const bw = 2 * y.W + 1.7, bd = y.D + 3;
  const tepsi = levha(bw + .7, bd + .7, 1.1, .5, M.ahsap); tepsi.rotation.x = -Math.PI / 2; tepsi.position.y = -.12; g.add(tepsi);
  const tahta = levha(bw, bd, .8, .4, M.kece); tahta.rotation.x = -Math.PI / 2; tahta.position.y = -.06; g.add(tahta);
  g.add(serit(y, .25, y.boy - .25, .66, .008, M.oluk));
  const gruplar = new T.Group(); for (let i = 0; i < TEKRAR; i++) gruplar.add(serit(y, y.yer(i * u) - .3, y.yer(i * u + u - 1) + .3, .075, .02, M.isik, 1.02)); gruplar.visible = !!grup; g.add(gruplar);
  const ipG = new T.Group(); g.add(ipG);
  const ip = new T.Mesh(undefined, M.ip); ip.castShadow = true; ipG.add(ip);
  const toka = new T.Mesh(new T.TorusGeometry(.17, .055, 12, 28), M.pirinc), uc = new T.Mesh(new T.SphereGeometry(.14, 20, 14), M.pirinc); toka.castShadow = uc.castShadow = true; ipG.add(toka, uc);
  const bos = seq.map((_, i) => { const m = new T.Mesh(new T.TorusGeometry(.4, .045, 10, 40), M.bos), { p } = y.kavis(y.yer(i)); m.rotation.x = -1; m.position.set(p.x, .5, p.z); m.visible = !ok[i]; g.add(m); return m; });
  tz = { g, y, ipG, ip, toka, uc, bos, gruplar, bw, bd, boncuk: [], kap: [], k: 0, sekil, isaret: null };
  const is = new T.Mesh(new T.TorusGeometry(.47, .07, 12, 48), M.isik); is.rotation.x = -1; is.visible = false; g.add(is); tz.isaret = is;
  seq.forEach((c, i) => { if (ok[i]) tak(i, c); });
  /* kaplar */
  const m = kaplar.length;
  if (m) {
    const c = d && m === 4 ? 2 : m, r = Math.min(d ? 2 : 1.75, (bw + .6) / (c * 2.35)), ara = Math.min(r * 2.9, (bw + .7) / c), z0 = bd / 2 + r + 1.0;
    kaplar.forEach((renk, i) => {
      const z = z0 + (i / c | 0) * (2 * r + 2.5), k = new T.Group(); k.position.set((i % c - (c - 1) / 2) * ara, -.62, z);
      const pr = [[.0, .06], [.62, .06], [.86, .2], [.98, .46], [1, .5], [.95, .5], [.82, .27], [.6, .14], [0, .13]].map(q => new T.Vector2(q[0] * r, q[1] * r));
      const kase = new T.Mesh(new T.LatheGeometry(pr, 56), M.kap); kase.castShadow = kase.receiveShadow = true; k.add(kase);
      const mat = boncukMat[renk].clone(), b = r * .5, yer = [];
      for (let j = 0; j < 7; j++) yer.push([Math.cos(j * .8976) * b * 1.17, .3 * r, Math.sin(j * .8976) * b * 1.17]);
      yer.push([0, .28 * r, 0]); for (let j = 0; j < 4; j++) yer.push([Math.cos(j * 1.57 + .5) * b * .66, .62 * r, Math.sin(j * 1.57 + .5) * b * .66]);
      const yig = new T.InstancedMesh(bicim(renk, sekil), mat, yer.length + 1), o = new T.Object3D(); yer.push([0, .92 * r, 0]);
      yer.forEach((q, j) => { o.position.set(...q); o.rotation.set(j * 1.7 + .6, j * 2.3, j * .9 + .5); o.scale.setScalar(b * .98); o.updateMatrix(); yig.setMatrixAt(j, o.matrix); });
      yig.castShadow = yig.receiveShadow = true; k.add(yig);
      const hale = new T.Mesh(new T.TorusGeometry(r * 1.07, .1, 12, 64), M.isik); hale.rotation.x = -Math.PI / 2; hale.position.y = .47 * r; hale.visible = false; k.add(hale);
      g.add(k); tz.kap.push({ c: renk, g: k, r, hale, mat, tepe: V(k.position.x, .92 * r - .5, z) });
    });
  }
  nabiz = [is, ...tz.kap.map(k => k.hale)];
  masaS.add(g); bicimle(0);
}
function tak(i, c) { const b = boncuk(c, tz.sekil); tz.ipG.add(b); tz.boncuk[i] = b; oturt(i); return b; }
function nokta(s, k) {
  const a = tz.y.kavis(s); if (!k) return a; const b = tz.y.halka(s);
  return { p: a.p.lerp(b.p, k), t: a.t.lerp(b.t, k).normalize() };
}
function oturt(i) { const b = tz.boncuk[i]; if (!b) return; const q = nokta(tz.y.yer(i), tz.k); b.position.copy(q.p); b.position.y = .5; b.scale.setScalar(1); yonel(b, q.t); }
function bicimle(k) {
  tz.k = k; const { y } = tz, pts = [], uclar = s => { const e = Math.min(s, y.boy - s) / KENAR; return e >= 1 ? .5 : .5 - (1 - k) * .42 * (1 - e) ** 1.5; };
  for (let i = 0; i <= 90; i++) { const s = y.boy * i / 90, q = nokta(s, k).p; q.y = uclar(s); pts.push(q); }
  tz.ip.geometry.dispose(); tz.ip.geometry = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 140, .06, 8);
  tz.toka.position.copy(pts[0]); tz.toka.position.y += .06; tz.toka.rotation.x = Math.PI / 2; tz.uc.position.copy(pts[90]); tz.uc.position.y += .06;
  tz.boncuk.forEach((_, i) => oturt(i)); kirli = true;
}
const halkaBoy = () => Math.min(1.35, (tz.bd + .3) / (2 * tz.y.R + 1));
function tezgahKamera(kutu, aci = 1.0) {
  const x = (tz.bw + .7) / 2, z0 = -(tz.bd + .7) / 2; let x1 = x, z1 = -z0;
  if (tz.kap.length) { const k = tz.kap[0], e = tz.kap.at(-1); z1 = e.g.position.z + k.r * 1.15; x1 = Math.max(x, Math.abs(k.g.position.x) + k.r * 1.15); }
  const pts = [V(-x, 0, z0), V(x, 0, z0), V(-x1, -.5, z1), V(x1, -.5, z1), V(0, .9, z0 + .5)];
  if (S.ekran === 'bitti') { const h = (tz.y.R + .6) * halkaBoy(); for (const i of [-1, 1]) pts.push(V(0, 1.8 + i * h * Math.sin(.57), .3 - i * h * Math.cos(.57))); }
  sigdir(pts, kutu, aci);
}

/* ---------- Durum ---------- */
const S = { ekran: 'ana', set: null, R: null, b: null, vit: false, geri: 'ana' };
let mesgul = false, okuma = 0, ipucuT = 0, sonRenk = '';
const kar = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rast = a => a[Math.random() * a.length | 0];

function yeniTur(step = A.step, diff = A.diff) {
  const havuz = kar(A.colors);
  if (step === 4) {
    const u = diff + 1, n = u * TEKRAR;
    return { step, diff, u, seq: Array(n).fill(null), ok: Array(n).fill(false), eksik: [...Array(n).keys()], at: 0, kap: havuz.slice(0, diff === 1 ? 3 : 4), shape: A.shape, un: 0, ip: 0, te: 0, hata: 0, yardim: false };
  }
  const harf = rast(DIZI[step - 1][diff - 1]), u = harf.length;
  let birim, dene = 0; do { const h = kar(A.colors); birim = [...harf].map(c => h['ABC'.indexOf(c)]); } while (birim.join() === sonRenk && ++dene < 6);
  sonRenk = birim.join();
  const seq = Array.from({ length: u * TEKRAR }, (_, i) => birim[i % u]), n = seq.length;
  let eksik;
  if (step < 3) eksik = diff === 1 ? [n - 1] : Array.from({ length: u }, (_, i) => n - u + i);
  else if (diff === 1) eksik = [u + (Math.random() * u | 0)];
  else if (diff === 2) eksik = [u + (Math.random() * u | 0) - (Math.random() < .5 ? 1 : 0), 2 * u + (Math.random() * (u - 1) | 0)];
  else { const b = u - (Math.random() < .5 ? 1 : 0); eksik = [b, b + 1, b + 2]; }
  const icinde = [...new Set(birim)], disi = havuz.filter(c => !icinde.includes(c)); let kap;
  if (diff === 1) { const d = seq[eksik[0]]; kap = [d, rast(icinde.filter(c => c !== d))]; }
  else kap = diff === 3 && disi.length ? [...icinde, disi[0]] : icinde;
  return { step, diff, u, seq, ok: seq.map((_, i) => !eksik.includes(i)), eksik, at: 0, kap: kar(kap), shape: A.shape, un: 0, ip: 0, te: 0, hata: 0, yardim: false };
}

/* ---------- Ekranlar ---------- */
function ekran(ad) {
  clearTimeout(ipucuT); okuma++; sil(); mesgul = false; S.ekran = ad; S.b = null;
  $('ana').hidden = $('baslik').hidden = ad !== 'ana'; $('bar').hidden = ad === 'ana'; $('alt').hidden = ad === 'ana' || ad === 'oyun';
  for (const id of ['bYardim', 'bMola']) $(id).hidden = ad !== 'oyun'; $('bGeri').hidden = true; $('mola').hidden = true;
  $('kaplar').innerHTML = $('halkalar').innerHTML = ''; $('cizelge').style.visibility = S.set && ad !== 'ana' ? '' : 'hidden';
}
const kutu = () => {
  const p = 16, ust = S.ekran === 'ana' ? $('baslik').getBoundingClientRect().bottom + 14 : $('bar').getBoundingClientRect().bottom + 14;
  if (S.ekran === 'ana') { const r = $('ana').getBoundingClientRect(); return r.left > 40 ? { l: p, r: r.left - p, t: ust, b: innerHeight - 24 } : { l: p, r: innerWidth - p, t: ust, b: r.top - 12 }; }
  return { l: p, r: innerWidth - p, t: ust, b: S.ekran === 'oyun' ? innerHeight - 46 : $('alt').getBoundingClientRect().top - 14 };
};
const cizelge = bitti => { if (!S.set) return; const { i, n } = S.set; $('cizelge').innerHTML = Array.from({ length: n }, (_, j) => `<i class="${j < i + (bitti ? 1 : 0) ? 'ok' : j === i ? 'on' : ''}"></i>`).join(''); $('cizelge').setAttribute('aria-label', `${n} bilekliğin ${i + 1}. sırası`); };
const yonerge = (m, ses) => { $('yonerge').textContent = m; if (ses) soyle(m); };

function ana() {
  S.set = null; ekran('ana'); aktif = masaS;
  $('basamak').innerHTML = BASAMAK.map((b, i) => `<button data-s="${i + 1}" aria-pressed="${A.step === i + 1}"><span class="dots" aria-hidden="true">${[...b.ornek].map(h => h === '?' ? '<i class="q"></i>' : `<i style="--c:${RENK[A.colors['ABC'.indexOf(h)]].hex}"></i>`).join('')}</span>${b.ad}</button>`).join('');
  $('zorluk').innerHTML = ZORLUK.map((z, i) => `<button data-z="${i + 1}" aria-pressed="${A.diff === i + 1}">${z}</button>`).join('');
  $('acik').textContent = ACIKLAMA[A.step - 1][A.diff - 1];
  const t = yeniTur(); if (A.step === 4) t.seq = t.seq.map((_, i) => t.kap[i % t.u % t.kap.length]), t.ok = t.seq.map((_, i) => i < t.u);
  tezgah({ ...t, kaplar: [], sekil: A.shape }); tezgahKamera(kutu());
}
$('basamak').onclick = e => { const b = e.target.closest('button'); if (b) { A.step = +b.dataset.s; ayarYaz(); ana(); $('basamak').children[A.step - 1].focus({ preventScroll: true }); } };
$('zorluk').onclick = e => { const b = e.target.closest('button'); if (b) { A.diff = +b.dataset.z; ayarYaz(); ana(); $('zorluk').children[A.diff - 1].focus({ preventScroll: true }); } };

function basla() { sesAc(); S.set = { i: 0, n: A.count }; tur(); }
function tur(R) {
  S.R = R || yeniTur(); ekran('oyun'); aktif = masaS; cizelge();
  R = S.R; tezgah({ seq: R.seq, ok: R.ok, u: R.u, kaplar: R.kap, sekil: R.shape, grup: R.diff === 1 || R.step === 4 });
  soru(); yerles(); kapDugme();
  const oku1 = R.ok.some(Boolean) && R.diff < 3; mesgul = false;
  (async () => { await bekle(500); if (oku1) await dizOku(); ipucuKur(); })();
}
function soru() {
  const { step, at, u, diff } = S.R; const kur = step === 4 && at < u;
  yonerge(kur ? `Örüntünü seç: ${u} boncuk` : step === 4 ? 'Şimdi aynısını tekrarla' : step === 3 ? 'Eksik boncuk hangisi?' : 'Sırada hangi boncuk var?', at === 0 || (step === 4 && at === u));
  $('bGeri').hidden = !(kur && at > 0); isaretle();
}
function isaretle() { const i = S.R.eksik[S.R.at], o = tz.isaret; if (i === undefined) { o.visible = false; } else { const { p } = tz.y.kavis(tz.y.yer(i)); o.position.set(p.x, .5, p.z); o.visible = true; } kirli = true; }
function yerles() {
  if (S.ekran === 'vitrin') { sigdir(vt.pts, kutu(), .1); halkaDugme(); return; }
  tezgahKamera(kutu(), S.ekran === 'gercek' ? 1.5 : 1.0);
}
function kapDugme() {
  $('kaplar').innerHTML = tz.kap.map((k, i) => `<button data-i="${i}" aria-label="${RENK[k.c].ad} boncuk"></button><span data-i="${i}">${RENK[k.c].ad}</span>`).join('');
  tz.kap.forEach((k, i) => {
    const m = k.g.position.clone(); m.y = 0; const [x, y] = ekranda(m), R = Math.max(28, Math.abs(ekranda(V(m.x + k.r * 1.2, 0, m.z))[0] - x));
    const [b, s] = $('kaplar').querySelectorAll(`[data-i="${i}"]`); Object.assign(b.style, { left: x - R + 'px', top: y - R + 'px', width: 2 * R + 'px', height: 2 * R + 'px' });
    const alt = ekranda(V(m.x, -.5, m.z + k.r * 1.15))[1]; Object.assign(s.style, { left: x + 'px', top: alt + 4 + 'px' });
  });
}

/* Örüntüyü baştan sona "oku": boncuklar sırayla kalkar, her rengin kendi sesi var */
async function dizOku() {
  const no = ++okuma, R = S.R, son = R.step === 3 ? R.seq.length : R.ok.lastIndexOf(true) + 1;
  for (let i = 0; i < son; i++) {
    if (no !== okuma) return;
    if (R.ok[i]) { zipla(i); ton(R.seq[i]); }
    await bekle(R.seq.length > 9 ? 330 : 400);
  }
  await bekle(150);
}
function zipla(i) { const b = tz.boncuk[i]; if (b) anim(330, t => { b.position.y = .5 + Math.sin(Math.PI * t) * (A.calm ? .16 : .5); b.scale.setScalar(1 + Math.sin(Math.PI * t) * .1); }, duz); }

/* İpucu: Basit'te hemen, başardıkça 2 ve 4 sn sonra; Kolay'da 8 sn; Karmaşık'ta kendiliğinden gelmez */
function ipucuKur() {
  clearTimeout(ipucuT); const R = S.R; if (S.ekran !== 'oyun' || !$('mola').hidden || (R.step === 4 && R.at < R.u) || R.at >= R.eksik.length) return;
  const sn = R.diff === 1 ? [0, 2, 4][A.fade[R.step - 1]] : R.diff === 2 ? 8 : -1;
  if (sn >= 0) ipucuT = setTimeout(parlat, sn * 1000);
}
function parlat(sonuk) {
  const R = S.R, d = R.seq[R.eksik[R.at]]; if (S.ekran !== 'oyun' || !d) return; R.yardim = true;
  tz.kap.forEach((k, i) => { k.hale.visible = k.c === d; if (sonuk === true && k.c !== d) { k.mat.transparent = true; k.mat.opacity = .22; k.mat.needsUpdate = true; $('kaplar').querySelectorAll(`[data-i="${i}"]`)[1].classList.add('off'); } }); kirli = true;
}
function sondur() { clearTimeout(ipucuT); tz.kap.forEach(k => { k.hale.visible = false; k.mat.opacity = 1; k.mat.transparent = false; k.mat.needsUpdate = true; }); $('kaplar').querySelectorAll('.off').forEach(e => e.classList.remove('off')); kirli = true; }

async function sec(renk, nerden) {
  if (mesgul || S.ekran !== 'oyun') return; const R = S.R, i = R.eksik[R.at]; if (i === undefined) return;
  sesAc(); okuma++; mesgul = true; clearTimeout(ipucuT);
  const k = tz.kap.find(k => k.c === renk), bas = nerden || k.tepe.clone(), kur = R.step === 4 && R.at < R.u;
  if (kur && i === R.u - 1 && R.seq.slice(0, i).every(c => c === renk)) { yonerge('Bir de başka renk seç', true); mesgul = false; return; }
  if (kur) for (let j = i; j < R.seq.length; j += R.u) R.seq[j] = renk;
  const dogru = R.seq[i] === renk, b = boncuk(renk, R.shape); tz.ipG.add(b);
  const { p, t } = tz.y.kavis(tz.y.yer(i)); p.y = .5; const q0 = b.quaternion.clone(); yonel(b, t); const q1 = b.quaternion.clone(), r0 = k.r * .5 * .98;
  const uc = (x, h) => { b.position.lerpVectors(bas, p, x); b.position.y += Math.sin(Math.PI * Math.min(1, x)) * h; b.quaternion.slerpQuaternions(q0, q1, x); b.scale.setScalar(r0 + (1 - r0) * x); };
  if (dogru) {
    await anim(A.calm ? 320 : 620, x => uc(x, A.calm ? .6 : 1.9));
    tz.boncuk[i] = b; oturt(i); tz.bos[i].visible = false; R.ok[i] = true; ton(renk, .2); soyle(RENK[renk].ad); sondur();
    if (!kur) {
      R[R.hata ? 'te' : R.yardim ? 'ip' : 'un']++;
      if (R.diff === 1 && !R.hata) A.fade[R.step - 1] = Math.min(2, A.fade[R.step - 1] + 1); ayarYaz();
    }
    R.at++; R.hata = 0; R.yardim = false; mesgul = false;
    if (R.at >= R.eksik.length) return bitir();
    soru(); if (R.step === 4 && R.at === R.u) await dizOku(); ipucuKur();
  } else {
    /* Yanlış: boncuk yarı yoldan sakince kabına döner. Ses, çarpı, kırmızı yok. */
    await anim(420, x => uc(x * .55, 1.1)); await anim(480, x => uc(.55 * (1 - x), 1.1)); tz.ipG.remove(b);
    R.hata++; if (R.diff === 1) { A.fade[R.step - 1] = Math.max(0, A.fade[R.step - 1] - 1); ayarYaz(); }
    mesgul = false; yonerge('Diziye bir daha bakalım', true); await yardimEt(R.hata > 1);
  }
}
async function yardimEt(tam) {
  const R = S.R; if (R.step === 4 && R.at < R.u) return soru();
  R.yardim = true; clearTimeout(ipucuT); tz.gruplar.visible = true; const no = okuma + 1; await dizOku(); if (no !== okuma || S.ekran !== 'oyun') return;
  if (!$('mola').hidden) return;
  yonerge(R.step === 3 ? 'Eksik boncuk hangisi?' : R.step === 4 ? 'Şimdi aynısını tekrarla' : 'Sırada hangi boncuk var?'); parlat(tam);
}
$('bYardim').onclick = () => { if (mesgul) return; sesAc(); yardimEt(S.R.yardim); };
$('bGeri').onclick = () => { const R = S.R; if (mesgul || R.at === 0) return; R.at--; const i = R.eksik[R.at]; R.ok[i] = false; tz.ipG.remove(tz.boncuk[i]); delete tz.boncuk[i]; tz.bos[i].visible = true; soru(); };

/* Dokun ya da sürükle; klavye ve anahtar da çalışır */
let sur = null, tiklama = 0; const isin = new T.Raycaster(), duzlem = new T.Plane(V(0, 1, 0), -1.1);
const yere = e => { isin.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); return isin.ray.intersectPlane(duzlem, V()); };
$('kaplar').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b || mesgul) return; b.setPointerCapture(e.pointerId); sur = { k: tz.kap[+b.dataset.i], x: e.clientX, y: e.clientY, m: null, id: e.pointerId }; });
$('kaplar').addEventListener('pointermove', e => {
  if (!sur || e.pointerId !== sur.id || mesgul) return; if (!sur.m && Math.hypot(e.clientX - sur.x, e.clientY - sur.y) < 14) return;
  if (!sur.m) { okuma++; sur.m = boncuk(sur.k.c, S.R.shape); sur.m.rotation.set(1, .4, .8); tz.g.add(sur.m); }
  const p = yere(e); if (p) sur.m.position.copy(p); kirli = true;
});
const birak = e => {
  if (!sur || e.pointerId !== sur.id) return; const s = sur; sur = null; if (!s.m) return; tiklama = performance.now(); tz.g.remove(s.m); kirli = true;
  if (e.type === 'pointerup' && s.m.position.z < tz.bd / 2 + .4) sec(s.k.c, s.m.position.clone());
};
$('kaplar').addEventListener('pointerup', birak); $('kaplar').addEventListener('pointercancel', birak);
$('kaplar').addEventListener('click', e => { const b = e.target.closest('button'); if (b && performance.now() - tiklama > 250) sec(tz.kap[+b.dataset.i].c); });

async function bitir() {
  const R = S.R, b = { id: 'b' + Date.now().toString(36) + (Math.random() * 1296 | 0).toString(36), t: Date.now(), step: R.step, diff: R.diff, seq: [...R.seq], shape: R.shape, un: R.un, ip: R.ip, te: R.te, real: false };
  B.push(b); bilezikYaz(b); await bekle(350);
  ekran('bitti'); S.b = b.id; S.R = null; bittiGoster(true);
}
async function bittiGoster(canli) {
  cizelge(true); yonerge('Bilekliğin hazır', canli);
  $('alt').innerHTML = '<div class="btns"><button class="main" data-git="as">Vitrine as</button><button class="sub" data-git="gercek">Gerçek boncukla diz</button></div>';
  const b = B.find(x => x.id === S.b), kap = tz.kap, g = tz.ipG; tz.isaret.visible = false; tz.gruplar.visible = false; tz.bos.forEach(o => o.visible = false);
  kap.forEach(k => k.g.visible = false); tz.kap = []; yerles(); if (!b) return;
  const son = k => { bicimle(k); g.rotation.x = .57 * k; g.position.set(0, 1.3 * k, .3 * k); g.scale.setScalar(1 + k * (halkaBoy() - 1)); };
  if (!canli || A.calm) { son(1); return; }
  await anim(1500, son); b.seq.forEach((c, i) => setTimeout(() => S.ekran === 'bitti' && ton(c, .1), i * 130));
  const q = g.quaternion.clone(), d = new T.Quaternion(); await anim(5200, t => g.quaternion.copy(q).multiply(d.setFromAxisAngle(YUK, -Math.PI * 2 * t)));
}

/* Gerçek boncuk ekranı: tepeden, dümdüz model */
function gercek(id, geri) {
  const b = B.find(x => x.id === id); if (!b) return ana(); ekran('gercek'); S.b = id; S.geri = geri; aktif = masaS; cizelge(geri === 'as');
  yonerge('Şimdi aynısını elinle diz', true);
  const say = {}; b.seq.forEach(c => say[c] = (say[c] || 0) + 1);
  $('alt').innerHTML = `<div id="malzeme">${Object.entries(say).map(([c, n]) => `<span><i style="--c:${RENK[c].hex}"></i>${n} ${RENK[c].ad}</span>`).join('')}</div><div class="btns"><button class="main" data-git="dizdim">Dizdim</button><button class="sub" data-git="${geri}">Şimdi değil</button></div>`;
  tezgah({ seq: b.seq, ok: b.seq.map(() => true), u: b.seq.length / TEKRAR, sekil: b.shape, grup: true }); yerles();
}

/* ---------- Vitrin ---------- */
let vt = null, sayfa = 0;
const TIK = (() => { const s = new T.Shape(); [[-.36, .02], [-.24, .14], [-.1, 0], [.24, .34], [.36, .22], [-.1, -.24]].forEach((q, i) => i ? s.lineTo(...q) : s.moveTo(...q)); return new T.ExtrudeGeometry(s, { depth: .06, bevelSize: .025, bevelThickness: .03, bevelSegments: 3 }); })();
function halkaKur(b) {
  const g = new T.Group(), y = yol(b.seq.length, .3), n = b.seq.length; g.rotation.x = Math.PI / 2;
  const ip = new T.Mesh(new T.TorusGeometry(y.R, .06, 8, 90), M.ip); ip.rotation.x = Math.PI / 2; ip.castShadow = true; g.add(ip);
  b.seq.forEach((c, i) => { const m = boncuk(c, b.shape), q = y.halka(y.yer(i)); m.position.copy(q.p); yonel(m, q.t); g.add(m); });
  const d = new T.Group(); d.add(g); d.scale.setScalar(1.22 / (y.R + .5)); d.userData.R = 1.22; g.position.y = -y.R + .02; return d;
}
function vitrin(yeni) {
  ekran('vitrin'); S.vit = !!yeni; aktif = vitS; cizelge(true);
  const bitti = S.set && S.set.i + 1 >= S.set.n;
  yonerge(!B.length ? 'Vitrin boş' : bitti ? `${S.set.n} bileklik bitti. Eline sağlık!` : 'Vitrinin', yeni || bitti);
  if (vt) vitS.remove(vt.g);
  const alt = document.createElement('div'); alt.className = 'btns';
  const dg = (git, ad, cls = 'sub') => `<button class="${cls}" data-git="${git}">${ad}</button>`;
  $('alt').innerHTML = B.length ? '<div class="btns"></div>' : '<p>İlk bileklik bitince buraya asılacak.</p><div class="btns"></div>';
  const oran = innerWidth / Math.max(200, innerHeight - 210), [c, r] = oran > 1.25 ? [4, 2] : oran > .8 ? [3, 2] : [2, 3], bas = c * r, sf = Math.max(1, Math.ceil(B.length / bas));
  if (yeni) sayfa = sf - 1; sayfa = Math.min(Math.max(0, sayfa), sf - 1);
  $('alt').querySelector('.btns').innerHTML = (sayfa ? dg('once', 'Önceki') : '') + (S.set && !bitti ? dg('sonraki', 'Sonraki bileklik', 'main') : S.set ? dg('ana', 'Bitir', 'main') + dg('tekrar', 'Bir tur daha') : dg('ana', 'Ana ekran', 'main')) + (sayfa < sf - 1 ? dg('sonra', 'Sonrakiler') : '');
  const H = 3.25, g = new T.Group(), cer = levha(c * H + 1.3, r * H + 1.3, .5, .5, M.ahsap), pano = levha(c * H + .5, r * H + .5, .25, .3, M.kece); cer.position.z = -.3; pano.position.z = -.12; g.add(cer, pano);
  vt = { g, halka: [], pts: [-1, 1].flatMap(a => [-1, 1].map(b => V(a * (c * H + 1.4) / 2, b * (r * H + 1.4) / 2, 0))) };
  for (let i = 0; i < bas; i++) {
    const x = (i % c - (c - 1) / 2) * H, y = ((r - 1) / 2 - (i / c | 0)) * H + 1.1;
    const cv = new T.Mesh(new T.CylinderGeometry(.07, .07, .62, 18), M.pirinc); cv.rotation.x = Math.PI / 2; cv.position.set(x, y, .2); cv.castShadow = true;
    const ba = new T.Mesh(new T.SphereGeometry(.13, 20, 14), M.pirinc); ba.position.set(x, y, .54); ba.castShadow = true; g.add(cv, ba);
    const b = B[sayfa * bas + i]; if (!b) continue;
    const h = halkaKur(b); h.position.set(x, y - .07, .3); g.add(h); vt.halka.push({ b, h });
    if (b.real) { const e = new T.Mesh(TIK, M.pirinc); e.position.set(x, y - 1.35, .12); e.castShadow = true; g.add(e); } /* gerçeği de dizildi */
  }
  vitS.add(g); yerles();
  const s = yeni && vt.halka.at(-1);
  if (s) { const { x, y } = s.h.position, o = s.h.scale.x; ton(s.b.seq[0], .12); if (!A.calm) anim(1100, t => { s.h.position.set(x, y + (1 - t) * .5, .3 + (1 - t) * 3); s.h.scale.setScalar(o * (1 + (1 - t) * .3)); s.h.rotation.z = Math.sin(t * Math.PI * 2) * .08 * (1 - t); }); }
}
function halkaDugme() {
  $('halkalar').innerHTML = vt.halka.map((q, i) => `<button data-i="${i}" aria-label="Bileklik: ${q.b.seq.map(c => RENK[c].ad).join(', ')}${q.b.real ? '. Gerçeği de dizildi' : ''}"></button>`).join('');
  vt.halka.forEach((q, i) => { const m = q.h.position.clone(); m.y -= 1.05; const [x, y] = ekranda(m), r = Math.abs(ekranda(m.clone().setX(m.x + 1.3))[0] - x); Object.assign($('halkalar').children[i].style, { left: x - r + 'px', top: y - r + 'px', width: 2 * r + 'px', height: 2 * r + 'px' }); });
}
$('halkalar').onclick = e => { const b = e.target.closest('button'); if (b) { sesAc(); gercek(vt.halka[+b.dataset.i].b.id, 'vitrin'); } };
$('alt').onclick = e => {
  const g = e.target.closest('[data-git]')?.dataset.git; if (!g) return; sesAc(); const id = S.b;
  if (g === 'as') vitrin(true);
  else if (g === 'gercek') gercek(id, 'as');
  else if (g === 'vitrin') vitrin();
  else if (g === 'dizdim') { const b = B.find(x => x.id === id), y = S.geri === 'as'; b.real = true; bilezikYaz(b); vitrin(y); }
  else if (g === 'sonraki') { S.set.i++; tur(); }
  else if (g === 'tekrar') basla();
  else if (g === 'once' || g === 'sonra') { sayfa += g === 'sonra' ? 1 : -1; vitrin(); }
  else ana();
};

/* ---------- Mola ---------- */
$('bMola').onclick = () => { clearTimeout(ipucuT); okuma++; synth?.cancel(); $('mola').hidden = false; $('bDevam').focus(); };
$('bDevam').onclick = () => { $('mola').hidden = true; ipucuKur(); };
$('bCik').onclick = ana;
$('basla').onclick = basla; $('bVitrin').onclick = () => { sesAc(); S.set = null; vitrin(); };

/* ---------- Ayarlar ve kayıt ---------- */
document.querySelectorAll('[data-kapat]').forEach(b => b.onclick = () => b.closest('dialog').close());
$('ayar').addEventListener('close', ana);
function adetCiz() { $('adet').innerHTML = [1, 3, 5].map(n => `<button data-n="${n}" aria-pressed="${A.count === n}">${n}</button>`).join(''); }
$('adet').onclick = e => { const b = e.target.closest('button'); if (b) { A.count = +b.dataset.n; ayarYaz(); adetCiz(); } };
$('bAyar').onclick = () => {
  $('renkler').innerHTML = Object.entries(RENK).map(([k, r]) => `<label><input type="checkbox" id="r-${k}" value="${k}" ${A.colors.includes(k) ? 'checked' : ''}><span><i style="--c:${r.hex}"></i>${r.ad}</span></label>`).join('');
  adetCiz(); $('sekil').checked = A.shape; $('ton').checked = A.tone; $('konus').checked = A.voice; $('sakin').checked = A.calm; $('bSil').textContent = 'Vitrini boşalt'; sesBul(); $('ayar').showModal();
};
$('renkler').onchange = e => { const c = [...$('renkler').querySelectorAll(':checked')].map(i => i.value); if (c.length < 3) { e.target.checked = true; return; } A.colors = c; ayarYaz(); };
for (const [id, k] of [['sekil', 'shape'], ['ton', 'tone'], ['konus', 'voice'], ['sakin', 'calm']]) $(id).onchange = e => { A[k] = e.target.checked; ayarYaz(); };
$('bSil').onclick = e => {
  if (e.target.textContent !== 'Evet, hepsini sil') { e.target.textContent = 'Evet, hepsini sil'; return; }
  const eski = B; B = []; temiz = Date.now(); A.fade = [0, 0, 0, 0]; ayarYaz(); yaz('boncuk.liste', B); yaz('boncuk.temiz', temiz);
  if (kol) { kol.doc('temiz').set({ id: 'temiz', t: temiz }).catch(() => {}); eski.forEach(b => kol.doc(b.id).delete().catch(() => {})); }
  e.target.textContent = 'Boşaltıldı';
};
function ozet() {
  const s = []; for (let a = 1; a <= 4; a++) for (let z = 1; z <= 3; z++) { const l = B.filter(b => b.step === a && b.diff === z); if (!l.length) continue; const t = k => l.reduce((x, b) => x + b[k], 0), n = t('un') + t('ip') + t('te') || 1; s.push({ a, z, n: l.length, un: Math.round(t('un') / n * 100), ip: Math.round(t('ip') / n * 100), te: Math.round(t('te') / n * 100), real: l.filter(b => b.real).length }); } return s;
}
$('bKayit').onclick = () => {
  const o = ozet(); $('kopya').hidden = true; $('bKopya').textContent = 'Kaydı kopyala'; $('bKopya').hidden = !o.length;
  $('tablo').innerHTML = o.length ? `<table><thead><tr><th>Basamak</th><th>Bileklik</th><th>Yardımsız</th><th>İpuçlu</th><th>Tekrar</th></tr></thead><tbody>${o.map(r => `<tr><td>${BASAMAK[r.a - 1].ad}, ${ZORLUK[r.z - 1].toLocaleLowerCase('tr')}</td><td>${r.n}</td><td>%${r.un}</td><td>%${r.ip}</td><td>%${r.te}</td></tr>`).join('')}</tbody></table>` : '<p>Henüz kayıt yok. İlk bileklik bitince burada görünür.</p>';
  const son = B.slice(-3), ayni = son.length === 3 && son.every(b => b.step === son[0].step && b.diff === son[0].diff && !b.ip && !b.te && b.un), { step, diff } = son[0] || {};
  $('oneri').textContent = ayni ? (diff < 3 ? `Son üç bileklik yardımsız bitti. Sıradaki deneme: ${BASAMAK[step - 1].ad}, ${ZORLUK[diff].toLocaleLowerCase('tr')}.` : step < 4 ? `Son üç bileklik yardımsız bitti. Sıradaki deneme: ${BASAMAK[step].ad}, basit.` : 'Son üç bileklik yardımsız bitti. Bütün basamaklar tamam.') : '';
  $('kayit').showModal();
};
$('bKopya').onclick = async () => {
  const m = ['Boncuk Atölyesi kaydı, ' + new Date().toLocaleDateString('tr-TR'), ...ozet().map(r => `${BASAMAK[r.a - 1].ad}, ${ZORLUK[r.z - 1].toLocaleLowerCase('tr')}: ${r.n} bileklik, yardımsız %${r.un}, ipuçlu %${r.ip}, tekrar %${r.te}, gerçeği dizilen ${r.real}`)].join('\n');
  try { await navigator.clipboard.writeText(m); $('bKopya').textContent = 'Kopyalandı'; } catch { $('kopya').value = m; $('kopya').hidden = false; $('kopya').select(); $('bKopya').textContent = 'Aşağıdaki yazıyı kopyala'; }
};

/* ---------- Açılış ---------- */
let bt = 0, eskiDik = dikey();
function boyut() {
  R3.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R3.setSize(innerWidth, innerHeight, false); const d = dikey(), degisti = d !== eskiDik; eskiDik = d;
  if (S.ekran === 'ana') return ana(); if (S.ekran === 'vitrin') return vitrin(); if (S.ekran === 'gercek') return gercek(S.b, S.geri);
  if (S.ekran === 'oyun') { if (degisti && !mesgul) tur(S.R); else { yerles(); kapDugme(); } return; }
  yerles();
}
addEventListener('resize', () => { clearTimeout(bt); bt = setTimeout(boyut, 120); });
function kur(d) {
  $('yukle').hidden = true; R3.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R3.setSize(innerWidth, innerHeight, false);
  if (d?.ekran && d.ekran !== 'ana') {
    S.set = d.set; S.geri = d.geri;
    if (d.ekran === 'oyun' && d.R) tur(d.R); else if (d.ekran === 'gercek') gercek(d.b, d.geri); else if (d.ekran === 'bitti' || d.ekran === 'vitrin') vitrin(); else ana();
  } else ana();
  requestAnimationFrame(don); esitle().catch(() => {});
}
window.claude?.hot?.snapshot?.(() => ({ ekran: S.ekran, set: S.set, R: S.R, b: S.b, geri: S.geri }));
const baslat = d => (document.fonts?.ready || Promise.resolve()).then(() => kur(d));
window.claude?.hot?.ready ? window.claude.hot.ready(baslat) : baslat(window.claude?.hot?.data ?? {});
window.__boncuk = { S, A, liste: () => B, yeniTur }; // deneme betikleri için
})();
