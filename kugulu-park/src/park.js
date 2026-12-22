// Kuğulu Park: katmanlı arka plan. Ağaç iskeletleri dört mevsimde aynı; yalnız yaprak, zemin ve ışık değişir.
import { TAU, PI, clamp, lerp, rng, noise1, mix, mul, rgb, hex, jitter, canvas, smooth, spline, ribbon, deg, hash } from './util.js';

export const SHORE = 905;          // karşı kıyı çizgisi (dünya koordinatı)
const X0 = -200, Y0 = -260, W = 1480, H = 1240, R = 1.25; // katman kapsamı

export const SEASON = {
  ilkbahar: {
    sky: ['#7fb7d6', '#b9dbe0', '#f3e3cf', '#ffe9d2'], haze: '#f4e6d6', city: '#a9bfcb', sun: [250, 520, '#fff3cf', .9],
    chestnut: ['#3f7440', '#74ab4a', '#b4d667', '#e4f0a4'], right: ['#b9617f', '#e58ea9', '#f8c0cf', '#fff0f3'], poplar: ['#6d9a55', '#a0c26a', '#d4e39a'], willow: ['#7fa644', '#b2cf5d', '#dcea94'],
    dens: .85, grass: ['#4d8246', '#7bab52', '#b2cf6e'], bush: ['#3f7440', '#74ab4a', '#b4d667'], bank: '#d9cdb8',
    L: { key: '#fff5e2', amb: '#b7c9e2', rim: '#fff6dd' }, deep: '#2f6f74', shallow: '#8cc4bd', spark: '#fff6df'
  },
  yaz: {
    sky: ['#3f93c6', '#7fc0dc', '#cfe9e6', '#f4f1d8'], haze: '#dff0e6', city: '#8fb4c4', sun: [850, 260, '#fffbe0', .8],
    chestnut: ['#1f5138', '#357544', '#6aa04a', '#b7cf68'], right: ['#235a3a', '#3f8048', '#7bb050', '#c3d872'], poplar: ['#2f6b46', '#4f8f50', '#94bb62'], willow: ['#4b8a44', '#7db052', '#bdd672'],
    dens: 1, grass: ['#3a7040', '#5f974a', '#9dbf5a'], bush: ['#1f5138', '#357544', '#6aa04a'], bank: '#e0d3b8',
    L: { key: '#fffbea', amb: '#a9cbe0', rim: '#fffce8' }, deep: '#176270', shallow: '#5fb9b2', spark: '#ffffff'
  },
  aksam: { // yaz akşamı
    sky: ['#3d3f74', '#a05a86', '#ee8a68', '#ffc987'], haze: '#ffb98a', city: '#8a5f80', sun: [610, 790, '#ffe2a0', 1.2],
    chestnut: ['#26283f', '#3d3a4c', '#6b5148', '#d08a52'], right: ['#2a2a42', '#443d50', '#7b5a4c', '#e09a5a'], poplar: ['#3c3a55', '#6b5260', '#c98660'], willow: ['#3a3a4c', '#66564e', '#d29a5c'],
    dens: 1, grass: ['#3a3a48', '#5c4f4e', '#a8785a'], bush: ['#26283f', '#3d3a4c', '#6b5148'], bank: '#c79a80', lit: 1,
    L: { key: '#ffd0a0', amb: '#9a86b8', rim: '#ffd9a0' }, deep: '#3c2f5c', shallow: '#d9806c', spark: '#ffe0a0'
  },
  sonbahar: {
    sky: ['#7fa3b4', '#c4cbbd', '#f2d3a0', '#ffd9a0'], haze: '#f6d8a8', city: '#b3a898', sun: [230, 600, '#ffedb8', 1.1],
    chestnut: ['#6e3520', '#ad5a24', '#e29233', '#ffd070'], right: ['#6d2420', '#ad3a28', '#e2683a', '#ffb060'], poplar: ['#a87222', '#dfa531', '#ffd968'], willow: ['#97842e', '#ccac40', '#f0d670'],
    dens: .72, grass: ['#6f7a3c', '#9a9648', '#c9b458'], bush: ['#6d5a26', '#a07a2c', '#d8a540'], bank: '#d8bf98',
    L: { key: '#ffe9c4', amb: '#b0b4cc', rim: '#fff0c8' }, deep: '#2b4a52', shallow: '#c59a5a', spark: '#ffe6a8'
  },
  kis: {
    sky: ['#4c6488', '#8199b8', '#c4cbd8', '#efd9d0'], haze: '#d5dbe6', city: '#8a9bb5', sun: [330, 700, '#ffe6d4', .6],
    chestnut: null, right: null, poplar: null, willow: ['#7a7480', '#9b96a2', '#dfe6ef'],
    dens: 0, grass: ['#b9c9de', '#dde7f2', '#ffffff'], bush: ['#8fa3bf', '#cfdcea', '#ffffff'], bank: '#dfe7f0', snow: 1, lit: 1,
    L: { key: '#f3f3fa', amb: '#a3b6d6', rim: '#ffffff' }, deep: '#2f4a68', shallow: '#93a9c4', spark: '#e8f2ff'
  },
  safak: { // açılış: soğuk, puslu şafak
    sky: ['#2f4766', '#5f7f98', '#b7b9bd', '#f0cdb4'], haze: '#c3c8cc', city: '#7f93a6', sun: [420, 760, '#ffe3c4', .9],
    chestnut: null, right: null, poplar: null, willow: ['#5d6a66', '#7f8f7e', '#b4bf9f'],
    dens: 0, grass: ['#4c6458', '#6d8468', '#9daa86'], bush: ['#3c5450', '#5b7466', '#8a9b80'], bank: '#a9aaa8', lit: 1, buds: 1,
    L: { key: '#f4e6da', amb: '#93a9c6', rim: '#ffe9d4' }, deep: '#28465a', shallow: '#8ea6b0', spark: '#ffeede'
  }
};

