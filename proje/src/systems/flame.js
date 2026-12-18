// §5 Kandil: pirinç yağ kandili + 3 katmanlı billboard alev + titreyen PointLight.
import * as THREE from 'three';
import { part, toon } from '../core/materials.js';
import { vnoise, clamp } from '../core/rng.js';

const FLAME_VS = /* glsl */`
  uniform float uTime; uniform float uGrow; uniform float uLean;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    // taban sabit, uç salınır; alev boyu uGrow ile uzar
    float h = max(uv.y, 0.0);
    p.y *= uGrow;
    p.x += sin(uTime * 7.3 + h * 5.0) * 0.012 * h * h;
    p.x += uLean * h * h * 0.9;     // rüzgârda yatma
    p.z += cos(uTime * 5.1 + h * 4.0) * 0.008 * h * h;
    // billboard: kamera uzayında dik tut
    vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mv.xyz += vec3(p.x, p.y, 0.0);
    gl_Position = projectionMatrix * mv;
  }`;

const FLAME_FS = /* glsl */`
  uniform float uTime; uniform vec3 uColA; uniform vec3 uColB; uniform float uOpacity;
  uniform float uSeed; uniform float uSoft;
  varying vec2 vUv;
  float h21(vec2 p){ p=fract(p*vec2(127.1,311.7)); p+=dot(p,p+34.5); return fract(p.x*p.y); }
  float n2(vec2 p){ vec2 i=floor(p),f=fract(p); vec2 u=f*f*(3.0-2.0*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x),u.y); }
  float fbm(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<4;i++){ s+=a*n2(p); p*=2.1; a*=0.5;} return s; }
  void main() {
    vec2 uv = vUv;
    float y = uv.y;
    // alev silueti: tabanda geniş, uçta sivri
    float width = (1.0 - pow(y, 1.35)) * 0.52;
    float wob = (fbm(vec2(uv.x * 3.0 + uSeed, y * 4.0 - uTime * 2.6)) - 0.5) * 0.22 * y;
    float d = abs(uv.x - 0.5 + wob) / max(width, 0.001);
    float core = 1.0 - smoothstep(0.45, 1.0 + uSoft, d);
    core *= smoothstep(0.0, 0.08, y) * (1.0 - smoothstep(0.78, 1.0, y));
    // çıtırtı: iç parlaklık dalgalanması
    float flick = 0.82 + 0.18 * fbm(vec2(uSeed * 7.0, uTime * 9.0 + y * 2.0));
    vec3 col = mix(uColB, uColA, pow(core, 1.8));
    float a = core * uOpacity * flick;
    if (a < 0.004) discard;
    gl_FragColor = vec4(col * (0.42 + 0.46 * core), a * 0.82);
  }`;

export class Lamp {
  constructor() {
    this.group = new THREE.Group();          // kandilin tamamı (taşınabilir)
    this.flameGroup = new THREE.Group();     // alev, kandil gövdesinin üstünde

    // --- pirinç gövde (düşük poligon) ---
    const brass = 0xC9922E;
    const bowl = part(new THREE.CylinderGeometry(0.075, 0.045, 0.045, 10, 1), brass, { repeat: 2 });
    bowl.position.y = 0.022;
    const spout = part(new THREE.ConeGeometry(0.028, 0.075, 7), brass, { repeat: 2 });
    spout.rotation.z = -Math.PI / 2.2; spout.position.set(-0.085, 0.03, 0);
    const foot = part(new THREE.CylinderGeometry(0.03, 0.05, 0.022, 10), brass, { repeat: 2 });
    const handle = part(new THREE.TorusGeometry(0.034, 0.008, 5, 9, Math.PI * 1.4), brass, { repeat: 2 });
    handle.position.set(0.085, 0.035, 0); handle.rotation.y = Math.PI / 2; handle.rotation.z = -0.4;
    this.group.add(bowl, spout, foot, handle);

    // --- 3 katmanlı alev ---
    this.layers = [];
    const geo = new THREE.PlaneGeometry(0.16, 0.26, 1, 8);
    geo.translate(0, 0.13, 0);
    const defs = [
      { a: 0xFFF3C4, b: 0xFF8A1E, o: 0.95, s: 0.10, sc: 0.62, seed: 1.3 },
      { a: 0xFFD27A, b: 0xE8551B, o: 0.65, s: 0.26, sc: 1.00, seed: 5.7 },
      { a: 0xFF9A3C, b: 0x8A2A06, o: 0.34, s: 0.46, sc: 1.42, seed: 9.1 },
    ];
    for (const d of defs) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 }, uGrow: { value: 1 }, uLean: { value: 0 },
          uColA: { value: new THREE.Color(d.a) }, uColB: { value: new THREE.Color(d.b) },
          uOpacity: { value: d.o }, uSeed: { value: d.seed }, uSoft: { value: d.s },
        },
        vertexShader: FLAME_VS, fragmentShader: FLAME_FS,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(geo, mat);
      m.scale.setScalar(d.sc);
      m.renderOrder = 10;
      this.flameGroup.add(m);
      this.layers.push(m);
    }
    this.flameGroup.position.set(-0.085, 0.062, 0); // fitil ucu (spout)
    this.group.add(this.flameGroup);

    // --- ışık ---
    this.light = new THREE.PointLight(0xFF9A3C, 11.0, 0, 1.9);
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(2048, 2048);
    this.light.shadow.camera.near = 0.05;
    this.light.shadow.camera.far = 9;
    this.light.shadow.bias = -0.0022;
    this.light.shadow.radius = 2.5;
    this.flameGroup.add(this.light);
    this.light.position.set(0, 0.075, 0);

    this._wpos = new THREE.Vector3();
    this.grow = 1;
    this.lean = 0;
    this.intensityScale = 1;
  }

  // Alev ucunun dünya konumu — gölge kamerası buraya oturur.
  flameWorldPos(out = this._wpos) {
    this.flameGroup.updateWorldMatrix(true, false);
    out.set(0, 0.075 * this.grow, 0).applyMatrix4(this.flameGroup.matrixWorld);
    return out;
  }

  update(t) {
    // §5: yoğunluk titremesi = 1 + 0,08·gürültü(6Hz) + 0,04·gürültü(11Hz)
    const flick = 1 + 0.08 * (vnoise(t * 6, 11) * 2 - 1) + 0.04 * (vnoise(t * 11, 23) * 2 - 1);
    this.flick = flick * this.grow * this.intensityScale;   // shader'lar için normalize
    this.light.intensity = clamp(this.flick * 11.0, 0, 55);
    // alev ucu ±1,5 cm salınır
    const sx = 0.015 * (vnoise(t * 3.1, 5) * 2 - 1);
    const sz = 0.015 * (vnoise(t * 2.7, 9) * 2 - 1);
    this.flameGroup.position.x = -0.085 + sx;
    this.flameGroup.position.z = sz;
    for (const l of this.layers) {
      l.material.uniforms.uTime.value = t;
      l.material.uniforms.uGrow.value = this.grow;
      l.material.uniforms.uLean.value = this.lean;
    }
    return flick;
  }
}
