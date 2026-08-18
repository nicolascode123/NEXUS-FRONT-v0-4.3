/* ======================================================================
   src/managers/PathfindingManager.js
   ----------------------------------------------------------------------
   NUEVO. Hasta ahora (v0.3 inicial) el movimiento era en línea recta:
   una unidad podía intentar atravesar un edificio. Esto reemplaza eso
   por una grilla de navegación real (sección 58: "El sistema de
   navegación debe soportar: grupos, obstáculos, edificios, terreno...").

   Qué bloquea una celda:
     - Pendiente del terreno demasiado pronunciada.
     - El área que ocupa un edificio (se marca al construirse).
   Qué NO bloquea (a propósito, ver nota más abajo):
     - El río. Todavía no existen unidades navales ni transporte
       (sección 36: eso es una mecánica futura) — bloquear el río
       partiría el mapa en dos mitades inalcanzables entre sí, porque
       cruza el mapa de punta a punta separando ambas bases.

   API pública:
     findPath(fromVec3, toVec3) -> Vector3[] | null
     blockFootprint(x, z, radius) / unblockFootprint(x, z, radius)
     isWalkable(x, z) -> bool
   ====================================================================== */
import * as THREE from 'three';
import { MAP_SIZE, MAP_HALF, PATH_GRID_SEG } from '../core/constants.js';
import { clamp } from '../core/mathUtils.js';
import { getTerrainHeight } from '../world/TerrainSystem.js';

const CELL = MAP_SIZE / PATH_GRID_SEG;
const DIM = PATH_GRID_SEG; // celdas por lado
const SLOPE_LIMIT = 3.6;   // diferencia de altura máxima entre celdas vecinas para considerarse transitable

// walkable[i] = terreno OK (calculado una vez). blocked[i] = obstáculo
// dinámico (edificios) superpuesto encima — se separan para poder
// desbloquear un edificio sin tener que recalcular la pendiente.
const walkable = new Uint8Array(DIM * DIM);
const blockCount = new Int16Array(DIM * DIM); // contador, no booleano: dos edificios superpuestos no deben desbloquearse el uno al otro

function idx(gx, gz) { return gz * DIM + gx; }
function worldToGrid(x, z) {
  const gx = Math.floor((x + MAP_HALF) / CELL);
  const gz = Math.floor((z + MAP_HALF) / CELL);
  return [clamp(gx, 0, DIM - 1), clamp(gz, 0, DIM - 1)];
}
function gridToWorld(gx, gz) {
  return new THREE.Vector3(-MAP_HALF + (gx + 0.5) * CELL, 0, -MAP_HALF + (gz + 0.5) * CELL);
}
function cellFree(gx, gz) {
  if (gx < 0 || gz < 0 || gx >= DIM || gz >= DIM) return false;
  const i = idx(gx, gz);
  return walkable[i] === 1 && blockCount[i] === 0;
}

(function buildSlopeGrid() {
  const heights = new Float32Array((DIM + 1) * (DIM + 1));
  for (let j = 0; j <= DIM; j++) {
    for (let i = 0; i <= DIM; i++) {
      heights[j * (DIM + 1) + i] = getTerrainHeight(-MAP_HALF + i * CELL, -MAP_HALF + j * CELL);
    }
  }
  const h = (i, j) => heights[j * (DIM + 1) + i];
  for (let gz = 0; gz < DIM; gz++) {
    for (let gx = 0; gx < DIM; gx++) {
      const h00 = h(gx, gz), h10 = h(gx + 1, gz), h01 = h(gx, gz + 1), h11 = h(gx + 1, gz + 1);
      const maxH = Math.max(h00, h10, h01, h11), minH = Math.min(h00, h10, h01, h11);
      walkable[idx(gx, gz)] = (maxH - minH) <= SLOPE_LIMIT ? 1 : 0;
    }
  }
})();

export function isWalkable(x, z) {
  const [gx, gz] = worldToGrid(x, z);
  return cellFree(gx, gz);
}

function setBlocked(gx, gz, delta) {
  if (gx < 0 || gz < 0 || gx >= DIM || gz >= DIM) return;
  const i = idx(gx, gz);
  blockCount[i] = Math.max(0, blockCount[i] + delta);
}

function forEachCellInRadius(x, z, radius, cb) {
  const [cgx, cgz] = worldToGrid(x, z);
  const r = Math.ceil(radius / CELL) + 1;
  for (let gz = cgz - r; gz <= cgz + r; gz++) {
    for (let gx = cgx - r; gx <= cgx + r; gx++) {
      if (gx < 0 || gz < 0 || gx >= DIM || gz >= DIM) continue;
      const c = gridToWorld(gx, gz);
      if (Math.hypot(c.x - x, c.z - z) <= radius) cb(gx, gz);
    }
  }
}

export function blockFootprint(x, z, radius) { forEachCellInRadius(x, z, radius, (gx, gz) => setBlocked(gx, gz, 1)); }
export function unblockFootprint(x, z, radius) { forEachCellInRadius(x, z, radius, (gx, gz) => setBlocked(gx, gz, -1)); }

// Si la celda pedida está bloqueada (típicamente porque el punto cae
// dentro de un edificio — el caso normal al ir a depositar recursos o
// a ayudar a construir), busca la celda libre más cercana en anillos
// crecientes en vez de fallar. Devuelve null si no hay ninguna cerca.
function nearestFreeCell(gx, gz, maxRing = 12) {
  if (cellFree(gx, gz)) return [gx, gz];
  for (let r = 1; r <= maxRing; r++) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; // solo el borde del anillo
        const nx = gx + dx, nz = gz + dz;
        if (cellFree(nx, nz)) return [nx, nz];
      }
    }
  }
  return null;
}

