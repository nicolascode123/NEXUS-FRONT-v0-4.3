/* ======================================================================
   src/entities/Worker.js
   ----------------------------------------------------------------------
   NUEVO en v0.3. El trabajador (sección 8 del documento maestro):
   recolecta recursos y construye edificios. El movimiento/animación
   vive aquí (igual que en Unit), pero la máquina de estados de
   recolección/construcción en sí la conduce managers/GatherManager.js,
   que va fijando this.task / this.destination / this.state — así este
   archivo no necesita saber nada de ResourceManager ni BuildingManager.
   ====================================================================== */
import * as THREE from 'three';
import { lerp, randRange } from '../core/mathUtils.js';
import { scene } from '../core/SceneSetup.js';
import { getTerrainHeight } from '../world/TerrainSystem.js';
import { Entity } from './Entity.js';
import { buildWorkerMesh } from './meshes/workerMesh.js';
import { TEAM_COLORS } from '../data/teamColors.js';
import { getUnitData } from '../data/unitTypes.js';
import { spawnDeathExplosion, playSound } from '../managers/EffectsManager.js';

const CARRY_COLOR = { minerals: 0x8fd8ff, energy: 0xffb454 };

export class Worker extends Entity {
  constructor(team, pos) {
    const data = getUnitData('worker');
    super(team, data.hp);
    this.typeId = 'worker';
    this.data = data;
    this.moveSpeed = data.moveSpeed;
    this.visionRange = data.visionRange;
    this.populationCost = data.populationCost;
    this.animTime = randRange(0, 10);
    this.spawnPoint = pos.clone();
    this.name = 'Trabajador #' + this.id;

    // Máquina de recolección/construcción — la maneja GatherManager.
    this.task = null;           // null | {type:'gather', node, phase} | {type:'build', building, phase}
    this.carrying = 0;
    this.carryType = null;
    this.gatherClock = 0;

    const parts = buildWorkerMesh(TEAM_COLORS[team]);
    this.parts = parts;
    this.mesh = parts.group;
    this.mesh.position.copy(pos);
    this.mesh.position.y = getTerrainHeight(pos.x, pos.z);
    this.hbHeight = 1.5;
    scene.add(this.mesh);
    scene.add(parts.hbGroup);
    parts.collider.userData.unit = this;
  }

  onDeath() {
    spawnDeathExplosion(this.mesh.position.clone().add(new THREE.Vector3(0, 0.9, 0)));
    playSound('death');
  }

  update(dt, elapsed, siblings) {
    if (this.state === 'dead') return;
    this.animTime += dt;

    if (this.destination || this.path) {
      this.state = 'moving';
      this.advanceAlongPath(dt, siblings);
    } else if (!this.task) {
      // sin destino y sin tarea de recolección/construcción en curso:
      // vuelve a reposo (si hubiera una tarea, es GatherManager quien
      // decide el siguiente estado — gathering/building — en su
      // siguiente pasada, así que no lo pisamos aquí).
      this.state = 'idle';
    }

    this.applyAnimation(dt);
    this.updateHealthBar(elapsed);

    const ci = this.parts.carryIndicator;
    if (this.carrying > 0) {
      ci.visible = true;
      ci.material.color.setHex(CARRY_COLOR[this.carryType] || 0xffffff);
      ci.material.emissive.setHex(CARRY_COLOR[this.carryType] || 0xffffff);
      ci.position.y = 1.22 + Math.sin(this.animTime * 3) * 0.03;
      ci.rotation.y += dt * 2.2;
    } else {
      ci.visible = false;
    }
  }

  applyAnimation(dt) {
    const p = this.parts;
    const groundY = getTerrainHeight(this.mesh.position.x, this.mesh.position.z);
    if (this.state === 'moving') {
      const ph = this.animTime * 7.4;
      p.legL.rotation.x = Math.sin(ph) * 0.5;
      p.legR.rotation.x = -Math.sin(ph) * 0.5;
      p.armL.rotation.x = -Math.sin(ph) * 0.35;
      p.armR.rotation.x = Math.sin(ph) * 0.35;
      this.mesh.position.y = groundY + Math.abs(Math.sin(ph)) * 0.025;
    } else if (this.state === 'gathering' || this.state === 'building') {
      const ph = this.animTime * 6.5;
      p.legL.rotation.x = lerp(p.legL.rotation.x, 0, 0.2);
      p.legR.rotation.x = lerp(p.legR.rotation.x, 0, 0.2);
      p.armR.rotation.x = -0.9 + Math.sin(ph) * 0.6;
      this.mesh.position.y = groundY;
    } else {
      const bob = Math.sin(this.animTime * 2) * 0.02;
      p.legL.rotation.x = lerp(p.legL.rotation.x, 0, 0.15);
      p.legR.rotation.x = lerp(p.legR.rotation.x, 0, 0.15);
      p.armR.rotation.x = lerp(p.armR.rotation.x, 0, 0.15);
      p.armL.rotation.x = Math.sin(this.animTime * 1.3) * 0.05;
      this.mesh.position.y = groundY + bob * 0.4;
    }
  }
}
