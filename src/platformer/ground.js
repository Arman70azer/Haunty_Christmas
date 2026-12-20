// @ts-check
// Le sol et les dalles d'un niveau, peints depuis les tuiles de la grille : ce qui a l'air solide est solide.
// Strates sur un corps en relief (la face coupée montre des couches), les 2 px du dessus tournés vers le haut.
// Reprise de la page "game" de pixelcore.
import { shapeMask, shapeFn, formRelief, formPlane, patternOf, paintSurface, Z, frameScale } from '../../engine/pixelcore.js';

/** @param {number[]} ramp @param {number} bodyStep */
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
