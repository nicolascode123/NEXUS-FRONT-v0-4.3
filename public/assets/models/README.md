# assets/models/

Actualmente casi vacío (solo `nexus_soldier.glb`, ver más abajo): todos
los modelos que sí se usan en el juego (soldados, trabajadores, Centro
de Mando, Cuartel, árboles, rocas...) se generan **proceduralmente**
con primitivas de Three.js en `src/entities/meshes/`
(`soldierMesh.js`, `workerMesh.js`, `buildingMeshes.js`) y en
`src/world/VegetationSystem.js`.

## `nexus_soldier.glb`

Es un modelo de prueba cargado por `src/world/GlbPreview.js` — se ve en
el mundo, cerca del Centro de Mando del jugador, pero **todavía no
reemplaza** al soldado de combate real (ese sigue siendo el de
primitivas de `soldierMesh.js`). Conectarlo es el primer punto del
roadmap de v0.4 (ver README principal del proyecto).

Si quieres reemplazar un modelo por uno real (`.glb`/`.gltf`):

1. Coloca el archivo aquí, en `assets/models/`.
2. Este proyecto ya usa `GLTFLoader` vía módulos ES
   (`import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'`,
   ver `src/world/GlbPreview.js` como ejemplo) — no hace falta añadir
   ningún `<script>` a `index.html`.
3. Para sustituir el soldado de combate: cambia `entities/Unit.js` para
   usar el modelo cargado en vez de `buildSoldierMesh()`, conservando
   las mismas partes que el resto del código espera
   (`legL`, `legR`, `armL`, `armR`, `weaponTip`, `collider`, `hbGroup`,
   `ring`) para que animación, selección y barra de vida sigan
   funcionando sin más cambios.
