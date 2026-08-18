/* ======================================================================
   src/entities/Entity.js
   ----------------------------------------------------------------------
   NUEVO en v0.3. Base compartida por Unit (soldado) y Worker
   (trabajador): id, equipo, vida, selección, barra de vida y la
   animación de muerte. En v0.2 esta lógica estaba duplicada dentro de
   la única clase Unit; ahora vive una sola vez y cada entidad concreta
   solo implementa lo que la hace distinta (animación de movimiento,
   comportamiento al recibir una orden, etc.).
   ====================================================================== */
import * as THREE from 'three';
import { camera } from '../core/SceneSetup.js';
import { clamp, lerp, lerpAngle } from '../core/mathUtils.js';
import { MAP_HALF } from '../core/constants.js';
import { getTerrainHeight } from '../world/TerrainSystem.js';
import { findPath } from '../managers/PathfindingManager.js';

let autoId = 1;

export class Entity {
  constructor(team, maxHp) {
    this.id = autoId++;
    this.team = team; // 'player' | 'enemy'
    this.maxHp = maxHp;
    this.hp = maxHp;
    this.state = 'idle';
    this.selected = false;
    this.lastDamagedAt = -999;
    this.deathElapsed = 0;
    this._removed = false;
    this.destination = null;
    this.target = null;
    // Ruta calculada por setDestination() (ver PathfindingManager) —
    // path=null significa "sin ruta calculada, moverse directo".
    this.path = null;
    this.pathIndex = 0;
    // Cada subclase debe fijar this.mesh y this.parts (con al menos
    // hbGroup/hbFill para la barra de vida, y collider para el raycast).
    this.mesh = null;
    this.parts = null;
    this.hbHeight = 1.85;
    this.facing = 0;
    this.arrivalThreshold = 0.4;
  }

  worldPos() { return this.mesh.position; }

  faceToward(p) {
    const dx = p.x - this.mesh.position.x, dz = p.z - this.mesh.position.z;
    if (Math.abs(dx) + Math.abs(dz) < 1e-4) return;
    const targetYaw = Math.atan2(dx, dz);
    this.facing = lerpAngle(this.facing, targetYaw, 0.18);
    this.mesh.rotation.y = this.facing;
  }

