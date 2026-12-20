// @ts-check
// Les verres lancés par les fêtards : les projectiles communs (arc balistique, éclats), en verres d'alcool.
import { makeStyle, Z } from '../../engine/pixelcore.js';
import { createProjectiles } from '../platformer/projectiles.js';
import { GLASS, BOOZE } from './art.js';

const S_GLASS = makeStyle({ z: Z.ACTOR - 0.01, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });

/** @param {any} rng */
export function createGlasses(rng) {
  return createProjectiles(rng, {
    kind: 'glass',
    shard: (n) => (n % 3 === 0 ? BOOZE[2] : GLASS[3]),
    draw(r, list) {
      const b = r.batch;
      b.style(S_GLASS);
      for (const g of list) {
        if (!g.on) continue;
        // le verre tourne par quarts de tour (paliers tenus) : debout, couché
        const x = Math.round(g.x), y = Math.round(g.y), q = Math.floor(g.t / 0.09) % 4;
        if (q % 2 === 0) { b.rect(x - 2, y - 3, 4, 6, GLASS[2]); b.rect(x - 1, y - (q ? 2 : 0), 2, 3, BOOZE[2]); }
        else { b.rect(x - 3, y - 2, 6, 4, GLASS[2]); b.rect(x - (q === 1 ? 2 : 0), y - 1, 3, 2, BOOZE[2]); }
      }
    },
  });
}
