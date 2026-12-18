// §6/§8 YÖNETİM — sahnenin bütün durumu yalnızca kare numarasından türer.
import * as THREE from 'three';
import { paletteAt } from '../core/palette.js';
import { mulberry32, sat, lerp, ease, clamp } from '../core/rng.js';
import { POSES } from './poses.js';

const FPS = 30;

// ---------------------------------------------------------------- yardımcılar
function keys(list, t) {
  if (t <= list[0][0]) return list[0].slice(1);
  for (let i = 0; i < list.length - 1; i++) {
    const a = list[i], b = list[i + 1];
    if (t >= a[0] && t <= b[0]) {
      const u = ease(sat((t - a[0]) / Math.max(1e-6, b[0] - a[0])));
      return a.slice(1).map((v, k) => lerp(v, b[k + 1], u));
    }
  }
  return list[list.length - 1].slice(1);
}
const win = (f, a, b, inF = 10, outF = 10) =>
  sat((f - a) / inF) * (1 - sat((f - b) / outF));

// §6: göz kırpma — 2,5-5 s arayla, %15 çift, 60 sn'de >= 14
function makeBlinks() {
  const r = mulberry32(1453 + 7);
  const out = []; let f = 16;
  while (f < 1800) { out.push({ f, dbl: r() < 0.15 }); f += Math.round((2.5 + r() * 2.5) * FPS); }
  return out;
}
const BLINKS = makeBlinks();
export const BLINK_COUNT = BLINKS.reduce((a, b) => a + (b.dbl ? 2 : 1), 0);

function blinkValue(frame) {
  let v = 0;
  for (const b of BLINKS) {
    if (frame < b.f - 2 || frame > b.f + 24) continue;
    for (const off of (b.dbl ? [0, 9] : [0])) {
      const d = frame - (b.f + off);
      if (d >= 0 && d <= 7) v = Math.max(v, d <= 3 ? d / 3 : 1 - (d - 3) / 4);
    }
  }
  return clamp(v, 0, 1);
}

// §10 alkış vuruşları: 0:12'de 60 BPM, 0:24'te 96 BPM, 0:33'e kadar
function clapTimes() {
  const ts = []; let t = 12.0;
  while (t < 33.0) {
    ts.push(t);
    const w = Math.min(1, Math.max(0, (t - 12) / 12));
    t += 60 / (60 + 36 * w);
  }
  return ts;
}
const CLAPS = clapTimes();

const JOINT = {
  bel: 'bel', gogus: 'gogus', boyun: 'boyun', kafa: 'kafa',
  omuzL: 'omuzL', omuzR: 'omuzR', ustKolL: 'ustKolL', ustKolR: 'ustKolR',
  onKolL: 'onKolL', onKolR: 'onKolR', elL: 'elL', elR: 'elR',
  uylukL: 'uylukL', uylukR: 'uylukR', baldirL: 'baldirL', baldirR: 'baldirR',
  ayakL: 'ayakL', ayakR: 'ayakR', sword: 'swordHolder',
};
function applyPose(rig, pose, w) {
  if (!pose || w <= 0) return;
  for (const k in pose) {
    const n = rig.J[JOINT[k]]; if (!n) continue;
    const v = pose[k];
    n.rotation.x += v[0] * w; n.rotation.y += v[1] * w; n.rotation.z += v[2] * w;
  }
}
function blendPoses(rig, list) { for (const [n, w] of list) applyPose(rig, POSES[n], w); }

