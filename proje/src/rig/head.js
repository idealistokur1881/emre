// Düşük poligon kafa: kesit halkalarından kurulu tek gövde (burun entegre),
// menteşeli ayrı çene, saç kabı. Profil, 3/4 ve arkadan okunur.
import * as THREE from 'three';
import { part } from '../core/materials.js';

// rings: [{y, rx, rz, z0, push:{ang:index, dz}}...] ; SEGS açısal örnek
// açı 0 = +Z (yüz yönü)
function ringGeometry(rings, SEGS, { capTop = false, capBottom = false } = {}) {
  const R = rings.length;
  const verts = [];
  for (const r of rings) {
    for (let j = 0; j < SEGS; j++) {
      const a = (j / SEGS) * Math.PI * 2;
      let x = Math.sin(a) * r.rx;
      let z = Math.cos(a) * r.rz + (r.z0 || 0);
      if (r.push) for (const p of r.push) {
        // açısal yakınlık ağırlığıyla ileri it (burun sırtı)
        let d = Math.abs(((j - p.j + SEGS / 2 + SEGS) % SEGS) - SEGS / 2);
        const w = Math.max(0, 1 - d / (p.w || 1));
        z += (p.dz || 0) * w;
        x += (p.dx || 0) * w * Math.sign(Math.sin(a) || 1);
      }
      verts.push(x, r.y, z);
    }
  }
  const idx = [];
  for (let i = 0; i < R - 1; i++) {
    for (let j = 0; j < SEGS; j++) {
      const j2 = (j + 1) % SEGS;
      const a = i * SEGS + j, b = i * SEGS + j2;
      const c = (i + 1) * SEGS + j, d = (i + 1) * SEGS + j2;
      idx.push(a, c, b, b, c, d);
    }
  }
  const pos = verts.slice();
  if (capTop) {
    const base = pos.length / 3;
    pos.push(0, rings[0].y + 0.004, rings[0].z0 || 0);
    for (let j = 0; j < SEGS; j++) idx.push(base, (j + 1) % SEGS, j);
  }
  if (capBottom) {
    const base = pos.length / 3;
    const last = rings[R - 1];
    pos.push(0, last.y - 0.004, last.z0 || 0);
    for (let j = 0; j < SEGS; j++) idx.push(base, (R - 1) * SEGS + j, (R - 1) * SEGS + (j + 1) % SEGS);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const SEGS = 12;   // açısal örnek; 0 = yüz (+Z)

export function headGeometries() {
  // --- üst kafa: tepe -> üst dudak. Burun, ön köşeye uygulanan itme ile entegre.
  const upper = ringGeometry([
    { y: 0.118, rx: 0.032, rz: 0.038, z0: -0.004 },
    { y: 0.096, rx: 0.062, rz: 0.072, z0: -0.004 },
    { y: 0.060, rx: 0.078, rz: 0.090, z0: -0.002 },
    { y: 0.040, rx: 0.080, rz: 0.092, z0: 0.000, push: [{ j: 0, dz: 0.010, w: 1.8 }] },   // kaş çıkıntısı
    { y: 0.014, rx: 0.079, rz: 0.090, z0: 0.000, push: [{ j: 0, dz: 0.012, w: 1.2 }] },   // burun kökü
    { y: -0.012, rx: 0.076, rz: 0.086, z0: 0.000, push: [{ j: 0, dz: 0.034, w: 1.1 }] },  // burun sırtı
    { y: -0.034, rx: 0.070, rz: 0.080, z0: 0.000, push: [{ j: 0, dz: 0.052, w: 1.1 }] },  // burun ucu
    { y: -0.050, rx: 0.064, rz: 0.073, z0: 0.000, push: [{ j: 0, dz: 0.014, w: 1.3 }] },  // burun altı
    { y: -0.062, rx: 0.060, rz: 0.068, z0: 0.000 },                                       // üst dudak
  ], SEGS, { capTop: true, capBottom: true });

  // --- çene (menteşeli, ayrı parça) ---
  const jaw = ringGeometry([
    { y: -0.052, rx: 0.062, rz: 0.070, z0: 0.000 },
    { y: -0.082, rx: 0.056, rz: 0.068, z0: 0.004 },
    { y: -0.108, rx: 0.038, rz: 0.050, z0: 0.008 },
  ], SEGS, { capTop: true, capBottom: true });

  // --- saç kabı: saç çizgisi açıya göre değişir (önde alın, arkada ense) ---
  const K = 1.05;
  const UP = [
    { y: 0.118, rx: 0.032, rz: 0.038, z0: -0.004 },
    { y: 0.096, rx: 0.062, rz: 0.072, z0: -0.004 },
    { y: 0.060, rx: 0.078, rz: 0.090, z0: -0.002 },
    { y: 0.040, rx: 0.080, rz: 0.092, z0: 0.000 },
    { y: 0.014, rx: 0.079, rz: 0.090, z0: 0.000 },
    { y: -0.012, rx: 0.076, rz: 0.086, z0: 0.000 },
    { y: -0.034, rx: 0.070, rz: 0.080, z0: 0.000 },
    { y: -0.050, rx: 0.064, rz: 0.073, z0: 0.000 },
    { y: -0.062, rx: 0.060, rz: 0.068, z0: 0.000 },
  ];
  const radiusAt = (y) => {
    if (y >= UP[0].y) return UP[0];
    for (let i = 0; i < UP.length - 1; i++) {
      if (y <= UP[i].y && y >= UP[i + 1].y) {
        const t = (UP[i].y - y) / (UP[i].y - UP[i + 1].y);
        return {
          rx: UP[i].rx + (UP[i + 1].rx - UP[i].rx) * t,
          rz: UP[i].rz + (UP[i + 1].rz - UP[i].rz) * t,
          z0: UP[i].z0 + (UP[i + 1].z0 - UP[i].z0) * t,
        };
      }
    }
    return UP[UP.length - 1];
  };
  // saç çizgisi: önde alın (yüksek), yanlarda şakak, arkada ense (alçak)
  const hairline = (j) => {
    const a = (j / SEGS) * Math.PI * 2;
    const front = Math.cos(a);
    if (front > 0) return 0.074 - 0.028 * (1 - front);        // alın
    return 0.046 + 0.132 * front;                              // yanlar -> ense
  };
  const hairRings = [];
  for (const r of UP.slice(0, 3)) hairRings.push({ y: r.y, rx: r.rx * K, rz: r.rz * K, z0: r.z0 });
  const hairVerts = [], hairIdx = [];
  for (const r of hairRings) for (let j = 0; j < SEGS; j++) {
    const a = (j / SEGS) * Math.PI * 2;
    hairVerts.push(Math.sin(a) * r.rx, r.y, Math.cos(a) * r.rz + r.z0);
  }
  for (let j = 0; j < SEGS; j++) {
    const a = (j / SEGS) * Math.PI * 2;
    const y = hairline(j);
    const rr = radiusAt(y);
    hairVerts.push(Math.sin(a) * rr.rx * K, y, Math.cos(a) * rr.rz * K + rr.z0);
  }
  const RH = hairRings.length + 1;
  for (let i = 0; i < RH - 1; i++) for (let j = 0; j < SEGS; j++) {
    const j2 = (j + 1) % SEGS;
    const a = i * SEGS + j, b = i * SEGS + j2, c = (i + 1) * SEGS + j, d = (i + 1) * SEGS + j2;
    hairIdx.push(a, c, b, b, c, d);
  }
  const base = hairVerts.length / 3;
  hairVerts.push(0, 0.123, -0.004);
  for (let j = 0; j < SEGS; j++) hairIdx.push(base, (j + 1) % SEGS, j);
  const hair = new THREE.BufferGeometry();
  hair.setAttribute('position', new THREE.Float32BufferAttribute(hairVerts, 3));
  hair.setIndex(hairIdx);
  hair.computeVertexNormals();

  // --- sakal: çenenin hafif büyütülmüş kopyası, aşağı kaydırılmış ---
  const beard = ringGeometry([
    { y: -0.060, rx: 0.064, rz: 0.072, z0: 0.000 },
    { y: -0.086, rx: 0.059, rz: 0.071, z0: 0.004 },
    { y: -0.110, rx: 0.040, rz: 0.052, z0: 0.008 },
  ], SEGS, { capTop: false, capBottom: true });

  return { upper, jaw, hair, beard, SEGS };
}
