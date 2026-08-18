/* ======================================================================
   src/entities/Unit.js
   ----------------------------------------------------------------------
   Unidad de combate (por ahora solo "Soldado" — sección 14 añadirá
   arqueros/caballería/asedio en v0.4 como entradas nuevas en
   data/unitTypes.js, sin tocar esta clase). Ported de la clase Unit en
   js/units.js (v0.2): misma máquina de estados idle/moving/attacking,
   ahora leyendo sus estadísticas de UnitData en vez de tenerlas
   hardcodeadas, y heredando movimiento/vida/selección de Entity.
   ====================================================================== */
import * as THREE from 'three';
import { scene } from '../core/SceneSetup.js';
import { clamp, lerp, randRange } from '../core/mathUtils.js';
import { getTerrainHeight } from '../world/TerrainSystem.js';
import { Entity } from './Entity.js';
import { buildInfantryMesh } from './meshes/infantryMesh.js';
import { buildCavalryMesh } from './meshes/cavalryMesh.js';
import { TEAM_COLORS } from '../data/teamColors.js';
import { getUnitData } from '../data/unitTypes.js';
import { resolveAttack } from '../managers/CombatManager.js';
import { spawnDeathExplosion, playSound } from '../managers/EffectsManager.js';

export class Unit extends Entity {
  constructor(team, pos, typeId = 'soldier') {
    const data = getUnitData(typeId);
    super(team, data.hp);
    this.typeId = typeId;
    this.data = data;
    this.damage = data.damage;
    this.range = data.range;
    this.moveSpeed = data.moveSpeed;
    this.visionRange = data.visionRange;
    this.populationCost = data.populationCost;
    this.attackCooldownMax = data.attackCooldown;
    this.attackCooldown = 0;
    this.animTime = randRange(0, 10);
    this.attackAnimT = 1;
    this.spawnPoint = pos.clone();
    this.name = data.name + ' #' + this.id;

    const parts = data.category === 'cavalry'
      ? buildCavalryMesh(TEAM_COLORS[team])
      : buildInfantryMesh(TEAM_COLORS[team], team === 'enemy', data.loadout || 'rifle');
    this.parts = parts;
    this.mesh = parts.group;
    this.mesh.position.copy(pos);
    this.mesh.position.y = getTerrainHeight(pos.x, pos.z);
    scene.add(this.mesh);
    scene.add(parts.hbGroup);
    parts.collider.userData.unit = this;
  }

  onDeath() {
    spawnDeathExplosion(this.mesh.position.clone().add(new THREE.Vector3(0, 1, 0)));
    playSound('death');
  }

  update(dt, elapsed, siblings) {
    if (this.state === 'dead') return; // el fundido y la retirada del mundo los gestiona UnitManager
    this.animTime += dt;

    if (this.target) {
      if (this.target.state === 'dead') {
        this.target = null;
      } else {
        const tp = this.target.worldPos();
        const dist = this.mesh.position.distanceTo(tp);
        if (dist > this.range * 0.92) {
          this.state = 'moving';
          // Aproximación de combate: corto alcance, el objetivo se mueve,
          // así que esto se recalcula cada cuadro — pathfindear acá sería
          // carísimo para nada (ya se están viendo, es terreno abierto
          // alrededor). Se mueve directo, sin pasar por advanceAlongPath.
          this.path = null;
          const dir = new THREE.Vector3().subVectors(this.mesh.position, tp).normalize();
          this.destination = tp.clone().add(dir.multiplyScalar(this.range * 0.8));
          this.moveToward(this.destination, dt, siblings);
        } else {
          this.state = 'attacking';
          this.destination = null; this.path = null;
          this.faceToward(tp);
          this.attackCooldown -= dt;
          if (this.attackCooldown <= 0) {
            this.attackCooldown = this.attackCooldownMax;
            this.performAttack();
          }
        }
      }
    }

    if (!this.target) {
      // Sin objetivo de combate: esto es una orden de movimiento del
      // jugador (o ninguna orden) — acá sí vale la pena la ruta real.
      // OJO: la condición es solo "!this.target", no también
      // "this.state !== 'attacking'" — si dependiera del estado del
      // cuadro anterior, una unidad que dejó de atacar (target=null)
      // pero cuyo state todavía decía 'attacking' se quedaba congelada
      // para siempre, porque nada volvía a tocar el movimiento.
      if (this.destination || this.path) {
        const arrived = this.advanceAlongPath(dt, siblings);
        this.state = arrived ? 'idle' : 'moving';
      } else {
        this.state = 'idle';
      }
    }

    this.applyAnimation(dt);
    this.updateHealthBar(elapsed);
  }

  performAttack() {
    this.attackAnimT = 0;
    if (!this.target) return;
    resolveAttack(this, this.target);
  }

  applyAnimation(dt) {
    const p = this.parts;
    if (this.state === 'moving') {
      const ph = this.animTime * 8.2;
      p.legL.rotation.x = Math.sin(ph) * 0.55;
      p.legR.rotation.x = -Math.sin(ph) * 0.55;
      p.armL.rotation.x = -Math.sin(ph) * 0.4;
      if (this.attackAnimT >= 1) p.armR.rotation.x = Math.sin(ph) * 0.4;
      this.mesh.position.y = getTerrainHeight(this.mesh.position.x, this.mesh.position.z) + Math.abs(Math.sin(ph)) * 0.03;
    } else if (this.state === 'attacking') {
      p.legL.rotation.x = lerp(p.legL.rotation.x, 0, 0.2);
      p.legR.rotation.x = lerp(p.legR.rotation.x, 0, 0.2);
      this.mesh.position.y = getTerrainHeight(this.mesh.position.x, this.mesh.position.z);
    } else {
      const bob = Math.sin(this.animTime * 2) * 0.02;
      p.legL.rotation.x = lerp(p.legL.rotation.x, 0, 0.15);
      p.legR.rotation.x = lerp(p.legR.rotation.x, 0, 0.15);
      p.armL.rotation.x = Math.sin(this.animTime * 1.3) * 0.06;
      this.mesh.position.y = getTerrainHeight(this.mesh.position.x, this.mesh.position.z) + bob * 0.4;
    }

    if (this.attackAnimT < 1) {
      this.attackAnimT += dt / 0.32;
      const t = clamp(this.attackAnimT, 0, 1);
      const kick = Math.sin(t * Math.PI);
      p.armR.rotation.x = -0.9 * kick;
    } else {
      p.armR.rotation.x = lerp(p.armR.rotation.x, this.state === 'moving' ? p.armR.rotation.x : 0, 0.15);
    }
  }
}
