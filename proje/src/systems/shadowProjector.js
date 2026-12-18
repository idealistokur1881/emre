// §7 PERDE GÖLGESİ SİSTEMİ — kandilden projeksiyon, ebru kenarlı, tam kontrollü.
import * as THREE from 'three';

export const RT_SIZE = 2048;

// Gölge dökücü malzeme: R=0 (engel), G=kandile uzaklık/far
function casterMaterial(camPosU, farU) {
  return new THREE.ShaderMaterial({
    uniforms: { uCamPos: camPosU, uFar: farU },
    vertexShader: /* glsl */`
      uniform vec3 uCamPos; uniform float uFar;
      varying float vD;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vD = clamp(length(wp.xyz - uCamPos) / uFar, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      varying float vD;
      void main() { gl_FragColor = vec4(0.0, vD, 0.0, 1.0); }`,
    side: THREE.DoubleSide,
  });
}

// InstancedMesh için aynı malzemenin örnekli sürümü
function casterMaterialInstanced(camPosU, farU) {
  const m = casterMaterial(camPosU, farU);
  m.vertexShader = /* glsl */`
      uniform vec3 uCamPos; uniform float uFar;
      varying float vD;
      void main() {
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vD = clamp(length(wp.xyz - uCamPos) / uFar, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`;
  return m;
}

export class ShadowProjector {
  constructor(renderer, wallZ = -1.6) {
    this.renderer = renderer;
    this.wallZ = wallZ;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xffffff);

    this.far = 12.0;
    this.uCamPos = { value: new THREE.Vector3(0.4, 1.05, 1.1) };
    this.uFar = { value: this.far };
    this.material = casterMaterial(this.uCamPos, this.uFar);
    this.materialInstanced = casterMaterialInstanced(this.uCamPos, this.uFar);

    this.cam = new THREE.PerspectiveCamera(115, 1, 0.05, this.far);
    this.target = new THREE.Vector3(0, 1.25, wallZ);

    this.rt = new THREE.WebGLRenderTarget(RT_SIZE, RT_SIZE, {
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat, type: THREE.UnsignedByteType,
      depthBuffer: true, stencilBuffer: false,
    });
    this.rt.texture.wrapS = this.rt.texture.wrapT = THREE.ClampToEdgeWrapping;

    this.shadowMat = new THREE.Matrix4();
  }

  // Gölge sahnesine nesne ekle (malzemesi otomatik düz siyah/derinlik olur)
  add(obj) {
    obj.traverse((o) => {
      if (o.isInstancedMesh) o.material = this.materialInstanced;
      else if (o.isMesh) o.material = this.material;
    });
    this.scene.add(obj);
    return obj;
  }

  // Alev konumunu izle ve maskeyi çiz
  update(flamePos, lookTarget) {
    this.uCamPos.value.copy(flamePos);
    this.cam.position.copy(flamePos);
    if (lookTarget) this.target.copy(lookTarget);
    this.cam.lookAt(this.target);
    this.cam.updateMatrixWorld(true);
    this.cam.updateProjectionMatrix();
    this.shadowMat.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse);

    const r = this.renderer;
    const prevTarget = r.getRenderTarget();
    const prevClear = r.getClearColor(new THREE.Color());
    const prevAlpha = r.getClearAlpha();
    r.setRenderTarget(this.rt);
    r.setClearColor(0xffffff, 1);
    r.clear(true, true, false);
    r.render(this.scene, this.cam);
    r.setRenderTarget(prevTarget);
    r.setClearColor(prevClear, prevAlpha);
  }
}

// Perde duvarı / zemin malzemesi
export function makeReceiverMaterial(glsl, projector, opts = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMask: { value: projector.rt.texture },
      uShadowMat: { value: projector.shadowMat },
      uLightPos: projector.uCamPos,
      uFar: projector.uFar,
      uTexel: { value: 1 / RT_SIZE },
      uTime: { value: 0 },
      uWarm: { value: new THREE.Color(0xFF9A3C) },
      uCool: { value: new THREE.Color(0x6F8FB8) },
      uInk: { value: new THREE.Color(0x0B0908) },
      uBase: { value: new THREE.Color(opts.base ?? 0xE9DCC0) },
      uLightI: { value: 1.0 },
      uMoonI: { value: 0.25 },
      uMoonDir: { value: new THREE.Vector3(1, 0.35, 0.2).normalize() },
      uIsFloor: { value: opts.isFloor ? 1 : 0 },
      uShadowAmt: { value: 1 },
      uEbruAmt: { value: 1 },
      uFlowSpeed: { value: 0.05 },
    },
    vertexShader: /* glsl */`
      varying vec3 vWorld; varying vec3 vNrm; varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vNrm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: glsl.ebru + '\n' + glsl.wall,
  });
}
