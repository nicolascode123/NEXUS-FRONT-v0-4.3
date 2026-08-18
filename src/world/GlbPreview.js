/* ======================================================================
   src/world/GlbPreview.js
   ----------------------------------------------------------------------
   Carga y prueba de assets 3D GLB. Ported de js/asset-loader.js (v0.2).
   Sigue siendo una prueba aislada: el soldado real que combate
   (entities/Unit.js) todavía usa el modelo de primitivas
   (soldierMesh.js), no este .glb. Sustituir uno por otro es justamente
   el primer punto pendiente de la v0.4 (ver README de este proyecto).
   Se corrige un detalle de v0.2: el comentario decía "delante del
   Centro de Mando" pero la posición de prueba no estaba cerca de él;
   aquí sí lo está.
   ====================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { scene } from '../core/SceneSetup.js';
import { getTerrainHeight } from './TerrainSystem.js';
import { PLAYER_BASE_POS } from '../data/mapSites.js';

const gltfLoader = new GLTFLoader();
let mixer = null;
const clips = {};

export function loadGlbPreview() {
  gltfLoader.load(
    'assets/models/nexus_soldier.glb',
    (gltf) => {
      const model = gltf.scene;
      model.scale.setScalar(1);
      model.traverse((child) => {
        if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; }
      });

      const x = PLAYER_BASE_POS.x + 12, z = PLAYER_BASE_POS.z + 2;
      model.position.set(x, getTerrainHeight(x, z), z);
      scene.add(model);

      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(model);
        gltf.animations.forEach((clip) => { clips[clip.name] = mixer.clipAction(clip); });
        console.log('Animaciones del soldado GLB:', gltf.animations.map((c) => c.name));
        const idle = clips['Idle'] || clips['idle'] || mixer.clipAction(gltf.animations[0]);
        if (idle) idle.reset().play();
      }
      console.log('NEXUS SOLDIER (GLB) cargado correctamente:', gltf);
    },
    undefined,
    (error) => console.error('ERROR cargando assets/models/nexus_soldier.glb:', error)
  );
}

export function updateGlbPreview(dt) {
  if (mixer) mixer.update(dt);
}
