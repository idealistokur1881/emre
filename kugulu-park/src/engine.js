import { GL } from './gl.js';
import { layers, blit, SHORE, SEASON, pal4, dab } from './park.js';
import { TAU, PI, clamp, lerp, rng, noise1, mix, mul, rgb, hex, canvas, smooth, hash } from './util.js';
export const W = 1080, H = 1920;
const v3 = c => hex(c).map(v => v / 255);

export class Engine {
  constructor() { this.gl = new GL(W, H);[this.bg, this.b] = canvas(W, H);[this.rf, this.r] = canvas(W, H);[this.lo, this.l] = canvas(W / 2, H / 2);[this.bl, this.bx] = canvas(W / 8, H / 8);[this.sm, this.s] = canvas(W / 4, H / 4); this.pool = []; this.k = 0; }
  begin() { this.k = 0; }
  main() { if (!this.pool[this.k]) this.pool[this.k] = canvas(W, H); const m = this.pool[this.k++]; m[1].setTransform(1, 0, 0, 1, 0, 0); m[1].globalAlpha = 1; m[1].globalCompositeOperation = 'source-over'; m[1].filter = 'none'; return m; }
  tf(cam, p) { const z = 1 + (cam.z - 1) * p, cx = 540 + (cam.x - 540) * p, cy = 960 + (cam.y - 960) * p; return [z, 540 - cx * z, 960 - cy * z]; }
  set(c, f) { c.setTransform(f[0], 0, 0, f[0], f[1], f[2]); }
  background(c, o, G) { // gökyüzü -> kıyı
    const cam = o.cam, t = o.t, sw = o.sway ?? 1;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = G.S.sky[0]; c.fillRect(0, 0, W, H);
    this.set(c, this.tf(cam, .12)); blit(c, G.sky); o.sky && o.sky(c, G);
    this.set(c, this.tf(cam, .32)); blit(c, G.city); c.fillStyle = rgb(mix(G.S.haze, G.S.bush[1], .3)); c.fillRect(-300, 975, 1700, 500);
    const put = (cv, p, bx, a, ph) => { const f = this.tf(cam, p), k = Math.sin(t * .9 + ph) * a * sw + noise1(t * 1.7, ph) * a * .7 * sw; c.setTransform(f[0], 0, f[0] * k, f[0], f[1] - f[0] * k * 884, f[2]); blit(c, cv); };
    put(G.back, .58, 0, .006, 0); put(G.right, .88, 985, .007, 2.1); put(G.left, .88, 118, .006, 4.4);
    this.set(c, this.tf(cam, .88)); blit(c, G.bank); o.people && o.people(c, G.S);
  }
  // cfg: season,t,cam,actors[{x,y,s,flip,h,fn}],rings[[x,y,age,str]],water{},blur,sky(),people(),over(c,tf,S)
  park(o) {
    const G = layers(o.season), S = G.S, cam = o.cam, w = o.water || {}, [cv, c] = this.main(), b = this.b, r = this.r;
    this.background(b, o, G); b.setTransform(1, 0, 0, 1, 0, 0);
    const f88 = this.tf(cam, .88), f = this.tf(cam, 1), ys = Math.round((SHORE + 4) * f88[0] + f88[2]);
    let src = this.bg;
    if (o.blur) { const k = o.blur, lw = Math.round(W / k), lh = Math.round(H / k), s = this.sm.getContext('2d'); this.sm.width = lw; this.sm.height = lh; s.imageSmoothingQuality = 'high'; s.filter = 'blur(1.1px)'; s.drawImage(this.bg, 0, 0, lw, lh); s.filter = 'none'; b.imageSmoothingQuality = 'high'; b.drawImage(this.sm, 0, 0, W, H); }
    // yansıma
    r.setTransform(1, 0, 0, 1, 0, 0); r.globalAlpha = 1; const g = r.createLinearGradient(0, ys, 0, Math.max(ys * 2, H)); g.addColorStop(0, S.sky[2]); g.addColorStop(1, S.sky[0]); r.fillStyle = g; r.fillRect(0, 0, W, H);
    r.save(); r.translate(0, ys * 2); r.scale(1, -1); r.drawImage(src, 0, 0); r.restore();
    if (ys * 2 < H) { let top = src, tw = W, th = 2; // kadraj üstünden taşan yansıma: geniş planda satır yumuşatılır ki yıldız gibi tek noktalar çizgiye dönüşmesin
      if (!o.blur) { top = this.ust ||= Object.assign(document.createElement('canvas'), { width: 18, height: 1 }); tw = 18; th = 1; const u = top.getContext('2d'); u.imageSmoothingQuality = 'high'; u.drawImage(src, 0, 0, W, 6, 0, 0, 18, 1); }
      r.drawImage(top, 0, 0, tw, th, 0, ys * 2 - 1, W, H - ys * 2 + 2); const q = r.createLinearGradient(0, ys * 2, 0, H + 200); q.addColorStop(0, rgb(S.sky[0], 0)); q.addColorStop(1, rgb(S.sky[0], .8)); r.fillStyle = q; r.fillRect(0, ys * 2, W, H); }
    const A = (o.actors || []).slice().sort((p, q) => p.y - q.y);
    const place = (x, a, up) => { const s = (a.s || 1) * f[0], X = a.x * f[0] + f[1], Y = a.y * f[0] + f[2], h = (a.h || 0) * f[0]; x.setTransform((a.flip ? -1 : 1) * s, 0, 0, up ? s : -s * .94, X, Y + (up ? -h : h * .94)); };
    for (const a of A) if (a.refl !== false) { r.save(); place(r, a, false); a.fn(r, true); r.restore(); }
    // su
    const rg = new Float32Array(40); (o.rings || []).filter(q => q[2] >= 0 && q[2] < 6).slice(0, 10).forEach((q, i) => { rg.set([q[0] * f[0] + f[1], q[1] * f[0] + f[2], q[2], q[3] * Math.exp(-q[2] * .55)], i * 4); });
    const sun = S.sun, fs = this.tf(cam, .12);
    this.gl.run('water', [['R', this.rf]], { ys, t: o.t, z: f[0], cx: cam.x, amp: w.amp ?? 1, spark: w.spark ?? 1, sunx: sun[0] * fs[0] + fs[1], night: w.night ?? 0, ice: w.ice ?? 0, pool: w.pool ?? 200, pc: w.pc || [745, 180], snowc: w.snowc ?? .8, deep: v3(S.deep), shal: v3(S.shallow), sunc: v3(S.spark), haze: v3(S.haze), rg });
    c.drawImage(this.bg, 0, 0); c.drawImage(this.gl.cv, 0, 0);
    o.under && (this.set(c, f), o.under(c, S));
    for (const a of A) { c.save(); if (a.contact) { this.set(c, f); contact(c, a, o.t, S); } place(c, a, true); a.fn(c, false); c.restore(); }
    if (o.over) { this.set(c, f); o.over(c, S, f); }
    if (o.mist) mist(c, ys, o.t, S, o.mist, f[0]);
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (o.rays) rays(c, S, o.t, o.rays, sun[0] * fs[0] + fs[1]);
    if (o.willow) { const l = this.l; l.setTransform(1, 0, 0, 1, 0, 0); l.clearRect(0, 0, W / 2, H / 2); l.scale(.5, .5); willow(l, S, o.t, o.willow, cam); c.imageSmoothingQuality = 'high'; c.drawImage(this.lo, 0, 0, W, H); }
    return cv;
  }
  grade(cv, t, o = {}) {
    const x = this.bx; x.setTransform(1, 0, 0, 1, 0, 0); x.filter = 'none'; x.imageSmoothingQuality = 'medium'; x.drawImage(cv, 0, 0, W / 8, H / 8); x.filter = 'blur(5px)'; x.drawImage(this.bl, 0, 0); x.filter = 'none';
    const out = this.gl.run('grade', [['T', cv], ['B', this.bl]], { t, sat: o.sat ?? 1.06, con: o.con ?? .22, vig: o.vig ?? .34, grain: o.grain ?? .03, bloom: o.bloom ?? .5, exp0: o.exp ?? 1, fog: o.fog ?? 0, fogc: v3(o.fogc || '#ffffff'), lift: v3(o.lift || '#04060c'), gain: v3(o.gain || '#ffffff').map(v => v * (o.gk ?? 1)) });
    const [m, c] = this.main(); c.drawImage(out, 0, 0); return m;
  }
  ring(A, B, c, k, tint) { const e = this.gl.run('ring', [['A', A], ['B', B]], { c, r: lerp(-80, 2500, Math.pow(k, 1.55)), w: lerp(46, 150, k), tint: v3(tint) }); const [m, x] = this.main(); x.drawImage(e, 0, 0); return m; }
}

