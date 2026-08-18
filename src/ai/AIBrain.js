/* ======================================================================
   src/ai/AIBrain.js
   ----------------------------------------------------------------------
   NUEVO. El "ciclo de IA" de la sección 67 del documento maestro: no
   ejecuta AIEconomy/AIMilitary cada cuadro (sería carísimo y no hace
   falta — la economía no cambia de opinión 60 veces por segundo),
   sino cada THINK_INTERVAL segundos. El combate reactivo cuadro a
   cuadro (perseguir/atacar) sigue viviendo en ai/AIManager.js, que sí
   corre todos los cuadros porque eso sí necesita reaccionar al
   instante.
   ====================================================================== */
import * as aiEconomy from './AIEconomy.js';
import * as aiMilitary from './AIMilitary.js';
import { PLAYER_BASE_POS, ENEMY_BASE_POS } from '../data/mapSites.js';

const THINK_INTERVAL = 3; // segundos entre "pensadas" — ver sección 67-68

export class AIBrain {
  constructor(team, ownBasePos, enemyBasePos) {
    this.team = team;
    this.ownBasePos = ownBasePos;
    this.enemyBasePos = enemyBasePos;
    this.timer = THINK_INTERVAL * (0.5 + Math.random() * 0.5); // primera "pensada" entre 1.5 y 3s — nunca en el mismo cuadro que arranca la partida, y desfasada si hubiera más de una instancia
  }

  update(dt) {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = THINK_INTERVAL;
    this.think();
  }

  think() {
    aiEconomy.assignIdleWorkers(this.team);
    aiEconomy.maybeProduceWorkers(this.team);
    aiEconomy.maybeBuildInfrastructure(this.team, this.ownBasePos);
    aiMilitary.maybeProduceArmy(this.team);
    aiMilitary.evaluateAndAct(this.team, this.ownBasePos, this.enemyBasePos);
  }
}

// Instancia lista para usar en main.js — hoy solo el bando "enemy" la
// necesita (el jugador es una persona con mouse).
export const enemyBrain = new AIBrain('enemy', ENEMY_BASE_POS, PLAYER_BASE_POS);
