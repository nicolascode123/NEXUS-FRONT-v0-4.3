/* ======================================================================
   src/managers/ResourceManager.js
   ----------------------------------------------------------------------
   NUEVO en v0.3. En v0.2 los chips de Minerales/Energía del HUD eran
   texto fijo — no existía ningún sistema detrás. Este manager es la
   fuente de verdad de cuántos recursos tiene cada bando (sección 7 y
   32 del documento maestro) y no sabe nada de trabajadores ni de
   edificios: GatherManager llama a deposit() al depositar, y
   BuildingManager llama a spend()/canAfford() al encolar producción o
   iniciar una construcción.
   ====================================================================== */
import { STARTING_RESOURCES, RESOURCE_ORDER } from '../data/resourceTypes.js';

class ResourceManager {
  constructor() {
    this.pools = {
      player: { ...STARTING_RESOURCES.player },
      enemy: { ...STARTING_RESOURCES.enemy },
    };
  }

  getAmount(team, type) {
    return this.pools[team]?.[type] ?? 0;
  }

  getAll(team) {
    return this.pools[team];
  }

  canAfford(team, cost) {
    if (!cost) return true;
    const pool = this.pools[team];
    return RESOURCE_ORDER.every((type) => (pool[type] ?? 0) >= (cost[type] || 0));
  }

  spend(team, cost) {
    if (!this.canAfford(team, cost)) return false;
    const pool = this.pools[team];
    RESOURCE_ORDER.forEach((type) => { pool[type] -= (cost[type] || 0); });
    return true;
  }

  refund(team, cost) {
    if (!cost) return;
    const pool = this.pools[team];
    RESOURCE_ORDER.forEach((type) => { pool[type] += (cost[type] || 0); });
  }

  deposit(team, type, amount) {
    if (amount <= 0) return;
    this.pools[team][type] = (this.pools[team][type] || 0) + amount;
  }
}

export const resourceManager = new ResourceManager();
