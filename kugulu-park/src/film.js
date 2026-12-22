// Zaman çizelgesi, geçişler, yazılar. film(t) -> tuval
import { Engine, W, H } from './engine.js';
import { SC } from './scenes.js';
import { layers } from './park.js';
import { clamp, lerp, smooth, smoother, easeOut, easeInOut, canvas, TAU, PI } from './util.js';
export const DUR = 96, FPS = 30;
const c0 = [540, 1385];
export const SHOTS = [
  { id: 'acilis', a: 0 }, { id: 'ilkbahar', a: 8, tr: 'ring', d: 2.2, c: c0, tint: '#ffe9c8' }, { id: 'yuva', a: 16, tr: 'fade', d: .6 }, { id: 'yumurta', a: 24, tr: 'fade', d: .5 }, { id: 'ilkyuzus', a: 30, tr: 'fade', d: .45 },
  { id: 'yaz', a: 34, tr: 'ring', d: 2.0, c: [360, 1125], tint: '#fff6d0' }, { id: 'sirt', a: 38, tr: 'fade', d: .5 }, { id: 'sualti', a: 44, tr: 'fade', d: .45 }, { id: 'aksam', a: 50, tr: 'fade', d: .7 },
  { id: 'sonbahar', a: 54, tr: 'ring', d: 2.2, c: c0, tint: '#ffcf80' }, { id: 'kanat', a: 62, tr: 'fade', d: .5 }, { id: 'kis', a: 68, tr: 'ring', d: 2.4, c: [540, 1400], tint: '#dcebff' }, { id: 'uyku', a: 74, tr: 'fade', d: .7 },
  { id: 'cozulme', a: 84, tr: 'fade', d: .8 }, { id: 'safak2', a: 85.3, tr: 'fade', d: 1.7 }, { id: 'yenidenbahar', a: 90, tr: 'ring', d: 2.2, c: c0, tint: '#ffe9c8' }];
const TITLES = [['İlkbahar', 9.3, 12.2], ['Yaz', 35.0, 37.7], ['Sonbahar', 55.3, 58.6], ['Kış', 69.8, 72.8]];
export let CAPS = []; export const setCaps = x => CAPS = x;