export function contact(c, a, t, S) { // suya değme: koyu gölge + ince halkalar
  const L = a.contact, x = a.x, y = a.y, s = (a.s || 1);
  c.fillStyle = rgb(S.deep, .20); c.beginPath(); c.ellipse(x - (a.flip ? -4 : 4) * s, y + 2 * s, L * s * .98, 7 * s, 0, 0, TAU); c.fill();
  for (let i = 0; i < 3; i++) { const u = ((t * .32 + i / 3 + (a.x * .01 % 1) + 9) % 1), w = L * s * (1 + u * .5); c.strokeStyle = rgb(S.spark, .42 * (1 - u) * Math.min(1, u * 5)); c.lineWidth = 1.6 * Math.sqrt(s); c.beginPath(); c.ellipse(x, y + 4 * s + u * 6 * s, w, (6 + 15 * u) * s, 0, .12 * PI, .88 * PI); c.stroke(); }
  if (a.wake) { const d = a.flip ? 1 : -1; for (let i = 0; i < 4; i++) for (const sd of [0, 1]) { const u = ((t * .5 + i / 4) % 1), len = 240 * s * a.wake; c.strokeStyle = rgb(S.spark, .3 * (1 - u) * a.wake); c.lineWidth = 1.5 * Math.sqrt(s); const x0 = x + d * (L * .5 * s + u * len), y0 = y + (sd ? 1 : -.35) * (5 + u * 34) * s; c.beginPath(); c.moveTo(x0 - d * 30 * s, y0 - (sd ? 5 : -2) * s); c.quadraticCurveTo(x0, y0, x0 + d * 46 * s, y0 + (sd ? 7 : -2.4) * s); c.stroke(); } }
}
function mist(c, ys, t, S, k, z) {
  c.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < 16; i++) { const w = 380 + hash(i) * 420, x = ((hash(i + 50) * 1900 + t * (10 + hash(i + 9) * 22) * (i % 2 ? 1 : -1)) % 1900 + 1900) % 1900 - 400, y = ys - 60 + hash(i + 77) * 330 * z, a = k * (.16 + hash(i + 3) * .2) * (1 - clamp((y - ys) / (520 * z)) * .6); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, rgb(S.haze, a)); g.addColorStop(.6, rgb(S.haze, a * .45)); g.addColorStop(1, rgb(S.haze, 0)); c.save(); c.translate(x, y); c.scale(w, 62 + hash(i + 31) * 60); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); }
}
function rays(c, S, t, k, sx) {
  c.save(); c.globalCompositeOperation = 'screen'; for (let i = 0; i < 7; i++) { const x = sx - 420 + i * 150 + noise1(t * .12, i) * 60, w = 40 + hash(i + 5) * 90, a = k * (.10 + .10 * noise1(t * .35, i + 20)); if (a <= 0) continue; const g = c.createLinearGradient(0, 150, 0, 1300); g.addColorStop(0, rgb(S.sun[2], 0)); g.addColorStop(.3, rgb(S.sun[2], a)); g.addColorStop(1, rgb(S.sun[2], 0)); c.fillStyle = g; c.beginPath(); c.moveTo(x, 150); c.lineTo(x + w * .5, 150); c.lineTo(x + w * 2.2 + 330, 1350); c.lineTo(x + 250, 1350); c.fill(); } c.restore();
}
// Ön planda sallanan salkım söğüt
function willow(c, S, t, o, cam) {
  const P = S.willow, n = o.n || 26, bare = !S.dens, dx0 = -(cam.x - 540) * 1.5 * cam.z, dy0 = -(cam.y - 960) * .7 - (cam.z - 1) * 260;
  for (let i = 0; i < n; i++) {
    const r = rng(500 + i), x0 = lerp(o.x0 ?? 700, o.x1 ?? 1160, i / (n - 1)) + (r() - .5) * 30 + dx0, len = (o.len || 620) * (.45 + r() * .6) * (.55 + .45 * Math.sin(i / (n - 1) * PI * .5 + .3)), col = mul(pal4(P, r()), S.L.key), k = 22, pts = [];
    const w = o.wind ?? 1; for (let j = 0; j <= k; j++) { const u = j / k; pts.push([x0 + u * u * (Math.sin(t * .8 + i * .35 - u * 1.8) * 34 + noise1(t * .5 + i * .1, 3) * 42 - 20) * w, -30 + dy0 + u * len]); }
    c.strokeStyle = rgb(mix(col, '#3a3a30', .35)); c.lineWidth = 2.4; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.stroke();
    if (bare && !S.snow) { for (let j = 4; j <= k; j += 2) dab(c, pts[j][0] + (j % 4 ? 4 : -4), pts[j][1], 4, 1.2, rgb(col), .9, .5); continue; }
    if (S.snow) { c.strokeStyle = 'rgba(248,251,255,.8)'; c.lineWidth = 2; c.beginPath(); pts.forEach((p, j) => c.lineTo(p[0] - 1.6, p[1])); c.stroke(); continue; }
    for (let j = 3; j <= k; j++) for (const s of [-1, 1]) { if (r() > (S.dens < .8 ? .7 : .95)) continue; const p = pts[j], a = PI / 2 + s * (.45 + r() * .3) + Math.sin(t * 2 + i + j) * .1 * w, l = 13 + r() * 9; dab(c, p[0] + Math.cos(a) * l * .8, p[1] + Math.sin(a) * l * .8, l, a, rgb(mix(col, P[2], r() * .5)), .95, .2); }
  }
}
// Düşen parçacıklar: petal | yaprak | kar | tüycük. Kapalı biçim; t'nin fonksiyonu.
export function falling(c, kind, t, o = {}) {
  const n = o.n || 60, w = o.wind ?? 30, col = o.cols, z0 = o.top ?? -120, z1 = o.bot ?? 2040;
  for (let i = 0; i < n; i++) {
    const h = hash(i * 3.1 + (o.seed || 0)), d = Math.pow(hash(i * 7.7 + 1 + (o.seed || 0)), 1.6), sp = (o.sp || 90) * (.55 + d * .9), R = z1 - z0, y = z0 + ((h * R + sp * t) % R), x = ((hash(i * 5.3 + 2) * 1500 + w * t * (.6 + d) + Math.sin(t * (.7 + h) + i) * 34) % 1500 + 1500) % 1500 - 210, s = lerp(o.s0 || 4, o.s1 || 12, d), a = (o.a ?? .95) * Math.min(1, (y - z0) / 90) * Math.min(1, (z1 - y) / 120) * (o.amt === undefined ? 1 : clamp(o.amt * n - i));
    if (a <= 0) continue;
    if (kind === 'kar') { const g = c.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(.55, `rgba(250,252,255,${a * .75})`); g.addColorStop(1, 'rgba(250,252,255,0)'); c.fillStyle = g; c.fillRect(x - s, y - s, s * 2, s * 2); }
    else { const rot = t * (1 + h * 2) + i, fl = Math.cos(t * (2 + h * 2.4) + i * 2); c.save(); c.translate(x, y); c.rotate(rot * .6); c.scale(1, .25 + .75 * Math.abs(fl)); leaf(c, kind, s, col[i % col.length], a, fl < 0); c.restore(); }
  }
}
export function leaf(c, kind, s, col, a = 1, back = false) {
  c.globalAlpha = a; c.fillStyle = rgb(back ? mix(col, '#ffffff', .18) : col); c.beginPath();
  if (kind === 'petal') { c.moveTo(-s, 0); c.bezierCurveTo(-s * .4, -s * .9, s * .8, -s * .8, s * .9, -s * .15); c.lineTo(s * .66, 0); c.lineTo(s * .9, s * .15); c.bezierCurveTo(s * .8, s * .8, -s * .4, s * .9, -s, 0); c.fill(); }
  else { c.moveTo(-s * 1.1, 0); c.bezierCurveTo(-s * .5, -s * .85, s * .5, -s * .7, s * 1.2, 0); c.bezierCurveTo(s * .5, s * .7, -s * .5, s * .85, -s * 1.1, 0); c.fill(); c.strokeStyle = rgb(mix(col, '#3a1c10', .45), a * .8); c.lineWidth = Math.max(.8, s * .08); c.beginPath(); c.moveTo(-s * 1.6, s * .1); c.quadraticCurveTo(0, -s * .06, s * 1.1, 0); for (const u of [-.4, .1, .5]) { c.moveTo(u * s, 0); c.lineTo((u + .34) * s, -s * .38); c.moveTo(u * s, 0); c.lineTo((u + .34) * s, s * .38); } c.stroke(); }
  c.globalAlpha = 1;
}
export function floating(c, kind, t, o) { // su üstünde yüzenler (dünya koordinatı)
  for (let i = 0; i < o.n; i++) { const u = Math.pow(hash(i * 9.1 + (o.seed || 0)), .8), y = lerp(935, 1860, u), k = lerp(.35, 1.5, (y - 905) / 950), x = ((hash(i * 4.7 + 5) * 1500 + t * 9 * k) % 1500) - 200, s = (o.s || 7) * k * (.7 + hash(i) * .6); c.save(); c.translate(x, y + Math.sin(t * 1.2 + i) * 1.6 * k); c.scale(1, .36); c.fillStyle = 'rgba(10,30,45,.18)'; c.beginPath(); c.ellipse(s * .2, s * 1.1, s * 1.1, s * .7, 0, 0, TAU); c.fill(); c.rotate(i * 1.7 + Math.sin(t * .4 + i) * .3); leaf(c, kind, s, o.cols[i % o.cols.length], .96); c.restore(); }
}
export function motes(c, t, n, col, o = {}) { c.save(); c.globalCompositeOperation = 'screen'; for (let i = 0; i < n; i++) { const x = hash(i * 2.3) * W + noise1(t * .25, i) * 90, y = lerp(o.y0 ?? 500, o.y1 ?? 1700, hash(i * 8.9)) + noise1(t * .3, i + 40) * 70, a = (.35 + .65 * Math.max(0, Math.sin(t * (1 + hash(i) * 1.6) + i * 4))) * (o.a ?? .8), s = lerp(o.s0 ?? 3, o.s1 ?? 9, hash(i * 6.1)); const g = c.createRadialGradient(x, y, 0, x, y, s * 2.4); g.addColorStop(0, rgb('#ffffff', a)); g.addColorStop(.25, rgb(col, a * .7)); g.addColorStop(1, rgb(col, 0)); c.fillStyle = g; c.fillRect(x - s * 3, y - s * 3, s * 6, s * 6); } c.restore(); }
