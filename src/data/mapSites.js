/* ======================================================================
   src/data/mapSites.js
   ----------------------------------------------------------------------
   Posiciones "de diseño" del mapa actual: dónde arrancan los ejércitos,
   dónde están los Centros de Mando y dónde aparecen los nodos de
   recurso. En v0.2 esto eran constantes sueltas dentro de terrain.js;
   separarlas como datos es lo que permite, más adelante, tener varios
   mapas (sección 91: "Nuevo mapa → nuevos datos") sin tocar el código
   que genera el terreno o coloca la vegetación.
   ====================================================================== */
import * as THREE from 'three';

export const PLAYER_SPAWN = new THREE.Vector3(-92, 0, -78);
export const ENEMY_SPAWN = new THREE.Vector3(92, 0, 78);

export const PLAYER_BASE_POS = new THREE.Vector3(-112, 0, -100);
export const ENEMY_BASE_POS = new THREE.Vector3(112, 0, 100);

export const RIVER_POINTS = [
  new THREE.Vector2(-150, -15),
  new THREE.Vector2(-90, 5),
  new THREE.Vector2(-30, -8),
  new THREE.Vector2(20, 22),
  new THREE.Vector2(80, 10),
  new THREE.Vector2(150, 35),
];

// type: 'minerals' | 'energy'. El amount por defecto viene de
// data/resourceTypes.js (NODE_DEFAULTS) si no se especifica aquí.
export const RESOURCE_NODE_SITES = [
  // --- cerca de la base del jugador ---
  { type: 'minerals', x: -124, z: -84 },
  { type: 'minerals', x: -119, z: -112 },
  { type: 'energy', x: -101, z: -119 },

  // --- cerca de la base enemiga (simétrico) ---
  { type: 'minerals', x: 124, z: 84 },
  { type: 'minerals', x: 119, z: 112 },
  { type: 'energy', x: 101, z: 119 },

  // --- zona disputada central ---
  { type: 'minerals', x: -4, z: -26, amount: 1400 },
  { type: 'minerals', x: 18, z: 2, amount: 1400 },
  { type: 'energy', x: -18, z: -2, amount: 900 },
];
