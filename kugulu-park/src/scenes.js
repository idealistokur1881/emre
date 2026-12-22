import { W, H, falling, floating, motes, leaf } from './engine.js';
import { SEASON, layers, dab, pal4, hut, SHORE } from './park.js';
import { swan, cygnet, plume, NECK, neckMix, palette, DAY, feather, tuft } from './swan.js';
import { TAU, PI, clamp, lerp, smooth, smoother, easeOut, easeIn, backOut, deg, rng, noise1, fbm1, mix, mul, rgb, hex, hash, keys, canvas, spline, ribbon, inv } from './util.js';

/* ───────── insanlar (karşı kıyı) ───────── */
export function people(c, S, key, t) {
  const m = (k, a = .3) => rgb(mul(k, mix(S.L.key, S.L.amb, a))), O = {
    ilkbahar: { coat: '#4d6a86', cap: '#5b4a3f', girl: '#f2b631', hair: '#4a2e22' }, yaz: { coat: '#dfe6e6', cap: '#d9c08e', girl: '#ef6a5a', hair: '#4a2e22' }, aksam: { coat: '#c9b8b4', cap: '#b09a78', girl: '#e0605a', hair: '#3a2622' },
    sonbahar: { coat: '#6d5341', cap: '#4b3a30', girl: '#d94a33', hair: '#4a2e22' }, kis: { coat: '#3c4658', cap: '#2f3644', girl: '#cf2f3a', hair: '#4a2e22' }, safak: { coat: '#4d6a86', cap: '#5b4a3f', girl: '#f2b631', hair: '#4a2e22' }
  }[key]; c.lineCap = 'round'; c.lineJoin = 'round';
  // dede: bankta oturur
  c.save(); c.translate(306, 890); const br = Math.sin(t * 1.4) * .6;
  c.strokeStyle = m('#39404d'); c.lineWidth = 9; c.beginPath(); c.moveTo(-4, -28); c.lineTo(17, -27); c.lineTo(19, -4); c.moveTo(-1, -28); c.lineTo(24, -26); c.lineTo(28, -4); c.stroke(); c.strokeStyle = m('#2a2320'); c.lineWidth = 6; c.beginPath(); c.moveTo(19, -2); c.lineTo(27, -2); c.moveTo(28, -2); c.lineTo(36, -2); c.stroke();
  c.fillStyle = m(O.coat); c.beginPath(); c.moveTo(-15, -25); c.bezierCurveTo(-19, -50 - br, -13, -66 - br, -1, -67 - br); c.bezierCurveTo(12, -66 - br, 14, -48, 12, -25); c.fill();
  c.strokeStyle = m(mix(O.coat, '#1c1c24', .16)); c.lineWidth = 7.5; c.beginPath(); c.moveTo(2, -58 - br); c.quadraticCurveTo(14, -46, 25, -42); c.stroke();
  c.strokeStyle = m('#6d4a2e'); c.lineWidth = 2.6; c.beginPath(); c.moveTo(27, -45); c.lineTo(33, -1); c.stroke(); c.fillStyle = m('#e0ac86'); c.beginPath(); c.arc(26, -43, 3.4, 0, TAU); c.fill();
  c.save(); c.translate(1, -76 - br); c.rotate(noise1(t * .35, 4) * .12); c.beginPath(); c.arc(0, 0, 9.4, 0, TAU); c.fill(); c.fillStyle = m('#f1f1ef'); c.beginPath(); c.arc(-3, 2, 7, .5, 2.7); c.fill(); c.beginPath(); c.ellipse(7, 4, 4.6, 2, .2, 0, TAU); c.fill(); c.fillStyle = m(O.cap); c.beginPath(); c.ellipse(-1, -5, 10.8, 6, -.06, PI, TAU); c.fill(); c.beginPath(); c.ellipse(7, -4.6, 7, 2.1, .1, 0, TAU); c.fill(); if (S.snow) { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-1, -10, 8, 2, 0, 0, TAU); c.fill(); } c.restore();
  if (S.snow) { c.fillStyle = m('#a8453c'); c.beginPath(); c.roundRect(-8, -69 - br, 17, 7, 3); c.fill(); }
  c.restore();
  // kız çocuğu
  const hop = key === 'yaz' || key === 'ilkbahar' ? Math.abs(Math.sin(t * 3.1)) * 3.4 : 0; c.save(); c.translate(402, 893 - hop);
  c.strokeStyle = m(S.snow || key === 'sonbahar' ? '#3a3f55' : '#e0ac86'); c.lineWidth = 4.6; c.beginPath(); c.moveTo(-4, -20); c.lineTo(-4.5, -3); c.moveTo(4, -20); c.lineTo(5, -3); c.stroke(); c.strokeStyle = m(key === 'sonbahar' ? '#f1c232' : '#7a2f35'); c.lineWidth = 5; c.beginPath(); c.moveTo(-5, -2); c.lineTo(-1, -2); c.moveTo(5, -2); c.lineTo(9, -2); c.stroke();
  c.fillStyle = m(O.girl); c.beginPath(); c.moveTo(-13, -17); c.quadraticCurveTo(-7, -42, 0, -43); c.quadraticCurveTo(7, -42, 13, -17); c.quadraticCurveTo(0, -13, -13, -17); c.fill();
  const up = key === 'ilkbahar' || key === 'safak' ? -26 : key === 'yaz' ? -8 : -20 + Math.sin(t * 5) * 7; c.strokeStyle = m(mix(O.girl, '#401818', .15)); c.lineWidth = 4.6; c.beginPath(); c.moveTo(4, -37); c.lineTo(15, -37 + up * .55); c.moveTo(-5, -37); c.lineTo(-13, -26); c.stroke(); c.fillStyle = m('#e8b892'); c.beginPath(); c.arc(16, -38 + up * .58, 2.6, 0, TAU); c.fill();
  c.save(); c.translate(0, -51); c.rotate(noise1(t * .6, 8) * .16); c.fillStyle = m(O.hair); c.beginPath(); c.arc(-1.4, -.6, 9.6, 0, TAU); c.fill(); if (!S.snow) { c.beginPath(); c.ellipse(-9.4, 6, 3.4, 8, .35 + noise1(t, 3) * .2, 0, TAU); c.fill(); } c.fillStyle = m('#e8b892'); c.beginPath(); c.arc(2, 1.4, 7.4, 0, TAU); c.fill(); c.fillStyle = '#2a1d1c'; c.beginPath(); c.arc(5.2, .4, 1.1, 0, TAU); c.fill();
  if (S.snow) { c.fillStyle = m('#f4ead8'); c.beginPath(); c.arc(-.5, -2.6, 9.8, PI, TAU); c.fill(); c.beginPath(); c.arc(-1, -13.5, 4, 0, TAU); c.fill(); } else if (key === 'yaz') { c.fillStyle = m('#f3dfa8'); c.beginPath(); c.ellipse(0, -5, 14, 3.4, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(0, -5.6, 8, PI, TAU); c.fill(); } else if (key === 'sonbahar') { c.fillStyle = m('#d94a33'); c.beginPath(); c.arc(-1.4, -1.6, 10.4, 2.4, TAU + .1); c.fill(); }
  c.restore();
  if (S.snow) { c.strokeStyle = m('#f4ead8'); c.lineWidth = 5; c.beginPath(); c.moveTo(-6, -42); c.lineTo(6, -42); c.stroke(); c.lineWidth = 4.4; c.beginPath(); c.moveTo(-6, -41); c.quadraticCurveTo(-16, -39 + noise1(t * 2, 1) * 3, -24, -35 + noise1(t * 2.4, 2) * 6); c.stroke(); }
  if (key === 'ilkbahar') { const bx = 26 + noise1(t * .7, 9) * 9, by = -138 + noise1(t * .9, 6) * 5; c.strokeStyle = 'rgba(80,70,70,.6)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(16, -53); c.quadraticCurveTo(14, -90, bx, by + 22); c.stroke(); const g = c.createRadialGradient(bx - 7, by - 9, 2, bx, by, 25); g.addColorStop(0, '#ff9a8c'); g.addColorStop(.5, '#e8433f'); g.addColorStop(1, '#a8242c'); c.fillStyle = g; c.beginPath(); c.ellipse(bx, by, 18.5, 22.5, 0, 0, TAU); c.fill(); }
  if (key === 'yaz') { c.fillStyle = m('#d99a52'); c.beginPath(); c.moveTo(13, -43); c.lineTo(21, -43); c.lineTo(17, -32); c.fill(); c.fillStyle = '#fff3ea'; c.beginPath(); c.arc(17, -45.6, 4.8, 0, TAU); c.fill(); }
  if (key === 'sonbahar') { c.save(); c.translate(17, -56 + up * .3); c.rotate(-.9 + Math.sin(t * 5) * .2); leaf(c, 'yaprak', 9, '#f0b23a'); c.restore(); }
  c.restore();
  if (key === 'yaz' || key === 'aksam' || key === 'sonbahar') simit(c, S, 690, 888);
}
function simit(c, S, x, y) { const m = k => rgb(mul(k, S.L.key)); c.save(); c.translate(x, y); c.fillStyle = m('#c23b30'); c.fillRect(-30, -34, 60, 22); c.fillStyle = m('#fff4e2'); c.font = '700 13px AS'; c.textAlign = 'center'; c.fillText('SİMİT', 0, -18); c.fillStyle = 'rgba(225,240,240,.75)'; c.fillRect(-28, -54, 56, 20); c.strokeStyle = m('#b06a2c'); c.lineWidth = 3; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-21 + i * 8.4, -40 - (i % 2) * 5, 4, 0, TAU); c.stroke(); } c.fillStyle = m('#2c2a2e'); for (const d of [-20, 20]) { c.beginPath(); c.arc(d, -7, 7.4, 0, TAU); c.fill(); } c.strokeStyle = m('#e9e2d4'); c.lineWidth = 2.6; c.beginPath(); c.moveTo(0, -54); c.lineTo(0, -96); c.stroke(); for (let i = 0; i < 6; i++) { c.fillStyle = m(i % 2 ? '#fff4e2' : '#c23b30'); c.beginPath(); c.moveTo(0, -112); c.quadraticCurveTo(-46 + i * 15.3, -108, -46 + i * 15.3, -88); c.lineTo(-46 + (i + 1) * 15.3, -88); c.quadraticCurveTo(-46 + (i + 1) * 15.3, -108, 0, -112); c.fill(); } c.restore(); }

