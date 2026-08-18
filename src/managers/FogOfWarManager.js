/* ======================================================================
   src/managers/FogOfWarManager.js
   ----------------------------------------------------------------------
   NUEVO. Secciones 17 y 35: "La IA no debe conocer mágicamente todo el
   mapa" — y tampoco el jugador debería ver la base enemiga entera desde
   el minuto uno. Esta primera versión es deliberadamente asimétrica:
   OCULTA al enemigo del JUGADOR (unidades/edificios/nodos fuera de
   visión), pero la IA enemiga sigue viendo todo el mapa como antes (es
   la misma simplificación de siempre — la "memoria de IA" real de la
   sección 18, donde la IA también pierde omnisciencia y tiene que
   recordar/olvidar, es la evolución natural de esto y queda para la
   próxima pasada).

   Tres estados por celda (visión del jugador):
     UNKNOWN   -> nunca se vio. Negro opaco, nada se dibuja.
     EXPLORED  -> se vio alguna vez. Terreno atenuado; los EDIFICIOS
                  enemigos siguen mostrándose (son estáticos, "ya sé
                  que están ahí"), pero las UNIDADES enemigas no (se
                  mueven, no tiene sentido seguir viéndolas sin visión).
     VISIBLE   -> hay algo del jugador viéndolo ahora mismo. Todo se
                  dibuja con normalidad.

   Se renderiza como una grilla de celdas instanciadas (InstancedMesh),
   cada una ubicada con la misma fórmula de posición que ya usan los
   nodos de recurso / vegetación / pathfinding — no con un plano único
   + textura UV + rotación (esa combinación fue la que salió mal la
   primera vez: la niebla tapaba también al jugador, por una mala
   orientación difícil de razonar bien sin poder ver el resultado
   renderizado en este entorno).
   ====================================================================== */
import * as THREE from 'three';
import { scene } from '../core/SceneSetup.js';
import { MAP_SIZE, MAP_HALF, FOW_GRID_SEG } from '../core/constants.js';
import { clamp } from '../core/mathUtils.js';
import { unitManager } from './UnitManager.js';
import { buildingManager } from './BuildingManager.js';
import { resourceNodes } from '../world/ResourceNodeSystem.js';

const DIM = FOW_GRID_SEG;
const CELL = MAP_SIZE / DIM;

export const UNKNOWN = 0, EXPLORED = 1, VISIBLE = 2;
const state = new Uint8Array(DIM * DIM); // visión del EQUIPO JUGADOR

function idx(gx, gz) { return gz * DIM + gx; }
function worldToGrid(x, z) {
  const gx = clamp(Math.floor((x + MAP_HALF) / CELL), 0, DIM - 1);
  const gz = clamp(Math.floor((z + MAP_HALF) / CELL), 0, DIM - 1);
  return [gx, gz];
}

export function stateAt(x, z) {
  const [gx, gz] = worldToGrid(x, z);
  return state[idx(gx, gz)];
}
export function isVisible(x, z) { return stateAt(x, z) === VISIBLE; }
export function isExplored(x, z) { return stateAt(x, z) >= EXPLORED; }

function markCircle(cx, cz, radius, value) {
  const [gcx, gcz] = worldToGrid(cx, cz);
  const r = Math.ceil(radius / CELL) + 1;
  const r2 = radius * radius;
  for (let gz = gcz - r; gz <= gcz + r; gz++) {
    if (gz < 0 || gz >= DIM) continue;
    for (let gx = gcx - r; gx <= gcx + r; gx++) {
      if (gx < 0 || gx >= DIM) continue;
      const wx = -MAP_HALF + (gx + 0.5) * CELL, wz = -MAP_HALF + (gz + 0.5) * CELL;
      const dx = wx - cx, dz = wz - cz;
      if (dx * dx + dz * dz <= r2) state[idx(gx, gz)] = Math.max(state[idx(gx, gz)], value);
    }
  }
}

// Recalcula qué ve el jugador ahora mismo. Se llama a intervalos (ver
// main.js), no cada cuadro — la visión no cambia tan rápido como para
// justificar el costo (sección 67: "no ejecutar toda la lógica pesada
// en cada frame").
export function recomputeVisibility() {
  for (let i = 0; i < state.length; i++) if (state[i] === VISIBLE) state[i] = EXPLORED;

  const sources = [
    ...unitManager.soldiers.player.filter((u) => u.state !== 'dead'),
    ...unitManager.workers.player.filter((u) => u.state !== 'dead'),
    ...buildingManager.buildings.player.filter((b) => !b.underConstruction),
  ];
  for (const s of sources) {
    const vr = s.visionRange ?? s.data?.visionRange ?? 14;
    markCircle(s.mesh.position.x, s.mesh.position.z, vr, VISIBLE);
  }
}

