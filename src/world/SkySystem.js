/* ======================================================================
   src/world/SkySystem.js
   ----------------------------------------------------------------------
   Nubes a la deriva. Ported de la sección "cielo y nubes" de
   js/terrain.js (v0.2). Separado porque no tiene nada que ver con
   generación de terreno propiamente dicha.
   ====================================================================== */
import * as THREE from 'three';
import { scene } from '../core/SceneSetup.js';
import { MAP_HALF } from '../core/constants.js';
import { randRange } from '../core/mathUtils.js';

const cloudTex = (function () {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();

const clouds = [];
const cloudGroup = new THREE.Group();
for (let i = 0; i < 12; i++) {
  const mat = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.55, depthWrite: false });
  const s = new THREE.Sprite(mat);
  const scaleV = randRange(30, 60);
  s.scale.set(scaleV, scaleV * 0.5, 1);
  s.position.set(randRange(-MAP_HALF, MAP_HALF), randRange(48, 72), randRange(-MAP_HALF, MAP_HALF));
  cloudGroup.add(s);
  clouds.push({ sprite: s, speed: randRange(0.4, 1.1) });
}
scene.add(cloudGroup);

export function updateSky(dt) {
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    c.sprite.position.x += c.speed * dt;
    if (c.sprite.position.x > MAP_HALF + 40) c.sprite.position.x = -MAP_HALF - 40;
  }
}
