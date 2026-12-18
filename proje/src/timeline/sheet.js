// KAPI 1 — Karakter sayfası kurulumları (durağan görseller).
import * as THREE from 'three';
import { sharedGradient } from '../core/materials.js';

export function makeStills(F) {
  const { scene, camera, room, lamp, hero, twin, dragon, serpent, staff, projector, post, swarm } = F;

  // --- stüdyo: oda gizlenir, krem fon + 3 nokta toon ışık ---
  const studio = new THREE.Group();
  const bd = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshBasicMaterial({ color: 0xE9DCC0 })
  );
  bd.position.set(0, 2.0, -3.2);
  const bdFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ color: 0xD8C7A6 }));
  bdFloor.rotation.x = -Math.PI / 2; bdFloor.position.y = -0.001;
  const key = new THREE.DirectionalLight(0xFFE2BC, 2.6); key.position.set(2.2, 3.4, 3.0);
  const fill = new THREE.DirectionalLight(0x9FB7D4, 0.9); fill.position.set(-3.0, 1.6, 1.6);
  const rim = new THREE.DirectionalLight(0xFFD2A0, 1.5); rim.position.set(-1.2, 2.6, -3.0);
  const amb = new THREE.AmbientLight(0xFFFFFF, 0.55);
  studio.add(bd, bdFloor, key, fill, rim, amb);
  studio.visible = false;
  scene.add(studio);

  // siyah fon (silüet sayfaları için)
  const silBg = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ color: 0xE9DCC0 }));
  silBg.position.set(0, 2.0, -3.2); silBg.visible = false; scene.add(silBg);

  // Silüet kopyası gerçek sahnede gösterilebilsin diye ikinci bir siyah ikiz
  let silTwin = null, silDragon = null;

  function resetSheet() {
    F.testBall.visible = false; F.testBallSil.visible = false;
    hero.root.visible = true;
    twin.root.visible = true;
    F.dragon.root.visible = false;
    F.swarm.root.visible = false;
    F.serpent.root.visible = false;
    staff.root.visible = false;
    silBg.visible = false;
    if (silTwin) silTwin.root.visible = false;
    if (silDragon) silDragon.root.visible = false;
  }

  function studioMode(on) {
    studio.visible = on;
    room.group.visible = !on;
    lamp.group.visible = !on;
    post.uniforms.uGradeAmt.value = on ? 0.05 : post.uniforms.uGradeAmt.value;
    post.uniforms.uVignette.value = on ? 0.14 : 0.25;
    post.uniforms.uPaperAmt.value = on ? 0.10 : 0.08;
  }

  function heroStudio(spec, yaw) {
    resetSheet();
    studioMode(true);
    hero.root.position.set(0, 0, 0);
    hero.root.rotation.set(0, yaw, 0);
    hero.rest();
    // kontraposto: tek ayağa ağırlık, omuzlar düşük, baş hafif yana
    const J = hero.J;
    J.pelvis.rotation.z = 0.045; J.pelvis.rotation.y = 0.06;
    J.bel.rotation.z = -0.03; J.gogus.rotation.z = -0.02; J.gogus.rotation.y = -0.05;
    J.boyun.rotation.z = 0.02; J.kafa.rotation.y = 0.1; J.kafa.rotation.x = -0.04;
    J.uylukR.rotation.set(-0.08, 0, 0.03); J.baldirR.rotation.x = 0.1;
    J.uylukL.rotation.set(0.14, 0, -0.06); J.baldirL.rotation.x = 0.02; J.ayakL.rotation.x = -0.12;
    J.ustKolR.rotation.set(0.1, 0, 0.2); J.onKolR.rotation.set(-0.5, 0, 0.1);
    J.ustKolL.rotation.set(0.05, 0, -0.16); J.onKolL.rotation.set(-0.28, 0, -0.05);
    hero.setBlink(0.12); hero.setJaw(0.05);
    J.browR.rotation.z = 0.06; J.browL.rotation.z = -0.03;
    hero.updateSecondary(1 / 30);
    twin.root.visible = false;
    hero.root.visible = true;
  }

  const stills = {
    hero_profile: (s) => heroStudio(s, Math.PI / 2),
    hero_34:      (s) => heroStudio(s, Math.PI * 0.26),
    hero_back:    (s) => heroStudio(s, Math.PI),
    hero_front:   (s) => heroStudio(s, 0),

    // --- gölge silüeti: gerçek sahnede siyah ikiz, krem fon önünde ---
    shadow_sil: (s) => {
      resetSheet();
      studioMode(true);
      studio.visible = false; silBg.visible = true;
      hero.root.visible = false;
      if (!silTwin) {
        silTwin = F.buildSilhouetteForSheet();
        scene.add(silTwin.root);
      }
      silTwin.root.visible = true;
      silTwin.root.position.set(0, 0, 0);
      silTwin.root.rotation.set(0, Math.PI * 0.5, 0);
      silTwin.rest();
      const J = silTwin.J;
      // kılıcı KALDIRILMIŞ tutan gölge + gülümseyen ağız kesiği
      J.omuzR.rotation.z = -0.42;
      J.ustKolR.rotation.set(-0.55, 0.15, -1.45);
      J.onKolR.rotation.set(-0.85, 0, -0.1);
      J.ustKolL.rotation.set(0.22, 0, -0.26); J.onKolL.rotation.set(-0.7, 0, 0.05);
      J.gogus.rotation.y = -0.12;
      J.boyun.rotation.y = -0.3; J.kafa.rotation.y = -0.45; J.kafa.rotation.z = 0.07;
      J.uylukR.rotation.set(-0.1, 0, 0.03); J.uylukL.rotation.set(0.16, 0, -0.05);
      silTwin.root.updateWorldMatrix(true, true);
      silTwin.aimSword(new THREE.Vector3(0.1, 1.0, 0.25));
      if (J.mouthSlit) { J.mouthSlit.visible = true; J.mouthSlit.scale.set(1.15, 1.4, 1); }
      silTwin.updateSecondary(1 / 30);
    },

    // --- ejderha silüeti ---
    dragon_sheet: (s) => {
      resetSheet();
      studioMode(true);
      studio.visible = false; silBg.visible = true;
      hero.root.visible = false;
      if (!silDragon) { silDragon = F.buildDragonForSheet(); scene.add(silDragon.root); }
      silDragon.root.visible = true;
      silDragon.size = s.size ?? 1.25;
      silDragon.resetScales();
      silDragon.addScales(150, -1);
      silDragon.root.position.set(0, 0, 0);
      silDragon.setSpine(s.t ?? 2.0, { spread: 1.0, base: new THREE.Vector3(-0.1, 0.05, 0), wave: 1, roar: 0.4 });
    },

    // --- yılan → asa, 3 aşama ---
    serpent_stage: (s) => {
      resetSheet();
      studioMode(true);
      studio.visible = false; silBg.visible = true;
      hero.root.visible = false;
      staff.root.visible = true;
      staff.root.position.set(0, 0, 0);
      staff.update(s.t ?? 1.0, {
        morph: s.morph ?? 0, base: new THREE.Vector3(0, 0.02, 0),
        length: 1.5, coilR: 0.18, radScale: 1.9, slither: 1,
        eye: s.eye ?? 0, bulge: s.bulge ?? 0,
        lightPos: new THREE.Vector3(1.4, 2.2, 1.8), lightI: 3.2,
        warm: new THREE.Color(0xFFD9A8),
      });
    },

    // --- §7.7 KONTROL: kandilin yanında gezdirilen test küresi ---
    shadow_test: (s) => {
      resetSheet();
      studioMode(false);
      hero.root.visible = false; twin.root.visible = false;
      const p = s.ball || [0.4, 1.1, 0.4];
      F.testBall.visible = true; F.testBallSil.visible = true;
      F.testBall.position.set(p[0], p[1], p[2]);
      F.testBallSil.position.set(p[0], p[1], p[2]);
    },

    // --- oda geniş planı ---
    room_wide: (s) => {
      resetSheet();
      studioMode(false);
      hero.root.visible = true;
      staff.root.visible = false;
      if (silTwin) silTwin.root.visible = false;
      if (silDragon) silDragon.root.visible = false;
      silBg.visible = false;
      hero.root.position.set(0.07, 0, -0.70);
      hero.root.rotation.set(0, Math.PI - 0.22, 0);
      hero.rest();
      hero.updateSecondary(1 / 30);
      twin.root.position.copy(hero.root.position);
      twin.root.rotation.copy(hero.root.rotation);
      twin.rest(); twin.updateSecondary(1 / 30);
    },
  };

  return { stills, studioMode };
}