/* ───────── yardımcılar ───────── */
const bob = (t, k = 0) => Math.sin(t * 1.15 + k) * 2.2 + noise1(t * .5, k) * 1.6;
const S_ = (t, L, o) => (c, refl) => swan(c, { t, L, ...o });
const isl = G => ({ x: 745, y: 946, s: 1, fn: c => c.drawImage(G.isl, -150, -170, 300, 190) });
const kids = (t, L, arr) => arr.map((k, i) => ({ x: k[0], y: k[1] + bob(t, i * 2) * .5, s: k[2], flip: k[3], contact: 26, wake: k[4] ?? .5, fn: c => cygnet(c, { t: t + i * 3.3, L, seed: i, ...(k[5] || {}) }) }));
function birds(c, t, n, x, y, col) { c.strokeStyle = col; c.lineCap = 'round'; for (let i = 0; i < n; i++) { const X = x + i * 34 + noise1(t * .3, i) * 26 + (i % 2) * 18, Y = y + Math.abs(i - n / 2) * 15 + noise1(t * .4, i + 9) * 12, f = Math.sin(t * 7 + i * 1.3) * 6; c.lineWidth = 2.4; c.beginPath(); c.moveTo(X - 11, Y - f); c.quadraticCurveTo(X - 4, Y - 3, X, Y); c.quadraticCurveTo(X + 4, Y - 3, X + 11, Y - f); c.stroke(); } }
// düşen motifin yolu: suya T anında (px,py) noktasında değer. h: su üstü yükseklik
export const drop = (t, T, h0, dur, swayA = 90) => { const u = clamp((t - (T - dur)) / dur), h = h0 * (1 - Math.pow(u, .92)), k = Math.pow(1 - u, .8); return { h, dx: Math.sin((T - t) * 1.75) * swayA * k, rot: Math.cos((T - t) * 1.75) * .55 * k, u }; };
const PLUME = { key: '#ffffff', amb: '#8ea3c6', rim: '#ffffff' };
const plumeActor = (t, T, x, y, s, L, h0 = 1300, dur = 8, sw = 100) => { const d = drop(t, T, h0, dur, sw); return { x: x + d.dx, y, h: d.h + 6, s, fn: (c, r) => { c.save(); if (t > T) c.scale(1, .5); c.rotate(d.rot); if (!r && t < T) { const g = c.createRadialGradient(0, 0, 0, 0, 0, 100); g.addColorStop(0, 'rgba(255,250,240,.42)'); g.addColorStop(1, 'rgba(255,250,240,0)'); c.fillStyle = g; c.fillRect(-100, -100, 200, 200); } plume(c, 120, L); c.restore(); } }; };

/* ───────── SAHNELER ───────── (e: motor, t: film saniyesi) */
export const SC = {};
const sunny = { sat: 1.1, bloom: .5 };

SC.acilis = (e, t) => {
  const S = SEASON.safak, L = S.L, z = keys(t, [[0, 1.16], [8, 1.0]]), G = layers('safak');
  const a = [isl(G), { x: 250 + t * 7, y: 1105, s: .82, contact: 92, wake: .5, fn: S_(t, L, { neck: NECK.proud, cob: 1, seed: 1 }) }, { x: 905 - t * 5, y: 1190, s: .98, flip: 1, contact: 92, wake: .45, fn: S_(t + 7, L, { neck: neckMix('proud', 'relaxed', .5 + .5 * Math.sin(t * .4)), seed: 5 }) }, plumeActor(t, 8, 540, 1385, 2.0, PLUME, 1240, 8.6, 105)];
  const cv = e.park({ season: 'safak', t, cam: { x: 540, y: 1000, z }, actors: a, rings: [[540, 1385, t - 8, 1.5], [540, 1385, t - 8.35, .8]], water: { amp: .62, spark: .6 }, mist: .9, rays: .5, willow: { n: 22, x0: 800, len: 640, wind: .6 }, sky: c => birds(c, t, 5, 380 + t * 12, 330, 'rgba(40,55,75,.5)') });
  return e.grade(cv, t, { sat: .95, bloom: .55, gain: '#fff8f2', lift: '#0a1626', vig: .42, fogc: '#cdd3d6', fog: .22 * (1 - smooth(0, 1.6, t)) });
};

function springWide(e, t, T, fam) { // T: sahne başı
  const S = SEASON.ilkbahar, L = S.L, G = layers('ilkbahar'), u = t - T;
  const z = fam ? lerp(1.0, 1.07, u / 7) : keys(u, [[2.6, 1], [6.6, 2.02]]), cy = fam ? 975 : keys(u, [[2.6, 960], [6.6, 1120]]), k = smoother(4.0, 5.9, u);
  const x = keys(u, [[-.5, 60], [5.2, 540 - 151 * 1.08]]), y = 1215, nk = neckMix(neckMix('proud', 'alert', .4 * smooth(1.5, 3, u) * (1 - smooth(3.4, 4.4, u))), 'heart', k);
  let act;
  if (!fam) act = [{ x, y: y + bob(t, 1), s: 1.08, contact: 92, wake: 1 - smooth(3.6, 5.4, u), fn: S_(t, L, { neck: nk, cob: 1, busk: .55 * k, seed: 1, sway: 1 - .75 * k }) }, { x: 1080 - x, y: y + bob(t, 1), s: 1.05, flip: 1, contact: 92, wake: 1 - smooth(3.6, 5.4, u), fn: S_(t + 40, L, { neck: nk, busk: .42 * k, seed: 4, sway: 1 - .75 * k }) }];
  else act = [{ x: 205 + u * 8, y: 1090, s: .82, contact: 92, wake: .5, fn: S_(t, L, { neck: NECK.proud, cob: 1, seed: 1 }) }, { x: 840 - u * 5, y: 1165, s: .92, flip: 1, contact: 92, wake: .5, fn: S_(t + 5, L, { neck: NECK.proud, seed: 5 }) }, ...[[395, 1240, .84, 0], [650, 1300, .9, 1], [265, 1370, .96, 0], [800, 1425, 1.02, 1]].map((q, i) => ({ x: q[0] + (q[3] ? -6 : 6) * u, y: q[1] + bob(t, i), s: q[2], flip: q[3], contact: 92, wake: .5, fn: S_(t + i * 9, L, { neck: neckMix('proud', ['alert', 'relaxed', 'relaxed', 'alert'][i], .6), juv: .06, seed: 20 + i }) }))];
  const cols = ['#fbd0db', '#f6b2c6', '#ffe9ef'];
  const cv = e.park({
    season: 'ilkbahar', t, cam: { x: 540, y: cy, z }, blur: z > 1.25 ? lerp(1.2, 4.2, inv(1.25, 2, z)) : 0, actors: [isl(G), ...act], people: (c, S) => people(c, S, 'ilkbahar', t), sway: 1,
    rings: [[540, 1385, t - T, 1.4], [540, 1385, t - T - .4, .8], ...(fam ? [] : [[540, 1232, u - 5.9, .8], [540, 1232, u - 6.6, .6]])], water: { amp: .8, spark: .9 }, rays: 1, willow: { n: 26, x0: 820, len: 600 },
    sky: c => birds(c, t, 6, -120 + u * 60, 420, 'rgba(60,80,95,.55)'), under: c => floating(c, 'petal', t, { n: 90, cols, s: 7 })
  });
  const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); falling(c, 'petal', t, { n: 70, cols, wind: 46, sp: 95, s0: 5, s1: 15 }); motes(c, t, 16, '#fff0c0', { a: .5 });
  return e.grade(cv, t, { ...sunny, gain: '#fffaf4', gk: 1.0, bloom: .45 });
}
SC.ilkbahar = (e, t) => springWide(e, t, 8, false);