export function dab(c, x, y, r, rot, col, a = 1, asp = .55) { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.ellipse(x, y, r, r * asp, rot, 0, TAU); c.fill(); c.globalAlpha = 1; }
const pal4 = (P, u) => { u = clamp(u) * (P.length - 1); const i = Math.min(P.length - 2, Math.floor(u)); return mix(P[i], P[i + 1], u - i); };

function skeleton(x, y, len, ang, w, lvl, r, o, out) {
  const seg = [], n = 6; let px = x, py = y, a = ang;
  for (let i = 0; i <= n; i++) { seg.push([px, py, w * lerp(1, .62, i / n)]); a += (r() - .5) * .22 + (o.droop || 0) * .02 * (3 - lvl); px += Math.cos(a) * len / n; py += Math.sin(a) * len / n; }
  out.b.push({ seg, lvl }); const e = seg[n];
  if (lvl === 0) { out.tips.push([e[0], e[1]]); return; }
  const k = lvl > 2 ? 3 : 2 + (r() < .55 ? 1 : 0);
  for (let i = 0; i < k; i++) { const s = (i - (k - 1) / 2) / Math.max(1, k - 1) * 2; skeleton(e[0], e[1], len * (o.sh || .74) * (.85 + r() * .3), a + s * (o.sp || .5) + (r() - .5) * .25, w * .6, lvl - 1, r, o, out); }
  if (lvl < (o.lv || 4) && r() < .7) { const m = seg[3]; skeleton(m[0], m[1], len * .6, a + (r() < .5 ? -1 : 1) * (.6 + r() * .4), w * .42, Math.max(0, lvl - 2), r, o, out); }
}
function paintTree(c, S, x, y, o) {
  const r = rng(o.seed), sk = { b: [], tips: [] }; skeleton(x, y, o.len, -PI / 2 + (o.lean || 0), o.w, o.lv, r, o, sk);
  const L = S.L, bark = mul(mix('#5a4538', S.haze, o.hz || .1), mix(L.key, L.amb, .5)), P = o.pal;
  const cx = sk.tips.reduce((a, b) => a + b[0], 0) / sk.tips.length, cy = sk.tips.reduce((a, b) => a + b[1], 0) / sk.tips.length;
  const RX = Math.max(...sk.tips.map(q => Math.abs(q[0] - cx))) + 30, RY = Math.max(...sk.tips.map(q => Math.abs(q[1] - cy))) + 30;
  const mk = (n, front) => {
    const D = []; if (!P) return D;
    for (const q of sk.tips) for (let i = 0; i < n * S.dens; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * o.cl, dx = Math.cos(a) * d, dy = Math.sin(a) * d * .82, X = q[0] + dx, Y = q[1] + dy;
      const lit = .5 + (-dx * .35 - dy * .75) / o.cl * .42 + (-(X - cx) / RX * .22 - (Y - cy) / RY * .3) + (r() - .5) * .3 + (front ? .06 : -.28);
      D.push([X, Y, o.leaf * (.6 + r() * .8), r() * PI, lit]);
    } return D.sort((a, b) => a[4] - b[4]);
  };
  const put = D => { for (const d of D) dab(c, d[0], d[1], d[2], d[3], rgb(jitter(mix(pal4(P, d[4]), S.haze, o.hz || 0), r, 7)), .92); };
  put(mk(o.nb || 16, false));
  for (const b of sk.b) { // dallar
    ribbon(c, b.seg); c.fillStyle = rgb(mix(bark, '#20161a', .18)); c.fill();
    if (b.lvl > 1) { c.save(); ribbon(c, b.seg); c.clip(); c.strokeStyle = rgb(mix(bark, L.key, .45), .6); c.lineWidth = b.seg[0][2] * .7; c.beginPath(); b.seg.forEach((p, i) => c.lineTo(p[0] - p[2] * .9, p[1])); c.stroke(); c.restore(); }
    if (S.snow) { c.strokeStyle = rgb('#fbfdff', .95); c.lineWidth = Math.max(1.1, b.seg[0][2] * .55); c.beginPath(); b.seg.forEach((p, i) => { const f = p[0] - p[2] * .1, g = p[1] - p[2] * .85; i ? c.lineTo(f, g) : c.moveTo(f, g); }); const dx = Math.abs(b.seg[6][0] - b.seg[0][0]), dy = Math.abs(b.seg[6][1] - b.seg[0][1]); if (dx > dy * .35) c.stroke(); }
  }
  if (S.buds || S.snow) for (const q of sk.tips) for (let i = 0; i < (S.snow ? 5 : 7); i++) dab(c, q[0] + (r() - .5) * 26, q[1] + (r() - .5) * 22, S.snow ? 2.6 + r() * 3 : 1.8 + r() * 1.6, 0, S.snow ? '#fbfdff' : rgb(o.bud || '#b9a08c'), .85, .7);
  put(mk(o.nf || 20, true));
  if (o.candles && P) for (let i = 0; i < 46; i++) { const q = sk.tips[(r() * sk.tips.length) | 0], X = q[0] + (r() - .5) * 60, Y = q[1] - 10 + (r() - .5) * 40; for (let j = 0; j < 9; j++) dab(c, X + (r() - .5) * (9 - j) * 1.1, Y - j * 2.6, 2.6, r(), rgb(j % 3 ? '#fff7ee' : '#f7c9c4'), .95, .8); }
  return sk;
}
function poplar(c, S, x, y, h, w, seed, hz) {
  const r = rng(seed), P = S.poplar, L = S.L, bark = mix(mul('#8a7a6c', L.amb), S.haze, hz);
  c.strokeStyle = rgb(bark); c.lineWidth = w * .1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 3, y - h * .92); c.stroke();
  for (let i = 0; i < 34; i++) { const u = .16 + i / 34 * .8, yy = y - h * u, s = i % 2 ? 1 : -1, l = w * .55 * Math.sin(PI * Math.pow(u, .8)) + 6; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, yy); c.quadraticCurveTo(x + s * l * .5, yy - l * .5, x + s * l * .7, yy - l * 1.7); c.stroke(); if (S.snow) { c.strokeStyle = 'rgba(250,252,255,.75)'; c.beginPath(); c.moveTo(x, yy - 1.5); c.quadraticCurveTo(x + s * l * .5, yy - l * .5 - 1.5, x + s * l * .62, yy - l * 1.3); c.stroke(); c.strokeStyle = rgb(bark); } }
  if (!P) return; const D = [];
  for (let i = 0; i < 620 * (S.dens * .4 + .6); i++) { const u = Math.pow(r(), .9), wd = w * .5 * Math.sin(PI * Math.pow(clamp(.08 + u * .9), .72)), dx = (r() - .5) * 2 * wd; D.push([x + dx, y - h * (.1 + u * .92), 4.5 + r() * 5, -PI / 2 + (r() - .5) * .9, .5 - dx / wd * .34 + (r() - .5) * .5]); }
  D.sort((a, b) => a[4] - b[4]); for (const d of D) dab(c, d[0], d[1], d[2], d[3], rgb(jitter(mix(pal4(P, d[4]), S.haze, hz), r, 6)), .9);
}
function pine(c, S, x, y, h, seed, hz) {
  const r = rng(seed), base = mix(mul(S.snow ? '#3c5a5c' : '#2c5a48', S.L.key), S.haze, hz);
  for (let k = 0; k < 11; k++) { const u = k / 11, yy = y - h * u, w = h * .23 * (1 - u) + 5; for (let i = 0; i < 26; i++) { const dx = (r() - .5) * 2 * w; dab(c, x + dx, yy + Math.abs(dx) * .32 - r() * h * .06, 9 + r() * 6, dx > 0 ? .5 : PI - .5, rgb(jitter(mix(base, '#0f2530', .2 * r()), r, 6)), .95, .35); } if (S.snow) for (let i = 0; i < 16; i++) { const dx = (r() - .5) * 1.9 * w; dab(c, x + dx, yy + Math.abs(dx) * .3 - h * .055, 7 + r() * 6, dx > 0 ? .45 : PI - .45, 'rgba(248,251,255,.95)', .95, .38); } }
}
function block(c, S, x, y, w, h, r, hz, k) {
  const base = mix(mul(['#e7d8c4', '#d9c6b0', '#cfd3d2', '#e5cdb8', '#c9bfb4'][k % 5], S.L.key), S.city, hz);
  c.fillStyle = rgb(base); c.fillRect(x, y - h, w, h); c.fillStyle = rgb(mix(base, S.city, .5)); c.fillRect(x + w * .72, y - h, w * .28, h);
  c.fillStyle = S.snow ? '#eef3fa' : rgb(mix(mul('#b5674b', S.L.key), S.city, hz + .06)); if (k % 2) { c.beginPath(); c.moveTo(x - 4, y - h); c.lineTo(x + w * .2, y - h - 16); c.lineTo(x + w * .8, y - h - 16); c.lineTo(x + w + 4, y - h); c.fill(); } else c.fillRect(x - 3, y - h - 5, w + 6, 6);
  const nx = Math.max(2, Math.round(w / 19)), ny = Math.round(h / 24);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const lit = S.lit && r() < .45; const X = x + (i + .5) * w / nx - 4.5, Y = y - h + 11 + j * 24; c.fillStyle = lit ? rgb(mix('#ffd489', S.city, hz * .35), .95) : rgb(mix(mul('#5d7488', S.L.amb), S.city, hz * .9)); c.fillRect(X, Y, 9, 12); if (i % 2 === 0) { c.fillStyle = rgb(mix(base, '#ffffff', .25)); c.fillRect(X - 3, Y + 12, 15, 3.4); } }
}
function atakule(c, S, x, y, h) { // siluet: ince gövde, dönen kapsül, anten
  const hz = .5, col = mix(mul('#d8dadd', S.L.key), S.city, hz), dk = mix(col, S.city, .6);
  c.fillStyle = rgb(col); c.beginPath(); c.moveTo(x - 13, y); c.lineTo(x - 7, y - h * .74); c.lineTo(x + 7, y - h * .74); c.lineTo(x + 13, y); c.fill();
  c.fillStyle = rgb(dk); c.beginPath(); c.moveTo(x + 2, y); c.lineTo(x + 2, y - h * .74); c.lineTo(x + 7, y - h * .74); c.lineTo(x + 13, y); c.fill();
  const cy = y - h * .78; c.fillStyle = rgb(dk); c.beginPath(); c.moveTo(x - 9, cy + 20); c.lineTo(x - 30, cy + 3); c.lineTo(x + 30, cy + 3); c.lineTo(x + 9, cy + 20); c.fill();
  c.fillStyle = rgb(col); c.beginPath(); c.ellipse(x, cy, 33, 13, 0, 0, TAU); c.fill(); c.fillStyle = S.lit ? '#ffdf9c' : rgb(mix('#6d8698', S.city, .4)); c.fillRect(x - 31, cy - 4, 62, 5);
  c.fillStyle = rgb(col); c.beginPath(); c.ellipse(x, cy - 7, 25, 12, 0, PI, TAU); c.fill(); c.fillRect(x - 5, cy - 34, 10, 18); c.fillStyle = rgb(dk); c.fillRect(x - 1.4, cy - 34 - h * .2, 2.8, h * .2);
}
function bush(c, S, x, y, w, h, seed) { const r = rng(seed), P = S.bush, D = []; for (let i = 0; i < w * 1.5; i++) { const a = r() * PI, d = Math.sqrt(r()), dx = Math.cos(a) * d, dy = -Math.sin(a) * d; D.push([x + dx * w / 2, y + dy * h, 4 + r() * 4, r() * PI, .4 - dy * .5 - dx * .15 + (r() - .5) * .4]); } D.sort((a, b) => a[4] - b[4]); for (const d of D) dab(c, d[0], d[1], d[2], d[3], rgb(jitter(pal4(P, d[4]), r, 7)), .95, .65); }

