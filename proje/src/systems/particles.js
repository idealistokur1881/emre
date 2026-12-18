// Parçacıklar: kıvılcım (katkı karışımı, yerçekimi), kabarcık, su sıçraması.
// Hepsi kare fonksiyonu; tohumlu kurulum, durum tutmaz.
import * as THREE from 'three';
import { mulberry32, SEED } from '../core/rng.js';

function makePoints(n, seedOff, vs, fs, uniforms, blending) {
  const r = mulberry32(SEED + seedOff);
  const pos = new Float32Array(n * 3), rnd3 = new Float32Array(n * 3), rnd2 = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = 0; pos[i * 3 + 1] = 0; pos[i * 3 + 2] = 0;
    rnd3[i * 3] = r() * 2 - 1; rnd3[i * 3 + 1] = r(); rnd3[i * 3 + 2] = r() * 2 - 1;
    rnd2[i * 2] = r(); rnd2[i * 2 + 1] = r();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aDir', new THREE.BufferAttribute(rnd3, 3));
  g.setAttribute('aRnd', new THREE.BufferAttribute(rnd2, 2));
  const m = new THREE.ShaderMaterial({
    uniforms, vertexShader: vs, fragmentShader: fs,
    transparent: true, depthWrite: false, blending,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  p.visible = false;
  return p;
}

// --- KIVILCIM: kılıç taşa çarpınca, yerçekimiyle düşer, kandile sıçrar ---
export class Sparks {
  constructor(n = 90) {
    this.uniforms = {
      uT: { value: -1 },            // çarpmadan beri geçen süre (sn); <0 = kapalı
      uOrigin: { value: new THREE.Vector3() },
      uSpeed: { value: 2.6 },
      uColor: { value: new THREE.Color(0xFFC257) },
      uSize: { value: 7.0 },
    };
    this.points = makePoints(n, 101, /* glsl */`
      uniform float uT; uniform vec3 uOrigin; uniform float uSpeed; uniform float uSize;
      attribute vec3 aDir; attribute vec2 aRnd; varying float vLife;
      void main() {
        float life = clamp(uT / (0.45 + aRnd.x * 0.75), 0.0, 1.0);
        vLife = 1.0 - life;
        vec3 dir = normalize(vec3(aDir.x, 0.25 + aDir.y * 1.25, aDir.z * 0.7));
        float tt = max(uT, 0.0);
        vec3 p = uOrigin + dir * uSpeed * (0.35 + aRnd.y * 0.9) * tt - vec3(0.0, 4.9 * tt * tt, 0.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * vLife * (2.0 / max(0.2, -mv.z));
        gl_Position = projectionMatrix * mv;
      }`, /* glsl */`
      uniform vec3 uColor; varying float vLife;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float a = smoothstep(0.5, 0.0, length(c));
        gl_FragColor = vec4(uColor * (1.0 + vLife), a * vLife);
      }`, this.uniforms, THREE.AdditiveBlending);
  }
  fire(origin, tSince) {
    this.uniforms.uOrigin.value.copy(origin);
    this.uniforms.uT.value = tSince;
    this.points.visible = tSince >= 0 && tSince < 1.3;
  }
}

// --- KABARCIK: su altı planı ---
export class Bubbles {
  constructor(n = 70) {
    this.uniforms = {
      uT: { value: -1 }, uOrigin: { value: new THREE.Vector3() },
      uColor: { value: new THREE.Color(0xDFF3EE) }, uSize: { value: 9.0 },
    };
    this.points = makePoints(n, 211, /* glsl */`
      uniform float uT; uniform vec3 uOrigin; uniform float uSize;
      attribute vec3 aDir; attribute vec2 aRnd; varying float vLife;
      void main() {
        float sp = 0.18 + aRnd.x * 0.42;
        float life = fract((max(uT,0.0) * 0.5 + aRnd.y));
        vLife = 1.0 - life;
        vec3 p = uOrigin + vec3(aDir.x * 0.09, life * (0.5 + sp), aDir.z * 0.09);
        p.x += sin(life * 12.0 + aRnd.x * 6.28) * 0.016;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * (0.35 + aRnd.x * 0.9) * (2.0 / max(0.2, -mv.z));
        gl_Position = projectionMatrix * mv;
      }`, /* glsl */`
      uniform vec3 uColor; varying float vLife;
      void main() {
        vec2 c = gl_PointCoord - 0.5; float d = length(c);
        float ring = smoothstep(0.5, 0.42, d) * (0.35 + 0.65 * smoothstep(0.26, 0.46, d));
        gl_FragColor = vec4(uColor, ring * clamp(vLife * 1.6, 0.0, 0.85));
      }`, this.uniforms, THREE.NormalBlending);
  }
  run(origin, t, on) {
    this.uniforms.uOrigin.value.copy(origin);
    this.uniforms.uT.value = t;
    this.points.visible = !!on;
  }
}

// --- SIÇRAMA: yüz suya girince ---
export class Splash {
  constructor(n = 60) {
    this.uniforms = {
      uT: { value: -1 }, uOrigin: { value: new THREE.Vector3() },
      uColor: { value: new THREE.Color(0xBFE3DA) }, uSize: { value: 7.5 },
    };
    this.points = makePoints(n, 307, /* glsl */`
      uniform float uT; uniform vec3 uOrigin; uniform float uSize;
      attribute vec3 aDir; attribute vec2 aRnd; varying float vLife;
      void main() {
        float life = clamp(uT / (0.5 + aRnd.x * 0.4), 0.0, 1.0);
        vLife = 1.0 - life;
        float tt = max(uT, 0.0);
        vec3 dir = normalize(vec3(aDir.x, 0.8 + aDir.y * 0.8, aDir.z));
        vec3 p = uOrigin + dir * (1.1 + aRnd.y * 1.1) * tt - vec3(0.0, 4.9 * tt * tt, 0.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * vLife * (2.0 / max(0.2, -mv.z));
        gl_Position = projectionMatrix * mv;
      }`, /* glsl */`
      uniform vec3 uColor; varying float vLife;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float a = smoothstep(0.5, 0.08, length(c));
        gl_FragColor = vec4(uColor, a * vLife * 0.95);
      }`, this.uniforms, THREE.NormalBlending);
  }
  fire(origin, tSince) {
    this.uniforms.uOrigin.value.copy(origin);
    this.uniforms.uT.value = tSince;
    this.points.visible = tSince >= 0 && tSince < 1.0;
  }
}