/* Yuva: beş hafta */
let nestC;
function nest() {
  if (nestC) return nestC; const cols = ['#4f3620', '#7d5a32', '#a87f49', '#d2ab6b', '#efd6a0'];
  const straw = (c, r, x, y, dir, l, k, w) => { c.strokeStyle = rgb(pal4(cols, clamp(k))); c.lineWidth = w; c.beginPath(); c.moveTo(x - Math.cos(dir) * l / 2, y - Math.sin(dir) * l / 2); c.quadraticCurveTo(x, y + (r() - .5) * 34, x + Math.cos(dir) * l / 2, y + Math.sin(dir) * l / 2); c.stroke(); };
  const [bk, b] = canvas(1300, 1000); let r = rng(9); // arka kenar + iç çukur
  b.fillStyle = '#4a321e'; b.beginPath(); b.ellipse(650, 250, 545, 120, 0, 0, TAU); b.fill();
  for (let i = 0; i < 900; i++) { const a = r() * TAU, R = Math.sqrt(r()), x = 650 + Math.cos(a) * 520 * R, y = 250 + Math.sin(a) * 112 * R; straw(b, r, x, y, (r() - .5) * 1.1, 70 + r() * 130, .28 + (x < 600 ? .12 : 0) + (r() - .5) * .4, 2 + r() * 4); }
  for (let i = 0; i < 620; i++) { const a = lerp(PI, TAU, r()), x = 650 + Math.cos(a) * lerp(520, 580, r()), y = 240 + Math.sin(a) * lerp(100, 140, r()); straw(b, r, x, y, Math.atan2(Math.cos(a) * 120, -Math.sin(a) * 560) + (r() - .5) * .7, 80 + r() * 150, .5 + (x < 600 ? .15 : 0) + (r() - .5) * .45, 2.5 + r() * 5); }
  for (let i = 0; i < 26; i++) { const a = r() * TAU, R = Math.sqrt(r()) * .8; b.save(); b.translate(650 + Math.cos(a) * 430 * R, 265 + Math.sin(a) * 80 * R); tuft(b, 34 + r() * 34, DAY, i); b.restore(); }
  const [fr, f] = canvas(1300, 1000); r = rng(3); // ön yüz
  const top = x => 262 + 118 * Math.sqrt(Math.max(0, 1 - Math.pow((x - 650) / 575, 2))), bot = x => 1000;
  f.fillStyle = '#5d4128'; f.beginPath(); f.moveTo(40, 300); for (let x = 60; x <= 1240; x += 20) f.lineTo(x, top(x) + 16); f.lineTo(1300, 1000); f.lineTo(0, 1000); f.fill();
  for (let i = 0; i < 3300; i++) { const u = Math.pow(r(), .9), x = lerp(-20, 1320, r()), y = lerp(top(clamp(x, 80, 1220)) + 6, 990, u), sl = (x - 650) / 650; straw(f, r, x, y, sl * -.55 * (1 - u) + (r() - .5) * .95, 80 + r() * 190, 1.02 - u * 1.0 - Math.max(0, sl) * .18 + (r() - .5) * .5, 2.5 + r() * 5.5); }
  for (let i = 0; i < 420; i++) { const x = lerp(70, 1230, r()); straw(f, r, x, top(x) + (r() - .5) * 26, -(x - 650) / 1500 + (r() - .5) * .5, 90 + r() * 170, .82 - Math.max(0, x - 650) / 2200 + (r() - .5) * .3, 3 + r() * 4); }
  for (let i = 0; i < 40; i++) { const x = 150 + r() * 1000; f.save(); f.translate(x, top(x) + (r() - .3) * 26); if (i % 6 === 0) { f.rotate(r() * TAU); plume(f, 66); } else tuft(f, 18 + r() * 30, DAY, i + 50); f.restore(); }
  for (let i = 0; i < 70; i++) { const x = r() * 1300, y = 700 + r() * 300; f.strokeStyle = rgb(pal4(['#4c6b34', '#7f9f48', '#bccf6e'], r()), .95); f.lineWidth = 4 + r() * 5; f.beginPath(); f.moveTo(x, 1000); f.quadraticCurveTo(x + 6, y + 80, x + (r() - .5) * 90, y - 60); f.stroke(); }
  const dark = cv => { const [d, x] = canvas(1300, 1000); x.drawImage(cv, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(28,38,84,.62)'; x.fillRect(0, 0, 1300, 1000); return d; }; return nestC = [bk, fr, dark(bk), dark(fr)];
}
const eggPath = (c, s) => { const w = s * .36; c.beginPath(); c.moveTo(0, -s); c.bezierCurveTo(w * .85, -s, w * 1.08, -s * .5, w, -s * .33); c.bezierCurveTo(w * .9, s * .02, -w * .9, s * .02, -w, -s * .33); c.bezierCurveTo(-w * 1.08, -s * .5, -w * .85, -s, 0, -s); c.closePath(); };
export function egg(c, s, L, seed = 0, tone = '#eceee0') { // merkez taban; s=yükseklik
  const P = palette(tone, L), w = s * .36; eggPath(c, s);
  const g = c.createRadialGradient(-w * .42, -s * .70, s * .03, -w * .05, -s * .5, s * .66); g.addColorStop(0, '#fffdf2'); g.addColorStop(.28, rgb(P.light)); g.addColorStop(.62, rgb(P.mid)); g.addColorStop(1, rgb(mix(P.shade, '#7d6a62', .45))); c.fillStyle = g; c.fill();
  c.save(); c.clip(); const r = rng(seed + 60); for (let i = 0; i < 60; i++) { c.fillStyle = rgb('#8a9078', .10 + r() * .1); c.beginPath(); c.ellipse((r() - .5) * 2 * w, -r() * s, s * (.004 + r() * .016), s * .006, r() * 3, 0, TAU); c.fill(); } const b = c.createLinearGradient(w * .3, 0, w * 1.05, 0); b.addColorStop(0, 'rgba(255,235,200,0)'); b.addColorStop(1, 'rgba(255,214,150,.5)'); c.fillStyle = b; c.fillRect(0, -s, w * 1.1, s); c.restore();
}
SC.yuva = (e, t) => {
  const D = keys(t, [[16, 1], [20.95, 1], [21.5, 0], [22.25, 0], [22.6, 1], [22.85, 1], [23.1, 0], [23.3, 0], [23.8, .85]]), n = 1 - D, S = SEASON.ilkbahar, G = layers('ilkbahar'), lapse = t < 20 ? t : t + (t - 20) * 5;
  const L = { key: mix('#c6d0e8', '#fff2dc', D), amb: mix('#7f8db6', '#b7c4dd', D), rim: '#fff' }, z = lerp(2.25, 2.42, (t - 16) / 8);
  const cob = x => ({ x, y: 1010, s: .72, contact: 92, wake: .8, flip: Math.floor((lapse - 16) / 14) % 2, fn: S_(lapse, S.L, { neck: NECK.proud, cob: 1, busk: .3, seed: 2 }) });
  const cv = e.park({
    season: 'ilkbahar', t: lapse, cam: { x: 660, y: 985, z }, blur: 5.5, actors: [cob(420 + 300 * Math.sin((lapse - 16) * .11 - .4))], water: { amp: .8, spark: D }, people: (c, S) => D > .6 && t < 20.5 && people(c, S, 'ilkbahar', t)
  });
  const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0);
  if (n > .01) { // gece
    c.globalCompositeOperation = 'multiply'; c.fillStyle = rgb(mix('#ffffff', '#56628c', n)); c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'screen'; for (let i = 0; i < 70; i++) dab(c, hash(i) * W, hash(i + 90) * 520, 1 + hash(i + 7) * 2, 0, '#fff', n * (.4 + .5 * hash(i + 3)), 1);
    const mu = (t % .9) / .9, mx = lerp(260, 820, inv(21.3, 22.5, t) || mu), my = 330 - Math.sin(inv(21.3, 22.5, t) * PI) * 110, mg = c.createRadialGradient(mx, my, 20, mx, my, 210); mg.addColorStop(0, rgb('#cfdcff', .75 * n)); mg.addColorStop(1, rgb('#8fa8ff', 0)); c.fillStyle = mg; c.fillRect(0, 0, W, 900); c.globalCompositeOperation = 'source-over'; c.fillStyle = rgb('#f6f1dc', n); c.beginPath(); c.arc(mx, my, 46, 0, TAU); c.fill(); c.fillStyle = rgb('#d8d2bd', n * .6); for (const [a, b, r] of [[-14, -8, 9], [12, 10, 12], [8, -20, 6]]) { c.beginPath(); c.arc(mx + a, my + b, r, 0, TAU); c.fill(); }
  }
  c.globalCompositeOperation = 'source-over';
  // yuva ve anne
  const [nb, nf, nbD, nfD] = nest(), nestDraw = (a, d, y) => { c.drawImage(a, -110, y); if (n > .01) { c.globalAlpha = n; c.drawImage(d, -110, y); c.globalAlpha = 1; } }, up = keys(t, [[16.4, 0], [17.2, 1], [18.9, 1], [19.7, 0]]), slp = Math.max(smooth(21.2, 21.6, t) * (1 - smooth(22.3, 22.6, t)), smooth(22.95, 23.1, t) * (1 - smooth(23.4, 23.7, t))), sc = 2.85, dy = Math.sin(t * .9) * 4, cam = 1 + (t - 16) * .006;
  c.save(); c.translate(540, 1300); c.scale(cam, cam); c.translate(-540, -1300);
  for (let i = 0; i < 26; i++) { const r = rng(i + 70), x = -30 + i / 25 * 1140, h = 260 + r() * 420 * (Math.abs(x - 540) / 540), sw = Math.sin(t * 1.3 + i) * 14; c.strokeStyle = rgb(mul(pal4(['#5d7f3c', '#8fb04c', '#c7d67a'], r()), L.key)); c.lineWidth = 5 + r() * 6; c.beginPath(); c.moveTo(x, 1420); c.quadraticCurveTo(x + 6, 1420 - h * .6, x + sw + (r() - .5) * 70, 1420 - h); c.stroke(); }
  nestDraw(nb, nbD, 1090);
  const eg = [[430, 1408, -.12], [545, 1420, .06], [660, 1406, .16], [765, 1392, .24]]; for (const [i, q] of eg.entries()) { c.save(); c.translate(q[0], q[1] - 14); c.rotate(q[2] + up * Math.sin(t * 2.4 + i) * .1 * smooth(17.3, 17.8, t)); egg(c, 172, L, i); c.restore(); }
  c.save(); c.translate(520, 1345 - up * 150 + dy); c.rotate(-up * .05); c.scale(sc, sc);
  const nk = neckMix(neckMix('brood', { p: [[58, -26, 27], [98, -42, 20], [124, -50, 12.8], [142, -34, 10.6], [139, -6, 9.8], [120, 10, 10]], h: 132 }, up * smooth(16.9, 17.4, t)), 'sleep', slp);
  swan(c, { t: t < 20 ? t : t * 1.4, L, neck: nk, seed: 5, sway: .7, ruffle: 1, blink: slp > .5 ? 1 : (t % 2.7 < .12 ? 1 : 0), full: true }); c.restore();
  nestDraw(nf, nfD, 1040);
  c.restore(); falling(c, 'petal', lapse, { n: 26, cols: ['#fbd0db', '#f6b2c6'], wind: 50, sp: 120, s0: 7, s1: 17, a: .9 * D });
  return e.grade(cv, t, { ...sunny, bloom: .5, vig: .4 + n * .15, gain: rgb2(mix('#dde4fb', '#fff7ea', D)) });
};
const rgb2 = c => c;

/* Yumurta */
let eggC;
function eggLayers(L) {
  if (eggC) return eggC; const mk = f => { const [cv, c] = canvas(W + 240, H + 320); c.translate(120, 160); f(c); return cv; }, cols = ['#4a301b', '#7d5830', '#b38a4e', '#dcb877', '#f6e2b0'];
  const straw = (c, n, y0, y1, bl, seed, lw) => { const q = rng(seed); for (let i = 0; i < n; i++) { const x = q() * 1300 - 110, y = lerp(y0, y1, q()), l = 120 + q() * 380, a = (q() - .5) * 1.5 + (x - 540) / 900 * (y > 1100 ? -.7 : .7), k = clamp(1.05 - Math.hypot(x - 420, y - 900) / 1100 + (q() - .5) * .5); c.strokeStyle = rgb(pal4(cols, k), bl); c.lineWidth = lw * (.4 + q()); c.beginPath(); c.moveTo(x - Math.cos(a) * l / 2, y - Math.sin(a) * l / 2); c.quadraticCurveTo(x + (q() - .5) * 60, y + (q() - .5) * 60, x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2); c.stroke(); } };
  const down = (c, n, seed, y0, y1, R) => { const q = rng(seed); for (let i = 0; i < n; i++) { c.save(); c.translate(q() * 1180 - 50, lerp(y0, y1, q())); if (i % 7 === 3) { c.rotate(q() * TAU); plume(c, R * 2.2, L); } else tuft(c, R * (.6 + q() * .8), L, seed * 40 + i); c.restore(); } };
  return eggC = [mk(c => { const g = c.createRadialGradient(360, 620, 40, 540, 1050, 1300); g.addColorStop(0, '#e9c98c'); g.addColorStop(.45, '#a97a45'); g.addColorStop(1, '#3c2618'); c.fillStyle = g; c.fillRect(-120, -160, W + 240, H + 320); c.filter = 'blur(7px)'; straw(c, 240, -60, 1050, .8, 11, 18); c.filter = 'none'; straw(c, 620, 960, 1560, .97, 12, 11); down(c, 26, 5, 1170, 1330, 64); }),
    mk(c => { straw(c, 560, 1470, 2100, .98, 13, 12); down(c, 34, 9, 1430, 1560, 62); down(c, 10, 19, 1600, 1840, 50); })];
}
SC.yumurta = (e, t) => {
  const u = t - 24, [cv, c] = e.main(), L = { key: '#fff0d6', amb: '#b9b3cf', rim: '#fff' }, z = lerp(1, 1.13, smoother(0, 6, u)); c.fillStyle = '#5a3d24'; c.fillRect(0, 0, W, H); c.save(); c.translate(540, 1080); c.scale(z, z); c.translate(-540, -1080);
  const [Ebg, Efg] = eggLayers(L); c.drawImage(Ebg, -120, -160);
  // arka yumurtalar
  const E = (x, y, s, a, sd) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = 'rgba(45,25,12,.35)'; c.beginPath(); c.ellipse(14, 2, s * .42, s * .1, 0, 0, TAU); c.fill(); egg(c, s, L, sd); c.restore(); };
  E(215, 1240, 480, -.22, 1); E(850, 1225, 470, .2, 2);
  // ana yumurta
  const wob = [[1.0, .05], [1.7, .07], [2.35, .10], [3.1, .06]].reduce((s, [a, k]) => s + (u > a ? Math.sin((u - a) * 26) * Math.exp(-(u - a) * 5) * k : 0), 0), S0 = 640, X = 530, Y = 1440, out = backOut(inv(3.35, 4.25, u), 1.1), cap = easeOut(inv(3.2, 3.75, u));
  const zig = (k = 1) => { const p = [], w = S0 * .40; for (let i = 0; i <= 14; i++) { const q = i / 14; p.push([lerp(-w, w, q), -S0 * .56 + (i % 2 ? -20 : 18) + Math.sin(i * 2.3) * 12]); } return p; };
  c.save(); c.translate(X, Y); c.rotate(wob); c.fillStyle = 'rgba(45,25,12,.4)'; c.beginPath(); c.ellipse(20, 4, S0 * .42, S0 * .09, 0, 0, TAU); c.fill();
  if (u < 3.2) { egg(c, S0, L, 7); // çatlak
    const k = keys(u, [[2.72, 0], [2.82, .45], [2.96, .55], [3.06, .85], [3.2, 1]]), Z = zig(); if (u > 2.72) { c.save(); eggPath(c, S0); c.clip(); const m = Math.floor(k * 14), cen = 6; c.strokeStyle = 'rgba(50,36,28,.9)'; c.lineWidth = 5.5; c.beginPath(); for (let i = Math.max(0, cen - m); i <= Math.min(14, cen + m); i++) c.lineTo(...Z[i]); c.stroke(); c.strokeStyle = 'rgba(255,255,245,.8)'; c.lineWidth = 2.5; c.beginPath(); for (let i = Math.max(0, cen - m); i <= Math.min(14, cen + m); i++) c.lineTo(Z[i][0], Z[i][1] + 5); c.stroke(); c.strokeStyle = 'rgba(50,36,28,.75)'; c.lineWidth = 3; for (const i of [4, 6, 8, 9]) if (Math.abs(i - cen) < m) { c.beginPath(); c.moveTo(...Z[i]); c.lineTo(Z[i][0] + (i - 6) * 16 + 8, Z[i][1] - 62); c.lineTo(Z[i][0] + (i - 6) * 26 - 10, Z[i][1] - 96); c.stroke(); } c.restore(); }
  } else {
    const Z = zig(), low = () => { c.beginPath(); c.moveTo(-400, 60); c.lineTo(-400, Z[0][1]); Z.forEach(p => c.lineTo(...p)); c.lineTo(400, Z[14][1]); c.lineTo(400, 60); c.closePath(); }, top = () => { c.beginPath(); c.moveTo(-400, -900); c.lineTo(-400, Z[0][1]); Z.forEach(p => c.lineTo(...p)); c.lineTo(400, -900); c.closePath(); };
    c.save(); c.beginPath(); c.ellipse(0, -S0 * .55, S0 * .355, 46, 0, 0, TAU); c.fillStyle = '#3b2a22'; c.fill(); c.restore();
    const look = keys(u, [[4.2, 0], [4.8, 1], [5.4, .75]]), peep = [4.45, 4.95, 5.35].reduce((m, a) => Math.max(m, Math.sin(clamp((u - a) / .22) * PI)), 0);
    c.save(); c.beginPath(); c.rect(-420, -1500, 840, 1500 - S0 * .30); c.clip(); c.translate(-12 + Math.sin(u * 3) * 6, -S0 * .52 + 360 - out * 330); c.rotate(Math.sin(u * 4.2) * .035); c.scale(12, 12); cygnet(c, { t: t * 1.5, L, full: true, hatch: 1, fz: 5, hx: 2 + look * 2, hy: -20, ha: lerp(8, -20, look), blink: (u < 4.05 || (u % 1.9) > 1.8) ? 1 : 0, open: peep * 1.6, base: '#d9d1c8', seed: 1 }); c.restore();
    c.save(); low(); c.clip(); egg(c, S0, L, 7); c.restore(); c.strokeStyle = '#fbf8ea'; c.lineWidth = 9; c.lineJoin = 'round'; c.save(); eggPath(c, S0); c.clip(); c.beginPath(); Z.forEach(p => c.lineTo(...p)); c.stroke(); c.restore();
    // kapak
    c.save(); c.translate(lerp(0, 250, cap) + smooth(3.7, 4.2, u) * 60, -S0 * .56 + lerp(0, -150, Math.sin(cap * PI * .62)) + smoother(3.6, 4.2, u) * 330); c.rotate(cap * 1.1 + smooth(3.6, 4.2, u) * .8); c.translate(0, S0 * .56); top(); c.clip(); egg(c, S0, L, 7); c.restore();
    for (let i = 0; i < 12; i++) { const a = -PI * hash(i + 3), v = 260 + hash(i) * 420, q = u - 3.2; if (q > 1) continue; c.save(); c.translate(Math.cos(a) * v * q, -S0 * .56 + Math.sin(a) * v * q + 900 * q * q); c.rotate(q * 9 + i); c.fillStyle = '#eef0e0'; c.beginPath(); c.moveTo(-9, 5); c.lineTo(4, -9); c.lineTo(10, 6); c.fill(); c.restore(); }
  } c.restore();
  c.drawImage(Efg, -120, -160);
  // annenin başı
  const m = smoother(3.9, 5.3, u); if (m > 0) { c.save(); c.translate(lerp(1300, 1010, m), lerp(80, 395, m) + Math.sin(u * 1.7) * 8); c.scale(-5.6, 5.6); const NP = { p: [[-150, -150, 30], [-120, -120, 22], [-84, -92, 14], [-46, -62, 11], [-14, -30, 10], [4, -2, 10]], h: 40 }; swanNeck(c, NP, L, t); c.restore(); }
  c.restore(); motes(c, t, 26, '#ffe2a0', { y0: 200, y1: 1300, a: .8, s0: 3, s1: 8 }); lightLeak(c, t, '#ffd58a', .30);
  return e.grade(cv, t, { sat: 1.08, bloom: .55, vig: .55, gain: '#fff6e8' });
};
function swanNeck(c, nk, L, t) { swan(c, { neck: nk, L, t, sway: .4, full: true, headOnly: true, blink: t % 2.3 < .12 ? 1 : 0 }); }
function lightLeak(c, t, col, a) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'screen'; const g = c.createRadialGradient(120, 160, 0, 120, 160, 1100); g.addColorStop(0, rgb(col, a * (1 + .15 * Math.sin(t * .9)))); g.addColorStop(1, rgb(col, 0)); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore(); }

