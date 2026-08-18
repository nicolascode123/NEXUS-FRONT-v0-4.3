/* ======================================================================
   src/data/unitTypes.js
   ----------------------------------------------------------------------
   UnitData (sección 82 del documento maestro). Cada unidad del juego se
   define aquí como datos puros — vida, coste, población, etc. — para
   que añadir una unidad nueva (arquero, caballería, catapulta...) en
   v0.4+ sea agregar una entrada a este objeto, sin tocar Unit.js,
   BuildingManager.js ni la UI.

   Campos comunes:
     id, name, category, hp, armor, damage, damageType, range,
     moveSpeed, visionRange, populationCost, cost{minerals,energy},
     buildTime, producedBy[], counters[], description.

   Los trabajadores comparten el mismo esquema más algunos campos
   propios de recolección (gatherRate, gatherTickTime, carryCapacity).
   ====================================================================== */

export const UNIT_TYPES = {
  worker: {
    id: 'worker',
    name: 'Trabajador',
    category: 'economy',
    hp: 40,
    armor: 0,
    damage: 0,
    damageType: 'none',
    range: 0,
    moveSpeed: 4.6,
    visionRange: 14,
    populationCost: 1,
    cost: { minerals: 50, energy: 0 },
    buildTime: 12,
    producedBy: ['commandCenter'],
    counters: {},
    // --- propio de recolección (sección 7-9) ---
    gatherTickTime: 1.1,   // segundos por "golpe" de recolección
    carryCapacity: 10,     // recurso que puede cargar antes de volver a depositar
    description: 'Recolecta recursos y construye estructuras.',
  },
  soldier: {
    id: 'soldier',
    name: 'Soldado',
    category: 'infantry',
    loadout: 'rifle',
    hp: 100,
    armor: 1,
    damage: 9,
    damageType: 'physical',
    range: 9,
    moveSpeed: 5.4,
    visionRange: 18,
    attackCooldown: 0.9,
    populationCost: 1,
    cost: { minerals: 70, energy: 15 },
    buildTime: 16,
    producedBy: ['commandCenter', 'barracks'],
    counters: {}, // generalista: sin bonificación ni debilidad especial — es la unidad "base" de referencia
    description: 'Infantería equilibrada de alcance medio. Sin fortalezas ni debilidades especiales.',
  },
  spearman: {
    id: 'spearman',
    name: 'Lancero',
    category: 'infantry',
    loadout: 'spear',
    hp: 95,
    armor: 3,
    damage: 7,
    damageType: 'physical',
    range: 2.2,
    moveSpeed: 5.0,
    visionRange: 15,
    attackCooldown: 1.0,
    populationCost: 1,
    cost: { minerals: 55, energy: 5 },
    buildTime: 14,
    producedBy: ['barracks'],
    // sección 15: "LANZAS fuertes contra caballería"
    counters: { cavalry: 2.2 },
    description: 'Infantería pesada de melé. Muy fuerte contra caballería, corto alcance.',
  },
  archer: {
    id: 'archer',
    name: 'Arquero',
    category: 'ranged',
    loadout: 'bow',
    hp: 55,
    armor: 0,
    damage: 6,
    damageType: 'physical',
    range: 12,
    moveSpeed: 5.2,
    visionRange: 17,
    attackCooldown: 1.1,
    populationCost: 1,
    cost: { minerals: 60, energy: 20 },
    buildTime: 15,
    producedBy: ['range'],
    // sección 15: "ARQUEROS fuertes contra unidades vulnerables a distancia"
    // — una sola entrada por CATEGORÍA ('infantry') alcanza para cubrir
    // tanto al Soldado como al Lancero, sin tener que listar cada
    // unidad de infantería por separado (ver computeDamage en
    // CombatManager.js: primero busca por id exacto, y si no encuentra
    // nada cae a la categoría).
    counters: { infantry: 1.5 },
    description: 'Alcance largo, vida frágil. Fuerte contra infantería, débil cuerpo a cuerpo.',
  },
  cavalry: {
    id: 'cavalry',
    name: 'Caballería',
    category: 'cavalry',
    hp: 130,
    armor: 1,
    damage: 11,
    damageType: 'physical',
    range: 2.4,
    moveSpeed: 8.4,
    visionRange: 19,
    attackCooldown: 0.85,
    populationCost: 2, // unidad pesada: cuesta el doble de población
    cost: { minerals: 90, energy: 25 },
    buildTime: 20,
    producedBy: ['stable'],
    // sección 15: "CABALLERÍA fuerte contra unidades lentas" (arqueros, trabajadores)
    counters: { archer: 2.0, worker: 1.8 },
    description: 'Muy veloz, ideal para incursiones. Arrasa arqueros y trabajadores; débil contra lanceros.',
  },
};

export function getUnitData(id) {
  const d = UNIT_TYPES[id];
  if (!d) throw new Error(`UnitData desconocida: "${id}"`);
  return d;
}
