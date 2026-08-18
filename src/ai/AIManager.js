/* ======================================================================
   src/ai/AIManager.js
   ----------------------------------------------------------------------
   Ported de js/ai.js (v0.2), sin cambios de comportamiento: detecta al
   soldado del jugador más cercano dentro de DETECT_RANGE y le asigna
   "target" (Unit.update ya resuelve la persecución/ataque). Si no
   detecta a nadie, patrulla suavemente cerca de su punto de aparición.

   Esto es deliberadamente simple todavía — las Fases 7 a 13 del
   documento maestro (IA económica, scouting, personalidades, IA de
   equipo) son la evolución natural de este archivo en v0.4+; no tiene
   sentido anticiparlas antes de que exista una economía de IA con la
   que trabajar.
   ====================================================================== */
import * as THREE from 'three';
import { clamp, randRange } from '../core/mathUtils.js';
import { MAP_HALF } from '../core/constants.js';
import { unitManager } from '../managers/UnitManager.js';

const DETECT_RANGE = 32;
let aiTimer = 0;

export function updateEnemyAI(dt) {
  aiTimer += dt;
  const enemyUnits = unitManager.soldiers.enemy;
  const playerUnits = unitManager.soldiers.player;

  for (let i = 0; i < enemyUnits.length; i++) {
    const e = enemyUnits[i];
    if (e.state === 'dead') continue;
    if (e.target && e.target.state !== 'dead') continue;
    e.target = null;

    let nearest = null, bestD = DETECT_RANGE * DETECT_RANGE;
    for (let j = 0; j < playerUnits.length; j++) {
      const p = playerUnits[j];
      if (p.state === 'dead') continue;
      const d = e.mesh.position.distanceToSquared(p.mesh.position);
      if (d < bestD) { bestD = d; nearest = p; }
    }

    if (nearest) {
      e.target = nearest;
    } else if (!e.destination && aiTimer % 5 < dt) {
      const px = e.spawnPoint.x + randRange(-8, 8);
      const pz = e.spawnPoint.z + randRange(-8, 8);
      e.destination = new THREE.Vector3(clamp(px, -MAP_HALF + 2, MAP_HALF - 2), 0, clamp(pz, -MAP_HALF + 2, MAP_HALF - 2));
    }
  }
}