let gbC;
function grassBank(c, S, t) { // suya inen çimenli kıyı (yerel: sağ üst köşe 0,-78)
  if (!gbC) { const [cv, x] = canvas(1000, 500); x.scale(2, 2); x.translate(420, 190); const r = rng(6), top = X => X < -36 ? -82 : -82 * (1 - Math.pow(clamp((X + 36) / 68), 1.9)); // kenar suya doğru yuvarlanır
    let g = x.createLinearGradient(0, -80, 0, 6); g.addColorStop(0, '#7fae4c'); g.addColorStop(.55, '#5a7d3c'); g.addColorStop(1, '#57452f'); x.fillStyle = g; x.beginPath(); x.moveTo(-420, -84); for (let X = -420; X <= 32; X += 4) x.lineTo(X, top(X) + 3 + Math.sin(X * .21) * 2); x.lineTo(30, 3); x.lineTo(-420, 4); x.fill();
    for (let i = 0; i < 46; i++) { const X = -400 + r() * 434; x.fillStyle = rgb(mix('#8d8474', '#cfc6b2', r())); x.beginPath(); x.ellipse(X, -2 - r() * 5, 8 + r() * 10, 5 + r() * 5, 0, 0, TAU); x.fill(); }
    for (let i = 0; i < 1500; i++) { const X = -420 + Math.pow(r(), .92) * 450, u = r(), Y = top(X) + 2 - u * top(X) * .76; dab(x, X, Y, 5 + r() * 8, -PI / 2 + (r() - .5) * .8 + clamp((X + 40) / 70) * .7, rgb(pal4(S.grass, clamp(1 - u * .9 + (r() - .5) * .45))), .96, .2); }
    for (let i = 0; i < 26; i++) { const X = -400 + r() * 396, Y = top(X) + 10 + r() * 40; if (Y > -14) continue; for (let k = 0; k < 6; k++) dab(x, X + Math.cos(k * 1.05) * 3.4, Y + Math.sin(k * 1.05) * 3, 2.3, 0, i % 3 ? '#fff' : '#ffd6e2', 1, 1); dab(x, X, Y, 1.8, 0, '#ffc53d', 1, 1); }
    for (let i = 0; i < 16; i++) { const X = -120 + r() * 140, h = Math.min(26 + r() * 40, 12 - top(X) * .8); x.strokeStyle = rgb(pal4(S.willow, r())); x.lineWidth = 2; x.beginPath(); x.moveTo(X, 0); x.quadraticCurveTo(X + 3, -h * .6, X + 6 + (r() - .3) * 20, -h - 10); x.stroke(); } gbC = cv; }
  c.drawImage(gbC, -420, -190, 500, 250);
}
/* İlk yüzüş: yavrular sırayla suya atlar */
export const JUMP = [30.7, 31.5, 32.2, 33.1];
SC.ilkyuzus = (e, t) => {
  const S = SEASON.ilkbahar, L = S.L, y = 1190, lx = [668, 604, 540, 476], R = [];
  const kid = JUMP.map((T, i) => {
    const j = clamp((t - T + .45) / .45), wait = 330 - (i - t * 0) * 70 + clamp(t - 30, 0, 9) * 0, x0 = 385, q = keys(t, [[T - 1.3, 385 - 78 * Math.min(i, 2) - 20], [T - .5, x0]]); let x, yy, h = 0, rot = 0, sq = 1;
    if (t < T - .45) { x = q; h = 66 + Math.abs(Math.sin((t + i) * 9)) * 7; } else if (t < T) { x = lerp(x0, 470, j); h = 66 + Math.sin(j * PI) * 74 - j * 66; rot = lerp(-.35, .6, j); } else { const v = t - T; x = 470 + (lx[i] - 470) * smoother(0, 1.7, v); h = -26 * Math.exp(-v * 5) * Math.cos(v * 9) + bob(t, i) * .6; R.push([470, y + 6, v, .9]); }
    return { x, y: y + (t < T ? 0 : i * 15), h, s: 1.12, contact: t > T ? 27 : 0, wake: t > T ? .7 : 0, refl: t > T - .45, fn: c => { c.rotate(rot); cygnet(c, { t: t * 1.4 + i, L, seed: i, full: t < T, flap: t < T ? Math.abs(Math.sin(t * 22 + i)) * (j > 0 ? 1 : .15) : 0, fz: 1.6, open: Math.sin(t * 7 + i * 2) > .8 ? 1 : 0 }); } };
  });
  const cv = e.park({
    season: 'ilkbahar', t, cam: { x: lerp(520, 560, inv(30, 34, t)), y: 1115, z: lerp(2.05, 2.2, inv(30, 34, t)) }, blur: 4, rings: [...R, [540, 1240, -1, 0]], water: { amp: .8, spark: 1 }, people: (c, S) => people(c, S, 'ilkbahar', t),
    actors: [{ x: 792, y: 1150, s: 1.02, flip: 1, contact: 92, fn: S_(t, L, { neck: neckMix('relaxed', 'low', .35 + .25 * Math.sin(t * 1.6)), seed: 5 }) }, { x: 424, y: 1206, s: 1, fn: (c, r) => grassBank(c, S, t) }, ...kid], under: c => floating(c, 'petal', t, { n: 90, cols: ['#fbd0db', '#f6b2c6', '#ffe9ef'], s: 6 }),
    over: (c, S) => { for (let i = 0; i < kid.length; i++) if (t < JUMP[i]) { /* kıyıdakiler öne */ const a = kid[i]; c.save(); c.translate(a.x, a.y - a.h); c.scale(a.s, a.s); a.fn(c); c.restore(); } for (const T of JUMP) splash(c, 470, y, t - T, .55, S); }
  });
  const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); falling(c, 'petal', t, { n: 34, cols: ['#fbd0db', '#f6b2c6'], wind: 46, sp: 105, s0: 7, s1: 18 });
  return e.grade(cv, t, { ...sunny, gain: '#fffaf0' });
};
function splash(c, x, y, v, k, S) { if (v < 0 || v > 1.1) return; for (let i = 0; i < 22; i++) { const a = -PI / 2 + (hash(i + 2) - .5) * 1.9, sp = (170 + hash(i) * 260) * k, X = x + Math.cos(a) * sp * v, Y = y + Math.sin(a) * sp * v + 560 * k * v * v; if (Y > y + 12) continue; const s = (1.2 + hash(i + 8) * 2.6) * k * 1.6 * (1 - v * .5); c.fillStyle = `rgba(245,253,255,${.8 * (1 - v)})`; c.beginPath(); c.ellipse(X, Y, s * .8, s * 1.3, 0, 0, TAU); c.fill(); } }