/* ---------------------------- A* ---------------------------- */
const NEI = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
];

class MinHeap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(item) {
    const a = this.a; a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].f <= a[i].f) break;
      [a[p], a[i]] = [a[i], a[p]]; i = p;
    }
  }
  pop() {
    const a = this.a; const top = a[0]; const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1; let s = i;
        if (l < a.length && a[l].f < a[s].f) s = l;
        if (r < a.length && a[r].f < a[s].f) s = r;
        if (s === i) break;
        [a[s], a[i]] = [a[i], a[s]]; i = s;
      }
    }
    return top;
  }
}

function octile(ax, az, bx, bz) {
  const dx = Math.abs(ax - bx), dz = Math.abs(az - bz);
  return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
}

function gridAStar(sx, sz, tx, tz) {
  if (sx === tx && sz === tz) return [[sx, sz]];
  const open = new MinHeap();
  const key = (x, z) => z * DIM + x;
  const gScore = new Map();
  const cameFrom = new Map();
  const closed = new Set();

  gScore.set(key(sx, sz), 0);
  open.push({ x: sx, z: sz, f: octile(sx, sz, tx, tz) });

  let iterations = 0;
  const MAX_ITER = 8000; // cota de seguridad: nunca colgar el hilo principal por un destino inalcanzable

  while (open.size > 0 && iterations++ < MAX_ITER) {
    const cur = open.pop();
    const ck = key(cur.x, cur.z);
    if (closed.has(ck)) continue;
    closed.add(ck);
    if (cur.x === tx && cur.z === tz) {
      const path = [[cur.x, cur.z]];
      let k = ck;
      while (cameFrom.has(k)) {
        const [px, pz] = cameFrom.get(k);
        path.push([px, pz]);
        k = key(px, pz);
      }
      return path.reverse();
    }
    const curG = gScore.get(ck);
    for (const [dx, dz, cost] of NEI) {
      const nx = cur.x + dx, nz = cur.z + dz;
      if (!cellFree(nx, nz)) continue;
      // evita "cortar" la esquina de dos celdas bloqueadas en diagonal
      if (dx !== 0 && dz !== 0 && (!cellFree(cur.x + dx, cur.z) || !cellFree(cur.x, cur.z + dz))) continue;
      const nk = key(nx, nz);
      if (closed.has(nk)) continue;
      const ng = curG + cost;
      if (ng < (gScore.get(nk) ?? Infinity)) {
        gScore.set(nk, ng);
        cameFrom.set(nk, [cur.x, cur.z]);
        open.push({ x: nx, z: nz, f: ng + octile(nx, nz, tx, tz) });
      }
    }
  }
  return null; // sin ruta (o se pasó de MAX_ITER — mapa efectivamente inalcanzable para fines prácticos)
}

// Bresenham en la grilla: ¿hay línea de vista libre de obstáculos entre
// dos celdas? Se usa para "estirar" el camino y sacarle el efecto
// escalera del A* en grilla (sección 58 lo pide implícitamente al
// hablar de navegación "adecuada al motor", no una grilla cruda).
function hasLineOfSight(x0, z0, x1, z1) {
  let dx = Math.abs(x1 - x0), dz = Math.abs(z1 - z0);
  let x = x0, z = z0;
  const sx = x0 < x1 ? 1 : -1, sz = z0 < z1 ? 1 : -1;
  let err = dx - dz;
  while (true) {
    if (!cellFree(x, z)) return false;
    if (x === x1 && z === z1) break;
    const e2 = 2 * err;
    if (e2 > -dz) { err -= dz; x += sx; }
    if (e2 < dx) { err += dx; z += sz; }
  }
  return true;
}

function smoothPath(cells) {
  if (cells.length <= 2) return cells;
  const out = [cells[0]];
  let anchor = 0;
  for (let i = 2; i < cells.length; i++) {
    const [ax, az] = cells[anchor];
    const [bx, bz] = cells[i];
    if (!hasLineOfSight(ax, az, bx, bz)) {
      out.push(cells[i - 1]);
      anchor = i - 1;
    }
  }
  out.push(cells[cells.length - 1]);
  return out;
}

export function findPath(fromVec3, toVec3) {
  let [sx, sz] = worldToGrid(fromVec3.x, fromVec3.z);
  let [tx, tz] = worldToGrid(toVec3.x, toVec3.z);

  const freeStart = nearestFreeCell(sx, sz);
  const freeTarget = nearestFreeCell(tx, tz);
  if (!freeStart || !freeTarget) return null;
  [sx, sz] = freeStart; [tx, tz] = freeTarget;

  const raw = gridAStar(sx, sz, tx, tz);
  if (!raw) return null;
  const smoothed = smoothPath(raw);
  const waypoints = smoothed.map(([gx, gz]) => gridToWorld(gx, gz));
  // el último waypoint es el centro de celda más cercano al destino real,
  // no el punto exacto pedido — se reemplaza por el punto real para que
  // el criterio de "llegada" (arrivalThreshold) siga siendo preciso.
  waypoints[waypoints.length - 1] = new THREE.Vector3(toVec3.x, 0, toVec3.z);
  return waypoints;
}
