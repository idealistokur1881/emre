// Kodla çizilen kuğu. Birim uzay: sağa bakar, su çizgisi y=0, gövde ~220 birim.
import { TAU, PI, clamp, lerp, deg, rng, noise1, mix, mul, rgb, hex, spline, ribbon, smooth } from './util.js';

export const NECK = {
  proud: { p: [[58, -26, 27], [84, -58, 20], [80, -102, 12.5], [62, -138, 10.2], [68, -170, 9.6], [91, -181, 10]], h: 14 },
  relaxed: { p: [[58, -26, 27], [88, -54, 20], [92, -92, 12.5], [74, -120, 10.4], [76, -147, 9.8], [98, -157, 10]], h: 18 },
  alert: { p: [[58, -26, 27], [80, -62, 19], [80, -108, 12], [76, -150, 10], [80, -186, 9.6], [100, -196, 10]], h: 4 },
  heart: { p: [[58, -26, 27], [90, -54, 20], [90, -98, 12.5], [88, -140, 10.4], [112, -167, 9.8], [137, -150, 10]], h: 80 },
  low: { p: [[58, -26, 27], [90, -44, 20], [112, -62, 13], [126, -86, 10.6], [146, -98, 9.8], [168, -92, 10]], h: 24 },
  dip: { p: [[58, -26, 27], [92, -44, 20], [122, -40, 13], [142, -14, 10.6], [150, 26, 9.8], [152, 62, 10]], h: 82 },
  preen: { p: [[58, -26, 27], [86, -58, 20], [84, -104, 12.5], [62, -134, 10.4], [34, -132, 9.8], [18, -110, 10]], h: 118 },
  sleep: { p: [[58, -26, 27], [84, -54, 21], [80, -86, 14], [54, -103, 11.5], [24, -100, 11], [2, -90, 11]], h: 164 },
  brood: { p: [[58, -26, 27], [88, -52, 20], [90, -86, 12.8], [74, -112, 10.6], [80, -138, 9.8], [102, -146, 10]], h: 22 },
};
export const neckMix = (a, b, t) => { a = typeof a === 'string' ? NECK[a] : a; b = typeof b === 'string' ? NECK[b] : b; return { p: a.p.map((q, i) => q.map((v, j) => lerp(v, b.p[i][j], t))), h: lerp(a.h, b.h, t) }; };

const BASE = { white: '#fffefb', juv: '#a99b8e', black: '#34333b' };
// ışık: key (doğrudan), amb (gölge), rim (kontur ışığı)
export function palette(base, L) {
  const b = hex(base), dark = (b[0] + b[1] + b[2]) / 3 < 90;
  return {
    light: mul(b, L.key), mid: mul(mix(b, '#c9d3e2', dark ? .02 : .2), mix(L.key, L.amb, .4)),
    shade: mul(mix(b, '#9db0cf', dark ? .06 : .3), L.amb), deep: mul(mix(b, dark ? '#0c0c14' : '#66779e', .55), L.amb),
    rim: mix(mul(mix(b, '#ffffff', .5), L.rim), L.rim, dark ? .15 : .35), dark, L
  };
}
export const DAY = { key: '#fffaf0', amb: '#c3cfe6', rim: '#fffdf2' };

export function moltPal(k, L) { const Q = {}; return i => { const h = ((i * 47 + 13) % 41) / 41 * .8, u = Math.round(clamp((k - h) / .2) * 6); return Q[u] || (Q[u] = palette(mix(BASE.juv, BASE.white, u / 6), L)); }; }
export function feather(c, x0, y0, x1, y1, w, bend, col, edge, lit, lw = 1) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  const m = (t, s) => [x0 + dx * t + nx * (bend * Math.sin(PI * t) + s), y0 + dy * t + ny * (bend * Math.sin(PI * t) + s)];
  c.beginPath(); c.moveTo(x0, y0);
  c.bezierCurveTo(...m(.3, -w * .55), ...m(.8, -w * .62), ...m(1, 0)); c.bezierCurveTo(...m(.86, w * .6), ...m(.3, w * .5), x0, y0); c.closePath();
  c.fillStyle = col; c.fill();
  if (edge) { c.beginPath(); c.moveTo(...m(.22, w * .36)); c.bezierCurveTo(...m(.5, w * .5), ...m(.86, w * .55), ...m(1, 0)); c.strokeStyle = edge; c.lineWidth = lw * 1.5; c.stroke(); }
  if (lit) { c.beginPath(); c.moveTo(...m(.3, -w * .34)); c.bezierCurveTo(...m(.55, -w * .46), ...m(.8, -w * .5), ...m(.98, -w * .05)); c.strokeStyle = lit; c.lineWidth = lw; c.stroke(); }
}