/* YAZ */
const family = (t, L, x, y, s, v, n = 4) => [{ x: x + v * t, y: y + bob(t, 1), s, contact: 92, wake: 1, fn: S_(t, L, { neck: NECK.relaxed, seed: 5, busk: .15 }) }, ...kids(t, L, Array.from({ length: n }, (_, i) => [x + v * t - (150 + i * 62) * s + noise1(t * .8, i) * 10, y + 16 + (i % 2) * 22, s * 1.02, 0, .8, { fz: 1.4 }]))];
SC.yaz = (e, t) => {
  const S = SEASON.yaz, L = S.L, G = layers('yaz'), u = t - 34, z = keys(u, [[0, 1], [4.4, 1.16]]);
  const cv = e.park({
    season: 'yaz', t, cam: { x: lerp(540, 570, u / 4), y: lerp(960, 1010, u / 4), z }, actors: [isl(G), ...family(u, L, 470, 1300, 1.12, 24), { x: 960 - u * 12, y: 1100, s: .8, flip: 1, contact: 92, wake: .7, fn: S_(t, S.L, { neck: NECK.proud, cob: 1, busk: .6, seed: 1 }) }, { x: 150 + u * 14, y: 1010, s: .6, contact: 92, wake: .6, fn: S_(t, L, { kind: 'black', neck: NECK.alert, seed: 8, ruffle: 1 }) }, { x: 275 + u * 15, y: 1035, s: .62, contact: 92, wake: .6, fn: S_(t + 4, L, { kind: 'black', neck: neckMix('alert', 'low', .5 + .5 * Math.sin(t)), seed: 9, ruffle: 1 }) }],
    rings: [[470, 1196, t - 33.1, .9], [820, 1420, u - 1.4, .8], [260, 1180, u - 2.6, .7]], water: { amp: 1, spark: 2.0 }, people: (c, S) => people(c, S, 'yaz', t), rays: .5, willow: { n: 28, x0: 790, len: 660 }, sky: c => birds(c, t, 4, 700 - u * 40, 380, 'rgba(50,80,100,.5)')
  });
  const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); dragonfly(c, 330 + u * 90 + Math.sin(u * 3) * 40, 1120 + Math.sin(u * 2.1) * 60, t); motes(c, t, 14, '#ffffff', { a: .6, y0: 950 });
  return e.grade(cv, t, { ...sunny, sat: 1.14, con: .26, bloom: .5 });
};
function dragonfly(c, x, y, t) { c.save(); c.translate(x, y); c.rotate(-.2 + Math.sin(t * 2) * .15); c.fillStyle = 'rgba(230,250,255,.55)'; for (const a of [-1, 1]) for (const d of [0, 8]) { c.save(); c.translate(6 - d, -2); c.rotate(a * (1.2 + Math.sin(t * 60) * .25) + PI); c.beginPath(); c.ellipse(17, 0, 18, 4.2, 0, 0, TAU); c.fill(); c.restore(); } c.strokeStyle = '#1f6f8f'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(10, 0); c.lineTo(-26, 3); c.stroke(); c.fillStyle = '#174f68'; c.beginPath(); c.arc(13, -1, 5, 0, TAU); c.fill(); c.restore(); }

SC.sirt = (e, t) => {
  const S = SEASON.yaz, L = S.L, u = t - 38, climb = keys(u, [[.7, 0], [1.5, .34], [2.1, .55], [3.1, 1]]), nk = neckMix('proud', { p: [[58, -26, 27], [88, -56, 20], [88, -104, 12.5], [66, -138, 10.4], [38, -146, 9.8], [14, -136, 10]], h: 146 }, keys(u, [[1.7, 0], [2.7, 1], [4.6, 1], [5.6, .0]]));
  const riders = c => { // sırttakiler, yakın kanadın arkasından bakar
  };
  const back = c => { const K = (x, y, s, o) => { c.save(); c.translate(x, y); c.scale(s, s); c.rotate(o.r || 0); cygnet(c, { t: t * 1.2 + (o.k || 0) * 5, L, full: true, seed: o.k, fz: 1.8, ...o }); c.restore(); }; K(-6, -90 + Math.sin(t * 2) * 1.2, 1.02, { k: 2, blink: t % 2.1 < .12 ? 1 : 0 }); if (climb > 0) { const wob = Math.sin(t * 13) * 3 * (1 - climb); K(lerp(-150, -66, climb), lerp(4, -86, Math.pow(climb, .8)) + wob, 1.02, { k: 1, r: lerp(-.75, 0, climb), flap: climb < 1 ? Math.abs(Math.sin(t * 17)) : 0, open: climb < .9 && Math.sin(t * 9) > .3 ? 1 : 0 }); } };
  const x = 545 + u * 3, y = 1150;
  const cv = e.park({
    season: 'yaz', t, cam: { x: 540, y: 1075, z: lerp(2.3, 2.5, u / 6) }, blur: 5, water: { amp: .9, spark: 1.9 }, rings: [[440, 1160, u - .7, .8], [440, 1160, u - 1.5, .5], [440, 1160, u - 1.1, .5]], people: (c, S) => people(c, S, 'yaz', t),
    actors: [{ x, y: y + bob(t, 1), s: 1.12, contact: 92, wake: .7, fn: (c, r) => swan(c, { t, L, neck: nk, busk: .16, buskFar: .8, seed: 5, between: back }) }, ...kids(t, L, [[752 + u * 5, 1222, 1.05, 1, .5, { fz: 1.7 }], ...(climb > 0 ? [] : [[lerp(330, 384, smooth(-.4, .7, u)), 1156, 1, 0, .8, { fz: 1.7 }]]), [330 + u * 9, 1246, 1.12, 0, .8, { fz: 1.7 }]])],
  });
  const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); motes(c, t, 22, '#fff8d8', { a: .7, y0: 300, y1: 1800 });
  return e.grade(cv, t, { ...sunny, sat: 1.12, con: .24, bloom: .5 });
};