  // Movimiento punto a punto compartido por Unit y Worker, con una
  // separación simple respecto al resto de entidades del mismo grupo
  // ("siblings", inyectado por quien llama a update() — así ni Unit ni
  // Worker necesitan importar UnitManager y no hay dependencia circular).
  moveToward(dest, dt, siblings) {
    const pos = this.mesh.position;
    const dir = new THREE.Vector3(dest.x - pos.x, 0, dest.z - pos.z);
    const dist = dir.length();
    if (dist < 1e-4) return;
    dir.normalize();

    let sepX = 0, sepZ = 0;
    if (siblings) {
      for (let i = 0; i < siblings.length; i++) {
        const o = siblings[i];
        if (o === this || o.state === 'dead') continue;
        const dx = pos.x - o.mesh.position.x, dz = pos.z - o.mesh.position.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < 1.3 * 1.3 && d2 > 0.0001) {
          const d = Math.sqrt(d2);
          sepX += (dx / d) * (1.3 - d);
          sepZ += (dz / d) * (1.3 - d);
        }
      }
    }
    const step = Math.min(dist, this.moveSpeed * dt);
    pos.x += dir.x * step + sepX * dt * 1.6;
    pos.z += dir.z * step + sepZ * dt * 1.6;
    pos.x = clamp(pos.x, -MAP_HALF + 2, MAP_HALF - 2);
    pos.z = clamp(pos.z, -MAP_HALF + 2, MAP_HALF - 2);
    pos.y = getTerrainHeight(pos.x, pos.z);
    this.faceToward(dest);
  }

  // Avanza hacia this.destination si existe. Devuelve true justo en el
  // frame en que llega (y limpia el destino), útil para máquinas de
  // estado externas (GatherManager, BuildingManager…).
  stepToDestination(dt, siblings) {
    if (!this.destination) return false;
    const pos = this.mesh.position;
    const d = this.destination; const dist = Math.hypot(d.x - pos.x, d.z - pos.z);
    if (dist <= this.arrivalThreshold) {
      this.destination = null;
      return true;
    }
    this.moveToward(d, dt, siblings);
    return false;
  }

  // Calcula una ruta real (sección 58) hasta "point" y la deja lista
  // para seguirse cuadro a cuadro con advanceAlongPath(). Si no hay
  // ruta posible, cae a moverse directo (mejor que quedarse plantado;
  // en un mapa sin islas aisladas esto no debería pasar casi nunca).
  setDestination(point) {
    const path = findPath(this.mesh.position, point);
    if (path && path.length > 0) {
      this.path = path;
      this.pathIndex = 0;
      this.destination = path[path.length - 1].clone();
    } else {
      this.path = null;
      this.pathIndex = 0;
      this.destination = point.clone();
    }
  }

  // Sigue this.path (si hay uno calculado por setDestination) waypoint
  // a waypoint; si no hay ruta calculada, cae al movimiento directo de
  // stepToDestination(). Devuelve true en el frame en que llega al
  // final. El umbral de llegada (this.arrivalThreshold) solo aplica al
  // ÚLTIMO waypoint — los intermedios usan un umbral fijo más laxo,
  // total son solo puntos de paso.
  advanceAlongPath(dt, siblings) {
    if (!this.path || this.path.length === 0) return this.stepToDestination(dt, siblings);
    const pos = this.mesh.position;
    const wp = this.path[this.pathIndex];
    const isLast = this.pathIndex === this.path.length - 1;
    const threshold = isLast ? this.arrivalThreshold : 0.9;
    const dist = Math.hypot(wp.x - pos.x, wp.z - pos.z);
    if (dist <= threshold) {
      if (isLast) {
        this.path = null; this.pathIndex = 0; this.destination = null;
        return true;
      }
      this.pathIndex++;
      return false;
    }
    this.moveToward(wp, dt, siblings);
    return false;
  }

  setSelected(v) {
    this.selected = v;
    if (this.parts && this.parts.ring) this.parts.ring.visible = v && this.team === 'player';
  }

  takeDamage(dmg, elapsed) {
    if (this.state === 'dead') return;
    this.hp = Math.max(0, this.hp - dmg);
    this.lastDamagedAt = elapsed;
    if (this.hp <= 0) this.die();
  }

  die() {
    if (this.state === 'dead') return;
    this.state = 'dead';
    this.destination = null;
    this.target = null;
    this.setSelected(false);
    this.deathElapsed = 0;
    this.onDeath();
  }

  // Override en la subclase (efectos, sonido, notificar managers…).
  onDeath() {}

  updateHealthBar(elapsed) {
    const p = this.parts;
    if (!p || !p.hbGroup) return;
    const frac = clamp(this.hp / this.maxHp, 0, 1);
    p.hbFill.scale.x = frac;
    p.hbFill.material.color.setHex(frac < 0.3 ? 0xff4f5e : 0x59e07a);
    const show = this.selected || (elapsed - this.lastDamagedAt < 3.2);
    p.hbGroup.visible = show;
    if (show) {
      p.hbGroup.position.copy(this.mesh.position);
      p.hbGroup.position.y += this.hbHeight;
      p.hbGroup.quaternion.copy(camera.quaternion);
    }
  }

  // Devuelve true cuando ya terminó de "hundirse" y puede quitarse del mundo.
  updateDeathFade(dt) {
    this.deathElapsed += dt;
    const t = clamp(this.deathElapsed / 0.9, 0, 1);
    this.mesh.rotation.z = lerp(this.mesh.rotation.z, Math.PI / 2, t * 0.28);
    this.mesh.position.y = lerp(this.mesh.position.y, this.mesh.position.y - 0.05, 0.02);
    return this.deathElapsed > 3.2 && !this._removed;
  }
}
