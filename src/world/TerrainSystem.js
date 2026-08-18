/* ======================================================================
   src/world/TerrainSystem.js
   ----------------------------------------------------------------------
   Terreno procedural (alturas + color por vértice) y el río. Ported de
   js/terrain.js (v0.2), separado de cielo/nubes (SkySystem.js) y
   vegetación (VegetationSystem.js). Expone getTerrainHeight() e
   inExclusionZone(), que usan casi todos los demás sistemas del mundo.
   ====================================================================== */
import * as THREE from 'three';
import { scene } from '../core/SceneSetup.js';
import { MAP_SIZE, MAP_HALF, TERRAIN_SEG, HILL_AMP } from '../core/constants.js';
import { clamp, lerp, smoothstep, fbm, lerpColor } from '../core/mathUtils.js';
import { PLAYER_SPAWN, ENEMY_SPAWN, PLAYER_BASE_POS, ENEMY_BASE_POS, RIVER_POINTS } from '../data/mapSites.js';
import { RESOURCE_NODE_SITES } from '../data/mapSites.js';

/* ---------------------------- río ---------------------------- */
const RIVER_CURVE = new THREE.SplineCurve(RIVER_POINTS);
const RIVER_SAMPLES = RIVER_CURVE.getPoints(60);
const RIVER_WIDTH = 8.5;
const RIVER_BED = -2.4;

