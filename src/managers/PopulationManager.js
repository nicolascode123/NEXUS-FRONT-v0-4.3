/* ======================================================================
   src/managers/PopulationManager.js
   ----------------------------------------------------------------------
   NUEVO en v0.3 (sección 47). En v0.2 "población" era solo un contador
   de unidades vivas mostrado en el HUD, sin límite real ni coste. Aquí
   es un ledger simple: UnitManager llama a addUsed()/removeUsed() al
   crear/quitar una unidad, BuildingManager llama a addCap()/removeCap()
   al terminar/perder un edificio con populationProvided. Deliberadamente
   NO importa UnitManager ni BuildingManager (evita un ciclo): son ellos
   los que llaman aquí, nunca al revés.
   ====================================================================== */

class PopulationManager {
  constructor() {
    this.used = { player: 0, enemy: 0 };
    this.cap = { player: 0, enemy: 0 };
  }

  addUsed(team, amount) { this.used[team] += amount; }
  removeUsed(team, amount) { this.used[team] = Math.max(0, this.used[team] - amount); }
  addCap(team, amount) { this.cap[team] += amount; }
  removeCap(team, amount) { this.cap[team] = Math.max(0, this.cap[team] - amount); }

  hasRoomFor(team, amount) {
    return this.used[team] + amount <= this.cap[team];
  }

  isCapped(team) {
    return this.used[team] >= this.cap[team];
  }
}

export const populationManager = new PopulationManager();
