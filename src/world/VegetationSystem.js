/* ======================================================================
   src/world/VegetationSystem.js
   ----------------------------------------------------------------------
   Dispersión de vegetación (árboles, arbustos, rocas, hierba) con
   InstancedMesh. Ported de la sección "vegetación" de js/terrain.js
   (v0.2). Usa inExclusionZone() de TerrainSystem para no plantar
   encima de bases, río o nodos de recurso.
   ====================================================================== */
import * as THREE from 'three';
import { scene } from '../core/SceneSetup.js';
import { TAU, MAP_HALF } from '../core/constants.js';
import { randRange } from '../core/mathUtils.js';
import { getTerrainHeight, inExclusionZone } from './TerrainSystem.js';

function scatterInstanced(geo, mat, count, scaleRange, tilt) {
  const inst = new THREE.InstancedMesh(geo, mat, count);
  inst.castShadow = true; inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let placed = 0, attempts = 0;
  while (placed < count && attempts < count * 20) {
    attempts++;
    const x = randRange(-MAP_HALF + 4, MAP_HALF - 4);
    const z = randRange(-MAP_HALF + 4, MAP_HALF - 4);
    if (inExclusionZone(x, z)) continue;
    const y = getTerrainHeight(x, z);
    const s = randRange(scaleRange[0], scaleRange[1]);
    dummy.position.set(x, y, z);
    dummy.rotation.set(tilt ? randRange(-0.06, 0.06) : 0, randRange(0, TAU), tilt ? randRange(-0.06, 0.06) : 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    inst.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  inst.count = placed;
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}

const vegGroup = new THREE.Group();

const trunkGeo = new THREE.CylinderGeometry(0.16, 0.26, 2.1, 6);
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5b4128, roughness: 1 });
const leafGeoBig = new THREE.ConeGeometry(1.35, 3.1, 7);
const leafMatA = new THREE.MeshStandardMaterial({ color: 0x2e6b34, roughness: 0.95, flatShading: true });
const leafMatB = new THREE.MeshStandardMaterial({ color: 0x3c8144, roughness: 0.95, flatShading: true });

function scatterTrees(count, leafMat) {
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const leaves = new THREE.InstancedMesh(leafGeoBig, leafMat, count);
  trunks.castShadow = leaves.castShadow = true;
  trunks.receiveShadow = leaves.receiveShadow = true;
  const dummyT = new THREE.Object3D(), dummyL = new THREE.Object3D();
  let placed = 0, attempts = 0;
  while (placed < count && attempts < count * 25) {
    attempts++;
    const x = randRange(-MAP_HALF + 6, MAP_HALF - 6);
    const z = randRange(-MAP_HALF + 6, MAP_HALF - 6);
    if (inExclusionZone(x, z)) continue;
    const y = getTerrainHeight(x, z);
    const s = randRange(0.7, 1.6);
    const rotY = randRange(0, TAU);
    dummyT.position.set(x, y + 1.05 * s, z);
    dummyT.rotation.set(0, rotY, 0);
    dummyT.scale.set(s, s, s);
    dummyT.updateMatrix();
    trunks.setMatrixAt(placed, dummyT.matrix);
    dummyL.position.set(x, y + 2.55 * s, z);
    dummyL.rotation.set(0, rotY, 0);
    dummyL.scale.set(s, s, s);
    dummyL.updateMatrix();
    leaves.setMatrixAt(placed, dummyL.matrix);
    placed++;
  }
  trunks.count = leaves.count = placed;
  trunks.instanceMatrix.needsUpdate = true;
  leaves.instanceMatrix.needsUpdate = true;
  vegGroup.add(trunks, leaves);
}
scatterTrees(70, leafMatA);
scatterTrees(50, leafMatB);

const bushGeo = new THREE.SphereGeometry(0.55, 7, 6);
const bushMat = new THREE.MeshStandardMaterial({ color: 0x3a7a3f, roughness: 1, flatShading: true });
vegGroup.add(scatterInstanced(bushGeo, bushMat, 140, [0.5, 1.1], false));

const rockGeo = new THREE.DodecahedronGeometry(1, 0);
const rockMat = new THREE.MeshStandardMaterial({ color: 0x777c82, roughness: 0.9, flatShading: true });
vegGroup.add(scatterInstanced(rockGeo, rockMat, 55, [0.4, 1.8], true));

const tuftGeo = new THREE.ConeGeometry(0.18, 0.5, 4);
const tuftMat = new THREE.MeshStandardMaterial({ color: 0x4c9a4e, roughness: 1, flatShading: true });
vegGroup.add(scatterInstanced(tuftGeo, tuftMat, 220, [0.6, 1.3], false));

scene.add(vegGroup);
