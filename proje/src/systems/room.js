// §5 ODA — 4,0 × 3,2 m, tavan 2,6 m. Alçak, kemerli taş oda.
// x: -2..2 (genişlik), z: -1.6..1.6 (derinlik), y: 0..2.6
import * as THREE from 'three';
import { part, toon, sharedGradient, sharedPaperNormal } from '../core/materials.js';
import { makeReceiverMaterial } from './shadowProjector.js';
import { rnd } from '../core/rng.js';

export const WALL_Z = -1.6;

export function buildRoom(glsl, projector) {
  const g = new THREE.Group();
  const api = { group: g };

  // --- PERDE DUVARI (gölgelerin oynadığı duvar): 3,6 × 2,6 ---
  const wallGeo = new THREE.PlaneGeometry(3.6, 2.6, 40, 30);
  const wallMat = makeReceiverMaterial(glsl, projector, { base: 0xE9DCC0, isFloor: false });
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.position.set(0, 1.3, WALL_Z);
  wall.receiveShadow = false;
  g.add(wall);
  api.wall = wall; api.wallMat = wallMat;

  // duvarın etrafındaki taş çerçeve (kemerli oda hissi)
  const stone = 0x6A5B49;
  const frameT = toon(stone, { repeat: 4 });
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.6, 0.3), frameT);
  sideL.position.set(-1.9, 1.3, WALL_Z + 0.14); g.add(sideL);
  const sideR = sideL.clone(); sideR.position.x = 1.9; g.add(sideR);

  // --- ZEMİN (gölge alıcısı) ---
  const floorGeo = new THREE.PlaneGeometry(4.0, 3.2, 40, 32);
  const floorMat = makeReceiverMaterial(glsl, projector, { base: 0x8A6A45, isFloor: true });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  g.add(floor);
  api.floor = floor; api.floorMat = floorMat;

  // --- TAVAN: alçak kemer ---
  const vaultMat = makeReceiverMaterial(glsl, projector, { base: 0x9A8468, isFloor: false });
  vaultMat.side = THREE.BackSide;
  const vault = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 1.75, 3.2, 24, 1, true, Math.PI, Math.PI),
    vaultMat
  );
  vault.rotation.z = Math.PI / 2; vault.rotation.y = Math.PI / 2;
  vault.position.set(0, 2.18, 0);
  g.add(vault);
  api.vault = vault; api.vaultMat = vaultMat;

  // --- YAN DUVARLAR ---
  const sideWallMat = toon(0xBDA887, { repeat: 4 });
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.6), sideWallMat);
  wl.rotation.y = Math.PI / 2; wl.position.set(-2.0, 1.3, 0); wl.receiveShadow = true; g.add(wl);
  const wr = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.6), sideWallMat);
  wr.rotation.y = -Math.PI / 2; wr.position.set(2.0, 1.3, 0); wr.receiveShadow = true; g.add(wr);
  // ön duvar (kameranın arkası) — niş buraya gömülü
  const wf = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 2.6), sideWallMat);
  wf.rotation.y = Math.PI; wf.position.set(0, 1.3, 1.6); g.add(wf);

  // --- KAPI (sol duvar, ağır ahşap, demir kulp) ---
  const door = new THREE.Group();
  const plank = toon(0x4A3524, { repeat: 3 });
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.95, 0.215), plank);
    p.position.set(0.02, 0.98, -0.34 + i * 0.225);
    p.castShadow = true; p.receiveShadow = true;
    door.add(p);
  }
  for (const yy of [0.45, 1.5]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.92), toon(0x2E2A26, { repeat: 2 }));
    band.position.set(0.03, yy, 0); band.castShadow = true; door.add(band);
  }
  const knob = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.013, 5, 10), toon(0x2E2A26, { repeat: 1 }));
  knob.position.set(0.07, 1.0, 0.3); knob.rotation.y = Math.PI / 2; door.add(knob);
  door.position.set(-1.96, 0, -0.35);
  g.add(door);
  api.door = door;

  // --- PENCERE (sağ duvar, ahşap kepenkli) ---
  const win = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.92, 0.78), toon(0x3F2E20, { repeat: 2 }));
  frame.position.set(-0.02, 0, 0); win.add(frame);
  // gece: lacivert boşluk
  const nightMat = new THREE.MeshBasicMaterial({ color: 0x16233F });
  const night = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.78), nightMat);
  night.rotation.y = -Math.PI / 2; night.position.set(0.04, 0, 0); win.add(night);
  // ay
  const moon = new THREE.Mesh(new THREE.CircleGeometry(0.075, 14), new THREE.MeshBasicMaterial({ color: 0xD9E6F5 }));
  moon.rotation.y = -Math.PI / 2; moon.position.set(0.035, 0.2, 0.14); win.add(moon);
  // kepenkler (menteşeli)
  const shutterL = new THREE.Group(), shutterR = new THREE.Group();
  const sh = (grp, sign) => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.86, 0.36), toon(0x4A3524, { repeat: 2 }));
    s.position.set(0, 0, sign * 0.18); s.castShadow = true; grp.add(s);
    grp.position.set(-0.08, 0, sign * 0.36);
  };
  sh(shutterL, -1); sh(shutterR, 1);
  win.add(shutterL, shutterR);
  win.position.set(1.97, 1.42, 0.25);
  g.add(win);
  api.window = win; api.shutterL = shutterL; api.shutterR = shutterR; api.moonMesh = moon;

  // --- TAŞ NİŞ (kandilin ilk yeri: x=0,4 y=1,05 z=1,1) ---
  const niche = new THREE.Group();
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.3), toon(0x7A6A55, { repeat: 2 }));
  shelf.position.set(0, -0.035, 0); shelf.castShadow = true; shelf.receiveShadow = true;
  const backSlab = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.06), toon(0x6A5B49, { repeat: 2 }));
  backSlab.position.set(0, 0.2, 0.2);
  const pier = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.05, 0.34), toon(0x6E5F4C, { repeat: 3 }));
  pier.position.set(0, -0.56, 0.17); pier.castShadow = true;
  niche.add(shelf, backSlab, pier);
  niche.position.set(0.4, 1.05, 1.15);
  g.add(niche);
  api.niche = niche;

  // --- SEDİR (sol arka) ---
  const sedir = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.12, 0.52), toon(0x6B4F33, { repeat: 2 }));
  seat.position.y = 0.36; seat.castShadow = true; seat.receiveShadow = true;
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.48), toon(0x8C3B2E, { repeat: 2 }));
  cushion.position.y = 0.47; cushion.castShadow = true;
  sedir.add(seat, cushion);
  for (const sx of [-0.52, 0.52]) for (const sz of [-0.19, 0.19]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.08), toon(0x4A3524, { repeat: 1 }));
    leg.position.set(sx, 0.15, sz); leg.castShadow = true; sedir.add(leg);
  }
  sedir.position.set(-1.1, 0, -1.0);
  g.add(sedir);
  api.sedir = sedir;

  // --- BAKIR SU LEĞENİ (sağ köşe, çap 0,55) + İBRİK ---
  const basin = new THREE.Group();
  const copper = toon(0xB06A33, { repeat: 2 });
  const bowlOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.2, 0.14, 16, 1, false), copper);
  bowlOuter.position.y = 0.07; bowlOuter.castShadow = true; bowlOuter.receiveShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.018, 5, 18), copper);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.14;
  // su yüzeyi (ayrı malzeme, SU bölümünde canlanır)
  const waterMat = new THREE.MeshPhongMaterial({
    color: 0x2E6B63, shininess: 90, specular: 0x9FD8CC, transparent: true, opacity: 0.86,
  });
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.262, 28), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.y = 0.118;
  basin.add(bowlOuter, rim, water);
  basin.position.set(1.45, 0, 0.62);
  g.add(basin);
  api.basin = basin; api.water = water; api.waterMat = waterMat;

  const ibrik = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.2, 12), copper);
  body.position.y = 0.1; body.castShadow = true;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.12, 10), copper);
  neck.position.y = 0.26;
  const spoutI = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.17, 8), copper);
  spoutI.position.set(0.085, 0.22, 0); spoutI.rotation.z = -0.55;
  ibrik.add(body, neck, spoutI);
  ibrik.position.set(1.72, 0, 0.18);
  g.add(ibrik);

  // --- DUVARDA ÇİVİ ---
  const nail = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.07, 6), toon(0x33302C, { repeat: 1 }));
  nail.rotation.x = Math.PI / 2; nail.position.set(-1.0, 1.72, WALL_Z + 0.04);
  nail.castShadow = true; g.add(nail);

  // --- HASIR (zeminde eski hasır parçası) ---
  const mat2 = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.3), toon(0xA98B5C, { repeat: 6 }));
  mat2.rotation.x = -Math.PI / 2; mat2.position.set(-0.1, 0.004, 0.1); mat2.receiveShadow = true;
  g.add(mat2);

  // --- TOZ ZERRECİKLERİ (400 adet, ışık huzmesinde parlar) ---
  const N = 400;
  const pos = new Float32Array(N * 3);
  const seeds = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (rnd() - 0.5) * 3.6;
    pos[i * 3 + 1] = 0.08 + rnd() * 2.3;
    pos[i * 3 + 2] = (rnd() - 0.5) * 2.9;
    seeds[i * 3] = rnd() * 6.283;
    seeds[i * 3 + 1] = 0.5 + rnd() * 1.4;
    seeds[i * 3 + 2] = rnd() * 6.283;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
  const dustMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uLightPos: { value: new THREE.Vector3(0.4, 1.12, 1.1) },
      uColor: { value: new THREE.Color(0xFFD9A0) }, uSize: { value: 2.4 }, uAmt: { value: 1.0 },
    },
    vertexShader: /* glsl */`
      uniform float uTime; uniform vec3 uLightPos; uniform float uSize;
      attribute vec3 aSeed; varying float vGlow;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.21 * aSeed.y + aSeed.x) * 0.10;
        p.y += sin(uTime * 0.17 * aSeed.y + aSeed.z) * 0.07 + mod(uTime * 0.012 * aSeed.y, 0.3);
        p.z += cos(uTime * 0.19 * aSeed.y + aSeed.z) * 0.09;
        float d = length(p - uLightPos);
        vGlow = 1.0 / (1.0 + 2.6 * d * d);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * (1.0 + 1.6 * vGlow) * (2.2 / max(0.2, -mv.z));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uAmt; varying float vGlow;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float a = smoothstep(0.5, 0.06, length(c));
        gl_FragColor = vec4(uColor, a * clamp(vGlow * 2.4, 0.0, 0.9) * uAmt);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  g.add(dust);
  api.dust = dust; api.dustMat = dustMat;

  // --- Ay ışığı dolgusu (pencereden) ---
  const moonLight = new THREE.DirectionalLight(0x6F8FB8, 0.5);
  moonLight.position.set(3.2, 2.1, 0.6);
  moonLight.target.position.set(-0.4, 0.9, -0.4);
  g.add(moonLight, moonLight.target);
  api.moonLight = moonLight;

  const amb = new THREE.AmbientLight(0x6B4F3A, 1.55);
  g.add(amb);
  api.amb = amb;

  // perde duvarından gelen sıcak sıçrama (karakterin gölge tarafı tamamen ölmesin)
  const bounce = new THREE.PointLight(0xE8A86A, 2.6, 9, 1.3);
  bounce.position.set(-0.2, 1.5, -1.25);
  g.add(bounce);
  api.bounce = bounce;

  return api;
}
