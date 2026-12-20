// @ts-check
// Niveau 1 : couleurs (rampes sombre → clair) et étape de bake du sol, reprise de la page "game" de pixelcore.
// Les valeurs sont planifiées : jambes sombres, haut clair, peau claire, cheveux sombres d'une teinte à part, un accent.
import { rampFrom, shapeMask, shapeFn, formRelief, formPlane, patternOf, paintSurface, Z, frameScale } from '../../engine/pixelcore.js';

// le héros : chemise blanche, pantalon blanc, cravate rouge desserrée (l'accent), cheveux brun foncé, lunettes
export const SKIN = rampFrom([0x2c1810, 0x6e4030, 0xb07858, 0xdcaa84, 0xf6dcc0], 4);
export const SHIRT = rampFrom([0x4a505c, 0x9aa2ae, 0xdadee4, 0xfafbfc], 4);          // chemise blanche
export const JEANS = rampFrom([0x3e4048, 0x8a8c96, 0xcacdd4, 0xeeeff2], 4);          // pantalon blanc (un ton plus gris que la chemise)
export const HAIR = rampFrom([0x0e0806, 0x24140c, 0x3e2416], 4);   // brun foncé
export const SPECS = [0x4a4a54, 0x8ab0c0, 0xe8f4fa];                        // monture, verre, reflet
export const TIE = rampFrom([0x3a0810, 0x8c1828, 0xe03a40], 4);

// les fêtards : teint rougi, chemises de fête criardes, pantalons sombres
export const DRUNK_SKIN = rampFrom([0x3a1410, 0x803a30, 0xc86a58, 0xeaa088, 0xf8d0c0], 4);
export const PARTY = [
  rampFrom([0x3a1806, 0x8a3c10, 0xe0782a, 0xf8b860], 4),   // chemise hawaïenne orange
  rampFrom([0x0e2a18, 0x1e6a3a, 0x40b060, 0x90e8a0], 4),   // veste à paillettes verte
  rampFrom([0x24103a, 0x522a80, 0x8a58c8, 0xc8a0f0], 4),   // chemise violette
];
export const PANTS = rampFrom([0x100c10, 0x2a2228, 0x4a3e44], 4);
export const DRUNK_HAIR = rampFrom([0x0a0806, 0x2a2018, 0x4a3828], 4);

// accessoires dessinés en direct : verre (bleuté), alcool (ambre), bouteilles vertes et brunes
export const GLASS = rampFrom([0x405060, 0x8ab0c0, 0xd8f0f8], 4);
export const BOOZE = rampFrom([0x5a2a06, 0xb86a10, 0xf0b040], 4);
export const BOTTLE_G = rampFrom([0x0a2a14, 0x1e5a2a, 0x40904a], 4);
export const BOTTLE_B = rampFrom([0x2a1406, 0x5a3010, 0x8a5420], 4);
export const POLE = rampFrom([0x1a1a20, 0x4a4a54, 0x8a8a94], 4);
export const CP_RED = rampFrom([0x601010, 0xff4040], 3);
export const CP_GREEN = rampFrom([0x105a20, 0x40ff80], 3);

// la vignette du niveau 1 (sélection) : Karl, le canapé, les bouteilles
export const THUMB_RAMPS = [SKIN, SHIRT, JEANS, HAIR, SPECS, TIE, BOTTLE_G, BOOZE, GLASS];
export const RAMPS = [SKIN, SHIRT, JEANS, HAIR, TIE, DRUNK_SKIN, ...PARTY, PANTS, DRUNK_HAIR, GLASS, BOOZE, BOTTLE_G, BOTTLE_B, POLE, CP_RED, SPECS];
export const OUTLINE = 0x0a0810;

/**
 * Le sol et les dalles, peints depuis les tuiles de la grille : ce qui a l'air solide est solide.
 * Strates sur un corps en relief (la face coupée montre des couches), les 2 px du dessus tournés vers le haut.
 * @param {number[]} ramp @param {number} bodyStep
 */
export function groundStage(ramp, bodyStep) {
  const S = frameScale(), px = (/** @type {number} */ n) => S.px(n);
  return {
    name: 'ground',
    /** @param {any} ctx */
    paint(ctx) {
      const P = ctx.layers.surface, s = ctx.surface, seed = ctx.seed;
      const body = shapeMask(s.solid, s.w, s.h), crust = shapeFn(0, 0, s.w, s.h, (x, y) => (s.solid[y * s.w + x] && s.up[y * s.w + x] <= 2 ? 1 : 0));
      paintSurface(P, body, formRelief({ surface: s, round: px(8), bumps: [[0.02 / S.k, S.len(9)], [0.06 / S.k, S.len(4)]], seed }),
        { ramp, body: bodyStep, pattern: patternOf('courses', { cell: [px(46), px(7)], seed: seed + 1 }), wear: 0.35, occ: 255, seed: seed + 1 }, { z: Z.SURFACE });
      paintSurface(P, crust, formPlane({ pitch: 60 }), { ramp, body: bodyStep + 1, occ: 255 }, { z: Z.SURFACE, ztest: false });
    },
  };
}
