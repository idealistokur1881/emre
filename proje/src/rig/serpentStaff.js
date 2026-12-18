// §4 YILAN → ASA. Kıvrımlı eğri düz çizgiye, pul dokusu ceviz damarına döner.
// Twist'te damarlar pul pul kabarır ve ortada amber tek bir göz açılır.
import * as THREE from 'three';
import { sat, lerp, vnoise } from '../core/rng.js';

const SEG = 30, RAD = 8;

const STAFF_VS = /* glsl */`
  uniform float uMorph;
  varying vec3 vN; varying vec3 vW; varying vec2 vUvw;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vUvw = uv;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

const STAFF_FS = /* glsl */`
  precision highp float;
  uniform float uMorph;      // 0 = yılan pulu, 1 = ceviz damarı
  uniform float uEye;        // 0..1 göz açılması
  uniform float uBulge;      // twist: damarların pul pul kabarması
  uniform vec3 uLightPos; uniform float uLightI; uniform vec3 uWarm; uniform vec3 uAmber;
  varying vec3 vN; varying vec3 vW; varying vec2 vUvw;
  float h21(vec2 p){ p=fract(p*vec2(127.1,311.7)); p+=dot(p,p+34.5); return fract(p.x*p.y); }
  float n2(vec2 p){ vec2 i=floor(p),f=fract(p); vec2 u=f*f*(3.0-2.0*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x),u.y); }
  float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*n2(p); p*=2.07; a*=0.5;} return s; }
  void main() {
    vec2 uv = vUvw;
    // --- pul deseni (ebru damarlı) ---
    vec2 sc = vec2(uv.x * 9.0, uv.y * 54.0);
    vec2 cell = floor(sc + vec2(0.5 * step(1.0, mod(floor(sc.y), 2.0)), 0.0));
    vec2 f = fract(sc) - 0.5;
    float scale = 1.0 - smoothstep(0.18, 0.47, length(f * vec2(1.0, 0.75)));
    float ebru = fbm(cell * 0.6 + fbm(cell * 1.3) * 2.0);
    vec3 scaleCol = mix(vec3(0.045, 0.04, 0.05), vec3(0.26, 0.21, 0.27), ebru * scale);
    // --- ceviz ağacı damarı ---
    float ring = fbm(vec2(uv.y * 5.0, uv.x * 2.0) + fbm(vec2(uv.y * 2.0, uv.x)) * 1.6);
    float grain = 0.5 + 0.5 * sin(uv.y * 46.0 + ring * 7.5);
    vec3 woodA = vec3(0.30, 0.19, 0.095), woodB = vec3(0.54, 0.36, 0.185);
    vec3 woodCol = mix(woodA, woodB, grain * 0.75 + ring * 0.3);
    // --- karışım ---
    float m = clamp(uMorph - uBulge * 0.85, 0.0, 1.0);
    vec3 base = mix(scaleCol, woodCol, m);
    // twist: pul pul kabarma (kenar vurgusu)
    base += uBulge * scale * 0.16 * vec3(1.0, 0.75, 0.45);
    // --- aydınlatma (3 kademeli toon bantlama) ---
    vec3 L = normalize(uLightPos - vW);
    float d = length(uLightPos - vW);
    float ndl = max(dot(normalize(vN), L), 0.0);
    float band = ndl < 0.34 ? 0.34 : (ndl < 0.68 ? 0.68 : 1.0);
    float atten = uLightI / (1.0 + 0.5 * d * d);
    vec3 col = base * mix(vec3(1.0), uWarm, 0.5) * band * (0.95 + 1.6 * atten) + base * 0.16;
        gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

export function buildSerpentStaff(opts = {}) {
  const sil = !!opts.silhouette;
  const root = new THREE.Group();
  root.name = sil ? 'serpentShadow' : 'staff';

  const vCount = (SEG + 1) * (RAD + 1);
  const pos = new Float32Array(vCount * 3);
  const nrm = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const idx = [];
  for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) {
    const a = i * (RAD + 1) + j, b = a + RAD + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  for (let i = 0; i <= SEG; i++) for (let j = 0; j <= RAD; j++) {
    const o = (i * (RAD + 1) + j) * 2;
    uvs[o] = j / RAD; uvs[o + 1] = i / SEG;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);

  let mat;
  if (sil) {
    mat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
  } else {
    mat = new THREE.ShaderMaterial({
      uniforms: {
        uMorph: { value: 0 }, uEye: { value: 0 }, uBulge: { value: 0 },
        uLightPos: { value: new THREE.Vector3(0.4, 1.12, 1.1) },
        uLightI: { value: 1.2 }, uWarm: { value: new THREE.Color(0xFFBC7A) },
        uAmber: { value: new THREE.Color(0xF0B030) },
      },
      vertexShader: STAFF_VS, fragmentShader: STAFF_FS, side: THREE.DoubleSide,
    });
  }
  const tube = new THREE.Mesh(geo, mat);
  tube.frustumCulled = false;
  tube.castShadow = !sil;
  root.add(tube);

  // yılan başı / asa başı (üst uç)
  const headGrp = new THREE.Group();
  const hMat = sil ? new THREE.MeshBasicMaterial({ color: 0 }) : mat;
  const hm = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.042, 0.095), hMat);
  hm.position.z = 0.03; headGrp.add(hm);
  // çatal dil (yılan hâlinde)
  const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.005, 0.07), hMat);
  tongue.position.z = 0.1; headGrp.add(tongue);
  root.add(headGrp);

  // --- AMBER GÖZ (asanın ortasında açılan tek göz) ---
  let eyeMesh = null;
  if (!sil) {
    const eyeMat = new THREE.ShaderMaterial({
      uniforms: { uEye: { value: 0 }, uAmber: { value: new THREE.Color(0xF0B030) }, uT: { value: 0 } },
      vertexShader: `varying vec2 vU; void main(){ vU=uv;
        vec4 mv = modelViewMatrix * vec4(0.0,0.0,0.0,1.0);
        mv.xyz += vec3(position.x, position.y, 0.0);
        mv.z += 0.06;
        gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uEye; uniform vec3 uAmber; uniform float uT; varying vec2 vU;
        void main(){
          vec2 q = (vU - 0.5) * vec2(2.2, 2.0);
          // badem göz
          float alm = 1.0 - smoothstep(0.55, 1.0, length(q * vec2(0.62, 1.55)));
          // göz kapağı yukarı kalkar
          float open = smoothstep(0.0, 1.0, uEye);
          float lidMask = step(abs(q.y), open * 0.62);
          float a = alm * lidMask;
          if (a < 0.02) discard;
          // dikey yarık bebek
          float pup = 1.0 - smoothstep(0.05, 0.16, abs(q.x) * (1.0 + 0.5 * abs(q.y)));
          vec3 col = mix(uAmber * (1.25 + 0.25 * sin(uT * 3.0)), vec3(0.02), pup);
          // kenar koyu halka
          col = mix(col, vec3(0.06, 0.03, 0.0), smoothstep(0.72, 1.0, length(q * vec2(0.62, 1.55))));
          gl_FragColor = vec4(col, a);
        }`,
      transparent: true, depthWrite: false,
    });
    eyeMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.17), eyeMat);
    eyeMesh.renderOrder = 20;
    eyeMesh.visible = false;
    root.add(eyeMesh);
  }

  const curve = new THREE.CatmullRomCurve3(new Array(7).fill(0).map(() => new THREE.Vector3()), false, 'catmullrom', 0.5);
  const samples = new Array(SEG + 1).fill(0).map(() => new THREE.Vector3());
  const tang = new Array(SEG + 1).fill(0).map(() => new THREE.Vector3(0, 1, 0));
  const nors = new Array(SEG + 1).fill(0).map(() => new THREE.Vector3(1, 0, 0));
  const bins = new Array(SEG + 1).fill(0).map(() => new THREE.Vector3(0, 0, 1));

  const api = {
    root, tube, mat, headGrp, curve, tongue,
    morph: 0,          // 0 yılan, 1 asa
    eye: 0, bulge: 0,
  };

  // Kıvrımlı (yılan) ve düz (asa) kontrol noktaları arasında geçiş.
  // base: yılanın/asanın alt ucu (dünya)
  api.update = function (t, o = {}) {
    const m = sat(o.morph ?? api.morph);
    const base = o.base ?? new THREE.Vector3(0, 0, 0);
    const len = o.length ?? 1.55;
    const coilR = o.coilR ?? 0.12;
    const slither = o.slither ?? 1;
    const pts = curve.points;
    for (let i = 0; i < 7; i++) {
      const f = i / 6;
      // --- yılan: ayak bileğine dolanan kıvrım ---
      const ang = f * Math.PI * 3.1 + t * 1.6 * slither;
      const sx = Math.cos(ang) * coilR * (1.05 - f * 0.45);
      const sz = Math.sin(ang) * coilR * (1.05 - f * 0.45);
      const sy = f * 0.55;
      // --- asa: düz çizgi (hafif el kıvrımı) ---
      const tx = Math.sin(f * 0.42) * 0.02;
      const ty = f * len;
      const tz = 0;
      // üst uç: asa başında hafif kıvrım
      const tipCurl = f > 0.82 ? (f - 0.82) * 1.4 : 0;
      pts[i].set(
        base.x + lerp(sx, tx + tipCurl * 0.14, m),
        base.y + lerp(sy, ty, m),
        base.z + lerp(sz, tz + tipCurl * 0.02, m)
      );
      // yılan hâlinde kıpırtı
      if (m < 0.999) {
        const w = (1 - m) * 0.022 * slither;
        pts[i].x += Math.sin(t * 5.1 + i * 1.2) * w;
        pts[i].z += Math.cos(t * 4.3 + i * 1.5) * w;
      }
    }
    for (let i = 0; i <= SEG; i++) {
      curve.getPoint(i / SEG, samples[i]);
      curve.getTangent(i / SEG, tang[i]).normalize();
    }
    let up = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i <= SEG; i++) {
      const T = tang[i];
      const n = nors[i].copy(up).sub(T.clone().multiplyScalar(up.dot(T)));
      if (n.lengthSq() < 1e-6) n.set(1, 0, 0).sub(T.clone().multiplyScalar(T.x));
      n.normalize();
      bins[i].crossVectors(T, n).normalize();
      up = n;
    }
    const pa = geo.attributes.position.array, na = geo.attributes.normal.array;
    for (let i = 0; i <= SEG; i++) {
      const f = i / SEG;
      // yılan: başı kalın, kuyruğu ince / asa: düzgün çap
      const snakeR = 0.016 + 0.014 * Math.sin(Math.pow(f, 0.8) * Math.PI) + 0.006 * f;
      const staffR = 0.019 + 0.004 * Math.sin(f * 3.0);
      const rad = lerp(snakeR, staffR, m) * (o.radScale ?? 1);
      for (let j = 0; j <= RAD; j++) {
        const a = (j / RAD) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        const oIdx = (i * (RAD + 1) + j) * 3;
        const nx = nors[i].x * ca + bins[i].x * sa;
        const ny = nors[i].y * ca + bins[i].y * sa;
        const nz = nors[i].z * ca + bins[i].z * sa;
        pa[oIdx] = samples[i].x + nx * rad;
        pa[oIdx + 1] = samples[i].y + ny * rad;
        pa[oIdx + 2] = samples[i].z + nz * rad;
        na[oIdx] = nx; na[oIdx + 1] = ny; na[oIdx + 2] = nz;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;

    headGrp.position.copy(samples[SEG]);
    headGrp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tang[SEG]);
    headGrp.scale.setScalar(lerp(1, 0.78, m));
    tongue.visible = m < 0.5;
    tongue.scale.z = 1 + 0.5 * Math.sin(t * 9.0);

    if (eyeMesh) {
      const ev = o.eye ?? api.eye;
      eyeMesh.visible = ev > 0.01;
      eyeMesh.position.copy(samples[Math.round(SEG * 0.56)]);
      eyeMesh.material.uniforms.uEye.value = ev;
      eyeMesh.material.uniforms.uT.value = t;
    }
    if (!sil) {
      mat.uniforms.uMorph.value = m;
      mat.uniforms.uEye.value = o.eye ?? api.eye;
      mat.uniforms.uBulge.value = o.bulge ?? api.bulge;
      if (o.lightPos) mat.uniforms.uLightPos.value.copy(o.lightPos);
      if (o.lightI !== undefined) mat.uniforms.uLightI.value = o.lightI;
      if (o.warm) mat.uniforms.uWarm.value.copy(o.warm);
    }
  };

  api.update(0);
  return api;
}
