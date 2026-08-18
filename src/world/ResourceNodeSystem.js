/* ======================================================================
   src/world/ResourceNodeSystem.js
   ----------------------------------------------------------------------
   NUEVO en v0.3. Nodos de recurso en el mapa (minerales = cúmulos de
   cristal, energía = pilares luminosos). Un nodo es neutral: cualquier
   trabajador de cualquier bando puede recolectarlo. Se agota con el
   uso (sección 7: "agotamiento") y desaparece cuando llega a 0.

   No conoce nada de trabajadores ni de economía de jugador — solo
   expone gatherFromNode()/findNearestNode(), que usa managers/
   GatherManager.js.
   ====================================================================== */
import * as THREE from 'three';
import { scene } from '../core/SceneSetup.js';
import { TAU } from '../core/constants.js';
import { randRange } from '../core/mathUtils.js';
import { getTerrainHeight } from './TerrainSystem.js';
import { RESOURCE_NODE_SITES } from '../data/mapSites.js';
import { NODE_DEFAULTS } from '../data/resourceTypes.js';

let nextNodeId = 1;
export const resourceNodes = [];

/* ---------------------------- geometría ---------------------------- */
const mineralRockGeo = new THREE.DodecahedronGeometry(0.9, 0);
const mineralRockMat = new THREE.MeshStandardMaterial({ color: 0x4a4f57, roughness: 0.9, flatShading: true });
const crystalGeo = new THREE.OctahedronGeometry(0.55, 0);
const crystalMat = new THREE.MeshStandardMaterial({
  color: 0x8fd8ff, emissive: 0x2a6fa0, emissiveIntensity: 0.65, roughness: 0.25, metalness: 0.15,
});

function buildMineralMesh() {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(mineralRockGeo, mineralRockMat);
  rock.scale.set(1.5, 0.8, 1.5);
  rock.castShadow = true; rock.receiveShadow = true;
  g.add(rock);
  const shards = [];
  const count = 4 + Math.floor(Math.random() * 3);
  for (let i = 0; i < count; i++) {
    const shard = new THREE.Mesh(crystalGeo, crystalMat);
    const a = (i / count) * TAU + randRange(-0.2, 0.2);
    const r = randRange(0.25, 0.7);
    shard.position.set(Math.cos(a) * r, 0.35 + randRange(0, 0.35), Math.sin(a) * r);
    shard.scale.setScalar(randRange(0.55, 1.1));
    shard.rotation.set(randRange(-0.3, 0.3), randRange(0, TAU), randRange(-0.3, 0.3));
    shard.castShadow = true;
    g.add(shard);
    shards.push(shard);
  }
  return { group: g, shards };
}

const energyCoreGeo = new THREE.CylinderGeometry(0.28, 0.4, 2.4, 8);
const energyCoreMat = new THREE.MeshStandardMaterial({
  color: 0xffb454, emissive: 0xffb454, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.2,
});
const energyRingGeo = new THREE.TorusGeometry(0.7, 0.06, 6, 16);
const energyRingMat = new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.85 });

function buildEnergyMesh() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(mineralRockGeo, mineralRockMat);
  base.scale.set(1.1, 0.4, 1.1);
  base.castShadow = true; base.receiveShadow = true;
  g.add(base);
  const core = new THREE.Mesh(energyCoreGeo, energyCoreMat);
  core.position.y = 1.35;
  core.castShadow = true;
  g.add(core);
  const ring1 = new THREE.Mesh(energyRingGeo, energyRingMat);
  ring1.position.y = 0.9; ring1.rotation.x = Math.PI / 2;
  g.add(ring1);
  const ring2 = new THREE.Mesh(energyRingGeo, energyRingMat);
  ring2.position.y = 1.7; ring2.rotation.x = Math.PI / 2; ring2.scale.setScalar(0.7);
  g.add(ring2);
  const light = new THREE.PointLight(0xffb454, 0.9, 12);
  light.position.y = 1.6;
  g.add(light);
  return { group: g, core, ring1, ring2 };
}

/* ---------------------------- ciclo de vida ---------------------------- */
class ResourceNode {
  constructor(site) {
    const defaults = NODE_DEFAULTS[site.type];
    this.id = nextNodeId++;
    this.type = site.type;
    this.maxAmount = site.amount || defaults.amount;
    this.amount = this.maxAmount;
    this.position = new THREE.Vector3(site.x, 0, site.z);
    this.approachRange = 3.4;
    this.depleted = false;

    const built = site.type === 'minerals' ? buildMineralMesh() : buildEnergyMesh();
    this.visual = built;
    this.mesh = built.group;
    this.mesh.position.copy(this.position);
    this.mesh.position.y = getTerrainHeight(this.position.x, this.position.z);
    scene.add(this.mesh);

    // Collider propio (invisible) para el raycast de SelectionManager —
    // igual que con unidades/edificios, no se raycastea el grupo visual
    // directamente porque un THREE.Group no tiene geometría propia.
    const colliderGeo = new THREE.CylinderGeometry(1.6, 1.6, 2.6, 8);
    const collider = new THREE.Mesh(colliderGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }));
    collider.position.copy(this.mesh.position);
    collider.position.y += 1.1;
    collider.userData.resourceNode = this;
    scene.add(collider);
    this.collider = collider;
  }

  // Devuelve la cantidad realmente extraída (puede ser menor que
  // "amount" si el nodo se agota en este mismo golpe de recolección).
  gather(amount) {
    if (this.depleted) return 0;
    const taken = Math.min(amount, this.amount);
    this.amount -= taken;
    const frac = Math.max(0.15, this.amount / this.maxAmount);
    this.mesh.scale.setScalar(0.55 + frac * 0.45);
    if (this.amount <= 0) this._deplete();
    return taken;
  }

  _deplete() {
    this.depleted = true;
    scene.remove(this.mesh);
    scene.remove(this.collider);
    const idx = resourceNodes.indexOf(this);
    if (idx >= 0) resourceNodes.splice(idx, 1);
  }
}

export function spawnResourceNodes() {
  RESOURCE_NODE_SITES.forEach((site) => resourceNodes.push(new ResourceNode(site)));
}

export function findNearestNode(pos, type) {
  let best = null, bestD = Infinity;
  for (let i = 0; i < resourceNodes.length; i++) {
    const n = resourceNodes[i];
    if (n.type !== type || n.depleted) continue;
    const d = pos.distanceToSquared(n.position);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

export function updateResourceNodes(dt, elapsed) {
  for (let i = 0; i < resourceNodes.length; i++) {
    const n = resourceNodes[i];
    if (n.type === 'energy') {
      n.visual.core.rotation.y += dt * 0.6;
      n.visual.ring1.rotation.z += dt * 0.4;
      n.visual.ring2.rotation.z -= dt * 0.55;
    } else {
      n.mesh.position.y = getTerrainHeight(n.position.x, n.position.z) + Math.sin(elapsed * 1.2 + n.id) * 0.02;
    }
  }
}
