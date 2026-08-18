/* ======================================================================
   src/managers/MinimapManager.js
   ----------------------------------------------------------------------
   Ported de js/minimap.js (v0.2), ampliado para dibujar también los
   nodos de recurso y los edificios (sección 50: "Debe mostrar: ...
   recursos descubiertos, edificios..."). Como en v0.3 no hay niebla de
   guerra todavía (llegará en una fase posterior de IA/exploración), de
   momento se dibuja todo — igual que en v0.2.
   ====================================================================== */
import { TAU, MAP_SIZE, MAP_HALF } from '../core/constants.js';
import { RIVER_SAMPLES } from '../world/TerrainSystem.js';
import { resourceNodes } from '../world/ResourceNodeSystem.js';
import { unitManager } from './UnitManager.js';
import { buildingManager } from './BuildingManager.js';
import { camSmoothed, panCameraTo } from './CameraManager.js';
import { isVisible, isExplored } from './FogOfWarManager.js';

const miniCanvas = document.getElementById('minimap');
const miniCtx = miniCanvas.getContext('2d');
const MINI_SIZE = miniCanvas.width;

function worldToMini(x, z) {
  return { x: (x + MAP_HALF) / MAP_SIZE * MINI_SIZE, y: (z + MAP_HALF) / MAP_SIZE * MINI_SIZE };
}

export function drawMinimap() {
  miniCtx.clearRect(0, 0, MINI_SIZE, MINI_SIZE);
  const grad = miniCtx.createLinearGradient(0, 0, MINI_SIZE, MINI_SIZE);
  grad.addColorStop(0, '#132420'); grad.addColorStop(1, '#0b1815');
  miniCtx.fillStyle = grad;
  miniCtx.fillRect(0, 0, MINI_SIZE, MINI_SIZE);

  miniCtx.strokeStyle = 'rgba(70,150,210,0.8)';
  miniCtx.lineWidth = 3;
  miniCtx.beginPath();
  RIVER_SAMPLES.forEach((p, i) => {
    const m = worldToMini(p.x, p.y);
    if (i === 0) miniCtx.moveTo(m.x, m.y); else miniCtx.lineTo(m.x, m.y);
  });
  miniCtx.stroke();

  // nodos de recurso — los del jugador ya se ven desde el arranque
  // (nacen dentro de su radio de visión inicial); el resto, recién
  // cuando se exploran (sección 6: "recursos descubiertos").
  resourceNodes.forEach((n) => {
    if (!isExplored(n.position.x, n.position.z)) return;
    const m = worldToMini(n.position.x, n.position.z);
    miniCtx.fillStyle = n.type === 'minerals' ? '#8fd8ff' : '#ffb454';
    miniCtx.beginPath(); miniCtx.arc(m.x, m.y, 2, 0, TAU); miniCtx.fill();
  });

  // edificios
  buildingManager.buildings.player.forEach((b) => {
    const m = worldToMini(b.mesh.position.x, b.mesh.position.z);
    miniCtx.fillStyle = '#3fe6d8';
    miniCtx.globalAlpha = b.underConstruction ? 0.5 : 1;
    const s = 3 + b.footprint * 0.25;
    miniCtx.fillRect(m.x - s / 2, m.y - s / 2, s, s);
    miniCtx.globalAlpha = 1;
  });
  buildingManager.buildings.enemy.forEach((b) => {
    if (!isExplored(b.mesh.position.x, b.mesh.position.z)) return;
    const m = worldToMini(b.mesh.position.x, b.mesh.position.z);
    miniCtx.fillStyle = '#ff4f5e';
    miniCtx.globalAlpha = b.underConstruction ? 0.5 : 1;
    const s = 3 + b.footprint * 0.25;
    miniCtx.fillRect(m.x - s / 2, m.y - s / 2, s, s);
    miniCtx.globalAlpha = 1;
  });

  // unidades
  unitManager.soldiers.player.concat(unitManager.workers.player).forEach((u) => {
    if (u.state === 'dead') return;
    const m = worldToMini(u.mesh.position.x, u.mesh.position.z);
    miniCtx.fillStyle = u.selected ? '#ffffff' : (u.typeId === 'worker' ? '#ffb454' : '#3fe6d8');
    miniCtx.beginPath(); miniCtx.arc(m.x, m.y, u.typeId === 'worker' ? 1.8 : 2.4, 0, TAU); miniCtx.fill();
  });
  unitManager.soldiers.enemy.concat(unitManager.workers.enemy).forEach((u) => {
    if (u.state === 'dead') return;
    if (!isVisible(u.mesh.position.x, u.mesh.position.z)) return; // unidades: solo con visión actual
    const m = worldToMini(u.mesh.position.x, u.mesh.position.z);
    miniCtx.fillStyle = '#ff4f5e';
    miniCtx.beginPath(); miniCtx.arc(m.x, m.y, u.typeId === 'worker' ? 1.8 : 2.4, 0, TAU); miniCtx.fill();
  });

  // cono de cámara
  const cm = worldToMini(camSmoothed.x, camSmoothed.z);
  miniCtx.strokeStyle = 'rgba(255,255,255,0.85)';
  miniCtx.lineWidth = 1.4;
  miniCtx.beginPath(); miniCtx.arc(cm.x, cm.y, 7, 0, TAU); miniCtx.stroke();
  const dirX = -Math.sin(camSmoothed.yaw), dirZ = -Math.cos(camSmoothed.yaw);
  miniCtx.beginPath();
  miniCtx.moveTo(cm.x, cm.y);
  miniCtx.lineTo(cm.x + dirX * 11, cm.y + dirZ * 11);
  miniCtx.stroke();
}

miniCanvas.addEventListener('click', (e) => {
  const r = miniCanvas.getBoundingClientRect();
  const px = (e.clientX - r.left) / r.width;
  const pz = (e.clientY - r.top) / r.height;
  const wx = px * MAP_SIZE - MAP_HALF;
  const wz = pz * MAP_SIZE - MAP_HALF;
  panCameraTo(wx, wz);
});