export function lamp(c, S, x, y, h) {
  const col = mul('#33383f', S.L.key); c.strokeStyle = rgb(col); c.fillStyle = rgb(col); c.lineWidth = 4.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke(); c.fillRect(x - 6, y - 10, 12, 10); c.fillRect(x - 4, y - h * .5, 8, 4);
  c.beginPath(); c.moveTo(x - 9, y - h); c.lineTo(x + 9, y - h); c.lineTo(x + 12, y - h - 21); c.lineTo(x - 12, y - h - 21); c.closePath(); c.fillStyle = S.lit ? '#ffe2a0' : 'rgba(235,240,235,.85)'; c.fill(); c.strokeStyle = rgb(col); c.lineWidth = 2; c.stroke(); c.beginPath(); c.moveTo(x - 15, y - h - 21); c.lineTo(x, y - h - 34); c.lineTo(x + 15, y - h - 21); c.closePath(); c.fillStyle = S.snow ? '#fbfdff' : rgb(col); c.fill();
}
export function bench(c, S, x, y) {
  const wd = mul('#8d5a35', S.L.key), ir = mul('#2e3238', S.L.key);
  c.strokeStyle = rgb(ir); c.lineWidth = 4; for (const dx of [-46, 46]) { c.beginPath(); c.moveTo(x + dx, y); c.lineTo(x + dx, y - 24); c.lineTo(x + dx - 3, y - 52); c.stroke(); }
  for (const [dy, h] of [[-52, 7], [-42, 7], [-32, 6]]) { c.fillStyle = rgb(wd); c.fillRect(x - 58, y + dy, 113, h); if (S.snow && dy === -52) { c.fillStyle = '#fbfdff'; c.beginPath(); c.roundRect(x - 60, y + dy - 6, 117, 8, 4); c.fill(); } }
  c.fillStyle = rgb(mix(wd, S.L.key, .2)); c.fillRect(x - 60, y - 25, 118, 6); if (S.snow) { c.fillStyle = '#fbfdff'; c.beginPath(); c.roundRect(x - 62, y - 30, 122, 7, 3.5); c.fill(); }
}

