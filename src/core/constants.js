/* ======================================================================
   src/core/constants.js
   ----------------------------------------------------------------------
   Constantes compartidas por todo el proyecto. Antes vivían dispersas
   como variables globales entre varios archivos (v0.2); ahora cualquier
   módulo que las necesite las importa explícitamente.
   ====================================================================== */

export const TAU = Math.PI * 2;

export const MAP_SIZE = 300;
export const MAP_HALF = MAP_SIZE / 2;
export const TERRAIN_SEG = 110;
export const HILL_AMP = 6.5;

// Resolución de la grilla de pathfinding — deliberadamente más gruesa
// que la del heightmap (TERRAIN_SEG): A* corre sobre esto en cada
// orden de movimiento, no cada frame, así que conviene que cada celda
// cubra varias unidades de mundo en vez de una malla 1:1 con el terreno.
export const PATH_GRID_SEG = 100; // ~3 unidades de mundo por celda

// Resolución de la grilla de niebla de guerra — más gruesa todavía,
// porque esta sí se recalcula varias veces por segundo (la visión de
// las unidades cambia todo el tiempo, a diferencia de una ruta que se
// calcula una sola vez por orden).
export const FOW_GRID_SEG = 60; // 5 unidades de mundo por celda
