// §7.1 / P10-P11 — GÖLGE SÜRÜSÜ: ejderhanın bölündüğü onlarca küçük gölge-genç.
// Gövdeler InstancedMesh (12 kopya); her kopyanın ayrı çene parçası var ki
// hepsi farklı zamanlamayla "ben" diyebilsin.
import * as THREE from 'three';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32, SEED, sat } from '../core/rng.js';

export function buildShadowSwarm(N = 12) {
  const root = new THREE.Group();
  root.name = 'shadowSwarm';
  const black = () => new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });

  // --- basitleştirilmiş gövde silüeti (ayak tabanı y=0) ---
  const parts = [];
  const push = (g, x, y, z, rz = 0) => {
    g.rotateZ(rz); g.translate(x, y, z); parts.push(g);
  };
  push(new THREE.BoxGeometry(0.17, 0.30, 0.11), 0, 0.84, 0);          // göğüs
  push(new THREE.BoxGeometry(0.14, 0.16, 0.10), 0, 0.63, 0);          // bel
  push(new THREE.BoxGeometry(0.055, 0.30, 0.055), -0.055, 0.40, 0);   // sol bacak
  push(new THREE.BoxGeometry(0.055, 0.30, 0.055), 0.055, 0.40, 0);    // sağ bacak
  push(new THREE.BoxGeometry(0.075, 0.05, 0.14), -0.055, 0.025, 0.03);
  push(new THREE.BoxGeometry(0.075, 0.05, 0.14), 0.055, 0.025, 0.03);
  push(new THREE.BoxGeometry(0.05, 0.28, 0.05), -0.115, 0.85, 0, 0.22); // sol kol
  push(new THREE.BoxGeometry(0.05, 0.28, 0.05), 0.115, 0.85, 0, -0.22); // sağ kol
  push(new THREE.BoxGeometry(0.04, 0.07, 0.04), 0, 1.02, 0);           // boyun
  const bodyGeo = BGU.mergeGeometries(parts, false);
  const bodies = new THREE.InstancedMesh(bodyGeo, black(), N);
  bodies.frustumCulled = false;
  bodies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(bodies);

  // --- kafalar + çeneler (her kopya ayrı konuşabilsin) ---
  const r = mulberry32(SEED + 91);
  const units = [];
  for (let i = 0; i < N; i++) {
    const g = new THREE.Group();
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.072, 7, 5), black());
    skull.scale.set(0.95, 1.1, 1.0);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.062, 4), black());
    nose.rotation.x = Math.PI / 2 + 0.2; nose.position.z = 0.072;
    const jaw = new THREE.Object3D();
    const jawM = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.085), black());
    jawM.position.set(0, -0.03, 0.025); jaw.add(jawM);
    jaw.position.set(0, -0.025, -0.01);
    // ağız kesiği (konuşurken ışık aralığı)
    const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.052, 0.014), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    slit.userData.isCutter = true; slit.position.set(0, -0.034, 0.078); slit.renderOrder = 60;
    g.add(skull, nose, jaw, slit);
    root.add(g);
    units.push({
      g, jaw, slit,
      phase: r() * 6.283,
      delay: r() * 0.9,              // farklı gecikmeler
      sz: 0.55 + r() * 0.6,
      orbit: 0.45 + r() * 0.85,
      ang0: (i / N) * Math.PI * 2 + r() * 0.4,
      wallBias: r(),
    });
  }

  const api = { root, bodies, units, N };

  // mode 'wall': perde duvarına yayılmış (P10) | 'floor': gencin etrafında döner (P11)
  api.update = function (t, o = {}) {
    const mtx = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3(), s = new THREE.Vector3();
    const center = o.center ?? new THREE.Vector3(0, 0, 0);
    const mode = o.mode ?? 'wall';
    const spread = o.spread ?? 1;
    const envelope = o.envelope ?? (() => 0);
    for (let i = 0; i < api.N; i++) {
      const u = api.units[i];
      let x, y, z, ry;
      if (mode === 'wall') {
        // duvar düzlemine yakın, farklı yüksekliklerde dizilmiş
        const col = (i % 4) - 1.5, row = Math.floor(i / 4);
        x = center.x + col * 0.42 * spread + Math.sin(t * 1.1 + u.phase) * 0.05;
        y = center.y + row * 0.52 * spread + Math.sin(t * 1.7 + u.phase) * 0.02;
        z = center.z + 0.06 * Math.sin(u.phase);
        ry = Math.sin(t * 0.9 + u.phase) * 0.35;
      } else {
        const a = u.ang0 + t * (0.55 + u.wallBias * 0.5) * (i % 2 ? 1 : -1);
        x = center.x + Math.cos(a) * u.orbit * spread;
        z = center.z + Math.sin(a) * u.orbit * spread * 0.7;
        y = center.y;
        ry = -a + Math.PI / 2;
      }
      const sc = u.sz * (o.scale ?? 1);
      const bob = Math.sin(t * 3.3 + u.phase) * 0.012;
      p.set(x, y + bob, z);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry);
      s.set(sc, sc * (1 + 0.03 * Math.sin(t * 2.4 + u.phase)), sc);
      mtx.compose(p, q, s);
      bodies.setMatrixAt(i, mtx);
      // kafa ve çene
      u.g.position.set(p.x, p.y + 1.08 * sc, p.z);
      u.g.rotation.y = ry;
      u.g.scale.setScalar(sc);
      const env = sat(envelope(t - u.delay));
      u.jaw.rotation.x = env * 0.5;
      u.slit.scale.set(1, 0.4 + env * 1.8, 1);
      u.slit.visible = env > 0.05;
    }
    bodies.instanceMatrix.needsUpdate = true;
  };

  api.update(0);
  return api;
}