function bodyPath(c, tail = 0, full = false) {
  c.beginPath(); c.moveTo(92, 4);
  c.bezierCurveTo(106, -14, 106, -46, 78, -64);
  c.bezierCurveTo(40, -78, -20, -82, -66, -62);
  c.bezierCurveTo(-92, -52, -112, -52 - tail * 6, -134, -58 - tail * 12);
  c.bezierCurveTo(-124, -38 - tail * 4, -112, -18, -90, 2);
  if (full) { c.bezierCurveTo(-70, 30, -20, 42, 20, 40); c.bezierCurveTo(58, 38, 84, 28, 92, 4); }
  else { c.bezierCurveTo(-60, 9, 60, 9, 92, 4); }
  c.closePath();
}

// kapalı / kabartılmış kanat (busk 0..1)
function foldedWing(c, P0, busk, ruffle, t, fp) {
  let P = P0;
  const n = 13, b = busk, A = P.light, B = P.mid, S = P.shade;
  const tipCurve = u => { // alt kenardan üst kenara tüy uçları
    const pts = [[-52, -14], [-88, -26 - 6 * b], [-122, -52 - 16 * b], [-104, -72 - 34 * b], [-66, -84 - 52 * b], [-22, -90 - 58 * b], [18, -86 - 44 * b]];
    const f = clamp(u) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), k = f - i, p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    return [0, 1].map(d => .5 * (2 * p1[d] + (p2[d] - p0[d]) * k + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * k * k + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * k * k * k));
  };
  const flut = i => ruffle * noise1(t * 3.1 + i * .7, 5) * 4;
  // zemin
  c.beginPath(); c.moveTo(66, -44); c.bezierCurveTo(60, -78 - 20 * b, 20, -90 - 44 * b, -20, -84 - 48 * b); c.bezierCurveTo(-70, -78 - 40 * b, -96, -64 - 18 * b, -116, -54 - 14 * b); c.bezierCurveTo(-86, -30, -40, -12, 6, -14); c.bezierCurveTo(44, -16, 64, -26, 66, -44); c.closePath();
  const g = c.createLinearGradient(0, -92 - 40 * b, 0, -10); g.addColorStop(0, rgb(A)); g.addColorStop(.55, rgb(B)); g.addColorStop(1, rgb(S)); c.fillStyle = g; c.fill();
  // uzun tüyler: üstten alta değil, alttan üste bindir
  for (let i = n - 1; i >= 0; i--) {
    if (fp) { P = fp(i); }
    const u = i / (n - 1), tip = tipCurve(u), r0 = [lerp(8, 34, u), lerp(-24, -58 - 10 * b, u)];
    const col = mix(P.shade, P.light, .16 + .84 * Math.pow(u, .75)), y = flut(i);
    feather(c, r0[0], r0[1], tip[0] - 4, tip[1] + y, lerp(17, 27, Math.sin(u * PI)), lerp(-7, 13 * (b + .25), u), rgb(col), rgb(P.deep, .34), rgb(P.light, .75), 1);
  }
  // örtü tüyleri
  for (let r = 0; r < 4; r++) for (let i = 6; i >= 0; i--) {
    if (fp) P = fp(20 + r * 7 + i);
    const u = (i + (r % 2) * .5) / 6.5, k = 1 - r * .22, tip = tipCurve(clamp(u * .96 + .02));
    const o = [44, -46 - 6 * b], x1 = lerp(o[0], tip[0], .66 * k), y1 = lerp(o[1], tip[1], .7 * k) + flut(i + r * 9) * .5;
    const x0 = lerp(o[0], x1, .42), y0 = lerp(o[1], y1, .42);
    const col = mix(P.shade, P.light, .34 + .66 * u + r * .04);
    feather(c, x0, y0, x1, y1, 17 - r * 2.4, 3, rgb(col), rgb(P.deep, .2), rgb(P.light, .55), .9);
  }
  // omuz yumuşatma
  const g2 = c.createRadialGradient(46, -52 - 8 * b, 3, 46, -50, 38); g2.addColorStop(0, rgb(A, 1)); g2.addColorStop(.6, rgb(A, .75)); g2.addColorStop(1, rgb(A, 0));
  c.save(); c.beginPath(); c.moveTo(70, -40); c.bezierCurveTo(64, -80 - 20 * b, 20, -92 - 44 * b, -10, -84 - 40 * b); c.lineTo(0, -20); c.closePath(); c.clip(); c.fillStyle = g2; c.fillRect(0, -140, 90, 140); c.restore();
}