function distToRiver(x, z) {
  let best = 1e9;
  for (let i = 0; i < RIVER_SAMPLES.length; i++) {
    const p = RIVER_SAMPLES[i];
    const dx = x - p.x, dz = z - p.y;
    const d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

function flattenFactor(x, z) {
  const dPlayer = Math.hypot(x - PLAYER_SPAWN.x, z - PLAYER_SPAWN.z);
  const dEnemy = Math.hypot(x - ENEMY_SPAWN.x, z - ENEMY_SPAWN.z);
  const dPBase = Math.hypot(x - PLAYER_BASE_POS.x, z - PLAYER_BASE_POS.z);
  const dEBase = Math.hypot(x - ENEMY_BASE_POS.x, z - ENEMY_BASE_POS.z);
  const fp = 1 - smoothstep(14, 34, dPlayer);
  const fe = 1 - smoothstep(14, 34, dEnemy);
  const fpb = 1 - smoothstep(10, 26, dPBase);
  const feb = 1 - smoothstep(10, 26, dEBase);
  return clamp(Math.max(fp, fe, fpb, feb), 0, 1);
}

/* ---------------------------- alturas ---------------------------- */
function computeHeight(x, z) {
  let h = fbm((x + 1200) * 0.014, (z + 1200) * 0.014, 5) * HILL_AMP;
  h += (fbm((x + 300) * 0.05, (z + 300) * 0.05, 3) - 0.5) * 1.1;
  const flat = flattenFactor(x, z);
  h *= (1 - flat * 0.92);
  const rd = distToRiver(x, z);
  if (rd < RIVER_WIDTH + 3) {
    const t = 1 - smoothstep(RIVER_WIDTH - 2, RIVER_WIDTH + 3, rd);
    h = lerp(h, RIVER_BED, t * t);
  }
  return h;
}

/* ---------------------------- colores ---------------------------- */
const GRASS_A = { r: 0.16, g: 0.36, b: 0.15 };
const GRASS_B = { r: 0.27, g: 0.48, b: 0.20 };
const DIRT = { r: 0.40, g: 0.31, b: 0.19 };
const SAND = { r: 0.58, g: 0.52, b: 0.36 };
const ROCKC = { r: 0.42, g: 0.42, b: 0.44 };

function computeColor(x, z, h) {
  const patch = fbm(x * 0.045 + 50, z * 0.045 - 30, 3);
  let col = lerpColor(GRASS_A, GRASS_B, patch);
  if (patch > 0.60) col = lerpColor(col, DIRT, clamp((patch - 0.60) / 0.30, 0, 1));
  const slopeN = fbm(x * 0.1, z * 0.1, 2);
  if (slopeN > 0.78) col = lerpColor(col, ROCKC, clamp((slopeN - 0.78) / 0.22, 0, 1) * 0.6);
  const rd = distToRiver(x, z);
  if (rd < RIVER_WIDTH + 5) {
    const t = clamp(1 - (rd - RIVER_WIDTH) / 5, 0, 1);
    col = lerpColor(col, SAND, t * 0.85);
  }
  const hb = clamp(h / HILL_AMP, -1, 1);
  if (hb > 0) col = lerpColor(col, { r: col.r * 1.25, g: col.g * 1.2, b: col.b * 1.15 }, hb * 0.35);
  else col = lerpColor(col, { r: col.r * 0.75, g: col.g * 0.78, b: col.b * 0.8 }, -hb * 0.3);
  return col;
}

/* ---------------------------- malla del terreno ---------------------------- */
const heightMap = new Float32Array((TERRAIN_SEG + 1) * (TERRAIN_SEG + 1));

function buildTerrain() {
  const segs = TERRAIN_SEG;
  const positions = [], colors = [], uvs = [], indices = [];
  for (let j = 0; j <= segs; j++) {
    for (let i = 0; i <= segs; i++) {
      const x = -MAP_HALF + (i / segs) * MAP_SIZE;
      const z = -MAP_HALF + (j / segs) * MAP_SIZE;
      const h = computeHeight(x, z);
      heightMap[j * (segs + 1) + i] = h;
      positions.push(x, h, z);
      uvs.push(i / segs, j / segs);
      const c = computeColor(x, z, h);
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < segs; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * (segs + 1) + i, b = a + 1, c = a + segs + 1, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.02 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}
export const terrainMesh = buildTerrain();
scene.add(terrainMesh);

export function getTerrainHeight(x, z) {
  const segs = TERRAIN_SEG;
  let gx = ((x + MAP_HALF) / MAP_SIZE) * segs;
  let gz = ((z + MAP_HALF) / MAP_SIZE) * segs;
  gx = clamp(gx, 0, segs - 0.0001);
  gz = clamp(gz, 0, segs - 0.0001);
  const ix = Math.floor(gx), iz = Math.floor(gz);
  const fx = gx - ix, fz = gz - iz;
  const w = segs + 1;
  const h00 = heightMap[iz * w + ix];
  const h10 = heightMap[iz * w + ix + 1];
  const h01 = heightMap[(iz + 1) * w + ix];
  const h11 = heightMap[(iz + 1) * w + ix + 1];
  const hx0 = lerp(h00, h10, fx);
  const hx1 = lerp(h01, h11, fx);
  return lerp(hx0, hx1, fz);
}

/* ---------------------------- río (malla de agua) ---------------------------- */
function buildRiver() {
  const N = 70;
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const p = RIVER_CURVE.getPointAt(t);
    const tan = RIVER_CURVE.getTangentAt(t);
    const nrm = new THREE.Vector2(-tan.y, tan.x).normalize();
    const wobble = 1 + Math.sin(t * 30) * 0.12;
    const halfW = (RIVER_WIDTH * 0.72) * wobble;
    const lx = p.x + nrm.x * halfW, lz = p.y + nrm.y * halfW;
    const rx = p.x - nrm.x * halfW, rz = p.y - nrm.y * halfW;
    positions.push(lx, RIVER_BED + 0.55, lz);
    positions.push(rx, RIVER_BED + 0.55, rz);
    uvs.push(0, t * 12); uvs.push(1, t * 12);
  }
  for (let i = 0; i < N - 1; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    indices.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x2f7fb0, transparent: true, opacity: 0.82, roughness: 0.15, metalness: 0.15,
    envMapIntensity: 0.6,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'river';
  return mesh;
}
export const riverMesh = buildRiver();
scene.add(riverMesh);
export { RIVER_SAMPLES };

/* ---------------------------- zonas de exclusión ---------------------------- */
// Usado por vegetación (no plantar árboles encima de bases/río/nodos) y por
// cualquier sistema futuro que necesite saber "aquí no se puede construir".
export function inExclusionZone(x, z) {
  if (distToRiver(x, z) < RIVER_WIDTH + 3.5) return true;
  if (flattenFactor(x, z) > 0.15) return true;
  if (Math.hypot(x, z) < 6) return true;
  for (let i = 0; i < RESOURCE_NODE_SITES.length; i++) {
    const s = RESOURCE_NODE_SITES[i];
    if (Math.hypot(x - s.x, z - s.z) < 6.5) return true;
  }
  return false;
}
