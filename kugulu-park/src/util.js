// Küçük matematik / renk / rastgelelik araçları. Her şey t'nin saf fonksiyonu olmalı:
// böylece kareler paralel ve herhangi bir sırada çizilebilir.
export const TAU = Math.PI * 2, PI = Math.PI;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = (a, b, x) => { const t = inv(a, b, x); return t * t * (3 - 2 * t); };
export const smoother = (a, b, x) => { const t = inv(a, b, x); return t * t * t * (t * (t * 6 - 15) + 10); };
export const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = t => Math.pow(clamp(t), 3);
export const easeInOut = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const backOut = (t, s = 1.70158) => { t = clamp(t) - 1; return t * t * ((s + 1) * t + s) + 1; };
export const deg = d => d * PI / 180;
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const H = i => { let x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const hash = H;
export function noise1(x, s = 0) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(H(i + s * 57.3), H(i + 1 + s * 57.3), u) * 2 - 1; }
export const fbm1 = (x, s = 0) => noise1(x, s) * .6 + noise1(x * 2.1, s + 9) * .28 + noise1(x * 4.3, s + 17) * .12;
// renk
export const hex = h => { if (Array.isArray(h)) return h; h = h.replace('#', ''); if (h.length === 3) h = [...h].map(k => k + k).join(''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); };
export const rgb = (c, a = 1) => { c = hex(c); return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`; };
export const mix = (a, b, t) => { a = hex(a); b = hex(b); t = clamp(t); return [0, 1, 2].map(i => Math.sqrt(lerp(a[i] * a[i], b[i] * b[i], t))); };
export const mul = (a, b) => { a = hex(a); b = hex(b); return [0, 1, 2].map(i => a[i] * b[i] / 255); };
export const jitter = (c, r, k = 10) => { c = hex(c); const j = (r() - .5) * 2 * k; return c.map((v, i) => clamp(v + j + (r() - .5) * k * .5, 0, 255)); };
// Catmull-Rom örnekleme: [[x,y,w],...]
export function spline(P, n = 10) {
  const out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push(p1.map((_, d) => .5 * ((2 * p1[d]) + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)));
    }
  }
  out.push(P[P.length - 1].slice()); return out;
}
export function ribbon(ctx, S) { // değişken kalınlıklı şerit -> path
  const L = [], R = [];
  for (let i = 0; i < S.length; i++) {
    const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    L.push([S[i][0] + dy * S[i][2], S[i][1] - dx * S[i][2]]); R.push([S[i][0] - dy * S[i][2], S[i][1] + dx * S[i][2]]);
  }
  ctx.beginPath(); ctx.moveTo(...L[0]); for (const p of L) ctx.lineTo(...p); for (const p of R.reverse()) ctx.lineTo(...p); ctx.closePath();
}
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); const x = c.getContext('2d', { willReadFrequently: false }); x.lineCap = x.lineJoin = 'round'; return [c, x]; }
export const keys = (t, K) => { // K=[[t,v],...] yumuşak anahtar kare
  if (t <= K[0][0]) return K[0][1]; for (let i = 0; i < K.length - 1; i++) if (t < K[i + 1][0]) { const u = smoother(K[i][0], K[i + 1][0], t), a = K[i][1], b = K[i + 1][1]; return Array.isArray(a) ? a.map((v, j) => lerp(v, b[j], u)) : lerp(a, b, u); } return K[K.length - 1][1];
};
