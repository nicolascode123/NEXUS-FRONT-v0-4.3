/* ======================================================================
   src/data/teamColors.js
   ----------------------------------------------------------------------
   Identidad visual de cada bando. Ported de PLAYER_COLORS/ENEMY_COLORS
   (js/units.js en v0.2). "accent" es nuevo: se usa para teñir edificios
   (cúpula del Centro de Mando, orbes de pilón) igual que ya se usaba en
   los anillos de selección.
   ====================================================================== */

export const TEAM_COLORS = {
  player: { primary: 0x2f8fd6, dark: 0x123a55, visor: 0x74e8ff, accent: 0x3fe6d8 },
  enemy: { primary: 0xcf4636, dark: 0x551f16, visor: 0xffa25c, accent: 0xff4f5e },
};
