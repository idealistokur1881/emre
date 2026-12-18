// §4 EJDERHA — Selçuklu taş kabartma ejder motifi (uzun kıvrımlı gövde, düğümlü
// kuyruk, iki ön pençe, açık ağız, geriye kıvrık iki boynuz).
// 40 segmentli omurga, CatmullRom eğrisi; gövde sinüs dalgalarıyla kıvrılır.
import * as THREE from 'three';
import { mulberry32, SEED, vnoise, clamp, lerp, sat } from '../core/rng.js';

const SEG = 40, RAD = 7;

function blackMat() { return new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide }); }

export function buildDragon() {
  const root = new THREE.Group();
  root.name = 'dragon';

  // ---- gövde tüpü: elle güncellenen geometri ----
  const vCount = (SEG + 1) * (RAD + 1);
  const pos = new Float32Array(vCount * 3);
  const nrm = new Float32Array(vCount * 3);
  const idx = [];
  for (let i = 0; i < SEG; i++) {
    for (let j = 0; j < RAD; j++) {
      const a = i * (RAD + 1) + j, b = a + RAD + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setIndex(idx);
  const body = new THREE.Mesh(geo, blackMat());
  body.frustumCulled = false;
  root.add(body);

  // ---- pullar: yaprak biçimli, örneklenmiş ----
  const leaf = new THREE.BufferGeometry();
  // basit yaprak: 5 köşeli, uçları sivri
  const lv = new Float32Array([
    0, 0.082, 0.012, -0.040, 0.016, 0.004, -0.026, -0.040, 0,
    0.026, -0.040, 0, 0.040, 0.016, 0.004,
  ]);
  leaf.setAttribute('position', new THREE.BufferAttribute(lv, 3));
  leaf.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4]);
  leaf.computeVertexNormals();
  const MAXS = 220;
  const scales = new THREE.InstancedMesh(leaf, blackMat(), MAXS);
  scales.frustumCulled = false;
  scales.count = MAXS;
  scales.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(scales);

  const r = mulberry32(SEED + 55);
  const scaleData = [];
  for (let i = 0; i < MAXS; i++) {
    scaleData.push({ u: 0.08 + r() * 0.82, ang: r() * Math.PI * 2, born: Infinity, sz: 0.7 + r() * 0.75 });
  }

  // ---- kafa ----
  const head = new THREE.Group();
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.2, 0.3), blackMat());
  skull.position.z = 0.1;
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.06, 0.12), blackMat());
  brow.position.set(0, 0.095, 0.16);
  const snoutU = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.075, 0.27), blackMat());
  const snoutL = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.07, 0.26), blackMat());
  const jawPivot = new THREE.Object3D(); jawPivot.position.set(0, -0.055, 0.2);
  snoutU.position.set(0, 0.055, 0.37);
  snoutL.position.set(0, -0.04, 0.14); jawPivot.add(snoutL);
  // alt çenede dişler
  for (let k = -1; k <= 1; k++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.055, 4), blackMat());
    tooth.position.set(k * 0.045, 0.03, 0.2 + Math.abs(k) * -0.03);
    jawPivot.add(tooth);
  }
  head.add(brow);
  // geriye kıvrık iki boynuz
  const horns = [];
  for (const s of [-1, 1]) {
    const hg = new THREE.Group();
    let prev = hg;
    for (let k = 0; k < 4; k++) {
      const seg = new THREE.Object3D();
      seg.position.y = k === 0 ? 0.0 : 0.112;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03 - k * 0.005, 0.038 - k * 0.005, 0.115, 5), blackMat());
      m.position.y = 0.058; seg.add(m);
      seg.rotation.x = 0.42 + k * 0.17;   // geriye kıvrım
      prev.add(seg); prev = seg;
    }
    hg.position.set(s * 0.085, 0.115, 0.03);
    hg.rotation.z = s * 0.26;
    head.add(hg); horns.push(hg);
  }
  // kor gibi yanan gözler: maskede ışık aralığı açan kesiciler
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.038),
      new THREE.MeshBasicMaterial({ color: 0xffffff }));
    e.userData.isCutter = true;
    e.position.set(s * 0.075, 0.045, 0.255);
    e.renderOrder = 60;
    head.add(e); eyes.push(e);
  }
  head.add(skull, snoutU, jawPivot);
  head.scale.setScalar(1.0);
  root.add(head);

  // ---- iki ön pençe ----
  const claws = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group();
    const upper = new THREE.Object3D();
    const uM = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.024, 0.22, 6), blackMat());
    uM.position.y = -0.11; upper.add(uM);
    const lower = new THREE.Object3D(); lower.position.y = -0.22;
    const lM = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.18, 6), blackMat());
    lM.position.y = -0.09; lower.add(lM);
    upper.add(lower);
    // 3 tırnak
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.07, 4), blackMat());
      c.position.set((k - 1) * 0.024, -0.2, 0.02);
      c.rotation.x = 1.9 + k * 0.12;
      lower.add(c);
    }
    g.add(upper);
    root.add(g);
    claws.push({ g, upper, lower, side: s });
  }

  // ---- omurga eğrisi ----
  const curve = new THREE.CatmullRomCurve3(
    new Array(9).fill(0).map(() => new THREE.Vector3()), false, 'catmullrom', 0.5
  );
  const samples = new Array(SEG + 1).fill(0).map(() => new THREE.Vector3());
  const tangents = new Array(SEG + 1).fill(0).map(() => new THREE.Vector3(0, 1, 0));
  const normals = new Array(SEG + 1).fill(0).map(() => new THREE.Vector3(1, 0, 0));
  const binorms = new Array(SEG + 1).fill(0).map(() => new THREE.Vector3(0, 0, 1));

  const api = {
    root, body, scales, head, claws, eyes, jawPivot, curve,
    size: 1,            // ejderha_boyu
    scaleCount: 0,
    _scaleData: scaleData,
    // ejderha_boyu = alev_boyu × (1 + 0,6×alkış) × (1 + 0,4×nişan)
    computeSize(flameSize, clapIntensity, nisanGlow) {
      return flameSize * (1 + 0.6 * clapIntensity) * (1 + 0.4 * nisanGlow);
    },
    addScales(n, tNow) {
      for (let i = 0; i < n && api.scaleCount < MAXS; i++) {
        scaleData[api.scaleCount].born = tNow;
        api.scaleCount++;
      }
    },
    resetScales() { api.scaleCount = 0; for (const s of scaleData) s.born = Infinity; },
  };

  // Omurga kontrol noktaları: tabandan (gencin ayakucu hizası) yukarı,
  // kıvrılarak tavana yayılır; kuyruk düğümlü.
  api.setSpine = function (t, opts = {}) {
    const S = api.size;
    const spread = opts.spread ?? 1;       // tavana yayılma
    const base = opts.base ?? new THREE.Vector3(0, 0, 0);
    const wave = opts.wave ?? 1;
    const pts = curve.points;
    // 0: kuyruk ucu (düğüm) ... 8: boyun/kafa
    const P = [
      [-0.55, 0.06, 0.22], [-0.20, 0.02, -0.14], [-0.38, 0.30, -0.02],
      [-0.05, 0.52, 0.10], [0.28, 0.86, -0.04], [0.10, 1.26, 0.12],
      [-0.26, 1.62, 0.02], [0.14, 1.92, -0.10], [0.52, 2.08, 0.04],
    ];
    for (let i = 0; i < 9; i++) {
      const f = i / 8;
      const w = Math.sin(t * 1.9 + i * 0.85) * 0.055 * wave * (0.25 + f);
      const w2 = Math.cos(t * 1.35 + i * 1.3) * 0.04 * wave * (0.25 + f);
      pts[i].set(
        base.x + (P[i][0] + w) * S * (1 + 0.45 * spread * f),
        base.y + P[i][1] * S * (0.75 + 0.45 * spread),
        base.z + (P[i][2] + w2) * S
      );
    }
    curve.updateArcLengths?.();

    // örnekle ve çerçeveleri (Frenet benzeri) kur
    for (let i = 0; i <= SEG; i++) {
      curve.getPoint(i / SEG, samples[i]);
      curve.getTangent(i / SEG, tangents[i]).normalize();
    }
    // paralel taşıma (parallel transport) ile burulmayı engelle
    let up = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i <= SEG; i++) {
      const T = tangents[i];
      const n = normals[i].copy(up).sub(T.clone().multiplyScalar(up.dot(T)));
      if (n.lengthSq() < 1e-6) n.set(1, 0, 0).sub(T.clone().multiplyScalar(T.x));
      n.normalize();
      binorms[i].crossVectors(T, n).normalize();
      up = n;
    }

    // tüpü yaz
    const pa = geo.attributes.position.array, na = geo.attributes.normal.array;
    for (let i = 0; i <= SEG; i++) {
      const f = i / SEG;
      // yarıçap profili: kuyruk ince -> gövde kalın -> boyun ince
      const rad = S * (0.028 + 0.075 * Math.sin(Math.pow(f, 0.72) * Math.PI) + 0.012 * (1 - f));
      for (let j = 0; j <= RAD; j++) {
        const a = (j / RAD) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        const o = (i * (RAD + 1) + j) * 3;
        const nx = normals[i].x * ca + binorms[i].x * sa;
        const ny = normals[i].y * ca + binorms[i].y * sa;
        const nz = normals[i].z * ca + binorms[i].z * sa;
        pa[o] = samples[i].x + nx * rad;
        pa[o + 1] = samples[i].y + ny * rad;
        pa[o + 2] = samples[i].z + nz * rad;
        na[o] = nx; na[o + 1] = ny; na[o + 2] = nz;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;

    // kafa: eğrinin ucu
    const end = samples[SEG], tEnd = tangents[SEG];
    head.position.copy(end);
    head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tEnd);
    head.scale.setScalar(S);
    // açık ağız: nefeslenen çene
    jawPivot.rotation.x = 0.30 + 0.16 * Math.sin(t * 3.4) + (opts.roar ?? 0) * 0.5;

    // pençeler: gövdenin 0,62 ve 0,70 noktalarından
    claws.forEach((c, k) => {
      const u = 0.60 + k * 0.08;
      const i0 = Math.round(u * SEG);
      c.g.position.copy(samples[i0]);
      c.g.position.addScaledVector(binorms[i0], c.side * 0.07 * S);
      c.g.scale.setScalar(S);
      c.upper.rotation.set(0.5 + 0.22 * Math.sin(t * 2.1 + k), 0, c.side * (0.55 + 0.2 * Math.sin(t * 1.7 + k)));
      c.lower.rotation.set(-0.7 + 0.3 * Math.sin(t * 2.6 + k * 2), 0, 0);
    });

    // pullar: doğum anından 0,15 sn'de 0 -> 1
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion();
    const posV = new THREE.Vector3(), sclV = new THREE.Vector3();
    const upV = new THREE.Vector3();
    for (let i = 0; i < MAXS; i++) {
      const d = scaleData[i];
      let g = 0;
      if (d.born !== Infinity) g = sat((t - d.born) / 0.15);
      if (g <= 0.0001) { mtx.makeScale(0, 0, 0); scales.setMatrixAt(i, mtx); continue; }
      const i0 = clamp(Math.round(d.u * SEG), 0, SEG);
      const rad = S * (0.028 + 0.075 * Math.sin(Math.pow(d.u, 0.72) * Math.PI) + 0.012 * (1 - d.u));
      const ca = Math.cos(d.ang), sa = Math.sin(d.ang);
      upV.set(
        normals[i0].x * ca + binorms[i0].x * sa,
        normals[i0].y * ca + binorms[i0].y * sa,
        normals[i0].z * ca + binorms[i0].z * sa
      );
      posV.copy(samples[i0]).addScaledVector(upV, rad * 0.92);
      const m = new THREE.Matrix4();
      // yaprağın ucu gövdeden dışa kalkar
      const yAxis = tangents[i0].clone().multiplyScalar(0.62).addScaledVector(upV, 0.78).normalize();
      const zAxis = upV.clone().addScaledVector(yAxis, -upV.dot(yAxis)).normalize();
      const xAxis = new THREE.Vector3().crossVectors(yAxis, zAxis).normalize();
      m.makeBasis(xAxis, yAxis, zAxis);
      q.setFromRotationMatrix(m);
      const s = d.sz * S * g;
      sclV.set(s, s, s);
      mtx.compose(posV, q, sclV);
      scales.setMatrixAt(i, mtx);
    }
    scales.instanceMatrix.needsUpdate = true;
  };

  api.setSpine(0);
  return api;
}