// Kuğu evi: x,y taban ortası, s ölçek
export function hut(c, S, x, y, s, seed = 3) {
  const r = rng(seed), L = S.L; c.save(); c.translate(x, y); c.scale(s, s);
  const wood = mul('#b07a48', mix(L.key, L.amb, .2)), dk = mul('#6d452a', mix(L.key, L.amb, .5));
  c.fillStyle = rgb(dk); c.fillRect(-50, -10, 100, 12); // platform
  for (let i = 0; i < 10; i++) { const xx = -42 + i * 8.4; c.fillStyle = rgb(jitter(mix(wood, dk, .1 + i / 10 * .45), r, 9)); c.fillRect(xx, -62, 8.6, 54); c.fillStyle = rgb(dk, .5); c.fillRect(xx, -62, 1, 54); }
  c.fillStyle = rgb(mix(wood, dk, .25)); c.beginPath(); c.moveTo(-42, -61); c.lineTo(0, -98); c.lineTo(42, -61); c.fill();
  for (let i = 0; i < 4; i++) { c.strokeStyle = rgb(dk, .45); c.lineWidth = 1; c.beginPath(); c.moveTo(-34 + i * 10, -66 - i * 8); c.lineTo(34 - i * 10, -66 - i * 8); c.stroke(); }
  const g = c.createLinearGradient(0, -48, 0, -8); g.addColorStop(0, S.lit ? '#ffb95c' : '#2a1d18'); g.addColorStop(1, S.lit ? '#c26a30' : '#4a3426'); c.fillStyle = g; c.beginPath(); c.moveTo(-17, -8); c.lineTo(-17, -32); c.arc(0, -32, 17, PI, 0); c.lineTo(17, -8); c.fill();
  c.strokeStyle = rgb(mix(wood, '#ffffff', .25)); c.lineWidth = 3; c.beginPath(); c.moveTo(-17, -8); c.lineTo(-17, -32); c.arc(0, -32, 17, PI, 0); c.lineTo(17, -8); c.stroke();
  const roof = mul('#9c4a34', L.key); // çatı
  for (const sd of [-1, 1]) { c.fillStyle = rgb(sd < 0 ? roof : mix(roof, dk, .5)); c.beginPath(); c.moveTo(0, -108); c.lineTo(sd * 56, -58); c.lineTo(sd * 51, -51); c.lineTo(0, -96); c.fill(); if (S.snow) { c.fillStyle = sd < 0 ? '#ffffff' : '#dfe8f4'; c.beginPath(); c.moveTo(0, -118); c.quadraticCurveTo(sd * 34, -92, sd * 60, -62); c.quadraticCurveTo(sd * 58, -54, sd * 52, -57); c.lineTo(0, -103); c.fill(); } }
  c.restore();
}
export function island(c, S, x, y, s) { const r = rng(8); c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = rgb(mul(S.snow ? '#e8eff8' : '#8a7a5e', S.L.amb)); c.beginPath(); c.ellipse(0, -2, 118, 12, 0, 0, TAU); c.fill();
  for (let i = 0; i < 300; i++) { const dx = (r() - .5) * 2, X = dx * 112, Y = -4 - r() * 9 * Math.sqrt(1 - dx * dx); dab(c, X, Y, 4 + r() * 4, -PI / 2 + (r() - .5), rgb(jitter(pal4(S.grass, .3 + r() * .7), r, 8)), .95, .35); }
  if (!S.snow) for (let i = 0; i < 40; i++) { const X = (i % 2 ? 1 : -1) * (62 + r() * 48), h = 18 + r() * 34; c.strokeStyle = rgb(jitter(pal4(S.willow, r()), r, 8)); c.lineWidth = 1.8; c.beginPath(); c.moveTo(X, -4); c.quadraticCurveTo(X + 2, -h * .6, X + (r() - .5) * 18, -h); c.stroke(); }
  c.restore(); }

