// Prosedürel malzemeler: kâğıt dokulu toon + ekran uzayı sabit kalınlıkta kontur.
// Dışarıdan hiçbir doku indirilmez (§15).
import * as THREE from 'three';
import { mulberry32, SEED } from './rng.js';

// --- 3 kademeli toon gradyanı -------------------------------------------------
export function makeGradientMap(steps = 3) {
  const data = new Uint8Array(steps * 4);
  // koyu -> orta -> aydınlık; orta kademe geniş tutuldu (kâğıt hissi)
  const levels = steps === 3 ? [0.34, 0.68, 1.0] : null;
  for (let i = 0; i < steps; i++) {
    const v = Math.round(255 * (levels ? levels[i] : (i + 1) / steps));
    data[i * 4] = v; data[i * 4 + 1] = v; data[i * 4 + 2] = v; data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, steps, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter; tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false; tex.needsUpdate = true;
  return tex;
}

// --- kâğıt lifi normal haritası ----------------------------------------------
// Lifler yatay+dikey yönde uzun, ince; yükseklik alanından normal türetilir.
export function makePaperNormalMap(size = 256, strength = 1.0) {
  const r = mulberry32(SEED + 7);
  const h = new Float32Array(size * size);
  // temel beyaz gürültü
  const base = new Float32Array(size * size);
  for (let i = 0; i < base.length; i++) base[i] = r();
  // yönlü bulanıklık: lif dokusu
  const idx = (x, y) => ((y + size) % size) * size + ((x + size) % size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sx = 0, sy = 0;
      for (let k = -4; k <= 4; k++) { sx += base[idx(x + k, y)]; sy += base[idx(x, y + k)]; }
      h[idx(x, y)] = (sx / 9) * 0.55 + (sy / 9) * 0.45;
    }
  }
  // birkaç iri leke (el yapımı kâğıt dalgalanması)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    h[idx(x, y)] += 0.12 * Math.sin(x * 0.045 + Math.sin(y * 0.031) * 2.0);
  }
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hl = h[idx(x - 1, y)], hr = h[idx(x + 1, y)];
      const hd = h[idx(x, y - 1)], hu = h[idx(x, y + 1)];
      let nx = (hl - hr) * strength * 3.0, ny = (hd - hu) * strength * 3.0, nz = 1.0;
      const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const o = idx(x, y) * 4;
      data[o] = Math.round((nx * 0.5 + 0.5) * 255);
      data[o + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[o + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

// --- kâğıt gren/leke renk dokusu (hafif) -------------------------------------
export function makePaperGrainMap(size = 256) {
  const r = mulberry32(SEED + 31);
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = 0.86 + 0.14 * r();
    const fib = 0.04 * Math.sin(x * 0.7 + Math.sin(y * 0.13) * 3.0);
    const v = Math.round(Math.min(1, n + fib) * 255);
    const o = (y * size + x) * 4;
    data[o] = v; data[o + 1] = Math.round(v * 0.995); data[o + 2] = Math.round(v * 0.97); data[o + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

let _grad = null, _paperN = null, _paperG = null;
export function sharedGradient() { return (_grad ||= makeGradientMap(3)); }
export function sharedPaperNormal() { return (_paperN ||= makePaperNormalMap(256, 1.0)); }
export function sharedPaperGrain() { return (_paperG ||= makePaperGrainMap(256)); }

// Tek bir global kontur ölçeği: kamera FOV'u ve yüksekliğe göre her kare güncellenir.
export const outlineUniforms = {
  uPxScale: { value: 1.5 * 2.0 * Math.tan((50 * Math.PI / 180) / 2) / 1920 },
};
export function updateOutlineScale(fovDeg, heightPx, px = 1.5) {
  outlineUniforms.uPxScale.value = px * 2.0 * Math.tan((fovDeg * Math.PI / 180) / 2) / heightPx;
}

// Ekran uzayında sabit kalınlıkta kontur (ters yüz kabuk).
export function makeOutlineMaterial(color = 0x140d0a) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uPxScale: outlineUniforms.uPxScale, uColor: { value: new THREE.Color(color) } },
    vertexShader: /* glsl */`
      uniform float uPxScale;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        float dist = max(0.02, -mv.z);
        mv.xyz += n * (dist * uPxScale);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor;
      void main() { gl_FragColor = vec4(uColor, 1.0); }`,
    side: THREE.BackSide,
    depthWrite: true,
  });
  return m;
}

// Toon malzeme üreticisi
export function toon(color, opts = {}) {
  const m = new THREE.MeshToonMaterial({
    color: new THREE.Color(color),
    gradientMap: sharedGradient(),
    normalMap: opts.noPaper ? null : sharedPaperNormal(),
    normalScale: new THREE.Vector2(opts.paper ?? 0.55, opts.paper ?? 0.55),
  });
  if (m.normalMap) {
    m.normalMap.repeat.set(opts.repeat ?? 3, opts.repeat ?? 3);
  }
  if (opts.emissive) { m.emissive = new THREE.Color(opts.emissive); m.emissiveIntensity = opts.emissiveIntensity ?? 1; }
  return m;
}

// Bir mesh'e kontur kabuğu ekler.
export function addOutline(mesh, color = 0x140d0a) {
  const shell = new THREE.Mesh(mesh.geometry, makeOutlineMaterial(color));
  shell.frustumCulled = false;
  shell.userData.isOutline = true;
  shell.renderOrder = (mesh.renderOrder || 0) - 1;
  mesh.add(shell);
  return shell;
}

// Hazır parça: toon mesh + kontur
export function part(geo, color, opts = {}) {
  const mesh = new THREE.Mesh(geo, toon(color, opts));
  mesh.castShadow = opts.castShadow !== false;
  mesh.receiveShadow = opts.receiveShadow !== false;
  if (opts.outline !== false) addOutline(mesh, opts.outlineColor ?? 0x140d0a);
  return mesh;
}
