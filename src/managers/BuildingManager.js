/* ======================================================================
   src/managers/BuildingManager.js
   ----------------------------------------------------------------------
   NUEVO en v0.3. En v0.2 el Centro de Mando era un objeto único fuera
   de cualquier manager y su botón "Producir unidad" estaba deshabilitado
   (no había lógica detrás — ver README de esa versión). Aquí:
     - startConstruction(): crea el sitio de obra y cobra el coste
       (sección 10).
     - advanceConstruction(): el ritmo depende de cuántos trabajadores
       están construyendo a la vez (sección 10).
     - enqueueProduction()/update(): cola de producción real por
       edificio (sección 46), con coste, tiempo y límite de población
       (sección 47) respetados de verdad.
   ====================================================================== */
import * as THREE from 'three';
import { Building } from '../entities/Building.js';
import { getBuildingData } from '../data/buildingTypes.js';
import { getUnitData } from '../data/unitTypes.js';
import { resourceManager } from './ResourceManager.js';
import { populationManager } from './PopulationManager.js';
import { unitManager } from './UnitManager.js';
import { playSound } from './EffectsManager.js';
import { blockFootprint } from './PathfindingManager.js';

class BuildingManager {
  constructor() {
    this.buildings = { player: [], enemy: [] };
    this.buildingColliders = []; // {collider, building} — usado por SelectionManager
  }

  // Uso interno / edificios que no cuestan nada (el Centro de Mando
  // inicial). Para construcción real usar startConstruction().
  spawnBuilding(team, typeId, pos) {
    const b = new Building(team, typeId, pos);
    this.buildings[team].push(b);
    this.buildingColliders.push({ collider: b.parts.collider, building: b });
    if (!b.underConstruction) populationManager.addCap(team, b.populationProvided);
    // Se bloquea desde que aparece (incluso a medio construir): la obra
    // en sí ya es un obstáculo físico, nadie puede caminar sobre ella
    // (sección 58: "El sistema de navegación debe soportar ... edificios").
    blockFootprint(b.mesh.position.x, b.mesh.position.z, b.footprint);
    return b;
  }

  // Lo llama GatherManager cuando el jugador confirma dónde construir.
  // Cobra el coste de inmediato (sin reembolso si luego se cancela —
  // mantenerlo simple por ahora). Devuelve null si no alcanzan los
  // recursos.
  startConstruction(team, typeId, pos) {
    const data = getBuildingData(typeId);
    if (!resourceManager.canAfford(team, data.cost)) { playSound('error'); return null; }
    resourceManager.spend(team, data.cost);
    return this.spawnBuilding(team, typeId, pos);
  }

  // "workerCount" trabajadores construyendo a la vez aceleran el
  // levantamiento (con un tope, para que no sea lineal sin límite).
  advanceConstruction(building, workerCount, dt) {
    if (!building.underConstruction || workerCount <= 0) return;
    const effective = Math.min(workerCount, 3);
    const rate = (1 / building.data.buildTime) * effective;
    const finished = building.addConstructionProgress(rate * dt);
    if (finished) {
      populationManager.addCap(building.team, building.populationProvided);
      playSound('build');
    }
  }

  findNearestDropOff(team, pos) {
    let best = null, bestD = Infinity;
    for (const b of this.buildings[team]) {
      if (!b.isDropOff || b.underConstruction) continue;
      const d = pos.distanceToSquared(b.mesh.position);
      if (d < bestD) { bestD = d; best = b; }
    }
    return best;
  }

  enqueueProduction(building, unitTypeId) {
    if (!building.canProduce(unitTypeId)) return false;
    const data = getUnitData(unitTypeId);
    if (!resourceManager.canAfford(building.team, data.cost)) { playSound('error'); return false; }
    if (!populationManager.hasRoomFor(building.team, data.populationCost)) { playSound('error'); return false; }
    resourceManager.spend(building.team, data.cost);
    // La población se reserva AQUÍ, al encolar — no cuando la unidad
    // termina de producirse — para que dos órdenes seguidas no puedan
    // encolar más población de la que realmente cabe (hasRoomFor ya
    // vería el hueco como libre si se reservara tarde). Se libera en
    // UnitManager.removeUnit() cuando la unidad muere.
    populationManager.addUsed(building.team, data.populationCost);
    building.productionQueue.push({ unitTypeId, timeRequired: data.buildTime, progress: 0 });
    playSound('confirm');
    return true;
  }

  update(dt) {
    for (const team of ['player', 'enemy']) {
      for (const b of this.buildings[team]) {
        if (b.productionQueue.length === 0) continue;
        const item = b.productionQueue[0];
        item.progress += dt;
        if (item.progress >= item.timeRequired) {
          b.productionQueue.shift();
          this._spawnProducedUnit(b, item.unitTypeId);
        }
      }
    }
  }

  _spawnProducedUnit(building, unitTypeId) {
    const pos = this._rallyPoint(building);
    if (unitTypeId === 'worker') unitManager.spawnWorker(building.team, pos);
    else unitManager.spawnSoldier(building.team, pos, unitTypeId);
    playSound('produce');
  }

  _rallyPoint(building) {
    const a = Math.random() * Math.PI * 2;
    const r = building.footprint + 2.5;
    return new THREE.Vector3(building.mesh.position.x + Math.cos(a) * r, 0, building.mesh.position.z + Math.sin(a) * r);
  }
}

export const buildingManager = new BuildingManager();
