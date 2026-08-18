/* ======================================================================
   src/data/buildingTypes.js
   ----------------------------------------------------------------------
   BuildingData (sección 83 del documento maestro). Igual que con las
   unidades: un edificio nuevo (Establo, Rango, Templo...) en v0.4+ se
   añade como una entrada aquí, no reescribiendo BuildingManager.js.
   ====================================================================== */

export const BUILDING_TYPES = {
  commandCenter: {
    id: 'commandCenter',
    name: 'Centro de Mando',
    hp: 1000,
    footprint: 9,        // radio aproximado, para el collider y separación de otras construcciones
    visionRange: 24,
    buildable: false,     // existe desde el inicio de la partida, el jugador no lo construye
    isDropOff: true,      // los trabajadores pueden depositar recursos aquí
    populationProvided: 15,
    produces: ['worker', 'soldier'],
    cost: null,
    buildTime: 0,
  },
  barracks: {
    id: 'barracks',
    name: 'Cuartel',
    hp: 500,
    footprint: 5,
    visionRange: 15,
    buildable: true,
    isDropOff: false,
    populationProvided: 5,
    produces: ['soldier', 'spearman'],
    cost: { minerals: 120, energy: 40 },
    buildTime: 28,
  },
  range: {
    id: 'range',
    name: 'Rango',
    hp: 380,
    footprint: 4.5,
    visionRange: 16,
    buildable: true,
    isDropOff: false,
    populationProvided: 4,
    produces: ['archer'],
    cost: { minerals: 110, energy: 60 },
    buildTime: 26,
  },
  stable: {
    id: 'stable',
    name: 'Establo',
    hp: 450,
    footprint: 5.5,
    visionRange: 15,
    buildable: true,
    isDropOff: false,
    populationProvided: 4,
    produces: ['cavalry'],
    cost: { minerals: 150, energy: 70 },
    buildTime: 32,
  },
};

export function getBuildingData(id) {
  const d = BUILDING_TYPES[id];
  if (!d) throw new Error(`BuildingData desconocida: "${id}"`);
  return d;
}

// Usado por UIManager para pintar el menú de construcción sin tener que
// hardcodear qué edificios existen — un edificio nuevo con
// buildable:true aparece ahí solo con darlo de alta arriba.
export const BUILDABLE_BUILDING_IDS = Object.values(BUILDING_TYPES).filter((b) => b.buildable).map((b) => b.id);
