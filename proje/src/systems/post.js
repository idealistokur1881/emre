// §11 SON İŞLEM — bloom (yalnız sıcak kaynaklar), kâğıt dokusu, gren, vinyet, bölüm tonu.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { sharedPaperGrain } from '../core/materials.js';

const FinalShader = {
  uniforms: {
    tDiffuse: { value: null },
    tPaper: { value: null },
    uFrame: { value: 0 },
    uGrain: { value: 0.04 },
    uVignette: { value: 0.25 },
    uPaperAmt: { value: 0.08 },
    uGrade: { value: new THREE.Color(0xFF9A3C) },
    uGradeAmt: { value: 0.26 },
    uFade: { value: 1.0 },          // genel karartma (açılış/kapanış)
    uAspect: { value: 1080 / 1920 },
    uWater: { value: 0.0 },         // su altı kırılma + kostik
    uTime: { value: 0.0 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform sampler2D tPaper;
    uniform float uFrame, uGrain, uVignette, uPaperAmt, uGradeAmt, uFade, uAspect, uWater, uTime;
    uniform vec3 uGrade;
    varying vec2 vUv;
    float h21(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p + 19.19); return fract(p.x * p.y); }
    float n2(vec2 p){ vec2 i=floor(p),f=fract(p); vec2 u=f*f*(3.0-2.0*f);
      return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x),u.y); }
    void main() {
      vec2 uv = vUv;
      // --- su altı: kırılma bozulması ---
      if (uWater > 0.001) {
        float w1 = n2(uv * 7.0 + vec2(0.0, uTime * 0.6));
        float w2 = n2(uv * 11.0 - vec2(uTime * 0.45, 0.0));
        uv += (vec2(w1, w2) - 0.5) * 0.014 * uWater;
      }
      vec4 c = texture2D(tDiffuse, uv);
      // --- su altı: kostik katmanı ---
      if (uWater > 0.001) {
        float ca = n2(uv * 9.0 + vec2(uTime * 0.7, -uTime * 0.5));
        float cb = n2(uv * 14.0 - vec2(uTime * 0.4, uTime * 0.65));
        float caustic = pow(max(0.0, 1.0 - abs(ca - cb) * 5.5), 3.0);
        c.rgb += vec3(0.55, 0.85, 0.80) * caustic * 0.30 * uWater;
      }
      // --- bölüm renk tonu ---
      float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      vec3 tinted = c.rgb * (uGrade * 1.45);
      tinted = mix(tinted, vec3(lum) * uGrade * 1.1, 0.25);
      c.rgb = mix(c.rgb, tinted, uGradeAmt);
      // --- kâğıt dokusu çoğaltma ---
      vec3 paper = texture2D(tPaper, vUv * vec2(2.4, 4.2)).rgb;
      c.rgb = mix(c.rgb, c.rgb * (paper * 1.12), uPaperAmt);
      // --- film greni (tohumlu, kare başına değişen) ---
      float g = h21(vUv * vec2(1920.0, 1080.0) + vec2(uFrame * 1.7, uFrame * 0.37)) - 0.5;
      c.rgb += g * uGrain;
      // --- vinyet ---
      vec2 d = (vUv - 0.5) * vec2(1.0, 1.0 / max(uAspect, 0.001));
      float v = 1.0 - uVignette * pow(clamp(length(d) * 1.08, 0.0, 1.0), 2.1);
      c.rgb *= v;
      c.rgb *= uFade;
      gl_FragColor = vec4(c.rgb, 1.0);
    }`,
};

export function buildComposer(renderer, scene, camera, W, H) {
  const composer = new EffectComposer(renderer);
  composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.85, 0.62, 0.85);
  composer.addPass(bloom);
  const final = new ShaderPass(FinalShader);
  final.material.uniforms.tPaper.value = sharedPaperGrain();
  final.material.uniforms.uAspect.value = W / H;
  final.renderToScreen = true;
  composer.addPass(final);
  return { composer, bloom, final, uniforms: final.material.uniforms };
}
