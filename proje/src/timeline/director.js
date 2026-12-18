// Yönetim: kare numarasından sahnenin tüm durumu. (Aşama 1: temel iskelet.)
import * as THREE from 'three';
import { paletteAt } from '../core/palette.js';
import { vnoise, sat, lerp, smoothstep } from '../core/rng.js';

export function makeDirector(F) {
  const { camera, hero, twin, lamp, room, projector } = F;

  function update(frame) {
    const t = frame / 30;
    const pal = paletteAt(t);

    // --- temel duruş + boşta katmanı ---
    hero.rest(); twin.rest();
    const breath = Math.sin(t * 0.25 * Math.PI * 2) * 0.006;
    hero.J.gogus.scale.set(1 + breath, 1 + breath * 0.6, 1 + breath);
    hero.J.kafa.rotation.y = Math.sin(t * 0.41) * 0.052;
    hero.J.kafa.rotation.x += Math.sin(t * 0.33) * 0.03;
    hero.setBlink(0); twin.setBlink(0);
    hero.updateSecondary(1 / 30); twin.updateSecondary(1 / 30);

    twin.root.position.copy(hero.root.position);
    twin.root.rotation.copy(hero.root.rotation);

    // kamera: geçici geniş plan
    camera.fov = 50;
    camera.position.set(0.62, 1.48, 0.72);
    camera.lookAt(-0.10, 1.22, -1.6);
    camera.updateProjectionMatrix();

    F.applyFrameCommon(t, pal);
  }

  return { update };
}
