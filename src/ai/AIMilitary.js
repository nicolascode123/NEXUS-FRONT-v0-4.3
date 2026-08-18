/* ======================================================================
   src/ai/AIMilitary.js
   ----------------------------------------------------------------------
   NUEVO. Fase 9 del documento maestro — deliberadamente acotada: UNA
   sola personalidad razonable ("equilibrada"), no el sistema completo
   de personalidades de la sección 20 (eso es la Fase 11, y necesita
   esto primero para tener sentido). Lo que sí hace, de verdad:
     - Producir ejército en los edificios que ya tiene (sección 46).
     - Juntar al ejército libre y decidir entre atacar o defender según
       haya o no amenaza cerca de su propia base (sección 22, versión
       simplificada de "evaluación de amenazas").
   ====================================================================== */
import { unitManager } from '../managers/UnitManager.js';
import { buildingManager } from '../managers/BuildingManager.js';
import { issueMoveOrder } from '../managers/MovementManager.js';

const DEFEND_RADIUS = 40;
const ATTACK_THRESHOLD = 6; // cuántos soldados libres hacen falta para lanzar un ataque

export function maybeProduceArmy(team) {
  for (const b of buildingManager.buildings[team]) {
    if (b.underConstruction) continue;
    const militaryOptions = (b.data.produces || []).filter((id) => id !== 'worker');
    if (militaryOptions.length === 0) continue;
    if (b.productionQueue.length >= 2) continue;
    const pick = militaryOptions[Math.floor(Math.random() * militaryOptions.length)];
    buildingManager.enqueueProduction(b, pick);
  }
}

function isIdle(u) {
  return u.state !== 'dead' && !u.target && !u.destination && !u.path;
}

export function evaluateAndAct(team, ownBasePos, enemyBasePos) {
  const otherTeam = team === 'enemy' ? 'player' : 'enemy';
  const army = unitManager.soldiers[team].filter((u) => u.state !== 'dead');
  if (army.length === 0) return;

  const threats = unitManager.soldiers[otherTeam].filter(
    (u) => u.state !== 'dead' && u.mesh.position.distanceTo(ownBasePos) < DEFEND_RADIUS
  );

  if (threats.length > 0) {
    // Defender: el ejército libre vuelve a la base, en vez de estar
    // avanzando hacia el frente mientras la casa se quema.
    const idleArmy = army.filter(isIdle);
    if (idleArmy.length > 0) issueMoveOrder(idleArmy, ownBasePos.clone());
    return;
  }

  const idleArmy = army.filter(isIdle);
  if (idleArmy.length >= ATTACK_THRESHOLD) {
    issueMoveOrder(idleArmy, enemyBasePos.clone());
  }
}
