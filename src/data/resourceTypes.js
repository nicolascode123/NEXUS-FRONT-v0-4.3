/* ======================================================================
   src/data/resourceTypes.js
   ----------------------------------------------------------------------
   Definición de los recursos del juego (sección 7 del documento
   maestro). En v0.3 solo existen dos, pero añadir un tercero (p.ej.
   "recurso divino/mágico") es agregar una entrada aquí — ningún otro
   módulo necesita tocarse para que el HUD, el ResourceManager y los
   costes de unidades/edificios lo entiendan.
   ====================================================================== */

export const RESOURCE_TYPES = {
  minerals: { id: 'minerals', label: 'Minerales', icon: '\u25C6', hudId: 'res-minerals' },
  energy:   { id: 'energy',   label: 'Energía',   icon: '\u26A1', hudId: 'res-energy' },
};

export const RESOURCE_ORDER = ['minerals', 'energy'];

export const STARTING_RESOURCES = {
  player: { minerals: 250, energy: 120 },
  enemy:  { minerals: 250, energy: 120 },
};

// Cuánto recurso lleva cada nodo del mapa y a qué velocidad se agota
// visualmente (usado por world/ResourceNodeSystem.js).
export const NODE_DEFAULTS = {
  minerals: { amount: 1200, gatherRatePerTrip: 10 },
  energy:   { amount: 800,  gatherRatePerTrip: 8 },
};
