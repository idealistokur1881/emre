// §6/§8 YÖNETİM — sahnenin bütün durumu yalnızca kare numarasından türer.
import * as THREE from 'three';
import { paletteAt } from '../core/palette.js';
import { mulberry32, sat, lerp, smoothstep, ease, easeOut, clamp } from '../core/rng.js';
import { POSES } from './poses.js';

const FPS = 30;

// ---------------------------------------------------------------- yardımcılar
function keys(list, t) {
  // list: [[t, v...], ...] — eased interpolasyon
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

// §6: göz kırpma — 2,5-5 s arayla, %15 çift, 60 sn'de >= 14
function makeBlinks() {
  const r = mulberry32(1453 + 7);
  const out = []; let f = 16;
  while (f < 1800) {
    const dbl = r() < 0.15;
    out.push({ f, dbl });
    f += Math.round((2.5 + r() * 2.5) * FPS);
  }
  return out;
}
const BLINKS = makeBlinks();
export const BLINK_COUNT = BLINKS.reduce((a, b) => a + (b.dbl ? 2 : 1), 0);

function blinkValue(frame) {
  let v = 0;
  for (const b of BLINKS) {
    if (frame < b.f - 2 || frame > b.f + 24) continue;
    const seq = b.dbl ? [0, 9] : [0];
    for (const off of seq) {
      const d = frame - (b.f + off);
      if (d >= 0 && d <= 7) v = Math.max(v, d <= 3 ? d / 3 : 1 - (d - 3) / 4);
    }
  }
  return clamp(v, 0, 1);
}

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
    const name = JOINT[k]; if (!name) continue;
    const n = rig.J[name]; if (!n) continue;
    const v = pose[k];
    n.rotation.x += v[0] * w; n.rotation.y += v[1] * w; n.rotation.z += v[2] * w;
  }
}

// birden çok duruşu ağırlıklarıyla uygula
function blendPoses(rig, list) {
  for (const [name, w] of list) applyPose(rig, POSES[name], w);
}