/* Su altı / su üstü */
SC.sualti = (e, t) => {
  const u = t - 44, S = SEASON.yaz, L = S.L, [cv, c] = e.main(), wl = keys(u, [[0, 1440], [1.75, 1425], [3.25, 640], [6.5, 600]]), G = layers('yaz');
  // üst: bulanık park
  const up = e.park({ season: 'yaz', t, cam: { x: 540, y: 745, z: 2.0 }, blur: 7, actors: [], people: (c, S) => people(c, S, 'yaz', t), water: { amp: .5 } }); c.fillStyle = S.sky[0]; c.fillRect(0, 0, W, H); if (wl > 1290) c.drawImage(up, 0, 0, W, 4, 0, 0, W, wl - 1286); c.drawImage(up, 0, 0, W, 1410, 0, wl - 1290, W, 1410);
  const wave = (x, k = 1) => wl + Math.sin(x * .012 + t * 1.7) * 9 * k + Math.sin(x * .027 - t * 2.3) * 4 * k + Math.sin(x * .006 - t) * 7 * k;
  const wpath = (o = 0) => { c.beginPath(); c.moveTo(-20, wave(-20) + o); for (let x = 0; x <= W + 20; x += 20) c.lineTo(x, wave(x) + o); };
  // su kütlesi
  wpath(); c.lineTo(W + 20, H + 20); c.lineTo(-20, H + 20); c.closePath(); let g = c.createLinearGradient(0, wl, 0, wl + 1350); g.addColorStop(0, '#7fd3c4'); g.addColorStop(.25, '#3aa3a6'); g.addColorStop(.7, '#16627a'); g.addColorStop(1, '#0c3a55'); c.fillStyle = g; c.fill();
  c.save(); wpath(); c.lineTo(W + 20, H + 20); c.lineTo(-20, H + 20); c.closePath(); c.clip();
  c.globalCompositeOperation = 'screen'; for (let i = 0; i < 9; i++) { const x = 90 + i * 130 + noise1(t * .3, i) * 80, w = 34 + hash(i) * 70, a = .10 + .09 * noise1(t * .7, i + 4); if (a <= 0) continue; const q = c.createLinearGradient(0, wl, 0, wl + 1150); q.addColorStop(0, rgb('#e8fff0', a * 1.7)); q.addColorStop(1, rgb('#bff5ea', 0)); c.fillStyle = q; c.beginPath(); c.moveTo(x, wl - 20); c.lineTo(x + w, wl - 20); c.lineTo(x + w * 2.6 - 190, wl + 1200); c.lineTo(x - 260, wl + 1200); c.fill(); } c.globalCompositeOperation = 'source-over';
  const by = wl + 1190; // dip
  c.fillStyle = '#164a50'; c.beginPath(); c.moveTo(-20, by); for (let x = 0; x <= W + 20; x += 30) c.lineTo(x, by - 20 + fbm1(x * .006, 3) * 46); c.lineTo(W + 20, H + 900); c.lineTo(-20, H + 900); c.fill(); const rr = rng(8); for (let i = 0; i < 70; i++) { const x = rr() * W, y = by + rr() * 180; c.fillStyle = rgb(mix('#3f7472', '#8fb5a0', rr()), .8); c.beginPath(); c.ellipse(x, y, 14 + rr() * 34, 8 + rr() * 16, 0, 0, TAU); c.fill(); }
  for (let i = 0; i < 30; i++) { const r = rng(i + 200), x0 = (i / 29) * 1160 - 40 + r() * 40, h = 220 + r() * 520 * (Math.abs(x0 - 540) / 540 + .25), col = pal4(['#0f5a50', '#2c8a5c', '#7fc46a'], r()); const P = []; for (let j = 0; j <= 9; j++) { const v = j / 9; P.push([x0 + Math.sin(t * 1.1 + i + v * 3) * 44 * v * v + (r() - .5) * 10, by + 10 - h * v, lerp(9, 1, v)]); } ribbon(c, spline(P, 5)); c.fillStyle = rgb(col, .92); c.fill(); for (let j = 1; j < 9; j++) for (const s of [-1, 1]) dab(c, P[j][0] + s * 17, P[j][1] - 8, 21, -PI / 2 + s * .95 + Math.sin(t + j) * .15, rgb(mix(col, '#c5ea8a', r() * .3)), .85, .2); }
  // balıklar
  for (let i = 0; i < 9; i++) { const d = i % 3 ? 1 : -1, sp = 60 + hash(i) * 60, x = (((hash(i + 4) * 1400 + d * sp * t) % 1400) + 1400) % 1400 - 160, y = wl + 480 + hash(i + 9) * 560 + Math.sin(t * 1.5 + i) * 18, s = .8 + hash(i + 2) * .9, w = Math.sin(t * 11 + i) * 5; c.save(); c.translate(x, y); c.scale(d * s, s); c.fillStyle = rgb(i % 4 === 0 ? '#f28a3c' : '#bfd9d2', .92); c.beginPath(); c.moveTo(34, 0); c.quadraticCurveTo(8, -17, -22, -2); c.lineTo(-40, -13 + w); c.lineTo(-35, w * .6); c.lineTo(-40, 13 + w); c.lineTo(-22, 2); c.quadraticCurveTo(8, 17, 34, 0); c.fill(); c.fillStyle = '#13262c'; c.beginPath(); c.arc(22, -3, 2.6, 0, TAU); c.fill(); c.restore(); }
  c.restore();
  // ayaklar
  const foot = (x, y, ph, s, col, big) => { const cy = (ph % 1 + 1) % 1, pw = cy < .55, k = pw ? cy / .55 : (cy - .55) / .45, a = pw ? lerp(.75, -.85, k * k * (3 - 2 * k)) : lerp(-.85, .75, k * k * (3 - 2 * k)), spr = pw ? Math.sin(k * PI) * .55 + .45 : .16, kx = Math.sin(a * .55 + .12) * 34 * s, ky = Math.cos(a * .5) * 34 * s, ax = kx + Math.sin(a) * 30 * s, ay = ky + Math.cos(a) * 30 * s; c.save(); c.translate(x, y); c.strokeStyle = rgb(col); c.lineCap = 'round'; c.lineWidth = 8.5 * s; c.beginPath(); c.moveTo(0, -8 * s); c.lineTo(kx, ky); c.lineTo(ax, ay); c.stroke(); c.translate(ax, ay); c.rotate(-a + (pw ? .1 : 1.0)); const l = 44 * s, w = l * .66 * spr; c.fillStyle = rgb(mix(col, '#1a2a30', .22)); c.beginPath(); c.moveTo(-3 * s, 0); c.lineTo(l * .4 - w, l * .78); c.quadraticCurveTo(l * .45 - w * .5, l * .82, l * .5, l * .98); c.quadraticCurveTo(l * .55 + w * .5, l * .8, l * .55 + w, l * .66); c.lineTo(3 * s, 0); c.fill(); c.lineWidth = 3.6 * s; c.strokeStyle = rgb(col); for (const q of [[l * .4 - w, l * .78], [l * .5, l * .98], [l * .55 + w, l * .66]]) { c.beginPath(); c.moveTo(0, 0); c.lineTo(...q); c.stroke(); } c.restore(); };
  const UL = { key: '#d9fff4', amb: '#6fb5bf', rim: '#eafff6' };
  const actor = (x, s, big, seed, dunk) => { const y = wave(x, .6) + 2 * s + bob(t, seed);
    if (big) { foot(x - 22 * s, y + 32 * s, t * 1.05 + .5, s * .92, mul('#3d4a50', UL.key), 1); foot(x + 4 * s, y + 34 * s, t * 1.05, s, mul('#4b5a60', UL.key), 1); }
    else { foot(x - 7 * s, y + 5 * s, t * 3.6 + .5 + seed, s * .42, mul('#6a6f78', UL.key)); foot(x + 3 * s, y + 6 * s, t * 3.6 + seed, s * .46, mul('#7c828a', UL.key)); }
    for (const part of [0, 1]) { c.save(); wpath(part ? 0 : 0); if (part) { c.lineTo(W + 20, H + 20); c.lineTo(-20, H + 20); } else { c.lineTo(W + 20, -20); c.lineTo(-20, -20); } c.closePath(); c.clip(); c.translate(x, y); c.scale(s, s); if (big) swan(c, { t, L: part ? UL : L, neck: neckMix('proud', 'relaxed', .5 + .4 * Math.sin(t * .8)), seed: 5, full: true, busk: .18 }); else cygnet(c, { t: t * 1.3, L: part ? UL : L, full: true, seed, fz: 2, hx: lerp(22, 38, dunk), hy: lerp(-42, 26, dunk), ha: lerp(6, 48, dunk), blink: dunk > .9 && (t % .9 < .11) ? 1 : 0 }); c.restore(); } };
  actor(440, 2.55, true, 5, 0); const dk = keys(u, [[4.35, 0], [4.75, 1], [5.7, 1], [6.05, 0]]); actor(70, 2.5, false, 1, 0); actor(795, 2.8, false, 2, dk);
  // kabarcıklar
  c.save(); for (let i = 0; i < 44; i++) { const src = [[400, 210], [50, 90], [770, 90]][i % 3], life = 1.5, q = ((t * .7 + hash(i)) % life) / life, x = src[0] + (hash(i + 5) - .5) * 130 + Math.sin(t * 5 + i) * 9, y = wl + src[1] * (1 - q) + 10, r = 2.5 + hash(i + 8) * 6; c.strokeStyle = `rgba(235,255,250,${.65 * (1 - q)})`; c.lineWidth = 1.8; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.fillStyle = `rgba(255,255,255,${.35 * (1 - q)})`; c.beginPath(); c.arc(x - r * .3, y - r * .3, r * .35, 0, TAU); c.fill(); } if (dk > .5) for (let i = 0; i < 9; i++) { const q = (u - 4.8 - i * .09); if (q < 0 || q > .8) continue; c.strokeStyle = 'rgba(240,255,250,.8)'; c.lineWidth = 2; c.beginPath(); c.arc(930 - i * 5 + Math.sin(q * 12 + i) * 8, wl + 110 - q * 150, 4 + (i % 3) * 3, 0, TAU); c.stroke(); } c.restore();
  wpath(3); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 5; c.stroke(); wpath(15); c.strokeStyle = 'rgba(220,255,245,.35)'; c.lineWidth = 12; c.stroke(); wpath(-3); c.strokeStyle = 'rgba(30,110,120,.35)'; c.lineWidth = 3; c.stroke();
  motes(c, t, 26, '#d8fff0', { y0: wl + 80, y1: wl + 1200, a: .45, s0: 2, s1: 5 });
  // önce yalnız yüzey: su ayna gibi, altı görünmez; kamera dalınca açılır
  const sf = 1 - smooth(1.75, 2.55, u); if (sf > 0) {
    const [m, k] = e.main(); k.clearRect(0, 0, W, H); k.fillStyle = '#5fb8bd'; k.fillRect(0, 0, W, H); k.save(); k.translate(0, wl * 2 + 6); k.scale(1, -1); k.globalAlpha = .62; k.filter = 'blur(3px)'; k.drawImage(cv, 0, 0); k.restore(); k.globalAlpha = 1; k.filter = 'none';
    const q = k.createLinearGradient(0, wl, 0, H); q.addColorStop(0, 'rgba(190,235,225,.35)'); q.addColorStop(1, 'rgba(20,96,122,.72)'); k.fillStyle = q; k.fillRect(0, wl - 30, W, H);
    k.lineCap = 'round'; for (let i = 0; i < 60; i++) { const d = hash(i + 4), y = wl + 14 + d * d * 470, x = ((hash(i) * 1500 + t * (18 + 40 * d)) % 1500) - 200, l = 40 + 190 * d; k.strokeStyle = `rgba(240,255,250,${.14 + .22 * hash(i + 8)})`; k.lineWidth = 2 + d * 5; k.beginPath(); k.moveTo(x, y); k.quadraticCurveTo(x + l / 2, y + Math.sin(t * 1.4 + i) * 6 * d, x + l, y); k.stroke(); }
    c.save(); wpath(2); c.lineTo(W + 20, H + 20); c.lineTo(-20, H + 20); c.closePath(); c.clip(); c.globalAlpha = sf; c.drawImage(m, 0, 0); c.restore(); wpath(3); c.strokeStyle = `rgba(255,255,255,${.6 * sf})`; c.lineWidth = 4; c.stroke();
  }
  const zk = keys(u, [[3.9, 0], [5.0, 1]]); if (zk > 0) { const [c2v, c2] = e.main(), q = 1 + zk * .45; c2.imageSmoothingQuality = 'high'; c2.translate(800, wl + 40); c2.scale(q, q); c2.translate(-800 - zk * 86, -wl - 40 - zk * 30); c2.drawImage(cv, 0, 0); return e.grade(c2v, t, { sat: 1.12, con: .26, bloom: .5, vig: .38 }); }
  return e.grade(cv, t, { sat: 1.12, con: .26, bloom: .5, vig: .38 });
};

