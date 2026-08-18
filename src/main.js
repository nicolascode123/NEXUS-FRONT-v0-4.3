/* ======================================================================
   src/main.js
   ----------------------------------------------------------------------
   Punto de entrada (ES module, cargado desde index.html). En v0.2 el
   "orden importa" se resolvía a mano con <script> secuenciales; aquí lo
   resuelve el propio grafo de imports de cada módulo. Este archivo:
     1. importa los sistemas de mundo (generan su propia geometría al
        cargarse: terreno, río, cielo, vegetación, nodos de recurso),
     2. despliega el estado inicial de la partida (bases, ejércitos),
     3. conecta la UI con los managers,
     4. ejecuta el bucle principal.
   ====================================================================== */
import * as THREE from 'three';
import './styles/style.css';

import { renderer, scene, camera } from './core/SceneSetup.js';
import { riverMesh } from './world/TerrainSystem.js';
import { updateSky } from './world/SkySystem.js';
import './world/VegetationSystem.js'; // solo efecto de carga: siembra árboles/rocas/arbustos
import { spawnResourceNodes, updateResourceNodes } from './world/ResourceNodeSystem.js';
import { loadGlbPreview, updateGlbPreview } from './world/GlbPreview.js';
import { PLAYER_SPAWN, ENEMY_SPAWN, PLAYER_BASE_POS, ENEMY_BASE_POS } from './data/mapSites.js';

import { unitManager } from './managers/UnitManager.js';
import { buildingManager } from './managers/BuildingManager.js';
import { gatherManager } from './managers/GatherManager.js';
import { selectionManager } from './managers/SelectionManager.js';
import { populationManager } from './managers/PopulationManager.js';
import { updateCamera } from './managers/CameraManager.js';
import { drawMinimap } from './managers/MinimapManager.js';
import { uiManager } from './managers/UIManager.js';
import { updateProjectiles, updateParticles, updatePings } from './managers/EffectsManager.js';
import { updateEnemyAI } from './ai/AIManager.js';
import { enemyBrain } from './ai/AIBrain.js';
import { recomputeVisibility, applyVisibilityToWorld, redrawFogTexture } from './managers/FogOfWarManager.js';

/* ---------------------------------------------------------------------
   ESTADO INICIAL DE LA PARTIDA
   --------------------------------------------------------------------- */
buildingManager.spawnBuilding('player', 'commandCenter', PLAYER_BASE_POS);
buildingManager.spawnBuilding('enemy', 'commandCenter', ENEMY_BASE_POS);
spawnResourceNodes();

function spawnGrid(kind, team, center, count, rowOffset = 0) {
  const cols = Math.ceil(Math.sqrt(count));
  let idx = 0;
  for (let r = 0; r < Math.ceil(count / cols) && idx < count; r++) {
    for (let c = 0; c < cols && idx < count; c++, idx++) {
      const x = center.x + (c - (cols - 1) / 2) * 2.1;
      const z = center.z + r * 2.1 + rowOffset;
      const pos = new THREE.Vector3(x, 0, z);
      const unit = kind === 'worker' ? unitManager.spawnWorker(team, pos) : unitManager.spawnSoldier(team, pos);
      // Despliegue inicial: se reserva población directamente (fuera
      // de una cola de producción, así que nadie más la reserva).
      populationManager.addUsed(team, unit.populationCost);
    }
  }
}
// El jugador arranca con una economía pequeña de verdad (sección 1:
// "INICIO -> economía básica ... pocas unidades"), no con un ejército
// de 10 estático como en v0.2.
spawnGrid('worker', 'player', PLAYER_SPAWN, 4, -3);
spawnGrid('soldier', 'player', PLAYER_SPAWN, 4, 0);
// El enemigo arranca en igualdad de condiciones — también con
// economía propia (Fase 8 del documento maestro: AIEconomy la hace
// crecer sola desde acá, ver ai/AIBrain.js).
spawnGrid('worker', 'enemy', ENEMY_SPAWN, 4, -3);
spawnGrid('soldier', 'enemy', ENEMY_SPAWN, 4, 0);

loadGlbPreview();
uiManager.init();
// Primer cálculo de niebla sincrónico (no esperar al primer intervalo
// del bucle) para que no haya ni un cuadro donde se vea todo el mapa
// sin descubrir antes de que la niebla "prenda".
recomputeVisibility();
applyVisibilityToWorld();
redrawFogTexture();

/* ---------------------------------------------------------------------
   PANTALLA DE CARGA
   --------------------------------------------------------------------- */
const loadingEl = document.getElementById('loading');
const loadingBar = document.getElementById('loading-bar');
const loadingSub = document.getElementById('loading-sub');
let loadingProgress = 0;
const loadingSteps = ['Generando terreno', 'Sembrando vegetación', 'Colocando recursos', 'Desplegando unidades', 'Calibrando cámara', 'Listo'];

function tickLoading() {
  loadingProgress += 1;
  const stepIdx = Math.min(loadingSteps.length - 1, Math.floor(loadingProgress / 3.5));
  loadingSub.textContent = loadingSteps[stepIdx];
  loadingBar.style.width = Math.min(100, loadingProgress * 5) + '%';
  if (loadingProgress < 20) {
    requestAnimationFrame(tickLoading);
  } else {
    loadingEl.style.opacity = '0';
    setTimeout(() => { loadingEl.style.display = 'none'; }, 720);
    const hint = document.getElementById('hint');
    hint.style.opacity = '1';
    setTimeout(() => { hint.style.opacity = '0'; }, 4200);
  }
}
tickLoading();

/* ---------------------------------------------------------------------
   BUCLE PRINCIPAL
   --------------------------------------------------------------------- */
const clock = new THREE.Clock();
let frameCount = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;

  updateCamera(dt);
  updateGlbPreview(dt);
  updateSky(dt);

  riverMesh.position.y = Math.sin(elapsed * 1.4) * 0.03;
  riverMesh.material.opacity = 0.80 + Math.sin(elapsed * 0.9) * 0.05;

  updateResourceNodes(dt, elapsed);
  unitManager.updateAll(dt, elapsed);
  gatherManager.update(dt, unitManager.workers.player);
  gatherManager.update(dt, unitManager.workers.enemy);
  buildingManager.update(dt);
  updateEnemyAI(dt);
  enemyBrain.update(dt);
  updateProjectiles(dt, elapsed);
  updateParticles(dt);
  updatePings(dt);

  frameCount++;
  if (frameCount % 9 === 0) { recomputeVisibility(); applyVisibilityToWorld(); redrawFogTexture(); }
  if (frameCount % 3 === 0) drawMinimap();
  if (frameCount % 15 === 0) uiManager.refreshResourceUI();
  // el panel de selección puede mostrar cifras que cambian sin que la
  // selección cambie (vida en combate, progreso de construcción/cola) —
  // se refresca a baja frecuencia para no golpear el DOM cada frame.
  if (frameCount % 15 === 0 && (selectionManager.currentSelection.length > 0 || selectionManager.selectedBuilding)) {
    uiManager.refreshUnitPanel();
  }

  renderer.render(scene, camera);
}
animate();

// Aviso de reconstrucción de población si el jugador queda topado justo
// al cargar (no debería pasar con los valores por defecto, pero si se
// cambian los datos de partida en el futuro, mejor que avise en vez de
// fallar en silencio).
if (populationManager.isCapped('player')) {
  uiManager.showAlert('Población al límite', 'warn');
}