// Aplica el resultado a lo que realmente se ve en pantalla: unidades
// enemigas solo si hay visión ahora mismo; edificios enemigos y nodos
// de recurso una vez explorados (son estáticos, sección 6/50).
export function applyVisibilityToWorld() {
  for (const u of unitManager.soldiers.enemy.concat(unitManager.workers.enemy)) {
    if (u.state === 'dead') continue; // el fundido de muerte ya maneja su propia visibilidad
    const v = isVisible(u.mesh.position.x, u.mesh.position.z);
    u.mesh.visible = v;
    // el collider es un hijo aparte del grupo (ver entities/meshes/*) —
    // se oculta también de forma explícita para que el raycast de
    // selección/ataque (SelectionManager) no pueda "verlo" ni acertarle
    // a algo que no se está mostrando en pantalla.
    if (u.parts.collider) u.parts.collider.visible = v;
    if (u.parts.hbGroup) u.parts.hbGroup.visible = u.parts.hbGroup.visible && v;
  }
  for (const b of buildingManager.buildings.enemy) {
    const v = isExplored(b.mesh.position.x, b.mesh.position.z);
    b.mesh.visible = v;
    if (b.parts.collider) b.parts.collider.visible = v;
    if (b.parts.hbGroup) b.parts.hbGroup.visible = b.parts.hbGroup.visible && v;
  }
  for (const n of resourceNodes) {
    const v = isExplored(n.position.x, n.position.z);
    n.mesh.visible = v;
    if (n.collider) n.collider.visible = v;
  }
}

/* ----------------------------------------------------------------------
   render — una celda de niebla = una instancia de un mismo quad chico,
   ubicada con la MISMA fórmula de mundo que ya usan (con resultado
   comprobado) los nodos de recurso, la vegetación y el pathfinding:
   "-MAP_HALF + (g + 0.5) * CELL". Nada de plano único + textura UV +
   rotación: esa combinación es justo lo que salió mal la primera vez
   (difícil de razonar bien sin poder ver el resultado renderizado), así
   que se cambia por algo geométricamente mucho más directo de verificar.
   ---------------------------------------------------------------------- */
const FOG_Y = 12;
const cellGeo = new THREE.PlaneGeometry(CELL * 1.04, CELL * 1.04); // 4% de más para que no queden costuras
cellGeo.rotateX(-Math.PI / 2); // se "acuesta" una sola vez, en la geometría — no en cada instancia
const cellMat = new THREE.MeshBasicMaterial({
  color: 0x05080b, transparent: true, opacity: 0.92, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
});
const fogInstances = new THREE.InstancedMesh(cellGeo, cellMat, DIM * DIM);
fogInstances.renderOrder = 100;
fogInstances.name = 'fogOfWarCells';
scene.add(fogInstances);

const UNKNOWN_COLOR = new THREE.Color(0x05080b);
const EXPLORED_COLOR = new THREE.Color(0x2a3238);
const _dummy = new THREE.Object3D();

export function redrawFogTexture() {
  for (let gz = 0; gz < DIM; gz++) {
    for (let gx = 0; gx < DIM; gx++) {
      const i = idx(gx, gz);
      const s = state[i];
      const wx = -MAP_HALF + (gx + 0.5) * CELL, wz = -MAP_HALF + (gz + 0.5) * CELL;
      _dummy.position.set(wx, FOG_Y, wz);
      // VISIBLE: se degenera la instancia a escala 0 — desaparece del
      // todo, se ve el terreno/unidades de abajo sin nada encima.
      const scale = s === VISIBLE ? 0 : 1;
      _dummy.scale.set(scale, scale, scale);
      _dummy.updateMatrix();
      fogInstances.setMatrixAt(i, _dummy.matrix);
      fogInstances.setColorAt(i, s === EXPLORED ? EXPLORED_COLOR : UNKNOWN_COLOR);
    }
  }
  fogInstances.instanceMatrix.needsUpdate = true;
  if (fogInstances.instanceColor) fogInstances.instanceColor.needsUpdate = true;
}