/* Yaz akşamı */
SC.aksam = (e, t) => {
  const S = SEASON.aksam, L = S.L, G = layers('aksam'), u = t - 50, d = drop(t, 54, 1000, 3.6, 95);
  const fl = c => { for (let i = 0; i < 9; i++) { const x = 150 + hash(i + 3) * 800 + u * 9, y = 1170 + hash(i + 11) * 560, k = lerp(.8, 1.7, (y - 1100) / 700); c.save(); c.translate(x, y + Math.sin(t + i) * 2); c.scale(k, k * .5); c.rotate(i * 1.9 + Math.sin(t * .5 + i) * .2); plume(c, 66, L); c.restore(); } };
  const cv = e.park({
    season: 'aksam', t, cam: { x: 540, y: 980, z: lerp(1.12, 1.0, smoother(0, 4, u)) }, actors: [isl(G), { x: 330 + u * 10, y: 1190, s: 1.08, contact: 92, wake: .6, fn: S_(t, L, { neck: neckMix('preen', 'relaxed', keys(u, [[2.0, 0], [3.0, 1]])), seed: 5, busk: .3, ruffle: 2 }) }, { x: 800 - u * 8, y: 1100, s: .84, flip: 1, contact: 92, wake: .5, fn: S_(t, L, { neck: NECK.proud, cob: 1, seed: 1 }) }, ...kids(t, L, [[560 + u * 10, 1230, 1.02, 0], [628 + u * 10, 1252, 1.02, 0], [500 + u * 10, 1268, 1.02, 0], [690 + u * 9, 1228, 1.0, 0]].map(q => [...q, .5, { fz: 1.3 }])), { x: 540 + d.dx, y: 1385, h: d.h + 4, s: 1.9, fn: c => { c.save(); if (t > 54) c.scale(1, .45); c.rotate(d.rot * 1.4 + .3); leaf(c, 'yaprak', 26, '#f0a93a'); c.restore(); } }],
    rings: [[540, 1385, t - 54, 1.4], [540, 1385, t - 54.35, .8]], water: { amp: .8, spark: 2.4, night: .4 }, people: (c, S) => people(c, S, 'aksam', t), willow: { n: 28, x0: 800, len: 660, wind: .8 }, under: fl, sky: c => birds(c, t, 7, 250 + u * 26, 460, 'rgba(50,30,60,.6)')
  });
  const c = cv.getContext('2d'); glow(c, e, 505, 716, cv, t, S, 540, lerp(1.12, 1, smoother(0, 4, u)), 980); motes(c, t, 26, '#ffd860', { y0: 850, y1: 1500, a: .85 });
  return e.grade(cv, t, { sat: 1.1, con: .24, bloom: .7, vig: .42, gain: '#fff4ec' });
};
function glow(c, e, x, y, cv, t, S, cx, z, cy) { c.save(); c.globalCompositeOperation = 'screen'; for (const lx of [505, 1090, -60]) { const f = e.tf({ x: cx, y: cy, z }, .88), X = lx * f[0] + f[1], Y = y * f[0] + f[2], g = c.createRadialGradient(X, Y, 0, X, Y, 170); g.addColorStop(0, 'rgba(255,214,140,.75)'); g.addColorStop(.25, 'rgba(255,190,110,.28)'); g.addColorStop(1, 'rgba(255,180,100,0)'); c.fillStyle = g; c.fillRect(X - 170, Y - 170, 340, 340); } c.restore(); }

