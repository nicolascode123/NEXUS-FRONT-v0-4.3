/* ======================================================================
   src/ai/AIEconomy.js
   ----------------------------------------------------------------------
   NUEVO. Fase 8 del documento maestro. Hasta acá el enemigo era un
   ejército estático sin ningún tipo de economía. Esto le da la misma
   maquinaria que ya usa el jugador (GatherManager, BuildingManager) —
   no es una simulación aparte, son las mismas piezas, solo que las
   maneja el "cerebro" de la IA en vez de clicks del mouse.

   No corre cada frame — lo llama AIBrain a intervalos (sección 67:
   "no ejecutar toda la lógica pesada en cada frame").
   ====================================================================== */
import * as THREE from 'three';
import { unitManager } from '../managers/UnitManager.js';
import { buildingManager } from '../managers/BuildingManager.js';
import { gatherManager } from '../managers/GatherManager.js';
import { resourceManager } from '../managers/ResourceManager.js';
import { populationManager } from '../managers/PopulationManager.js';
import { findNearestNode } from '../world/ResourceNodeSystem.js';
import { randRange } from '../core/mathUtils.js';

const TARGET_WORKER_COUNT = 7;
// orden en el que la IA intenta levantar infraestructura — una vez que
// tiene las tres, se dedica solo a producir ejército y trabajadores.
const BUILD_ORDER = ['barracks', 'range', 'stable'];

function idleWorker(team) {
  return unitManager.workers[team].find((w) => w.state !== 'dead' && !w.task);
}
// Si no hay ninguno realmente libre, se saca uno de recolección — hace
// falta alguno para poder construir algo alguna vez, y la economía se
// recupera sola apenas ese trabajador vuelve a quedar libre.
function anyWorker(team) {
  const idle = idleWorker(team);
  if (idle) return idle;
  return unitManager.workers[team].find((w) => w.state !== 'dead');
}

function countGatherers(team, type) {
  return unitManager.workers[team].filter((w) => w.state !== 'dead' && w.task?.type === 'gather' && w.task.node?.type === type).length;
}

export function assignIdleWorkers(team) {
  const workers = unitManager.workers[team].filter((w) => w.state !== 'dead' && !w.task);
  for (const w of workers) {
    const minerC = countGatherers(team, 'minerals'), energC = countGatherers(team, 'energy');
    const wantType = minerC <= energC * 1.4 ? 'minerals' : 'energy';
    let node = findNearestNode(w.mesh.position, wantType);
    if (!node) node = findNearestNode(w.mesh.position, wantType === 'minerals' ? 'energy' : 'minerals');
    if (node) gatherManager.issueGatherOrder([w], node);
  }
}

export function maybeProduceWorkers(team) {
  if (unitManager.workers[team].filter((w) => w.state !== 'dead').length >= TARGET_WORKER_COUNT) return;
  const cc = buildingManager.buildings[team].find((b) => b.typeId === 'commandCenter' && !b.underConstruction);
  if (!cc) return;
  if (cc.productionQueue.length >= 2) return; // no amontonar la cola sin sentido
  buildingManager.enqueueProduction(cc, 'worker');
}

export function maybeBuildInfrastructure(team, basePos) {
  const have = new Set(buildingManager.buildings[team].map((b) => b.typeId));
  const missing = BUILD_ORDER.find((id) => !have.has(id));
  if (!missing) return;
  // ya hay una obra de ESTE tipo en curso — no encimar una segunda
  const alreadyBuilding = buildingManager.buildings[team].some((b) => b.typeId === missing && b.underConstruction);
  if (alreadyBuilding) return;
  const w = anyWorker(team);
  if (!w) return;
  const angle = randRange(0, Math.PI * 2), radius = randRange(14, 22);
  const point = new THREE.Vector3(basePos.x + Math.cos(angle) * radius, 0, basePos.z + Math.sin(angle) * radius);
  gatherManager.issueBuildOrder([w], team, missing, point);
}