export function makeDirector(F) {
  const { camera, hero, twin, lamp, room, projector, dragon, swarm, serpent, staff,
          sparks, bubbles, splash, post } = F;
  const env = F.env || {};
  const beats = F.beats || { lines: [] };
  const line = (id) => beats.lines.find((l) => l.id === id) || null;
  const PELVIS0 = hero.J.pelvis.position.clone();

  function envAt(sp, frame) {
    const a = env[sp]; if (!a) return 0;
    return a[Math.max(0, Math.min(a.length - 1, frame))] || 0;
  }

  // ---- ejderha pullarının doğum zamanları (alkış vuruşlarında 6-10 pul) ----
  {
    const r = mulberry32(1453 + 31);
    const sd = dragon._scaleData;
    let k = 0;
    for (const tb of CLAPS) {
      const n = 6 + Math.floor(r() * 5);
      for (let i = 0; i < n && k < sd.length; i++, k++) sd[k].born = tb + r() * 0.12;
    }
    for (; k < sd.length; k++) sd[k].born = Infinity;
    dragon.scaleCount = sd.length;
  }

  // ---- kapı menteşesi ----
  let hinge = null;
  function ensureHinge() {
    if (hinge) return;
    hinge = new THREE.Group();
    hinge.position.set(-1.96, 0, -0.81);
    room.group.add(hinge);
    room.door.position.set(0, 0, 0.46);
    hinge.add(room.door);
  }

  // ---- gövde yolu ----
  const PATH_POS = [
    [0, -1.58, -0.38], [24, -1.18, -0.46], [48, -0.62, -0.56], [66, -0.30, -0.62],
    [90, -0.08, -0.67], [120, 0.04, -0.70], [150, 0.07, -0.70], [278, 0.07, -0.70],
    [322, 0.14, -0.63], [360, 0.17, -0.60], [450, 0.24, -0.48],
    [480, 0.12, -0.66], [510, 0.06, -0.72], [570, 0.05, -0.73], [600, 0.20, -0.54],
    [700, 0.31, -0.38], [760, 0.46, -0.20], [860, 0.58, -0.02], [900, 0.64, 0.06],
    [960, 0.90, 0.28], [1000, 1.00, 0.38], [1240, 1.00, 0.38],
    [1268, 0.72, 0.74], [1300, 0.44, 0.44], [1340, 0.18, 0.06], [1380, 0.10, -0.10],
    [1800, 0.10, -0.10],
  ];
  // su bölümünde diz çöküş (rig'de IK yok: kök aşağı iner, leğen öne eğilir)
  const PATH_Y = [
    [0, 0], [996, 0], [1032, -0.55], [1226, -0.55], [1264, 0], [1800, 0],
  ];
  const PATH_ROT = [
    [0, 1.38], [30, 1.30], [42, 1.06], [54, 1.22], [72, 1.70], [110, 2.55],
    [150, 2.92], [450, 2.92], [480, 2.86], [600, 2.84], [700, 2.52], [780, 2.00],
    [900, 1.52], [1000, 1.12], [1240, 1.12], [1268, 0.62], [1300, 1.80],
    [1380, 2.66], [1800, 2.66],
  ];

  // ---- §8 yirmi plan ----
  const SHOTS = [
    { id: 'P1', f0: 0, f1: 54, aim: ['hero', 0.10, 1.12, 0.00],
      az: [0.62, 0.46], el: [0.21, 0.15], d: [2.08, 1.92], fov: [60, 56], dy: [0.12, 0.07] },
    { id: 'P2', f0: 54, f1: 120, aim: [null, -0.30, 1.32, -0.98],
      az: [0.60, 0.46], el: [0.08, 0.04], d: [2.30, 2.08], fov: [60, 56], dy: [0.04, -0.02] },
    { id: 'P3', f0: 120, f1: 200, aim: [null, -0.08, 1.40, -1.16],
      az: [0.50, 0.36], el: [0.03, 0.06], d: [2.05, 1.80], fov: [55, 50], dy: [0.00, -0.04] },
    { id: 'P4', f0: 200, f1: 278, aim: ['hero', 0.00, 1.42, 0.00],
      az: [2.00, 2.20], el: [0.05, 0.02], d: [1.34, 1.20], fov: [35, 32], dy: [0.00, -0.03] },
    { id: 'P5', f0: 278, f1: 360, aim: [null, -0.20, 1.50, -1.48],
      az: [0.74, 0.60], el: [-0.20, -0.13], d: [2.28, 2.10], fov: [58, 56], dy: [0.08, 0.13] },
    // ---- ATEŞ ----
    { id: 'P6', f0: 360, f1: 450, aim: [null, -0.05, 1.30, -1.40],
      az: [0.56, 0.42], el: [-0.06, 0.02], d: [2.25, 2.00], fov: [58, 52], dy: [0.10, 0.20] },
    { id: 'P7', f0: 450, f1: 600, aim: ['hero', -0.05, 1.10, -0.12],
      az: [0.92, 0.70], el: [-0.12, -0.04], d: [1.95, 1.70], fov: [54, 48], dy: [0.14, 0.24] },
    { id: 'P8', f0: 600, f1: 720, aim: [null, -0.10, 1.42, -1.20],
      az: [0.96, 0.78], el: [-0.20, -0.13], d: [2.20, 1.95], fov: [70, 66], dy: [0.30, 0.40] },
    // ---- HAVA ----
    { id: 'P9', f0: 720, f1: 780, aim: [null, 0.55, 1.45, -0.30],
      az: [1.42, 1.22], el: [0.04, -0.02], d: [1.85, 1.62], fov: [56, 50], dy: [0.06, 0.02] },
    { id: 'P10', f0: 780, f1: 900, aim: [null, -0.10, 1.35, -1.30],
      az: [0.70, 0.50], el: [0.02, -0.04], d: [2.20, 1.90], fov: [60, 54], dy: [0.06, 0.12] },
    { id: 'P11', f0: 900, f1: 990, aim: ['hero', 0.00, 1.05, 0.00],
      az: [1.10, 1.95], el: [0.18, 0.12], d: [2.30, 1.95], fov: [58, 52], dy: [0.02, -0.02] },
    // ---- SU ----
    { id: 'P12', f0: 990, f1: 1050, aim: ['hero', -0.05, 0.92, 0.00],
      az: [2.30, 2.46], el: [0.12, 0.08], d: [2.25, 2.00], fov: [56, 52], dy: [0.00, -0.04] },
    { id: 'P13', f0: 1050, f1: 1140, aim: ['hero', 0.02, 0.70, 0.10],
      az: [2.60, 2.80], el: [0.02, -0.04], d: [1.90, 1.60], fov: [50, 46], dy: [0.00, -0.04] },
    { id: 'P14', f0: 1140, f1: 1230, aim: ['hero', 0.06, 0.98, -0.02],
      az: [2.10, 2.36], el: [0.10, 0.16], d: [2.05, 1.80], fov: [54, 50], dy: [0.00, -0.06] },
    { id: 'P15', f0: 1230, f1: 1266, aim: [null, 1.12, 0.86, 0.44],
      az: [2.52, 2.36], el: [0.22, 0.28], d: [1.90, 1.65], fov: [52, 48], dy: [0.00, 0.06] },
    // ---- TOPRAK ----
    { id: 'P16', f0: 1266, f1: 1380, aim: [null, 0.26, 1.02, 0.10],
      az: [2.05, 1.82], el: [0.18, 0.08], d: [2.15, 1.85], fov: [58, 52], dy: [0.00, -0.14] },
    { id: 'P17', f0: 1380, f1: 1440, aim: [null, 0.20, 0.62, -0.30],
      az: [1.86, 2.08], el: [0.26, 0.18], d: [2.15, 1.85], fov: [50, 45], dy: [0.00, 0.06] },
    { id: 'P18', f0: 1440, f1: 1530, aim: [null, 0.20, 1.00, -0.22],
      az: [2.18, 1.98], el: [0.02, 0.06], d: [1.85, 1.62], fov: [52, 47], dy: [0.12, 0.18] },
    // ---- DÖNÜŞ ----
    { id: 'P19', f0: 1530, f1: 1674, aim: [null, 0.10, 0.90, -0.48],
      az: [2.48, 2.30], el: [0.16, 0.00], d: [2.05, 0.70], fov: [54, 29], dy: [0.46, -0.01] },
    { id: 'P20', f0: 1674, f1: 1800, aim: [null, 0.10, 0.90, -0.48],
      az: [2.30, 2.24], el: [0.00, 0.03], d: [0.70, 1.00], fov: [29, 35], dy: [-0.01, 0.06] },
  ];
  function shotAt(frame) {
    for (const s of SHOTS) if (frame >= s.f0 && frame < s.f1) return s;
    return SHOTS[SHOTS.length - 1];
  }
  const _aim = new THREE.Vector3(), _sv = new THREE.Vector3(), _sv2 = new THREE.Vector3();
  const _tgt = new THREE.Vector3(), _base = new THREE.Vector3(), _c = new THREE.Vector3();
  const SW_UP = new THREE.Vector3(0.14, 1.0, 0.16).normalize();
  const SW_DOWN = new THREE.Vector3(0.06, -1.0, 0.34).normalize();
  const SW_HIT = new THREE.Vector3(-0.35, -0.82, -0.45).normalize();

  // ---- boşta katmanı ----
  function idle(rig, t, seed, amt = 1.0) {
    const J = rig.J;
    const br = Math.sin((t + seed) * 0.25 * Math.PI * 2);
    const sc = 1 + br * 0.006 * amt;
    J.gogus.scale.set(sc, 1 + br * 0.004 * amt, sc);
    J.bel.rotation.x += br * 0.012 * amt;
    const wshift = Math.sin((t + seed * 1.7) * 0.26) * Math.cos((t + seed) * 0.17);
    J.pelvis.position.x = PELVIS0.x + wshift * 0.016 * amt;
    J.pelvis.rotation.z = wshift * 0.030 * amt;
    J.bel.rotation.z += -wshift * 0.022 * amt;
    J.kafa.rotation.y += Math.sin((t + seed) * 0.83) * 0.030 * amt + Math.sin((t + seed) * 1.97) * 0.014 * amt;
    J.kafa.rotation.x += Math.sin((t + seed * 2.1) * 0.61) * 0.024 * amt;
    J.kafa.rotation.z += Math.sin((t + seed) * 0.44) * 0.016 * amt;
    J.boyun.rotation.y += Math.sin((t + seed) * 0.83 - 0.6) * 0.016 * amt;
  }

  function lineBeat(id, t) {
    const l = line(id); if (!l) return { on: 0, i: 0, u: 0, n: 1 };
    const [s, e] = l.speech;
    if (t < s - 0.25 || t > e + 0.5) return { on: 0, i: 0, u: 0, n: 1 };
    const n = Math.max(2, Math.min(4, l.subs.length || 2));
    const u = sat((t - s) / Math.max(1e-6, e - s));
    const i = Math.min(n - 1, Math.floor(u * n));
    return { on: sat((t - (s - 0.25)) / 0.3) * (1 - sat((t - e) / 0.5)), i, u, n, iu: u * n - i, s, e };
  }

  // ---- kandil yolu ----
  const LAMP_POS = [
    [0, 0.40, 1.05, 1.15], [1266, 0.40, 1.05, 1.15], [1286, 0.52, 1.00, 0.86],
    [1308, 0.74, 0.60, 0.52], [1326, 0.86, 0.21, 0.46], [1800, 0.86, 0.21, 0.46],
  ];
  const PROJ_TGT = [
    [0, 0.00, 1.25, -1.60], [1270, 0.00, 1.25, -1.60], [1330, 0.05, 0.14, -0.95],
    [1800, 0.05, 0.08, -0.85],
  ];

  // =============================== ANA DÖNGÜ ===============================
  function update(frame) {
    const t = frame / FPS;
    const pal = paletteAt(t);
    ensureHinge();

    // ---------- kapı ----------
    const tDoor = beats.t_door ?? 1.30;
    const fDoor = tDoor * FPS;
    let doorAng;
    if (frame < fDoor - 9) doorAng = lerp(1.15, 0.92, ease(sat(frame / (fDoor - 9))));
    else doorAng = lerp(0.92, 0.0, ease(sat((frame - (fDoor - 9)) / 9)));
    if (frame > fDoor) doorAng = -0.035 * Math.exp(-(frame - fDoor) / 6) * Math.cos((frame - fDoor) * 0.9);
    hinge.rotation.y = doorAng;

    // ---------- kepenkler / ay (0:24 pencere açılır) ----------
    const wOpen = ease(sat((t - 23.9) / 0.5));
    const kick = Math.exp(-sat((t - 24.4) / 0.9) * 6) * Math.sin((t - 23.9) * 22) * 0.06 * (t > 23.9 ? 1 : 0);
    room.shutterL.rotation.y = -wOpen * 1.45 + kick;
    room.shutterR.rotation.y = wOpen * 1.45 - kick;
    room.moonLight.intensity = lerp(0.5, 1.5, wOpen) * (1 - 0.55 * sat((t - 33) / 1.0) * (1 - sat((t - 42) / 1.5)));

    // ---------- kandil ----------
    const [lx, ly, lz] = keys(LAMP_POS, frame);
    lamp.group.position.set(lx, ly, lz);
    lamp.group.rotation.z = Math.sin(frame * 0.21) * 0.05 * win(frame, 1266, 1326, 14, 10);
    lamp.intensityScale = 1.0 + 0.22 * win(frame, 360, 720, 90, 60)        // ateş büyür
                              - 0.55 * win(frame, 990, 1266, 40, 40)       // su bölümünde kısılır
                              - 0.52 * sat((t - 42.5) / 2.0);              // kandil yere konunca
    lamp.grow = 1.0 + 0.20 * win(frame, 420, 720, 120, 90);

    // ---------- gövde yolu ----------
    const [px, pz] = keys(PATH_POS, frame);
    const [ry0] = keys(PATH_ROT, frame);
    // son planda da hafif salınım: dinleyen donmaz (§6)
    const ry = ry0 + win(frame, 1674, 1800, 20, 1e9) * (0.05 * Math.sin(t * 0.9) + 0.02 * Math.sin(t * 2.3));
    const [py] = keys(PATH_Y, frame);
    hero.root.position.set(px, py, pz);
    hero.root.rotation.y = ry;

    hero.rest(); twin.rest();
    hero.J.pelvis.position.copy(PELVIS0); twin.J.pelvis.position.copy(PELVIS0);

    // ---------- duruşlar ----------
    const P = [];
    // P1: yürüyüş
    const walk = 1 - sat((frame - 62) / 16);
    const ph = t * 1.9;
    const stepA = 0.5 + 0.5 * Math.cos(ph * Math.PI * 2);
    if (walk > 0.001) {
      P.push(['girisA', walk * stepA], ['girisB', walk * (1 - stepA)]);
      hero.J.pelvis.position.y = PELVIS0.y + Math.abs(Math.sin(ph * Math.PI)) * 0.022 * walk;
    }
    // P2
    const wStop = win(frame, 62, 138, 14, 20);
    if (wStop > 0.001) {
      const pant = 0.5 + 0.5 * Math.sin(frame * 0.52);
      P.push(['kapiyaYaslan', wStop * 0.55], ['nefes1', wStop * pant], ['nefes2', wStop * (1 - pant)]);
    }
    // P3-P4
    const b3 = lineBeat(3, t);
    const wWall = win(frame, 132, 300, 22, 40);
    if (wWall > 0.001) P.push(['duvaraBak', wWall * (1 - 0.45 * b3.on)], ['kilicIndir', wWall * sat((frame - 170) / 34)]);
    if (b3.on > 0.001) {
      const sw = b3.i === 0 ? 1 : 0;
      P.push(['sasir', b3.on * (0.6 + 0.4 * sw)], ['yutkun', b3.on * (1 - sw) * 0.7]);
    }
    // P5-P6: geri çekilir, korkar
    P.push(['geriCekil', win(frame, 284, 430, 26, 30)]);
    P.push(['korku', win(frame, 380, 470, 30, 26)]);
    // P7: üç vuruş ("Vur!")
    const HITS = [16.55, 17.70, 18.95];
    let swingW = 0, swingU = 0;
    for (const th of HITS) {
      const w = win(t * FPS, (th - 0.55) * FPS, (th + 0.75) * FPS, 8, 9);
      if (w > swingW) { swingW = w; swingU = sat((t - (th - 0.55)) / 1.30); }
    }
    if (swingW > 0.001) {
      const up = 1 - sat((swingU - 0.30) / 0.22);
      P.push(['vurusHazir', swingW * up], ['vurusSon', swingW * (1 - up)]);
    }
    // P8: tavana bakar
    P.push(['bakYukari', win(frame, 600, 730, 40, 30)]);
    // P9-P10: rüzgâr ve sürü
    const b6 = lineBeat(6, t);
    P.push(['savrul', win(frame, 716, 800, 16, 36)]);
    P.push(['kulakKapa', win(frame, 820, 905, 34, 30) * (0.55 + 0.45 * b6.on)]);
    P.push(['korku', win(frame, 890, 975, 26, 26) * 0.7]);
    // P12-P15: su
    P.push(['egil', win(frame, 980, 1252, 26, 18)]);
    P.push(['suyaDal', win(frame, 1016, 1232, 18, 22)]);
    P.push(['nisanKopar', win(frame, 1136, 1222, 22, 20)]);
    // P16: kandil
    P.push(['kandilAl', win(frame, 1256, 1296, 16, 12)]);
    P.push(['kandilKoy', win(frame, 1300, 1348, 14, 16)]);
    P.push(['yilanaBak', win(frame, 1352, 1452, 20, 22)]);
    // P18-P20: asa
    const wStaff = win(frame, 1446, 1800, 26, 1e9);
    P.push(['asaTut', wStaff]);
    P.push(['dikDur', win(frame, 1500, 1800, 40, 1e9) * 0.8]);
    P.push(['kapiyaBak', win(frame, 1556, 1640, 18, 24)]);

    blendPoses(hero, P);
    // suya eğilme: gövdeyi kendi ileri ekseninde öne devir
    hero.J.pelvis.rotation.x += win(frame, 1020, 1232, 22, 26) * 0.85;

    // ---------- gölge ikizi ----------
    twin.root.position.copy(hero.root.position);
    twin.root.rotation.copy(hero.root.rotation);
    twin.J.pelvis.position.copy(hero.J.pelvis.position);
    blendPoses(twin, P);
    const wArm = sat((t - 0.8) / 1.2);
    const wHead = sat((t - 3.0) / 1.0);
    for (const k of ['omuzR', 'ustKolR', 'onKolR', 'sword']) {
      const n = twin.J[JOINT[k]]; if (!n) continue;
      n.rotation.x *= (1 - wArm); n.rotation.y *= (1 - wArm); n.rotation.z *= (1 - wArm);
    }
    applyPose(twin, POSES.golgeKilicYukari, wArm);
    applyPose(twin, POSES.golgeDik, wArm * 0.5);
    applyPose(twin, POSES.golgeBasCevir, wHead);

    idle(hero, t, 0.0, 1.0);
    idle(twin, t, 1.37, 1.15);
    {
      const J = twin.J, q = t;
      J.bel.rotation.z += Math.sin(q * 0.61 + 0.7) * 0.055 + Math.sin(q * 1.43) * 0.022;
      J.gogus.rotation.y += Math.sin(q * 0.47 + 1.9) * 0.070;
      J.gogus.rotation.z += Math.sin(q * 0.89 + 0.3) * 0.040;
      J.boyun.rotation.z += Math.sin(q * 1.13 + 2.4) * 0.045;
      J.kafa.rotation.z += Math.sin(q * 0.73 + 1.1) * 0.055;
      J.kafa.rotation.y += Math.sin(q * 1.31 + 0.2) * 0.040;
      J.ustKolL.rotation.z += Math.sin(q * 0.67 + 2.1) * 0.075;
      J.onKolL.rotation.x += Math.sin(q * 1.09 + 0.9) * 0.065;
      J.ustKolR.rotation.z += Math.sin(q * 0.83 + 1.4) * 0.050 * (0.35 + 0.65 * wArm);
      J.onKolR.rotation.x += Math.sin(q * 1.21 + 2.7) * 0.055 * (0.35 + 0.65 * wArm);
      J.uylukL.rotation.x += Math.sin(q * 0.57 + 1.6) * 0.030;
      J.uylukR.rotation.x += Math.sin(q * 0.52 + 0.4) * 0.030;
      twin.root.scale.y = 1 + Math.sin(q * 0.41 + 0.8) * 0.012;
    }

    // ---------- göz kırpma / çene ----------
    const bl = blinkValue(frame);
    hero.setBlink(Math.max(bl, frame >= fDoor && frame < fDoor + 6 ? 1 - Math.abs(frame - fDoor - 2) / 4 : 0));
    twin.setBlink(0);
    hero.setJaw(envAt('genc', frame) * 0.8);
    twin.setJaw(Math.max(envAt('golge', frame), envAt('golgeler', frame)) * 0.8);
    if (twin.J.mouthSlit) {
      const sm = win(frame, 276, 700, 27, 40);
      const jw = Math.max(envAt('golge', frame), envAt('golgeler', frame));
      const s = 0.12 + 0.88 * Math.max(sm * (0.55 + 0.45 * jw), jw * 0.6);
      twin.J.mouthSlit.scale.set(0.9 + 0.5 * sm, s, 1);
      twin.J.mouthSlit.visible = (sm > 0.01 || jw > 0.02);
    }

    // ---------- kılıç ----------
    const wLower = sat((frame - 70) / 46);
    _sv.copy(SW_UP).lerp(SW_DOWN, wLower).normalize();
    if (swingW > 0.001) {
      const up = 1 - sat((swingU - 0.30) / 0.22);
      _sv.copy(SW_UP).lerp(SW_HIT, 1 - up).normalize();
    }
    hero.aimSword(_sv);
    _sv2.copy(SW_UP).lerp(_sv, 1 - wArm).normalize();
    twin.aimSword(_sv2);
    // 0:42 sonrası kılıç yok: yere bırakılmış sayılır
    hero.J.sword.visible = t < 42.2;
    twin.J.sword.visible = t < 20.6;

    hero.updateSecondary(1 / FPS);
    twin.updateSecondary(1 / FPS);

    // =================== GÖLGE DÜNYASI: EJDERHA / SÜRÜ / YILAN ===================
    const clapI = sat((t - 12) / 12);
    const nisan = win(frame, 360, 1150, 120, 40) * 0.8;
    const dragOn = win(frame, 390, 730, 60, 24);
    dragon.root.visible = dragOn > 0.01;
    if (dragon.root.visible) {
      dragon.size = 0.40 * dragon.computeSize(lamp.grow, clapI, nisan) * (0.55 + 0.65 * dragOn);
      _base.set(hero.root.position.x - 0.25, 0.05, hero.root.position.z - 0.10);
      const roar = win(frame, 480, 600, 10, 14);
      dragon.setSpine(t, { spread: sat((t - 14) / 8), base: _base, wave: 1 + 0.6 * roar, roar });
      if (dragon.jawPivot) dragon.jawPivot.rotation.x = 0.12 + 0.42 * Math.max(roar, envAt('golge', frame) * 0.7);
    }
    const swarmOn = win(frame, 718, 1000, 26, 24);
    swarm.root.visible = swarmOn > 0.01;
    if (swarm.root.visible) {
      const floorMode = frame > 880;
      _c.set(floorMode ? hero.root.position.x : -0.15, floorMode ? 0.0 : 0.55,
             floorMode ? hero.root.position.z : -1.30);
      swarm.update(t, { center: _c, mode: floorMode ? 'floor' : 'wall',
        spread: 0.5 + 0.8 * swarmOn, scale: 0.8 + 0.35 * swarmOn,
        envelope: () => envAt('golgeler', frame) });
    }
    // su bölümünde gölge yok (§2)
    const noShadow = win(frame, 1012, 1246, 12, 14);
    twin.root.visible = (dragOn < 0.5) && (swarmOn < 0.4) && noShadow < 0.5 && t < 45.4;

    // ---- yılan -> asa ----
    const serpOn = win(frame, 1362, 1380, 10, 6);      // gölge sahnesindeki yılan
    serpent.root.visible = serpOn > 0.01;
    const morph = sat((t - 47.6) / 1.5);               // 1,5 s'de düz asa (§4)
    // yılanın/asanın yeri: gencin sağ elinin tam altı (asa avucundan geçer)
    const fdx = Math.sin(hero.root.rotation.y), fdz = Math.cos(hero.root.rotation.y);
    const rgx = fdz, rgz = -fdx;                 // gövdenin sağ ekseni
    const wF = sat((t - 47.0) / 1.2);
    const ankle = _tgt.set(hero.root.position.x + fdx * (0.24 + 0.10 * wF) + rgx * (0.04 + 0.14 * wF),
                           0.02,
                           hero.root.position.z + fdz * (0.24 + 0.10 * wF) + rgz * (0.04 + 0.14 * wF));
    if (serpent.root.visible) {
      serpent.update(t, { morph: 0, base: ankle, radScale: 1 - sat((frame - 1366) / 12),
        slither: 1, coilR: 0.14, lightPos: lamp.flameWorldPos(), lightI: lamp.flick ?? 1 });
    }
    const staffOn = frame > 1360;
    staff.root.visible = staffOn;
    if (staffOn) {
      const grow = sat((frame - 1362) / 14);
      const eye = sat((t - 52.95) / 0.8) * sat((60 - t) / 0.6);
      const bulge = win(frame, 1578, 1700, 20, 40);
      staff.update(t, {
        morph, base: ankle, length: 1.55, coilR: 0.14,
        radScale: grow * (1 + 0.25 * bulge), slither: 1 - morph,
        eye, bulge, lightPos: lamp.flameWorldPos(), lightI: lamp.flick ?? 1,
        warm: pal.warm,
      });
      // asa ele girer
      if (morph > 0.4) {
        staff.root.position.set(0, 0, 0);
      }
    }

    // ---------- parçacıklar ----------
    for (const th of HITS) {
      if (t >= th && t < th + 1.1) {
        _tgt.set(hero.root.position.x - 0.32, 0.12, hero.root.position.z - 0.22);
        sparks.fire(_tgt, t - th);
      }
    }
    _tgt.set(1.45, 0.12, 0.62);
    bubbles.run(_tgt, t, t > 33.2 && t < 41.6);
    if (t >= 33.0 && t < 34.4) splash.fire(_tgt, t - 33.0);
    if (t >= 38.4 && t < 39.8) splash.fire(_tgt, t - 38.4);

    // ---------- projeksiyon hedefi + alıcı ağırlıkları ----------
    const [tx, ty, tz] = keys(PROJ_TGT, frame);
    projector.target.set(tx, ty, tz);
    room.wallMat.uniforms.uShadowAmt.value = 1.0 - 0.72 * sat((t - 42.5) / 2.0) - 0.9 * noShadow;
    room.floorMat.uniforms.uShadowAmt.value = 0.55 + 0.45 * sat((t - 42.5) / 2.0) - 0.9 * noShadow;
    if (room.vaultMat.uniforms.uShadowAmt)
      room.vaultMat.uniforms.uShadowAmt.value = (1.0 - sat((t - 42.5) / 2.0)) * (1 - noShadow);

    // ---------- kamera ----------
    const sh = shotAt(frame);
    const u = sat((frame - sh.f0) / Math.max(1, sh.f1 - sh.f0));
    const ue = u * u * (3 - 2 * u) * 0.35 + u * 0.65;
    if (sh.aim[0] === 'hero') _aim.set(hero.root.position.x + sh.aim[1], sh.aim[2], hero.root.position.z + sh.aim[3]);
    else _aim.set(sh.aim[1], sh.aim[2], sh.aim[3]);
    const az = lerp(sh.az[0], sh.az[1], ue), el = lerp(sh.el[0], sh.el[1], ue);
    const dd = lerp(sh.d[0], sh.d[1], ue), ce = Math.cos(el);
    camera.fov = lerp(sh.fov[0], sh.fov[1], ue);
    camera.position.set(_aim.x + dd * Math.sin(az) * ce, _aim.y + dd * Math.sin(el), _aim.z + dd * Math.cos(az) * ce);
    camera.position.x = clamp(camera.position.x, -1.78, 1.78);
    camera.position.y = clamp(camera.position.y, 0.16, 2.38);
    camera.position.z = clamp(camera.position.z, -1.46, 1.05);
    // kandilin alevi kameraya çok yaklaşmasın (patlamış pozlama olmasın)
    {
      const fp = lamp.flameWorldPos();
      const dx = camera.position.x - fp.x, dy2 = camera.position.y - fp.y, dz = camera.position.z - fp.z;
      const dl = Math.sqrt(dx * dx + dy2 * dy2 + dz * dz);
      if (dl < 0.62 && dl > 1e-4) {
        const k = 0.62 / dl;
        camera.position.set(fp.x + dx * k, clamp(fp.y + dy2 * k, 0.16, 2.38), clamp(fp.z + dz * k, -1.46, 1.05));
      }
    }
    camera.lookAt(_aim.x, _aim.y + lerp(sh.dy[0], sh.dy[1], ue), _aim.z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    // ---------- son işlem ----------
    post.uniforms.uWater.value = win(frame, 1016, 1240, 22, 26);
    post.uniforms.uFade.value = (1 - sat((t - 55.8) / 0.8)) * sat(t / 0.35);
    F.applyFrameCommon(t, pal);
  }

  return { update, SHOTS, BLINK_COUNT, blinkValue, CLAPS };
}