// açık kanat: ang = kol açısı (derece, -90 yukarı), spread = yelpaze 0..1
export function openWing(c, P, S0, ang, len, spread, side = 1, under = false) {
  const a = deg(ang), e = [S0[0] + Math.cos(a + .28) * len * .34, S0[1] + Math.sin(a + .28) * len * .34];
  const w = [e[0] + Math.cos(a - .22) * len * .36, e[1] + Math.sin(a - .22) * len * .36], tip = [w[0] + Math.cos(a - .05) * len * .22, w[1] + Math.sin(a - .05) * len * .22];
  const arm = u => u < .34 ? [lerp(S0[0], e[0], u / .34), lerp(S0[1], e[1], u / .34)] : u < .7 ? [lerp(e[0], w[0], (u - .34) / .36), lerp(e[1], w[1], (u - .34) / .36)] : [lerp(w[0], tip[0], (u - .7) / .3), lerp(w[1], tip[1], (u - .7) / .3)];
  const back = a - side * PI * .56, A = under ? P.mid : P.light, B = under ? P.shade : P.mid, D = under ? P.deep : P.shade;
  const N = 24;
  const dir = u => lerp(back, a - side * .02, Math.pow(u, 1.7) * spread + u * .12 * (1 - spread));
  const L = u => len * (u < .66 ? lerp(.44, .5, u / .66) : lerp(.5, .66, Math.sin((u - .66) / .34 * PI * .62)));
  for (let i = 0; i < N; i++) { // birincil + ikincil tüyler
    const u = i / (N - 1), r = arm(u), d = dir(u), l = L(u);
    const col = mix(D, A, .3 + .5 * u + .2 * ((i * 7) % 3) / 3);
    feather(c, r[0], r[1], r[0] + Math.cos(d) * l, r[1] + Math.sin(d) * l, len * lerp(.105, .078, u), side * len * .03, rgb(col), rgb(P.deep, .4), rgb(P.light, .7), len * .006);
  }
  for (let r = 0; r < 3; r++) for (let i = 0; i < 17; i++) { // örtüler
    const u = i / 16 * .96, q = arm(u), d = dir(u), l = L(u) * (.6 - r * .17), col = mix(B, A, .3 + r * .25 + .2 * u);
    feather(c, q[0], q[1], q[0] + Math.cos(d) * l, q[1] + Math.sin(d) * l, len * .085, side * len * .015, rgb(col), rgb(P.deep, .2), rgb(P.light, .6), len * .005);
  }
  ribbon(c, spline([[S0[0], S0[1], len * .085], [e[0], e[1], len * .06], [w[0], w[1], len * .042], [tip[0], tip[1], len * .012]], 8)); c.fillStyle = rgb(A); c.fill();
}

