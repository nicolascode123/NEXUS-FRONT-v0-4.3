/* ======================================================================
   src/managers/CameraManager.js
   ----------------------------------------------------------------------
   Cámara estilo RTS: WASD/flechas para mover, rueda para zoom, click
   medio para rotar, con interpolación suave. Ported de la segunda
   mitad de js/camera.js (v0.2) — la primera mitad (renderer/escena/
   luces) ahora vive en core/SceneSetup.js.
   ====================================================================== */
import * as THREE from 'three';
import { canvas, camera } from '../core/SceneSetup.js';
import { clamp, lerpAngle } from '../core/mathUtils.js';
import { MAP_HALF } from '../core/constants.js';
import { getTerrainHeight } from '../world/TerrainSystem.js';
import { ensureAudio } from './EffectsManager.js';

// Punto de enfoque inicial: cerca del campamento del jugador (ver
// PLAYER_SPAWN en data/mapSites.js, aprox. -92,-78).
const camState = {
  targetX: -74,
  targetZ: -56,
  yaw: 0.78,
  pitch: THREE.MathUtils.degToRad(54),
  distance: 46,
};
export const camSmoothed = { x: camState.targetX, z: camState.targetZ, yaw: camState.yaw, pitch: camState.pitch, distance: camState.distance };

const MIN_DIST = 14, MAX_DIST = 95;
const MIN_PITCH = THREE.MathUtils.degToRad(28), MAX_PITCH = THREE.MathUtils.degToRad(76);

const keys = {};
window.addEventListener('keydown', (e) => { keys[e.key.toLowerCase()] = true; });
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  camState.distance = clamp(camState.distance + e.deltaY * 0.045, MIN_DIST, MAX_DIST);
}, { passive: false });

let rotating = false, lastMX = 0, lastMY = 0;
canvas.addEventListener('mousedown', (e) => {
  ensureAudio(); // primer gesto del usuario: habilita el audio procedural
  if (e.button === 1) { rotating = true; lastMX = e.clientX; lastMY = e.clientY; e.preventDefault(); }
});
window.addEventListener('mousemove', (e) => {
  if (rotating) {
    const dx = e.clientX - lastMX, dy = e.clientY - lastMY;
    camState.yaw -= dx * 0.0055;
    camState.pitch = clamp(camState.pitch - dy * 0.0035, MIN_PITCH, MAX_PITCH);
    lastMX = e.clientX; lastMY = e.clientY;
  }
});
window.addEventListener('mouseup', (e) => { if (e.button === 1) rotating = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

export function updateCamera(dt) {
  const yaw = camState.yaw;
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const move = new THREE.Vector3();
  if (keys['w'] || keys['arrowup']) move.add(forward);
  if (keys['s'] || keys['arrowdown']) move.sub(forward);
  if (keys['a'] || keys['arrowleft']) move.sub(right);
  if (keys['d'] || keys['arrowright']) move.add(right);
  if (move.lengthSq() > 0) {
    move.normalize();
    const speed = 38 * (camState.distance / 46);
    camState.targetX += move.x * speed * dt;
    camState.targetZ += move.z * speed * dt;
  }
  camState.targetX = clamp(camState.targetX, -MAP_HALF + 5, MAP_HALF - 5);
  camState.targetZ = clamp(camState.targetZ, -MAP_HALF + 5, MAP_HALF - 5);

  camSmoothed.x += (camState.targetX - camSmoothed.x) * 0.16;
  camSmoothed.z += (camState.targetZ - camSmoothed.z) * 0.16;
  camSmoothed.yaw = lerpAngle(camSmoothed.yaw, camState.yaw, 0.18);
  camSmoothed.pitch += (camState.pitch - camSmoothed.pitch) * 0.18;
  camSmoothed.distance += (camState.distance - camSmoothed.distance) * 0.14;

  const groundY = getTerrainHeight(camSmoothed.x, camSmoothed.z);
  const cx = camSmoothed.x + camSmoothed.distance * Math.sin(camSmoothed.yaw) * Math.cos(camSmoothed.pitch);
  const cz = camSmoothed.z + camSmoothed.distance * Math.cos(camSmoothed.yaw) * Math.cos(camSmoothed.pitch);
  const cy = groundY + camSmoothed.distance * Math.sin(camSmoothed.pitch) + 2;
  camera.position.set(cx, cy, cz);
  camera.lookAt(camSmoothed.x, groundY + 2.2, camSmoothed.z);
}

export function panCameraTo(x, z) {
  camState.targetX = clamp(x, -MAP_HALF + 5, MAP_HALF - 5);
  camState.targetZ = clamp(z, -MAP_HALF + 5, MAP_HALF - 5);
}
