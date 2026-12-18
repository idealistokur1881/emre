// BÜYÜK CİHAD — sahne kurulumu ve renderAt(kare)
import * as THREE from 'three';
import { buildRoom, WALL_Z } from './systems/room.js';
import { Lamp } from './systems/flame.js';
import { ShadowProjector } from './systems/shadowProjector.js';
import { buildHero } from './rig/hero.js';
import { buildDragon } from './rig/dragon.js';
import { buildSerpentStaff } from './rig/serpentStaff.js';
import { buildShadowSwarm } from './rig/shadowSwarm.js';
import { buildComposer } from './systems/post.js';
import { updateOutlineScale, sharedGradient, sharedPaperNormal } from './core/materials.js';
import { paletteAt } from './core/palette.js';
import { Sparks, Bubbles, Splash } from './systems/particles.js';
import { makeDirector } from './timeline/director.js';
import { makeStills } from './timeline/sheet.js';

export const W = 1080, H = 1920, FPS = 30, TOTAL = 1800;

export const F = {};
window.F = F;

async function loadGlsl() {
  const [ebru, wall] = await Promise.all([
    fetch('./src/systems/ebru.glsl').then(r => r.text()),
    fetch('./src/systems/wall.glsl').then(r => r.text()),
  ]);
  return { ebru, wall };
}