function head(c, P, o) {
  const J = o.juv || 0, bl = o.kind === 'black', s = o.headScale || 1; c.scale(s, s);
  // gaga
  const bill = bl ? mix('#e23b32', '#e23b32', 1) : mix('#f0822d', '#8d7f80', J), bk = mul(bill, P.L.key), bd = mul(mix(bill, '#7b1f10', .4), P.L.amb);
  c.beginPath(); c.moveTo(8, -7.5); c.bezierCurveTo(16, -8, 24, -3.5, 33, -1.2); c.bezierCurveTo(41, .3, 45, 2.6, 44, 5.2); c.bezierCurveTo(40, 7.6, 24, 7.6, 9, 7.2); c.closePath();
  const g = c.createLinearGradient(0, -8, 0, 8); g.addColorStop(0, rgb(bk)); g.addColorStop(.62, rgb(bk)); g.addColorStop(1, rgb(bd)); c.fillStyle = g; c.fill();
  c.strokeStyle = rgb(bd, .9); c.lineWidth = 1; c.beginPath(); c.moveTo(13, 4.4); c.quadraticCurveTo(28, 4.6, 43, 4.6); c.stroke();
  if (bl) { c.strokeStyle = rgb(mul('#fff4ee', P.L.key)); c.lineWidth = 3; c.beginPath(); c.moveTo(35.5, -.6); c.lineTo(36, 6.8); c.stroke(); }
  else { c.fillStyle = rgb('#2a2024', lerp(.95, .55, J)); c.beginPath(); c.ellipse(42.6, 4.4, 2.9, 2.5, .1, 0, TAU); c.fill(); }
  c.fillStyle = rgb('#2a2024', .8); c.beginPath(); c.ellipse(25, -1, 3, 1.1, .2, 0, TAU); c.fill();
  // kafa
const hp = () => { c.beginPath(); c.moveTo(-14, 0); c.bezierCurveTo(-14, -9, -8, -14.8, 1, -14.4); c.bezierCurveTo(8, -13.4, 13, -8, 13, -2); c.bezierCurveTo(13, 5, 7, 11, -3, 11); c.bezierCurveTo(-10, 11, -14, 7, -14, 0); c.closePath(); };
  hp(); c.fillStyle = rgb(mix(P.mid, P.light, .72)); c.fill(); c.save(); hp(); c.clip();
  let h = c.createLinearGradient(0, -2, 2, 13); h.addColorStop(0, rgb(P.shade, 0)); h.addColorStop(1, rgb(P.shade, .8)); c.fillStyle = h; c.fillRect(-20, -20, 40, 40);
  h = c.createRadialGradient(-1, -11, 1, -1, -9, 14); h.addColorStop(0, rgb(P.light, 1)); h.addColorStop(1, rgb(P.light, 0)); c.fillStyle = h; c.fillRect(-20, -20, 40, 40); c.restore();
  if (!bl) { // siyah yüz ve topuz
    c.fillStyle = rgb(mix('#1d1a20', '#6d6266', J * .7), .96); c.beginPath(); c.moveTo(3.4, -5.6); c.quadraticCurveTo(10, -9.5, 12, -9.2); c.quadraticCurveTo(15, -5, 14.4, 7.4); c.quadraticCurveTo(11, 3, 3.4, -4.4); c.closePath(); c.fill();
    const kr = lerp(o.cob ? 6.6 : 4.4, 0, J); if (kr > .5) { c.beginPath(); c.ellipse(13.2, -8.2, kr, kr * .82, -.5, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(12.4, -10.6, kr * .4, kr * .2, -.5, 0, TAU); c.fill(); }
  } else { c.fillStyle = rgb(bill); c.beginPath(); c.moveTo(4.6, -5); c.quadraticCurveTo(10, -8.6, 13, -7); c.lineTo(12, 5); c.closePath(); c.fill(); }
  // göz
  const bk0 = o.blink || 0;
  if (bk0 < .9) { c.fillStyle = bl ? '#8f1d18' : '#17131a'; c.beginPath(); c.ellipse(1.6, -5.4, 2.5, 2.5 * (1 - bk0), 0, 0, TAU); c.fill(); if (bl) { c.fillStyle = '#120d10'; c.beginPath(); c.arc(1.7, -5.4, 1.3, 0, TAU); c.fill(); } c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.arc(2.4, -6.2, .8, 0, TAU); c.fill(); }
  else { c.strokeStyle = rgb(P.deep); c.lineWidth = 1.2; c.beginPath(); c.moveTo(-1, -5); c.quadraticCurveTo(1.6, -3.4, 4.2, -5); c.stroke(); }
}

/* swan(ctx, o)
 kind: 'white'|'black'; juv 0..1 (gri yavru); neck:{p,h}; busk 0..1; wing:{near:[ang,spread], far:[ang,spread], len} ; L ışık; t */
export function swan(c, o) {
  const t = o.t || 0, L = o.L || DAY, juv = o.juv || 0, base = o.kind === 'black' ? BASE.black : mix(BASE.white, BASE.juv, juv);
  const P = palette(base, L), nk = o.neck || NECK.proud, busk = o.busk || 0, full = !!o.full, seed = o.seed || 0;
  const sway = (o.sway ?? 1);
  const pts = nk.p.map((q, i) => { const k = Math.pow(i / 5, 1.6) * sway; return [q[0] + noise1(t * .55, seed + 1) * 5 * k, q[1] + noise1(t * .47, seed + 2) * 3.4 * k, q[2] * (o.neckW || 1)]; });
  const S = spline(pts, 12), hd = pts[5], hAng = deg(nk.h + noise1(t * .6, seed + 3) * 3.5 * sway);
  c.save(); c.lineCap = c.lineJoin = 'round';
  if (!full) { c.beginPath(); c.moveTo(-600, -900); c.lineTo(700, -900); c.lineTo(700, 2); c.lineTo(96, 3); c.quadraticCurveTo(0, 9, -92, 2.4); c.lineTo(-600, 2); c.closePath(); c.clip(); }
  // uzak kanat
  if (o.wing) openWing(c, P, [34, -62], o.wing.far[0], o.wing.len * .94, o.wing.far[1], 1, true);
  else if ((o.buskFar ?? busk) > .02) { c.save(); c.translate(10, -5 * (o.buskFar ?? busk)); const Q = { ...P, light: P.mid, mid: P.shade }; foldedWing(c, Q, o.buskFar ?? busk, 1, t + 3); c.restore(); }
  if (o.headOnly) { ribbon(c, S); c.fillStyle = rgb(mix(P.mid, P.light, .72)); c.fill(); c.save(); ribbon(c, S); c.clip(); const q = c.createLinearGradient(-60, -100, -90, -50); q.addColorStop(0, rgb(P.light, .9)); q.addColorStop(1, rgb(P.shade, .8)); c.fillStyle = q; c.fillRect(-400, -400, 800, 800); c.restore(); c.translate(hd[0], hd[1]); c.rotate(hAng); head(c, P, o); c.restore(); return; }
  // kuyruk
  const tw = o.tail ?? noise1(t * .8, seed + 6) * .5;
  for (let i = 0; i < 5; i++) feather(c, -72, -46 + i * 3, -136 + i * 5, -62 + i * 9 - tw * 8, 13, -3, rgb(mix(P.shade, P.light, .9 - i * .16)), rgb(P.deep, .35), rgb(P.light, .6), 1);
  // gövde
  bodyPath(c, tw * .5, full);
  const g = c.createLinearGradient(20, -84, 0, full ? 42 : 8); g.addColorStop(0, rgb(P.light)); g.addColorStop(.42, rgb(P.mid)); g.addColorStop(.82, rgb(P.shade)); g.addColorStop(1, rgb(mix(P.shade, P.deep, .45))); c.fillStyle = g; c.fill();
  c.save(); c.clip();
  const cg = c.createRadialGradient(80, -46, 4, 74, -34, 52); cg.addColorStop(0, rgb(P.light, .95)); cg.addColorStop(1, rgb(P.light, 0)); c.fillStyle = cg; c.fillRect(0, -100, 130, 130);
  const r = rng(41 + seed); c.lineWidth = 1.1; // göğüs ve karın tüy dokusu
  for (let i = 0; i < 70; i++) { const x = lerp(96, -80, r()), y = lerp(-52, full ? 34 : 4, Math.pow(r(), .7)), l = 6 + r() * 7; c.strokeStyle = r() < .5 ? rgb(P.light, .5) : rgb(P.deep, .15); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - l * .5, y + 3, x - l, y + 1.5); c.stroke(); }
  if (juv > .15) for (let i = 0; i < 26; i++) { c.fillStyle = rgb(i % 2 ? '#7d6f66' : '#d8cdc2', .16 * Math.min(1, juv * 1.4)); c.beginPath(); c.ellipse(lerp(92, -90, r()), lerp(-60, 0, r()), 10 + r() * 10, 4 + r() * 4, -.3, 0, TAU); c.fill(); }
  c.restore();
  const behind = nk.h > 128; // uykuda baş kanadın üstünde
  const drawNeck = () => {
    ribbon(c, S); const ng = c.createLinearGradient(56, 0, 108, 0); const nx = pts[3][0];
    const ng2 = c.createLinearGradient(nx - 14, -100, nx + 16, -104); ng2.addColorStop(0, rgb(mix(P.shade, P.mid, .25))); ng2.addColorStop(.5, rgb(P.mid)); ng2.addColorStop(1, rgb(P.light)); c.fillStyle = rgb(mix(P.mid, P.light, .72)); c.fill();
    c.save(); ribbon(c, S); c.clip(); // gölge/ışık kenarları
    const N = S.map((p, i) => { const a0 = S[Math.max(0, i - 1)], b0 = S[Math.min(S.length - 1, i + 1)]; let dx = b0[0] - a0[0], dy = b0[1] - a0[1]; const l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; });
    const strip = (o0, o1, col, al) => { // o: -1 sırt, +1 boğaz; köke doğru incelir
      c.beginPath(); for (let i = 6; i < S.length; i++) { const p = S[i]; c.lineTo(p[0] - N[i][0] * p[2] * -o0, p[1] - N[i][1] * p[2] * -o0); }
      for (let i = S.length - 1; i >= 6; i--) { const p = S[i], k = smooth(6, 22, i), q = lerp(o0, o1, k); c.lineTo(p[0] + N[i][0] * p[2] * q, p[1] + N[i][1] * p[2] * q); } c.closePath(); c.fillStyle = rgb(col, al); c.fill(); };
    for (let j = 0; j < 5; j++) strip(1.1, .72 - j * .24, P.shade, .15); strip(1.1, .74, P.deep, .12);
    for (let j = 0; j < 4; j++) strip(-1.1, -.3 - j * .16, P.light, .3); strip(-1.1, -.84, P.rim, .55 * (P.dark ? .35 : 1));
    if (juv > .15) { const r2 = rng(9 + seed); for (let i = 0; i < 22; i++) { const p = S[(r2() * S.length) | 0]; c.fillStyle = rgb(i % 2 ? '#7d6f66' : '#e2d8cd', .15 * Math.min(1, juv * 1.4)); c.beginPath(); c.ellipse(p[0], p[1], 7, 4, r2() * 3, 0, TAU); c.fill(); } }
    c.restore(); c.lineCap = 'round';
    // boyun kökünü göğse erit
    const bg = c.createRadialGradient(72, -40, 6, 70, -36, 40); bg.addColorStop(0, rgb(mix(P.mid, P.light, .72), .95)); bg.addColorStop(1, rgb(P.mid, 0)); c.save(); bodyPath(c, 0, full); c.clip(); c.fillStyle = bg; c.fillRect(20, -90, 90, 80); c.restore();
  };
  const drawHead = () => { c.save(); c.translate(hd[0], hd[1]); c.rotate(hAng); if (Math.cos(hAng) < 0) c.scale(1, -1); head(c, P, o); c.restore(); };
  if (o.between) o.between(c);
  if (!behind || o.between) { drawNeck(); }
  if (!o.wing) { c.save(); bodyPath(c, 0, full); c.clip(); for (let i = 0; i < 4; i++) { c.fillStyle = rgb(P.deep, .1); c.beginPath(); c.ellipse(-6, -22 + i * 1.5, 84 - i * 6, 17 - i * 3, .1, 0, TAU); c.fill(); } c.restore(); }
  if (o.wing) openWing(c, P, [26, -58], o.wing.near[0], o.wing.len, o.wing.near[1], 1, false);
  else foldedWing(c, P, busk, o.ruffle ?? .6, t, o.molt !== undefined ? moltPal(o.molt, L) : null);
  if (o.onBack) o.onBack(c); // sırtta yavru
  if (behind && o.between) drawHead();
  else if (behind) {
    drawNeck(); drawHead();
    // gaganın üstünü örten kanat tüyleri
    for (let i = 0; i < 6; i++) feather(c, 14 - i * 5, -56 - i * 2, -46 - i * 6, -76 - i * 4.4 + noise1(t * .5 + i, 2), 22, 6, rgb(mix(P.mid, P.light, .5 + i * .08)), rgb(P.deep, .26), rgb(P.light, .7), 1);
  } else drawHead();
  c.restore();
  return { head: hd, ang: hAng };
}

