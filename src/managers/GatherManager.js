/* ======================================================================
   src/managers/GatherManager.js
   ----------------------------------------------------------------------
   NUEVO en v0.3. El corazón de la economía real (secciones 8, 9 y 10
   del documento maestro). Un Worker solo guarda "task"/"destination"/
   "carrying" — este manager es quien decide, cuadro a cuadro, en qué
   fase de la tarea está cada trabajador y cuándo pasar a la siguiente:

     GATHER:  toNode -> gathering -> toDropoff -> (vuelve a toNode)
     BUILD:   toSite -> building -> (task=null al terminar)

   También resuelve la sección 9 ("IA del trabajador"): si el nodo que
   estaba recolectando se agota, busca uno alternativo del mismo tipo
   en vez de quedarse parado.
   ====================================================================== */
import * as THREE from 'three';
import { findNearestNode } from '../world/ResourceNodeSystem.js';
import { NODE_DEFAULTS } from '../data/resourceTypes.js';
import { getUnitData } from '../data/unitTypes.js';
import { resourceManager } from './ResourceManager.js';
import { buildingManager } from './BuildingManager.js';
import { spawnPing, playSound } from './EffectsManager.js';

const workerData = getUnitData('worker');

class GatherManager {
  // ---------------------------------------------------------------
  // Órdenes (invocadas desde SelectionManager / UIManager)
  // ---------------------------------------------------------------
  issueGatherOrder(workers, node) {
    if (!node || workers.length === 0) return;
    workers.forEach((w) => {
      w.task = { type: 'gather', node, phase: 'toNode' };
      w.destination = null; w.path = null;
      w.carrying = w.carryType === node.type ? w.carrying : 0;
      w.carryType = w.carrying > 0 ? w.carryType : null;
    });
    spawnPing(node.position.clone(), 0x8fd8ff);
    playSound('confirm');
  }

  // Coloca un nuevo edificio en "point" (cobra el coste al instante) y
  // pone a los trabajadores seleccionados a construirlo. Devuelve el
  // edificio creado, o null si no alcanzaron los recursos.
  issueBuildOrder(workers, team, buildingTypeId, point) {
    const building = buildingManager.startConstruction(team, buildingTypeId, point);
    if (!building) return null;
    this.issueHelpBuildOrder(workers, building);
    return building;
  }

  // Suma trabajadores a un edificio que ya está en obra (sección 10:
  // "ayudar a otro trabajador").
  issueHelpBuildOrder(workers, building) {
    workers.forEach((w) => {
      w.task = { type: 'build', building, phase: 'toSite' };
      w.destination = null; w.path = null;
    });
    spawnPing(building.mesh.position.clone(), 0xffb454);
    playSound('confirm');
  }

  cancelTask(worker) {
    worker.task = null;
  }

  // ---------------------------------------------------------------
  // Ciclo por frame
  // ---------------------------------------------------------------
  update(dt, players) {
    const buildingWorkerCount = new Map();

    for (const w of players) {
      if (w.state === 'dead' || !w.task) continue;
      if (w.task.type === 'gather') this._updateGather(w, dt);
      else if (w.task.type === 'build') this._updateBuild(w, dt, buildingWorkerCount);
    }

    for (const [building, count] of buildingWorkerCount) {
      buildingManager.advanceConstruction(building, count, dt);
    }
  }

  _updateGather(w, dt) {
    const task = w.task;
    let node = task.node;
    if (!node || node.depleted) {
      const alt = findNearestNode(w.mesh.position, node ? node.type : task.origType);
      if (!alt) { w.task = null; w.state = 'idle'; w.destination = null; w.path = null; return; }
      task.node = alt; task.phase = 'toNode'; node = alt;
    }

    switch (task.phase) {
      case 'toNode': {
        // Solo se decide algo cuando NO hay ya un destino en curso: si lo
        // hay, es Entity.advanceAlongPath (dentro de Worker.update) quien
        // se está encargando de acercarlo, y lo señala dejando
        // w.destination en null justo cuando llega. Antes este caso
        // volvía a medir la distancia por su cuenta (en 3D, con la altura
        // del terreno incluida) y eso podía no coincidir NUNCA con el
        // criterio de llegada de Entity (que es en plano XZ) en terreno
        // con desnivel — el trabajador se quedaba congelado a mitad de
        // camino para siempre. Ahora los dos usan el mismo criterio.
        if (w.destination) break;
        const dist = Math.hypot(w.mesh.position.x - node.position.x, w.mesh.position.z - node.position.z);
        if (dist <= node.approachRange) {
          w.state = 'gathering';
          task.phase = 'gathering';
          w.gatherClock = 0;
          w.faceToward(node.position);
        } else {
          w.arrivalThreshold = node.approachRange;
          w.setDestination(node.position.clone());
        }
        break;
      }
      case 'gathering': {
        w.state = 'gathering';
        w.gatherClock += dt;
        if (w.gatherClock >= workerData.gatherTickTime) {
          w.gatherClock = 0;
          const room = workerData.carryCapacity - w.carrying;
          const chunk = NODE_DEFAULTS[node.type].gatherRatePerTrip;
          const got = node.gather(Math.min(chunk, room));
          w.carrying += got;
          w.carryType = node.type;
          if (w.carrying >= workerData.carryCapacity || node.depleted || got === 0) {
            const dropOff = buildingManager.findNearestDropOff(w.team, w.mesh.position);
            if (dropOff) {
              task.phase = 'toDropoff';
              task.dropOff = dropOff;
            } else {
              w.state = 'idle'; // sin base a la que volver — se queda cargado a la espera
            }
          }
        }
        break;
      }
      case 'toDropoff': {
        const dropOff = task.dropOff;
        if (!dropOff) { task.phase = 'toNode'; break; }
        if (w.destination) break;
        const arriveDist = dropOff.footprint + 1.2;
        const dist = Math.hypot(w.mesh.position.x - dropOff.mesh.position.x, w.mesh.position.z - dropOff.mesh.position.z);
        if (dist <= arriveDist) {
          resourceManager.deposit(w.team, w.carryType, w.carrying);
          w.carrying = 0; w.carryType = null;
          task.phase = 'toNode';
        } else {
          w.arrivalThreshold = arriveDist;
          w.setDestination(dropOff.mesh.position.clone());
        }
        break;
      }
    }
  }

  _updateBuild(w, dt, buildingWorkerCount) {
    const task = w.task;
    const building = task.building;
    if (!building || (!building.underConstruction && task.phase === 'building')) {
      w.task = null; w.state = 'idle'; return;
    }
    switch (task.phase) {
      case 'toSite': {
        if (w.destination) break;
        const arriveDist = building.footprint + 1.2;
        const dist = Math.hypot(w.mesh.position.x - building.mesh.position.x, w.mesh.position.z - building.mesh.position.z);
        if (dist <= arriveDist) {
          w.state = 'building';
          task.phase = 'building';
          w.faceToward(building.mesh.position);
        } else {
          w.arrivalThreshold = arriveDist;
          w.setDestination(building.mesh.position.clone());
        }
        break;
      }
      case 'building': {
        if (!building.underConstruction) { w.task = null; w.state = 'idle'; return; }
        w.state = 'building';
        buildingWorkerCount.set(building, (buildingWorkerCount.get(building) || 0) + 1);
        break;
      }
    }
  }
}

export const gatherManager = new GatherManager();