function letters(c, txt, x, y, font, sp, t, a, b, o = {}) { // harf harf yükselerek gelir
  c.font = font; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; const w = [...txt].map(k => c.measureText(k).width + sp), tot = w.reduce((p, q) => p + q, 0) - sp; let X = x - tot / 2;
  [...txt].forEach((k, i) => { const u = easeOut((t - a - i * .055) / .8), v = 1 - smooth(b - .6 + i * .03, b + i * .03, t); if (u > 0 && v > 0) { c.globalAlpha = u * v * (o.alpha ?? 1); c.shadowColor = o.shadow || 'rgba(12,28,44,.55)'; c.shadowBlur = o.blur ?? 26; c.shadowOffsetY = 3; c.fillStyle = o.col || '#fffdf6'; c.fillText(k, X, y + (1 - u) * 46 - (1 - v) * 18); } X += w[i]; });
  c.globalAlpha = 1; c.shadowBlur = 0; c.shadowColor = 'transparent'; c.shadowOffsetY = 0; return tot;
}
function ripple(c, x, y, w, t, a, b) { const u = easeOut((t - a) / 1.2), v = 1 - smooth(b - .6, b, t); if (u <= 0 || v <= 0) return; c.globalAlpha = v; c.strokeStyle = '#fffdf6'; c.shadowColor = 'rgba(12,28,44,.5)'; c.shadowBlur = 12; for (let k = 0; k < 2; k++) { c.lineWidth = k ? 1.6 : 3; const W2 = w * u * (k ? .55 : 1) / 2; c.beginPath(); for (let i = 0; i <= 60; i++) { const q = i / 60 * 2 - 1; c.lineTo(x + q * W2, y + k * 15 + Math.sin(q * W2 * .055 + t * 3 + k) * 4.6 * (1 - q * q)); } c.stroke(); } c.globalAlpha = 1; c.shadowBlur = 0; c.shadowColor = 'transparent'; }
function overlay(c, t) {
  if (t < 7.6) { letters(c, 'Kuğulu Park', 540, 335, '400 148px MC', 1, t, .7, 6.9); ripple(c, 540, 385, 420, t, 1.6, 6.9); letters(c, 'bir göl, dört mevsim', 540, 470, 'italic 500 58px AL', 1, t, 2.2, 6.9, { blur: 18 }); }
  for (const [s, a, b] of TITLES) if (t > a - .1 && t < b + .8) { letters(c, s, 540, 345, '400 168px MC', 2, t, a, b); ripple(c, 540, 400, 260, t, a + .4, b); }
  if (t > 92.6) { letters(c, 'Kuğulu Park', 540, 335, '400 148px MC', 1, t, 92.8, 99); ripple(c, 540, 385, 420, t, 93.4, 99); letters(c, 'Ankara', 540, 475, 'italic 500 60px AL', 2, t, 93.6, 99, { blur: 18 }); }
  for (const q of CAPS) { const [a, b, lines] = q; if (t < a - .15 || t > b + .3) continue; const o = Math.min(smooth(a - .12, a + .18, t), 1 - smooth(b, b + .28, t)); if (o <= 0) continue; c.globalAlpha = o; c.font = '700 51px AS'; c.textAlign = 'center'; c.lineJoin = 'round'; lines.forEach((l, i) => { const y = 1530 + (i - (lines.length - 1)) * 64; c.shadowColor = 'rgba(8,20,34,.75)'; c.shadowBlur = 16; c.strokeStyle = 'rgba(10,24,38,.62)'; c.lineWidth = 7; c.strokeText(l, 540, y); c.shadowBlur = 0; c.fillStyle = '#fffdf7'; c.fillText(l, 540, y); }); c.shadowColor = 'transparent'; c.globalAlpha = 1; }
}
let eng, out, ox;
export async function init() {
  const F = [['MC', 'marcellus', '400', 'normal'], ['AL', 'alegreya', '500', 'italic'], ['AS', 'alegreya-sans', '700', 'normal']]; const U = { latin: 'U+0000-00FF,U+0131,U+0152-0153,U+2000-206F', 'latin-ext': 'U+0100-0130,U+0132-0151,U+0154-024F,U+1E00-1EFF' };
  for (const [n, f, w, s] of F) for (const u in U) { const k = new FontFace(n, `url(/fonts/${f}-${u}-${w}-${s}.woff2)`, { weight: w, style: s, unicodeRange: U[u] }); await k.load(); document.fonts.add(k); }
  eng = new Engine();[out, ox] = canvas(W, H); return out;
}
export function film(t, bare = false) {
  eng.begin(); let i = SHOTS.length - 1; while (i > 0 && SHOTS[i].a > t) i--; const S = SHOTS[i], k = S.tr ? (t - S.a) / S.d : 1;
  const T = t => SC[S.id](eng, t); let img;
  if (k < 1) { const A = SC[SHOTS[i - 1].id](eng, t), B = T(t); if (S.tr === 'ring') img = eng.ring(A, B, S.c, k, S.tint); else { ox.globalAlpha = 1; ox.drawImage(A, 0, 0); ox.globalAlpha = easeInOut(k); ox.drawImage(B, 0, 0); ox.globalAlpha = 1; img = null; } } else img = T(t);
  ox.setTransform(1, 0, 0, 1, 0, 0); if (img) ox.drawImage(img, 0, 0); if (!bare) overlay(ox, t);
  const f = smooth(95.1, 95.95, t); if (f > 0) { ox.fillStyle = `rgba(205,211,214,${f})`; ox.fillRect(0, 0, W, H); }
  return out;
}
