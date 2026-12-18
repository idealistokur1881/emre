// §5 Renk anlatımı. Bölümler arası geçiş 0,8 sn'de lerp.
import * as THREE from 'three';
import { sat } from './rng.js';

const C = (h) => new THREE.Color(h);

export const SECTIONS = [
  // t0: bölümün başlangıç saniyesi
  { name: 'acilis', t0: 0.0,  warm: C(0xE8762B), cool: C(0xF4A340), dark: C(0x1A1310), grade: C(0xFFC08A), gradeAmt: 0.16 },
  { name: 'ates',   t0: 2.0,  warm: C(0xE8762B), cool: C(0xF4A340), dark: C(0x1A1310), grade: C(0xFFA84E), gradeAmt: 0.20 },
  { name: 'hava',   t0: 24.0, warm: C(0x4F7FA8), cool: C(0x9CC3DD), dark: C(0x101722), grade: C(0x8FB4D6), gradeAmt: 0.24 },
  { name: 'su',     t0: 33.0, warm: C(0x3E7D73), cool: C(0x8FB9A8), dark: C(0x0E1A18), grade: C(0x7FB4A6), gradeAmt: 0.26 },
  { name: 'toprak', t0: 42.0, warm: C(0xB5833A), cool: C(0x6B4A2B), dark: C(0x17110B), grade: C(0xCC9D58), gradeAmt: 0.20 },
  { name: 'twist',  t0: 51.0, warm: C(0xB5833A), cool: C(0x6B4A2B), dark: C(0x140E09), grade: C(0xF0B855), gradeAmt: 0.20 },
  { name: 'kapanis',t0: 56.0, warm: C(0x2A2A2A), cool: C(0xE9DCC0), dark: C(0x000000), grade: C(0x888888), gradeAmt: 0.0 },
];

const _a = new THREE.Color(), _b = new THREE.Color();
const BLEND = 0.8; // sn

// Zamana göre karışmış palet döndürür.
export function paletteAt(t) {
  let i = 0;
  for (let k = 0; k < SECTIONS.length; k++) if (t >= SECTIONS[k].t0) i = k;
  const cur = SECTIONS[i];
  const nxt = SECTIONS[Math.min(i + 1, SECTIONS.length - 1)];
  // bir sonraki bölüme 0,8 sn kala geçişe başla
  let w = 0;
  if (nxt !== cur) w = sat((t - (nxt.t0 - BLEND)) / BLEND);
  const out = {
    warm: _a.copy(cur.warm).lerp(nxt.warm, w).clone(),
    cool: _b.copy(cur.cool).lerp(nxt.cool, w).clone(),
    dark: cur.dark.clone().lerp(nxt.dark, w),
    grade: cur.grade.clone().lerp(nxt.grade, w),
    gradeAmt: cur.gradeAmt + (nxt.gradeAmt - cur.gradeAmt) * w,
    name: w > 0.5 ? nxt.name : cur.name,
  };
  return out;
}

export const WALL_CREAM = 0xE9DCC0;
export const SHADOW_INK = 0x0B0908;
