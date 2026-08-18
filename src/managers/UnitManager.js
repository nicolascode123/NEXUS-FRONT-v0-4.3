/* ======================================================================
   src/managers/UnitManager.js
   ----------------------------------------------------------------------
   En v0.2, playerUnits/enemyUnits/unitColliders eran arrays sueltos en
   scope global (js/units.js). Aquí viven dentro de un manager, junto
   con la lógica de creación/eliminación que antes eran las funciones
   spawnArmy()/removeUnitFromWorld(). Soldados y trabajadores comparten
   este manager porque, de cara al resto del juego (selección, minimapa,
   colliders), ambos son "unidades".
   ====================================================================== */
import { scene } from '../core/SceneSetup.js';
import { Unit } from '../entities/Unit.js';
import { Worker } from '../entities/Worker.js';
import { populationManager } from './PopulationManager.js';

class UnitManager {
  constructor() {
    this.soldiers = { player: [], enemy: [] };
    this.workers = { player: [], enemy: [] };
    this.unitColliders = []; // {collider, unit} — usado por SelectionManager para raycast
    this.allUnitsById = new Map();
    // Inyectado por SelectionManager: se llama cuando una unidad se
    // retira del mundo, para poder quitarla también de la selección
    // actual sin que este manager necesite conocer a SelectionManager.
    this.onUnitRemoved = null;
  }

  spawnSoldier(team, pos, typeId = 'soldier') {
    const u = new Unit(team, pos, typeId);
    this.soldiers[team].push(u);
    this._register(u);
    return u;
  }

  spawnWorker(team, pos) {
    const w = new Worker(team, pos);
    this.workers[team].push(w);
    this._register(w);
    return w;
  }

  _register(unit) {
    this.unitColliders.push({ collider: unit.parts.collider, unit });
    this.allUnitsById.set(unit.id, unit);
    // OJO: la población NO se reserva aquí — quien llama a spawnSoldier/
    // spawnWorker decide cuándo comprometerla (ver BuildingManager:
    // se reserva al ENCOLAR la producción, no al terminarla, para que
    // no se pueda encolar más población de la que realmente hay sitio;
    // y main.js la reserva directamente para el despliegue inicial).
    // Al morir, en cambio, siempre se libera aquí (removeUnit), así que
    // cada unidad debe tener exactamente un addUsed() en alguna parte.
  }

  removeUnit(unit) {
    scene.remove(unit.mesh);
    if (unit.parts.hbGroup) scene.remove(unit.parts.hbGroup);
    const ci = this.unitColliders.findIndex((c) => c.unit === unit);
    if (ci >= 0) this.unitColliders.splice(ci, 1);
    const arr = this._arrayFor(unit);
    const ai = arr.indexOf(unit);
    if (ai >= 0) arr.splice(ai, 1);
    this.allUnitsById.delete(unit.id);
    populationManager.removeUsed(unit.team, unit.populationCost);
    if (this.onUnitRemoved) this.onUnitRemoved(unit);
  }

  _arrayFor(unit) {
    return unit.typeId === 'worker' ? this.workers[unit.team] : this.soldiers[unit.team];
  }

  allPlayerUnits() { return this.soldiers.player.concat(this.workers.player); }
  allEnemyUnits() { return this.soldiers.enemy.concat(this.workers.enemy); }

  updateAll(dt, elapsed) {
    this._updateArray(this.soldiers.player, dt, elapsed);
    this._updateArray(this.soldiers.enemy, dt, elapsed);
    this._updateArray(this.workers.player, dt, elapsed);
    this._updateArray(this.workers.enemy, dt, elapsed);
  }

  _updateArray(arr, dt, elapsed) {
    for (let i = arr.length - 1; i >= 0; i--) {
      const u = arr[i];
      if (u.state === 'dead') {
        if (u.updateDeathFade(dt)) this.removeUnit(u);
        continue;
      }
      u.update(dt, elapsed, arr);
    }
  }
}

export const unitManager = new UnitManager();