/* SONBAHAR */
const AUT = ['#e8a33a', '#cf6a2a', '#f3c75a', '#a8482a', '#dd8431'];
SC.sonbahar = (e, t) => {
  const S = SEASON.sonbahar, L = S.L, G = layers('sonbahar'), u = t - 54, z = keys(u, [[2.4, 1], [7.4, 1.62]]), cx = keys(u, [[2.4, 540], [7.4, 610]]), cy = keys(u, [[2.4, 960], [7.4, 1120]]), v = 30;
  const J = (x, y, s, i, nk) => ({ x: x + v * u, y: y + bob(t, i * 2), s, contact: 92, wake: .9, fn: S_(t + i * 6, L, { neck: nk || neckMix('relaxed', 'proud', .5 + .5 * noise1(t * .3, i)), juv: 1, seed: 20 + i }) });
  const cv = e.park({
    season: 'sonbahar', t, cam: { x: cx, y: cy, z }, blur: z > 1.2 ? lerp(1.1, 3.4, inv(1.2, 1.62, z)) : 0,
    actors: [isl(G), { x: 640 + v * u, y: 1170 + bob(t, 1), s: 1.0, contact: 92, wake: 1, fn: S_(t, L, { neck: neckMix('proud', 'relaxed', .3), seed: 5 }) }, J(385, 1190, .95, 0), J(505, 1300, 1.05, 1), J(150, 1215, .96, 2), J(225, 1345, 1.08, 3, NECK.relaxed), { x: 880 - u * 6, y: 1040, s: .66, flip: 1, contact: 92, wake: .5, fn: S_(t, L, { neck: NECK.proud, cob: 1, seed: 1 }) }],
    rings: [[540, 1385, u, 1.4], [540, 1385, u - .4, .8]], water: { amp: 1.05, spark: 1.4 }, people: (c, S) => people(c, S, 'sonbahar', t), rays: 1.1, willow: { n: 24, x0: 810, len: 620, wind: 1.4 }, sway: 1.5, under: c => floating(c, 'yaprak', t, { n: 110, cols: AUT, s: 9 }), sky: c => birds(c, t, 9, 60 + u * 44, 400, 'rgba(70,60,60,.55)')
  });
  const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); falling(c, 'yaprak', t, { n: 52, cols: AUT, wind: 74, sp: 120, s0: 8, s1: 24 }); motes(c, t, 14, '#ffe0a0', { a: .5 });
  return e.grade(cv, t, { sat: 1.1, con: .24, bloom: .5, gain: '#fff6e6' });
};
export const FLAP = [63.7, 66.7];
SC.kanat = (e, t) => {
  const S = SEASON.sonbahar, L = { key: '#fff4dc', amb: '#a9a6bd', rim: '#fff0c8' }, u = t - 62, on = smoother(1.5, 1.95, u) * (1 - smoother(4.5, 4.95, u)), ph = (t - 63.7) * 1.55, beat = Math.cos(ph * TAU), gust = smooth(.2, 1.2, u) * (1 - smooth(4.6, 6, u)), cold = smooth(4.2, 6, u);
  const near = lerp(-168, lerp(-58, -136, .5 + .5 * beat), on), far = lerp(-160, lerp(-40, -98, .5 + .5 * Math.cos(ph * TAU - .25)), on), rise = on * (26 + 10 * Math.max(0, -Math.sin(ph * TAU)));
  const wing = on > .04 ? { near: [near, lerp(.12, .82 + .18 * Math.sin(ph * TAU), on)], far: [far, lerp(.1, .85, on)], len: lerp(96, 236, on) } : null;
  const nk = neckMix(neckMix('relaxed', 'alert', smooth(.2, 1.2, u)), { p: [[58, -26, 27], [82, -66, 20], [92, -112, 12.5], [96, -152, 10.4], [108, -184, 9.8], [129, -190, 10]], h: -4 }, on);
  const sh = on * 3; const x = 520, y = 1245, R = []; for (let i = 0; i < 6; i++) { const T = 63.95 + i / 1.55; if (t > T && T < 66.7) R.push([x + (i % 2 ? 60 : -60), y + 8, t - T, 1.1]); } R.push([540, 1385, t - 68, 1.3]);
  const d = drop(t, 68, 1150, 2.6, 60);
  const cv = e.park({
    season: 'sonbahar', t, cam: { x: 545 + noise1(t * 9, 1) * sh, y: lerp(1090, 1075, u / 6) + noise1(t * 9, 2) * sh, z: lerp(1.72, 1.6, smooth(1, 2, u)) }, blur: 4.4, rings: R, water: { amp: 1 + gust * .8, spark: 1.6 }, sway: 1 + gust * 3, people: (c, S) => people(c, S, 'sonbahar', t),
    actors: [{ x: 860, y: 1085, s: .84, flip: 1, contact: 92, fn: S_(t, L, { neck: NECK.alert, seed: 5 }) }, { x: 215, y: 1100, s: .8, contact: 92, fn: S_(t + 9, L, { neck: NECK.alert, juv: 1, seed: 22 }) }, { x, y: y + bob(t, 3), s: 1.42, contact: 92, fn: (c, r) => { c.save(); c.translate(-20, 0); c.rotate(-on * .30); c.translate(20, -rise * .4); swan(c, { t, L, neck: nk, juv: 1, seed: 21, wing, ruffle: 1 + gust * 2, full: on > .02, tail: on }); c.restore(); } },
    { x: 540 + d.dx, y: 1385, h: d.h, s: 1, refl: true, fn: c => { if (cold < .1) return; const g = c.createRadialGradient(0, 0, 0, 0, 0, 26); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(240,247,255,.7)'); g.addColorStop(1, 'rgba(230,242,255,0)'); c.fillStyle = g; c.fillRect(-26, -26, 52, 52); flake(c, 19, t); } }],
    under: c => { floating(c, 'yaprak', t, { n: 90, cols: AUT, s: 9 }); if (on > .1) for (let i = 0; i < 90; i++) { const T = .55, q = ((t * 1.3 + hash(i)) % T) / T, a = -PI * hash(i + 4), v = 90 + hash(i + 7) * 190, X = x + (i % 2 ? 1 : -1) * (105 + hash(i) * 60) + Math.cos(a) * v * q, Y = y + 4 + Math.sin(a) * v * q * .9 + 190 * q * q; if (Y > y + 20) continue; c.fillStyle = `rgba(255,248,230,${.85 * (1 - q) * on})`; c.beginPath(); c.ellipse(X, Y, 1.4 + hash(i + 2) * 3.4, 2 + hash(i + 2) * 4, 0, 0, TAU); c.fill(); } }
  });
  const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); falling(c, 'yaprak', t, { n: 70, cols: AUT, wind: 110 + 260 * .5, sp: 120, s0: 9, s1: 32, amt: (.45 + gust * .55) * (1 - cold) });
  if (gust > 0) { c.save(); c.strokeStyle = `rgba(255,250,235,${.28 * gust})`; c.lineCap = 'round'; for (let i = 0; i < 7; i++) { const q = ((t * .55 + hash(i * 3)) % 1), y0 = 380 + hash(i + 30) * 900, x0 = -500 + q * 2000; c.lineWidth = 2 + hash(i) * 2; c.beginPath(); for (let j = 0; j <= 20; j++) c.lineTo(x0 + j * 19, y0 + Math.sin(j * .3 + i + t * 2) * 20 * (j / 20)); c.stroke(); } c.restore(); }
  if (cold > 0) falling(c, 'kar', t, { n: 40, amt: cold, wind: 40, sp: 150, s0: 4, s1: 14 });
  return e.grade(cv, t, { sat: lerp(1.12, .8, cold), con: .24, bloom: .5, gain: mix('#fff6e6', '#dfeaff', cold) });
};
function flake(c, r, t) { c.save(); c.rotate(t * .8); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { c.rotate(TAU / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r); c.moveTo(0, -r * .55); c.lineTo(-r * .26, -r * .82); c.moveTo(0, -r * .55); c.lineTo(r * .26, -r * .82); c.stroke(); } c.restore(); }

/* KIŞ */
const winterFam = (t, L, k) => [[545, 1050, .68, 0, 5, 0], [925, 1062, .70, 1, 1, 0], [735, 1078, .70, 0, 21, 1], [395, 1112, .76, 0, 22, 1], [850, 1160, .84, 1, 23, 1], [575, 1182, .88, 0, 24, 1]].map((q, i) => ({ x: q[0], y: q[1] + bob(t, i) * .5, s: q[2], flip: q[3], contact: 92, fn: S_(t + i * 5, L, { neck: neckMix(i % 3 === 1 ? 'proud' : 'relaxed', 'sleep', i % 3 === 0 ? k : 0), cob: i === 1, juv: q[5], seed: q[4] }) }));
SC.kis = (e, t) => {
  const S = SEASON.kis, L = S.L, G = layers('kis'), u = t - 68, z = keys(u, [[1, 1], [6.4, 1.24]]), cy = keys(u, [[1, 960], [6.4, 1010]]), cx = keys(u, [[1, 540], [6.4, 620]]), fr = smoother(0, 3.2, u);
  const cv = e.park({ season: 'kis', t, cam: { x: cx, y: cy, z }, actors: [isl(G), ...winterFam(t, L, smooth(2, 4, u))], rings: [[540, 1385, u, 1.3 * (1 - fr)]], water: { amp: .5, spark: .6, ice: 1, pool: lerp(1500, 500, fr), pc: [665, 190], snowc: lerp(.2, .85, fr), night: .3 }, people: (c, S) => people(c, S, 'kis', t), willow: { n: 20, x0: 820, len: 600, wind: .5 }, sway: .5, mist: .35 });
  const c = cv.getContext('2d'); glow(c, e, 505, 716, cv, t, S, cx, z, cy); c.setTransform(1, 0, 0, 1, 0, 0); falling(c, 'kar', t, { n: 190, wind: 26, sp: 105, s0: 3, s1: 15 });
  return e.grade(cv, t, { sat: .96, con: .2, bloom: .5, gain: '#eef3ff', lift: '#081226', vig: .4 });
};
SC.uyku = (e, t) => {
  const S = SEASON.kis, u = t - 74, dawn = smoother(5.2, 9.4, u), L = { key: mix('#e4ebf8', '#fff0e0', dawn), amb: mix('#8296c0', '#b3b9d8', dawn), rim: '#fff' }, sl = i => smoother(.9 + i * .28, 2.3 + i * .28, u), near = smoother(2.9, 4.3, u), wake = smoother(8.0, 9.3, u), M = inv(6.3, 9.0, u);
  const N = (i, a = 'relaxed') => neckMix(neckMix(a, 'sleep', sl(i)), 'proud', i === 1 ? wake : 0), dx = near * 26;
  const snowcap = (k, w, y0) => c => { if (k <= 0) return; c.fillStyle = 'rgba(255,255,255,.92)'; c.beginPath(); c.moveTo(-w, y0 + 10); for (let j = 0; j <= 14; j++) { const q = j / 14; c.lineTo(lerp(-w, w * .5, q), y0 - Math.sin(q * PI) * (13 + noise1(j * .9, 3) * 5) * k); } c.quadraticCurveTo(w * .3, y0 + 4, w * .1, y0 + 6); c.quadraticCurveTo(-w * .4, y0 + 1, -w, y0 + 10); c.fill(); };
  const cap = smooth(3.5, 7, u) * (1 - smooth(7.6, 9, u) * .8);
  const cv = e.park({
    season: 'kis', t, cam: { x: 545, y: 1085, z: lerp(2.0, 2.2, smoother(0, 10, u)) }, blur: 5, water: { amp: .4, spark: .4 + dawn, ice: 1, pool: 400, pc: [545, 240], snowc: .8 }, people: (c, S) => people(c, S, 'kis', t), sway: .4,
    actors: [{ x: 395 + dx * .6, y: 1118, s: .98, contact: 92, fn: S_(t, L, { neck: N(0), seed: 5, blink: sl(0) > .8 ? 1 : 0, sway: 1 - sl(0) * .7, onBack: snowcap(cap, 78, -80) }) }, { x: 742 - dx, y: 1124, s: 1.0, flip: 1, contact: 92, fn: S_(t + 3, L, { neck: N(2, 'proud'), cob: 1, seed: 1, blink: sl(2) > .8 ? 1 : 0, sway: 1 - sl(2) * .7, onBack: snowcap(cap, 78, -80) }) },
    { x: 520 + dx * .2, y: 1218, s: 1.12, contact: 92, fn: c => swan(c, { t: t + 6, L, neck: N(1), juv: 1 - smooth(0, 1, M) * .94, molt: M, seed: 21, blink: sl(1) > .8 && wake < .5 ? 1 : 0, sway: 1 - sl(1) * .6 * (1 - wake), ruffle: .6 + 2 * Math.sin(M * PI), onBack: snowcap(cap * (1 - smooth(.1, .5, M)), 80, -82) }) }]
  });
  const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0);
  if (dawn < 1) { c.globalCompositeOperation = 'multiply'; c.fillStyle = rgb(mix('#b3bddc', '#ffffff', dawn)); c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; }
  if (dawn > 0) { lightLeak(c, t, '#ffc9a0', .5 * dawn); }
  for (let i = 0; i < 3; i++) { const q = ((t * .33 + i * .33) % 1), x = [330, 760, 520][i], y = [930, 940, 1120][i]; const g = c.createRadialGradient(x, y - q * 70, 0, x, y - q * 70, 36 + q * 50); g.addColorStop(0, `rgba(240,246,255,${.2 * Math.sin(q * PI) * near})`); g.addColorStop(1, 'rgba(240,246,255,0)'); c.fillStyle = g; c.fillRect(x - 100, y - 200, 200, 300); }
  if (M > 0 && M < 1.3) for (let i = 0; i < 16; i++) { const q = u - 6.4 - i * .14; if (q < 0 || q > 2.6) continue; c.save(); c.translate(330 + hash(i) * 330 + Math.sin(q * 2 + i) * 40 + q * 26, 1150 - hash(i + 4) * 120 - q * 70 + q * q * 34); c.rotate(q * 1.4 + i); c.globalAlpha = Math.min(1, (2.6 - q)); plume(c, 40 + hash(i + 2) * 26, L, i % 2 ? '#b5a89c' : '#c9beb4'); c.restore(); }
  c.globalAlpha = 1; falling(c, 'kar', t, { n: 130, wind: 14, sp: 82, s0: 4, s1: 21, a: lerp(.95, .7, dawn), amt: lerp(1, .3, dawn) }); motes(c, t, 18, '#ffe6c8', { a: dawn * .7 });
  return e.grade(cv, t, { sat: lerp(.82, 1.05, dawn), con: .24, bloom: lerp(.45, .6, dawn), gain: mix('#e6eeff', '#fff5ec', dawn), lift: '#0a1428', vig: .45 });
};
/* Çözülme */
const thawAct = (t, L, u) => [{ x: 215 + u * 9, y: 1085, s: .82, contact: 92, wake: .5, fn: S_(t, L, { neck: NECK.proud, cob: 1, seed: 1 }) }, { x: 860 - u * 6, y: 1160, s: .92, flip: 1, contact: 92, wake: .5, fn: S_(t + 5, L, { neck: NECK.proud, seed: 5 }) }, ...[[390, 1235, .84, 0], [665, 1290, .9, 1], [255, 1360, .96, 0], [815, 1420, 1.02, 1]].map((q, i) => ({ x: q[0] + (q[3] ? -5 : 5) * u, y: q[1] + bob(t, i), s: q[2], flip: q[3], contact: 92, wake: .4, fn: S_(t + i * 9, L, { neck: neckMix('proud', ['alert', 'relaxed', 'relaxed', 'alert'][i], .6), juv: .08, seed: 20 + i }) }))];
SC.cozulme = (e, t) => {
  const S = SEASON.kis, L = S.L, G = layers('kis'), u = t - 84;
  const cv = e.park({ season: 'kis', t, cam: { x: 540, y: 1000, z: keys(u, [[0, 1.14], [6, 1]]) }, actors: [isl(G), ...thawAct(t, L, u)], water: { amp: .55, spark: .8, ice: 1, pool: keys(u, [[0, 330], [2.4, 1500]]), pc: [540, 350], snowc: .7 }, sway: .5, mist: .7, willow: { n: 20, x0: 820, len: 600, wind: .5 } });
  const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); falling(c, 'kar', t, { n: 60, amt: 1 - smooth(0, 2, u), wind: 14, sp: 82, s0: 4, s1: 14 });
  return e.grade(cv, t, { sat: .98, bloom: .55, gain: '#fff4ee', lift: '#0a1626', vig: .4 });
};
SC.safak2 = (e, t) => {
  const S = SEASON.safak, L = S.L, G = layers('safak'), u = t - 84;
  const cv = e.park({ season: 'safak', t, cam: { x: 540, y: 1000, z: keys(u, [[0, 1.14], [6, 1]]) }, actors: [isl(G), ...thawAct(t, L, u), plumeActor(t, 90, 540, 1385, 2.0, PLUME, 1240, 3.6, 105)], rings: [[540, 1385, t - 90, 1.5], [540, 1385, t - 90.35, .8]], water: { amp: .62, spark: .8 }, mist: .8, rays: .7, people: (c, S) => people(c, S, 'safak', t), willow: { n: 22, x0: 800, len: 640, wind: .6 }, sky: c => birds(c, t, 5, 200 + u * 30, 330, 'rgba(40,55,75,.5)') });
  return e.grade(cv, t, { sat: 1.0, bloom: .6, gain: '#fff6ee', lift: '#0a1626', vig: .4 });
};
SC.yenidenbahar = (e, t) => springWide(e, t, 90, true);