export async function boot(opts = {}) {
  const w = opts.width ?? W, h = opts.height ?? H;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  document.getElementById('stage').appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, preserveDrawingBuffer: true, alpha: false,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 1);

  const glsl = await loadGlsl();
  const [beats, env] = await Promise.all([
    fetch('./src/timeline/beats.json').then(r => r.json()),
    fetch('./src/timeline/vo_envelope.json').then(r => r.json()),
  ]);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05040300 & 0xffffff);
  const camera = new THREE.PerspectiveCamera(50, w / h, 0.05, 40);

  // --- gölge projektörü (§7) ---
  const projector = new ShadowProjector(renderer, WALL_Z);

  // --- oda ---
  const room = buildRoom(glsl, projector);
  scene.add(room.group);

  // --- kandil ---
  const lamp = new Lamp();
  lamp.group.position.set(0.4, 1.05, 1.1);
  scene.add(lamp.group);

  // --- genç (gerçek sahne) ---
  const hero = buildHero();
  hero.root.position.set(0.07, 0, -0.70);
  hero.root.rotation.y = Math.PI - 0.22;
  scene.add(hero.root);

  // --- gölge ikizi (yalnızca shadowScene) ---
  const twin = buildHero({ silhouette: true });
  projector.add(twin.root);
  twin.root.position.copy(hero.root.position);
  twin.root.rotation.copy(hero.root.rotation);

  // --- ejderha, gölge sürüsü, yılan (shadowScene) ---
  const dragon = buildDragon();
  projector.add(dragon.root);
  dragon.root.visible = false;

  const swarm = buildShadowSwarm(12);
  projector.add(swarm.root);
  swarm.root.visible = false;

  const serpent = buildSerpentStaff({ silhouette: true });
  projector.add(serpent.root);
  serpent.root.visible = false;

  // gerçek sahnedeki asa (0:45,5 sonrası 3B nesne)
  const staff = buildSerpentStaff({ silhouette: false });
  scene.add(staff.root);
  staff.root.visible = false;

  // --- parçacıklar ---
  const sparks = new Sparks(90); scene.add(sparks.points);
  const bubbles = new Bubbles(70); scene.add(bubbles.points);
  const splash = new Splash(60); scene.add(splash.points);

  // --- kontrol küresi (§7.7) ---
  const testBall = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 9),
    new THREE.MeshToonMaterial({ color: 0xCC4422, gradientMap: sharedGradient() }));
  testBall.visible = false; scene.add(testBall);
  const testBallSil = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 9), new THREE.MeshBasicMaterial({ color: 0 }));
  testBallSil.visible = false; projector.add(testBallSil);

  // --- son işlem ---
  const post = buildComposer(renderer, scene, camera, w, h);

  // Kesici (cutter) malzemeleri: maskede ışık aralığı açar
  projector.scene.traverse((o) => {
    if (o.isMesh && o.userData.isCutter) {
      o.material = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, depthWrite: false });
      o.renderOrder = 60;
    }
  });

  Object.assign(F, {
    THREE, renderer, scene, camera, projector, room, lamp, hero, twin, dragon,
    swarm, serpent, staff, post, sparks, bubbles, splash, testBall, testBallSil, glsl, w, h,
    beats, env,
  });

  // ---- her kare çağrılan çekirdek ----
  F.applyFrameCommon = function (t, pal) {
    const flick = lamp.update(t);
    // perde + zemin uniformları
    for (const m of [room.wallMat, room.floorMat, room.vaultMat]) {
      const u = m.uniforms;
      u.uTime.value = t;
      u.uWarm.value.copy(pal.warm).lerp(new THREE.Color(0xFFE6CC), 0.70);
      u.uCool.value.copy(pal.cool);
      u.uInk.value.set(0x0B0908);
      u.uLightI.value = (lamp.flick ?? 1) * 2.6;
      u.uMoonI.value = room.moonLight.intensity * 1.6;
    }
    room.dustMat.uniforms.uTime.value = t;
    room.dustMat.uniforms.uLightPos.value.copy(lamp.flameWorldPos());
    // bölüm tonu
    post.uniforms.uGrade.value.copy(pal.grade);
    post.uniforms.uGradeAmt.value = pal.gradeAmt;
    post.uniforms.uTime.value = t;
    return flick;
  };

  F.renderOnce = function (frame = 0) {
    const t = frame / FPS;
    updateOutlineScale(camera.fov, h, 1.5);
    post.uniforms.uFrame.value = frame;
    projector.update(lamp.flameWorldPos(), projector.target);
    post.composer.render();
  };

  // Karakter sayfası için ayrı siyah kopyalar (gerçek sahnede gösterilebilsin)
  F.buildSilhouetteForSheet = () => buildHero({ silhouette: true });
  F.buildDragonForSheet = () => buildDragon();

  const sheet = makeStills(F);
  F.stills = sheet.stills;
  F.studioMode = sheet.studioMode;

  // --- durağan kadraj yardımcısı (Kapı 1 ve kadraj denemeleri) ---
  window.still = function (spec) {
    const d = F.director;
    d.update(spec.frame ?? 0);
    if (spec.setup && F.stills && F.stills[spec.setup]) F.stills[spec.setup](spec);
    if (spec.fov) { camera.fov = spec.fov; }
    if (spec.cam) camera.position.set(spec.cam[0], spec.cam[1], spec.cam[2]);
    if (spec.look) camera.lookAt(spec.look[0], spec.look[1], spec.look[2]);
    camera.updateProjectionMatrix();
    F.renderOnce(spec.frame ?? 0);
  };

  // ---- §13 HAREKET ÖLÇÜMÜ: karakter başına maske geçişi ----
  // Ölçüm kamerası karakterin köküne sabit bağlıdır; sahne kamerasının
  // hareketi ölçüme karışmaz.
  const MW = 135, MH = 240;
  const maskRT = new THREE.WebGLRenderTarget(MW, MH, { depthBuffer: true });
  const maskCam = new THREE.PerspectiveCamera(42, MW / MH, 0.05, 20);
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const maskBuf = new Uint8Array(MW * MH * 4);
  const maskScene = new THREE.Scene();
  maskScene.background = new THREE.Color(0x000000);

  F.maskOf = function (frame, who) {
    F.director.update(frame);
    const rig = who === 'golge' ? twin : hero;
    const root = rig.root;
    const holder = root.parent;
    maskScene.add(root);                       // geçici olarak maske sahnesine al
    maskScene.overrideMaterial = whiteMat;
    const p = root.position;
    maskCam.position.set(p.x + 1.55, p.y + 1.35, p.z + 1.25);
    maskCam.lookAt(p.x, p.y + 0.90, p.z);
    maskCam.updateProjectionMatrix(); maskCam.updateMatrixWorld(true);
    const prevRT = renderer.getRenderTarget();
    renderer.setRenderTarget(maskRT);
    renderer.clear(true, true, true);
    renderer.render(maskScene, maskCam);
    renderer.readRenderTargetPixels(maskRT, 0, 0, MW, MH, maskBuf);
    renderer.setRenderTarget(prevRT);
    maskScene.overrideMaterial = null;
    maskScene.remove(root);
    if (holder) holder.add(root);              // yerine geri koy
    const out = new Array(MW * MH);
    for (let i = 0; i < MW * MH; i++) out[i] = maskBuf[i * 4] > 110 ? 1 : 0;
    return out;
  };
  F.maskSize = [MW, MH];

  F.director = makeDirector(F);
  window.renderAt = function (frame) {
    F.director.update(frame);
    F.renderOnce(frame);
  };

  F.ready = true;
  return F;
}
