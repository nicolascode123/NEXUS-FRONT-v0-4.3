/* ======================================================================
   src/managers/CombatManager.js
   ----------------------------------------------------------------------
   Ported de js/combat.js (v0.2). La máquina de persecución/alcance
   sigue viviendo en Unit.update() porque necesita la posición de la
   unidad cuadro a cuadro; este manager solo resuelve "lo que pasa al
   emitir una orden de ataque" y "lo que pasa al disparar". No importa
   Unit.js — opera por duck-typing, así Unit.js puede importar
   resolveAttack() sin generar un ciclo.
   ====================================================================== */
import { spawnProjectile, spawnPing, playSound } from './EffectsManager.js';

export function issueAttackOrder(units, target) {
  units.forEach((u) => { u.target = target; u.destination = null; });
  spawnPing(target.mesh.position.clone(), 0xff4f5e);
  playSound('confirm');
}

// Invocado desde Unit.performAttack() en cada disparo. El daño real se
// aplica cuando el proyectil llega (ver EffectsManager.updateProjectiles),
// pero el número en sí — con contrarresto y armadura — se calcula acá
// (sección 15 del documento maestro: "las unidades deben tener
// relaciones de ventaja y desventaja").
export function resolveAttack(attacker, target) {
  const dmg = computeDamage(attacker, target);
  spawnProjectile(attacker, target, dmg);
  playSound('shoot');
}

// mult > 1 si el atacante contrarresta al objetivo (sección 82: UnitData
// -> counters). Las claves de "counters" pueden ser el id exacto de una
// unidad ("cavalry", para un bono muy específico) o una categoría
// entera ("infantry", para cubrir de una vez a todas las unidades de
// infantería) — se prueba primero el id exacto y, si no hay nada
// definido para él, se cae a la categoría. La armadura del objetivo
// resta de forma plana antes de aplicar ese multiplicador — nunca deja
// el daño en 0 (un ejército nunca debería ser invencible del todo ante
// nada, sección 77: "sistema de equilibrio").
export function computeDamage(attacker, target) {
  const counters = attacker.data?.counters || {};
  const tdata = target.data || {};
  const mult = counters[tdata.id] ?? counters[tdata.category] ?? 1;
  const armor = tdata.armor || 0;
  const base = Math.max(1, attacker.damage - armor);
  return Math.round(base * mult);
}