// Yavru kuğu (tüy yumağı). Gövde ~56 birim.
export function cygnet(c, o = {}) {
  const t = o.t || 0, L = o.L || DAY, P = palette(o.base || '#cfc8c2', L), seed = o.seed || 0, r = rng(77 + seed);
  c.save(); c.lineCap = 'round';
  if (!o.full) { c.beginPath(); c.rect(-200, -300, 400, 301.5); c.clip(); }
  const nod = noise1(t * 1.6, seed) * 2.2, hx = (o.hx ?? 22) + nod, hy = (o.hy ?? -42) + noise1(t * 1.9, seed + 4) * 1.6, ha = deg((o.ha ?? 6) + nod * 2);
  const blob = (x, y, rx, ry, rot, g) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = g; c.fill(); };
  const fuzz = (x, y, rx, ry, n, l, seed2) => { const q = rng(seed2); n *= o.fz || 1; for (let i = 0; i < n; i++) { const a = q() * TAU, k = .7 + q() * .3, px = x + Math.cos(a) * rx * k, py = y + Math.sin(a) * ry * k, da = a + (q() - .5) * .9; c.strokeStyle = rgb(mix(P.shade, P.light, clamp(.5 - Math.sin(a) * .5 + (q() - .5) * .4)), .6); c.lineWidth = (.5 + q() * .6) / Math.sqrt(o.fz || 1); c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(da) * l, py + Math.sin(da) * l * .9); c.stroke(); } };
  // kuyruk
  if (!o.hatch) { c.beginPath(); c.moveTo(-22, -14); c.quadraticCurveTo(-36, -18, -40, -25); c.quadraticCurveTo(-32, -8, -20, -4); c.fillStyle = rgb(P.mid); c.fill(); }
  let g = c.createLinearGradient(0, -32, 0, 8); g.addColorStop(0, rgb(P.light)); g.addColorStop(.5, rgb(P.mid)); g.addColorStop(1, rgb(P.shade));
  if (o.hatch) { g = c.createLinearGradient(-16, -20, 16, 10); g.addColorStop(0, rgb(P.light)); g.addColorStop(.55, rgb(P.mid)); g.addColorStop(1, rgb(P.shade)); blob(0, 8, 17, 24, 0, g); fuzz(0, 8, 16.6, 23.4, 200, 4, 5 + seed); }
  else { blob(-2, -10, 28, 19, -.08, g); fuzz(-2, -10, 27.4, 18.4, 230, 4, 5 + seed); }
  // boyun
  ribbon(c, spline(o.hatch ? [[0, 0, 14], [1, -10, 10], [hx - 2, hy + 4, 9]] : [[13, -14, 12], [18, -26, 8.6], [hx - 3, hy + 6, 7.8]], 8)); c.fillStyle = rgb(mix(P.mid, P.light, .35)); c.fill();
  // küçük kanat
  const fl = (o.flap || 0) * 16; if (!o.hatch) { c.save(); c.translate(-2, -16); c.rotate(-.15 - fl * .03); g = c.createLinearGradient(0, -8, 0, 10); g.addColorStop(0, rgb(P.light)); g.addColorStop(1, rgb(mix(P.mid, P.shade, .5))); c.beginPath(); c.moveTo(12, -4); c.quadraticCurveTo(-2, -13 - fl, -22, -2 - fl); c.quadraticCurveTo(-8, 9, 12, -4); c.fillStyle = g; c.fill(); c.strokeStyle = rgb(P.deep, .3); c.lineWidth = 1; c.beginPath(); c.moveTo(-22, -2 - fl); c.quadraticCurveTo(-8, 9, 10, -3); c.stroke(); c.restore(); }
  // kafa
  c.save(); c.translate(hx, hy); c.rotate(ha);
  g = c.createRadialGradient(-2, -5, 1, 0, 0, 14); g.addColorStop(0, rgb(P.light)); g.addColorStop(.6, rgb(mix(P.light, P.mid, .6))); g.addColorStop(1, rgb(P.shade));
  blob(0, 0, 12.2, 11.2, 0, g); fuzz(0, 0, 11.8, 10.8, 150, 2.8, 31 + seed);
  const bl = mul('#5b5560', L.key), hb = o.hatch ? .8 : 1; c.save(); c.scale(hb, hb); c.beginPath(); c.moveTo(8, -3.4); c.quadraticCurveTo(16, -3, 22, .6); c.quadraticCurveTo(22, 3.4, 18, 3.6); c.lineTo(7, 4.6); c.closePath(); c.fillStyle = rgb(bl); c.fill();
  if (o.open) { c.beginPath(); c.moveTo(8, 3); c.lineTo(19 - o.open, 4 + o.open * 4); c.lineTo(8, 7); c.closePath(); c.fillStyle = rgb(mul('#7a4a4a', L.key)); c.fill(); }
  c.restore();
  c.fillStyle = rgb(bl, .85); c.beginPath(); c.moveTo(6, -3.6); c.quadraticCurveTo(12, -4.6, 13, -2.4); c.lineTo(12, 4.6); c.quadraticCurveTo(9, 2, 6, -3.6); c.fill();
  const bk = o.blink || 0; if (bk < .8) { c.fillStyle = '#15121a'; c.beginPath(); c.ellipse(3.4, -2.8, 2.7, 2.8 * (1 - bk), 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(4.3, -3.8, .95, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(2.5, -1.7, .5, 0, TAU); c.fill(); } else { c.strokeStyle = '#3a333c'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(1, -2.4); c.quadraticCurveTo(3.4, -.8, 6, -2.4); c.stroke(); }
  c.restore(); c.restore();
}

// Tek tüy: düşen motif
export function plume(c, len, L = DAY, base = '#ffffff') {
  const P = palette(base, L), r = rng(5); c.save(); c.lineCap = 'round';
  const q = t => [lerp(-len / 2, len / 2, t), Math.sin(t * PI) * -len * .13];
  c.beginPath(); c.moveTo(...q(.08)); c.bezierCurveTo(-len * .25, -len * .36, len * .3, -len * .36, len * .52, -len * .01); c.bezierCurveTo(len * .3, len * .13, -len * .2, len * .13, ...q(.08)); c.closePath();
  const g = c.createLinearGradient(0, -len * .3, 0, len * .15); g.addColorStop(0, rgb(P.light)); g.addColorStop(1, rgb(P.shade)); c.fillStyle = g; c.fill();
  for (let i = 0; i < 46; i++) { const u = .12 + i / 46 * .84, p = q(u), s = i % 2 ? 1 : -1, l = len * .17 * Math.sin(Math.pow(u, .8) * PI) * (.8 + r() * .5); c.strokeStyle = rgb(i % 3 ? P.light : P.deep, i % 3 ? .8 : .3); c.lineWidth = len * .008; c.beginPath(); c.moveTo(...p); c.quadraticCurveTo(p[0] + l * .5, p[1] + s * l * .5, p[0] + l * .95, p[1] + s * l); c.stroke(); }
  for (let i = 0; i < 9; i++) { const u = .02 + r() * .12, p = q(u), a = r() * TAU; c.strokeStyle = rgb(P.light, .8); c.lineWidth = len * .006; c.beginPath(); c.moveTo(...p); c.quadraticCurveTo(p[0] + Math.cos(a) * len * .05, p[1] + Math.sin(a) * len * .06, p[0] + Math.cos(a + .5) * len * .1, p[1] + Math.sin(a + .5) * len * .1); c.stroke(); }
  c.strokeStyle = rgb(mix(P.shade, '#d8c9a8', .4)); c.lineWidth = len * .012; c.beginPath(); c.moveTo(-len * .6, len * .03); c.quadraticCurveTo(-len * .1, -len * .16, len * .5, -len * .01); c.stroke(); c.restore();
}

// Hav: yuvayı döşeyen yumuşak tutam
export function tuft(c, R, L = DAY, seed = 1) {
  const P = palette('#ffffff', L), r = rng(seed * 13 + 1); c.save(); c.lineCap = 'round'; const g = c.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, rgb(P.light, .95)); g.addColorStop(.5, rgb(P.light, .55)); g.addColorStop(1, rgb(P.light, 0)); c.fillStyle = g; c.fillRect(-R, -R, R * 2, R * 2);
  for (let i = 0; i < 90; i++) { const a = r() * TAU, l = R * (.5 + r() * .65), b = a + (r() - .5) * 1.4; c.strokeStyle = rgb(mix(P.shade, P.light, clamp(.55 - Math.sin(a) * .5 + (r() - .5) * .4)), .7); c.lineWidth = Math.max(.7, R * .018); c.beginPath(); c.moveTo(Math.cos(a) * R * .1, Math.sin(a) * R * .1); c.quadraticCurveTo(Math.cos(a) * l * .6, Math.sin(a) * l * .6, Math.cos(b) * l, Math.sin(b) * l); c.stroke(); } c.restore();
}