const cache = {};
export function layers(name) {
  if (cache[name]) return cache[name]; const S = SEASON[name], mk = f => { const [cv, c] = canvas(W * R, H * R); c.scale(R, R); c.translate(-X0, -Y0); f(c); return cv; };
  const G = { S, name };
  G.sky = mk(c => {
    const g = c.createLinearGradient(0, Y0, 0, SHORE - 40); S.sky.forEach((k, i) => g.addColorStop(i / (S.sky.length - 1), k)); c.fillStyle = g; c.fillRect(X0, Y0, W, H);
    const [sx, sy, sc, sa] = S.sun, sg = c.createRadialGradient(sx, sy, 0, sx, sy, 620); sg.addColorStop(0, rgb(sc, .95 * Math.min(1, sa))); sg.addColorStop(.12, rgb(sc, .5 * sa)); sg.addColorStop(.4, rgb(sc, .18 * sa)); sg.addColorStop(1, rgb(sc, 0)); c.fillStyle = sg; c.fillRect(X0, Y0, W, H);
    const r = rng(name.length * 31 + 7);
    for (let k = 0; k < 9; k++) { const cx = lerp(X0, X0 + W, r()), cy = lerp(-160, 520, r()), w = 130 + r() * 230; for (let i = 0; i < 70; i++) { const u = (r() - .5) * 2, X = cx + u * w, Y = cy + (r() - .8) * 34 * (1 - u * u); dab(c, X, Y, 18 + r() * 42, (r() - .5) * .2, rgb(mix(S.sky[3], '#ffffff', name === 'aksam' ? .05 : .5)), .06, .34); } }
    if (name === 'safak' || name === 'aksam') for (let i = 0; i < 60; i++) dab(c, lerp(X0, X0 + W, r()), lerp(Y0, 260, r()), .8 + r(), 0, '#fff', .25 + r() * .5, 1);
  });
  G.city = mk(c => {
    const r = rng(12); c.fillStyle = rgb(mix(S.haze, S.bush[1], .25)); c.fillRect(X0, 868, W, 200); atakule(c, S, 640, 760, 345);
    let x = X0; let k = 0; while (x < X0 + W) { const w = 58 + r() * 62; block(c, S, x, 880, w, 170 + r() * 120, r, .62, k++); x += w + 3; }
    x = X0 + 20; while (x < X0 + W) { const w = 70 + r() * 60; block(c, S, x, 890, w, 105 + r() * 90, r, .4, k++); x += w + 8 + r() * 26; }
    const g = c.createLinearGradient(0, 520, 0, 900); g.addColorStop(0, rgb(S.haze, 0)); g.addColorStop(1, rgb(S.haze, .72)); c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.fillRect(X0, Y0, W, H); c.globalCompositeOperation = 'source-over';
  });
  G.back = mk(c => {
    [[-120, 420, 74], [-30, 500, 84], [430, 380, 66], [492, 455, 76], [735, 400, 68], [800, 470, 80], [868, 390, 70], [1130, 470, 84], [1210, 410, 74]].forEach((q, i) => poplar(c, S, q[0], 884, q[1], q[2], 60 + i, .3));
    pine(c, S, 575, 884, 235, 5, .22); pine(c, S, 1030, 884, 280, 6, .22);
    const g = c.createLinearGradient(0, 640, 0, 890); g.addColorStop(0, rgb(S.haze, 0)); g.addColorStop(1, rgb(S.haze, .42)); c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.fillRect(X0, Y0, W, H); c.globalCompositeOperation = 'source-over';
  });
  G.left = mk(c => paintTree(c, S, 118, 880, { seed: 21, len: 172, w: 21, lv: 4, sp: .52, sh: .72, cl: 62, leaf: 9.5, nb: 13, nf: 17, pal: S.chestnut, candles: name === 'ilkbahar', hz: .04 }));
  G.right = mk(c => paintTree(c, S, 985, 880, { seed: 34, len: 128, w: 15, lv: 4, sp: .56, sh: .74, cl: 50, leaf: 7.5, nb: 13, nf: 18, pal: S.right, hz: .04, lean: -.08, bud: '#e2a0ae' }));
  G.bank = mk(c => {
    const r = rng(77);
    bush(c, S, 30, 884, 150, 46, 1); bush(c, S, 560, 880, 190, 40, 2); bush(c, S, 700, 882, 130, 52, 3); bush(c, S, 1120, 884, 230, 58, 4); bush(c, S, -120, 884, 170, 60, 5);
    let g = c.createLinearGradient(0, 850, 0, 900); g.addColorStop(0, rgb(S.grass[0])); g.addColorStop(1, rgb(S.grass[1])); c.fillStyle = g; c.beginPath(); c.moveTo(X0, 872); for (let x = X0; x <= X0 + W; x += 40) c.lineTo(x, 869 + noise1(x * .01, 3) * 5); c.lineTo(X0 + W, 902); c.lineTo(X0, 902); c.fill();
    c.fillStyle = rgb(mul(S.bank, S.L.key), .9); c.beginPath(); c.moveTo(X0, 884); c.quadraticCurveTo(400, 874, X0 + W, 885); c.lineTo(X0 + W, 892); c.quadraticCurveTo(400, 884, X0, 893); c.fill(); // yol
    for (let i = 0; i < 2600; i++) { const x = lerp(X0, X0 + W, r()), y = r() < .5 ? lerp(868, 880, r()) : lerp(891, 900, r()); dab(c, x, y, 2 + r() * 3.4, -PI / 2 + (r() - .5) * .9, rgb(jitter(pal4(S.grass, r()), r, 8)), .9, .32); }
    if (name === 'ilkbahar') for (let i = 0; i < 260; i++) { const x = lerp(X0, X0 + W, r()), y = 896 + r() * 4; c.strokeStyle = '#5c9448'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 11); c.stroke(); dab(c, x, y - 13, 3.4, PI / 2, ['#e8433f', '#ffcf43', '#f3719a', '#fff'][(r() * 4) | 0], 1, .72); }
    if (name === 'sonbahar') for (let i = 0; i < 900; i++) dab(c, lerp(X0, X0 + W, r()), lerp(872, 901, r()), 2.4 + r() * 3, r() * PI, rgb(jitter(pal4(S.chestnut, .3 + r() * .7), r, 14)), .95, .6);
    for (let x = X0; x < X0 + W; x += 34) { const w = 33, h = 12 + r() * 2; const k = mul(jitter(S.snow ? '#dfe6ee' : '#cbbfac', r, 9), mix(S.L.key, S.L.amb, .35)); c.fillStyle = rgb(k); c.beginPath(); c.roundRect(x, 897, w, h, 3); c.fill(); c.fillStyle = rgb(mix(k, '#ffffff', S.snow ? .9 : .35)); c.fillRect(x + 1, 896, w - 2, S.snow ? 6 : 2.6); c.fillStyle = rgb(mul(k, '#8a8f9c'), .7); c.fillRect(x, 906, w, 5); }
    lamp(c, S, 505, 886, 158); lamp(c, S, 1090, 886, 150); lamp(c, S, -60, 886, 150); bench(c, S, 330, 890);
    c.strokeStyle = rgb(mul('#3a4146', S.L.key), .85); c.lineWidth = 2; for (let x = 560; x < 960; x += 17) { c.beginPath(); c.moveTo(x, 898); c.lineTo(x, 880); c.stroke(); } c.beginPath(); c.moveTo(556, 881); c.lineTo(956, 881); c.moveTo(556, 890); c.lineTo(956, 890); c.stroke();
    if (S.snow) { c.strokeStyle = '#fff'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(556, 879); c.lineTo(956, 879); c.stroke(); }
  });
  G.isl = (() => { const [cv, c] = canvas(300 * 2, 190 * 2); c.scale(2, 2); c.translate(150, 170); island(c, S, 0, 0, 1); hut(c, S, 6, -9, .98); return cv; })();
  return cache[name] = G;
}
export const blit = (c, cv) => c.drawImage(cv, X0, Y0, W, H);
export { pal4 };