export function makeDirector(F) {
  const { camera, hero, twin, lamp, room, projector, THREE: T } = F;
  const env = F.env || {};
  const PELVIS0 = hero.J.pelvis.position.clone();   // bağlanma yüksekliği (0,92)
  const beats = F.beats || { lines: [] };
  const line = (id) => beats.lines.find((l) => l.id === id) || null;

  function envAt(sp, frame) {
    const a = env[sp]; if (!a) return 0;
    return a[Math.max(0, Math.min(a.length - 1, frame))] || 0;
  }

  // ---- kapı menteşesi (ilk çağrıda kurulur) ----
  let hinge = null;
  function ensureHinge() {
    if (hinge) return;
    hinge = new THREE.Group();
    hinge.position.set(-1.96, 0, -0.81);
    room.group.add(hinge);
    room.door.position.set(0, 0, 0.46);
    hinge.add(room.door);
  }

  // ---- gövde yolu (§8 P1-P5) ----
  const PATH_POS = [
    [0, -1.58, -0.38], [24, -1.18, -0.46], [48, -0.62, -0.56], [66, -0.30, -0.62],
    [90, -0.08, -0.67], [120, 0.04, -0.70], [150, 0.07, -0.70], [278, 0.07, -0.70],
    [322, 0.14, -0.63], [360, 0.17, -0.60], [1800, 0.17, -0.60],
  ];
  const PATH_ROT = [
    [0, 1.38], [30, 1.30], [42, 1.06], [54, 1.22], [72, 1.70], [110, 2.55],
    [150, 2.92], [1800, 2.92],
  ];

  // ---- §8 plan listesi: kamera anahtarları (Kapı 2 kapsamı P1-P5) ----
  // aim: 'hero' -> gencin gogus hizasi, ya da sabit nokta. az/el: kure acilari,
  // dist: mesafe, fov: dikey gorus acisi. Her planda en az bir surekli hareket var.
  const SHOTS = [
    { id: 'P1', f0: 0,   f1: 54,  aim: ['hero', 0.10, 1.12, 0.00],
      az: [0.62, 0.46], el: [0.21, 0.15], d: [2.08, 1.92], fov: [60, 56], dy: [0.12, 0.07] },
    { id: 'P2', f0: 54,  f1: 120, aim: [null, -0.30, 1.32, -0.98],
      az: [0.60, 0.46], el: [0.08, 0.04], d: [2.30, 2.08], fov: [60, 56], dy: [0.04, -0.02] },
    { id: 'P3', f0: 120, f1: 200, aim: [null, -0.08, 1.40, -1.16],
      az: [0.50, 0.36], el: [0.03, 0.06], d: [2.05, 1.80], fov: [55, 50], dy: [0.00, -0.04] },
    { id: 'P4', f0: 200, f1: 278, aim: ['hero', 0.00, 1.42, 0.00],
      az: [2.00, 2.20], el: [0.05, 0.02], d: [1.34, 1.20], fov: [35, 32], dy: [0.00, -0.03] },
    { id: 'P5', f0: 278, f1: 360, aim: [null, -0.20, 1.50, -1.48],
      az: [0.74, 0.60], el: [-0.20, -0.13], d: [2.28, 2.10], fov: [58, 56], dy: [0.08, 0.13] },
  ];
  function shotAt(frame) {
    for (const s of SHOTS) if (frame >= s.f0 && frame < s.f1) return s;
    return SHOTS[SHOTS.length - 1];
  }
  const _aim = new THREE.Vector3();
  const _sv = new THREE.Vector3(), _sv2 = new THREE.Vector3();
  const SW_UP = new THREE.Vector3(0.14, 1.0, 0.16).normalize();
  const SW_DOWN = new THREE.Vector3(0.06, -1.0, 0.34).normalize();

  // ---- boşta katmanı (§6: dinleyen de donmaz) ----
  function idle(rig, t, seed, amt = 1.0) {
    const J = rig.J;
    const br = Math.sin((t + seed) * 0.25 * Math.PI * 2);
    const sc = 1 + br * 0.006 * amt;
    J.gogus.scale.set(sc, 1 + br * 0.004 * amt, sc);
    J.bel.rotation.x += br * 0.012 * amt;
    // ağırlık aktarımı: 3-6 s
    const wshift = Math.sin((t + seed * 1.7) * 0.26) * Math.cos((t + seed) * 0.17);
    J.pelvis.position.x = PELVIS0.x + wshift * 0.016 * amt;
    J.pelvis.rotation.z = wshift * 0.030 * amt;
    J.bel.rotation.z += -wshift * 0.022 * amt;
    // baş mikro dönüşleri ±3°
    J.kafa.rotation.y += Math.sin((t + seed) * 0.83) * 0.030 * amt
                       + Math.sin((t + seed) * 1.97) * 0.014 * amt;
    J.kafa.rotation.x += Math.sin((t + seed * 2.1) * 0.61) * 0.024 * amt;
    J.kafa.rotation.z += Math.sin((t + seed) * 0.44) * 0.016 * amt;
    J.boyun.rotation.y += Math.sin((t + seed) * 0.83 - 0.6) * 0.016 * amt;
  }

  // ---- replik vuruşları: konuşma penceresini 2-4 parçaya böler ----
  function lineBeat(id, t) {
    const l = line(id); if (!l) return { on: 0, i: 0, u: 0, n: 1 };
    const [s, e] = l.speech;
    if (t < s - 0.25 || t > e + 0.5) return { on: 0, i: 0, u: 0, n: 1 };
    const n = Math.max(2, Math.min(4, l.subs.length || 2));
    const u = sat((t - s) / Math.max(1e-6, e - s));
    const i = Math.min(n - 1, Math.floor(u * n));
    return { on: sat((t - (s - 0.25)) / 0.3) * (1 - sat((t - e) / 0.5)), i, u, n,
             iu: u * n - i, s, e };
  }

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

    // ---------- gövde yolu ----------
    const [px, pz] = keys(PATH_POS, frame);
    const [ry] = keys(PATH_ROT, frame);
    hero.root.position.set(px, 0, pz);
    hero.root.rotation.y = ry;

    // ---------- temel duruş ----------
    hero.rest(); twin.rest();
    hero.J.pelvis.position.copy(PELVIS0); twin.J.pelvis.position.copy(PELVIS0);

    // yürüyüş: 0-75 kare arası adım döngüsü
    const walk = 1 - sat((frame - 62) / 16);
    const ph = (frame / FPS) * 1.9;
    const stepA = 0.5 + 0.5 * Math.cos(ph * Math.PI * 2);
    const heroPoses = [];
    if (walk > 0.001) {
      heroPoses.push(['girisA', walk * stepA], ['girisB', walk * (1 - stepA)]);
      hero.J.pelvis.position.y = PELVIS0.y + Math.abs(Math.sin(ph * Math.PI)) * 0.022 * walk;
    } else hero.J.pelvis.position.y = PELVIS0.y;

    // P2: durur, nefes nefese (kare 62-150)
    const wStop = sat((frame - 62) / 14) * (1 - sat((frame - 138) / 20));
    if (wStop > 0.001) {
      const pant = 0.5 + 0.5 * Math.sin(frame * 0.52);
      heroPoses.push(['kapiyaYaslan', wStop * 0.55],
                     ['nefes1', wStop * pant], ['nefes2', wStop * (1 - pant)]);
    }
    // P3: duvara bakar, kılıcı indirir (kare 130-230)
    const wWall = sat((frame - 132) / 22) * (1 - sat((frame - 300) / 40));
    if (wWall > 0.001) {
      const b3 = lineBeat(3, t);
      heroPoses.push(['duvaraBak', wWall * (1 - 0.45 * b3.on)],
                     ['kilicIndir', wWall * sat((frame - 170) / 34)]);
    }
    // P4: şaşkınlık — "Bizi mi?" vuruşları
    const b3 = lineBeat(3, t);
    if (b3.on > 0.001) {
      const sw = b3.i === 0 ? 1 : 0;
      heroPoses.push(['sasir', b3.on * (0.6 + 0.4 * sw)],
                     ['yutkun', b3.on * (1 - sw) * 0.7]);
    }
    // P5: geri çekilir
    const wBack = sat((frame - 284) / 26);
    if (wBack > 0.001) heroPoses.push(['geriCekil', wBack]);

    blendPoses(hero, heroPoses);

    // ---------- gölge ikizi: taklit + ayrışma (§6) ----------
    twin.root.position.copy(hero.root.position);
    twin.root.rotation.copy(hero.root.rotation);
    twin.J.pelvis.position.copy(hero.J.pelvis.position);
    blendPoses(twin, heroPoses);                     // önce birebir taklit

    const wArm = sat((t - 0.8) / 1.2);               // kılıç kolu 0->1, 0:00,8'den
    const wHead = sat((t - 3.0) / 1.0);              // baş 0->1, 0:03'te
    // ayrışan kolu geri al, gölgenin kendi kolunu yaz
    for (const k of ['omuzR', 'ustKolR', 'onKolR', 'sword']) {
      const nm = JOINT[k], n = twin.J[nm]; if (!n) continue;
      n.rotation.x *= (1 - wArm); n.rotation.y *= (1 - wArm); n.rotation.z *= (1 - wArm);
    }
    applyPose(twin, POSES.golgeKilicYukari, wArm);
    applyPose(twin, POSES.golgeDik, wArm * 0.5);
    applyPose(twin, POSES.golgeBasCevir, wHead);

    // ---------- boşta katmanı ----------
    idle(hero, t, 0.0, 1.0);
    idle(twin, t, 1.37, 1.15);                        // gölge kendi ritmiyle nefes alır
    // gölge canlıdır: duvarda hiç durmayan yavaş dalgalanma (§6 — dinleyen donmaz)
    {
      const J = twin.J, q = t * 1.0;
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

    // ---------- göz kırpma ----------
    const bl = blinkValue(frame);
    hero.setBlink(bl);
    // kapı çarpınca sıkı bir kırpma
    hero.setBlink(Math.max(bl, frame >= fDoor && frame < fDoor + 6
      ? 1 - Math.abs(frame - fDoor - 2) / 4 : 0));
    twin.setBlink(0);

    // ---------- çene: ses zarfı x 0,8 (§6) ----------
    hero.setJaw(envAt('genc', frame) * 0.8);
    twin.setJaw(Math.max(envAt('golge', frame), envAt('golgeler', frame)) * 0.8);

    // gölgenin ağız yarığı: P5'te gülümseme açılır (§4)
    if (twin.J.mouthSlit) {
      const sm = sat((t - 9.2) / 0.9) * (1 - sat((t - 12.4) / 0.6));
      const jw = Math.max(envAt('golge', frame), envAt('golgeler', frame));
      const s = 0.12 + 0.88 * Math.max(sm * (0.55 + 0.45 * jw), jw * 0.6);
      twin.J.mouthSlit.scale.set(0.9 + 0.5 * sm, s, 1);
      twin.J.mouthSlit.visible = (sm > 0.01 || jw > 0.02);
    }

    // ---------- kılıcın yönü: genç indirir, gölge indirmez (§2) ----------
    const wLower = sat((frame - 70) / 46);
    _sv.copy(SW_UP).lerp(SW_DOWN, wLower).normalize();
    hero.aimSword(_sv);
    _sv2.copy(SW_UP).lerp(_sv, 1 - wArm).normalize();
    twin.aimSword(_sv2);

    // ---------- ikincil hareket (gecikmeli takip) ----------
    hero.updateSecondary(1 / FPS);
    twin.updateSecondary(1 / FPS);

    // ---------- kamera (§8) ----------
    const sh = shotAt(frame);
    const u = sat((frame - sh.f0) / Math.max(1, sh.f1 - sh.f0));
    const ue = u * u * (3 - 2 * u) * 0.35 + u * 0.65;       // yumuşak ama hep süren hareket
    if (sh.aim[0] === 'hero') {
      _aim.set(hero.root.position.x + sh.aim[1], sh.aim[2], hero.root.position.z + sh.aim[3]);
    } else _aim.set(sh.aim[1], sh.aim[2], sh.aim[3]);
    const az = lerp(sh.az[0], sh.az[1], ue), el = lerp(sh.el[0], sh.el[1], ue);
    const dd = lerp(sh.d[0], sh.d[1], ue), ce = Math.cos(el);
    camera.fov = lerp(sh.fov[0], sh.fov[1], ue);
    camera.position.set(_aim.x + dd * Math.sin(az) * ce,
                        _aim.y + dd * Math.sin(el),
                        _aim.z + dd * Math.cos(az) * ce);
    // kamera odanın içinde kalsın (duvar/tavan/zemin dışına çıkmasın)
    camera.position.x = clamp(camera.position.x, -1.78, 1.78);
    camera.position.y = clamp(camera.position.y, 0.42, 2.38);
    camera.position.z = clamp(camera.position.z, -1.46, 1.42);
    camera.lookAt(_aim.x, _aim.y + lerp(sh.dy[0], sh.dy[1], ue), _aim.z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    // ---------- kandil / ortam ----------
    lamp.intensityScale = 1.0;
    F.applyFrameCommon(t, pal);
  }

  return { update, SHOTS, BLINK_COUNT, blinkValue };
}
