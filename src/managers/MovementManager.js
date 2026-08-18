/* ======================================================================
   src/managers/MovementManager.js
   ----------------------------------------------------------------------
   Ported de js/movement.js (v0.2): formación en grid al mover varias
   unidades a la vez, y la orden de movimiento en sí. spawnPing/
   updatePings se movieron a EffectsManager (sección 48, "todo debería
   tener feedback" — es el mismo tipo de cosa que un proyectil o un
   sonido).
   ====================================================================== */
import * as THREE from 'three';
import { clamp } from '../core/mathUtils.js';
import { MAP_HALF } from '../core/constants.js';
import { getTerrainHeight } from '../world/TerrainSystem.js';
import { spawnPing, playSound } from './EffectsManager.js';

export function computeFormationSlots(units, destPoint) {
  const n = units.length;
  if (n === 0) return [];
  const cols = Math.ceil(Math.sqrt(n));
  const spacing = 1.6;
  const centroid = new THREE.Vector3();
  units.forEach((u) => centroid.add(u.mesh.position));
  centroid.divideScalar(n);
  let dir = new THREE.Vector3().subVectors(destPoint, centroid); dir.y = 0;
  if (dir.lengthSq() < 0.001) dir.set(0, 0, 1); else dir.normalize();
  const right = new THREE.Vector3(dir.z, 0, -dir.x);

  const rawSlots = [];
  let idx = 0;
  const rows = Math.ceil(n / cols);
  for (let r = 0; r < rows && idx < n; r++) {
    for (let c = 0; c < cols && idx < n; c++, idx++) {
      const offRight = (c - (cols - 1) / 2) * spacing;
      const offFwd = -r * spacing;
      const slot = destPoint.clone()
        .add(right.clone().multiplyScalar(offRight))
        .add(dir.clone().multiplyScalar(offFwd));
      slot.x = clamp(slot.x, -MAP_HALF + 2, MAP_HALF - 2);
      slot.z = clamp(slot.z, -MAP_HALF + 2, MAP_HALF - 2);
      slot.y = getTerrainHeight(slot.x, slot.z);
      rawSlots.push(slot);
    }
  }
  // asignación voraz al hueco más cercano — reduce cruces de trayectoria
  const used = new Array(rawSlots.length).fill(false);
  const assigned = new Array(n);
  units.forEach((u, ui) => {
    let best = -1, bestD = Infinity;
    for (let s = 0; s < rawSlots.length; s++) {
      if (used[s]) continue;
      const d = u.mesh.position.distanceToSquared(rawSlots[s]);
      if (d < bestD) { bestD = d; best = s; }
    }
    if (best >= 0) { used[best] = true; assigned[ui] = rawSlots[best]; }
    else assigned[ui] = destPoint.clone();
  });
  return assigned;
}

// units puede mezclar Soldados y Trabajadores: a ambos les vale una
// orden de movimiento simple (mover cancela cualquier tarea en curso,
// tanto de combate como de recolección/construcción — lo segundo lo
// hace SelectionManager antes de llamar aquí, ver issueMoveOrder allí).
export function issueMoveOrder(units, point) {
  const slots = computeFormationSlots(units, point);
  units.forEach((u, i) => {
    u.target = null;
    u.arrivalThreshold = 0.4; // por si venía de recolectar/construir (radios de llegada más grandes)
    u.setDestination(slots[i] || point.clone());
  });
  spawnPing(point.clone(), 0x3fe6d8);
  playSound('move');
}
