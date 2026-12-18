// Deterministik rastgelelik. Math.random / Date.now / performance.now YASAK.
// Tek tohum: 1453.
export const SEED = 1453;

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Kurulum zamanı (statik) dağılımlar için tek akış.
export const rnd = mulberry32(SEED);

// Hash tabanlı, kare numarasından türeyen gürültü (akış durumu tutmaz).
export function hash1(n) {
  let x = Math.sin(n * 127.1 + SEED * 0.0137) * 43758.5453123;
  return x - Math.floor(x);
}

// 1B değer gürültüsü, smoothstep aralıklı. x birim = 1 saniye.
export function vnoise(x, stream = 0) {
  const i = Math.floor(x), f = x - i;
  const u = f * f * (3 - 2 * f);
  const a = hash1(i + stream * 977.3);
  const b = hash1(i + 1 + stream * 977.3);
  return a + (b - a) * u;
}

// -1..1 aralığında, ortalaması ~0 gürültü
export function snoise(x, stream = 0) { return vnoise(x, stream) * 2 - 1; }

export function fbm1(x, stream = 0, oct = 3) {
  let s = 0, amp = 0.5, fr = 1;
  for (let o = 0; o < oct; o++) { s += amp * snoise(x * fr, stream + o * 13); amp *= 0.5; fr *= 2.07; }
  return s;
}

// Yardımcılar
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sat = (v) => clamp(v, 0, 1);
export function smoothstep(e0, e1, x) { const t = sat((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); }
// Yumuşak giriş-çıkış (poz geçişleri için)
export const ease = (t) => t * t * (3 - 2 * t);
export const easeOut = (t) => 1 - Math.pow(1 - sat(t), 3);
export const easeIn = (t) => Math.pow(sat(t), 3);
// Esnek "overshoot" — vuruşlu hareket için
export function easeBack(t, k = 1.7) { t = sat(t); const c3 = k + 1; const p = t - 1; return 1 + c3 * p * p * p + k * p * p; }
// Yay-sönüm benzetimi (gecikmeli takip): kare tabanlı, deterministik
export class Spring {
  constructor(value = 0, stiffness = 120, damping = 14) {
    this.v = value; this.target = value; this.vel = 0; this.k = stiffness; this.d = damping;
  }
  reset(value) { this.v = value; this.target = value; this.vel = 0; }
  step(target, dt) {
    this.target = target;
    const a = this.k * (this.target - this.v) - this.d * this.vel;
    this.vel += a * dt; this.v += this.vel * dt;
    return this.v;
  }
}
