// @ts-check
// Les verres lancés par les fêtards : un arc balistique qui vise le héros, puis des éclats quand le verre se brise.
import { makeStyle, Z } from '../../engine/pixelcore.js';
import { GLASS, BOOZE } from './art.js';

const GRAV = 620, FLIGHT = 0.8, MAX = 16, SHARDS = 48;
const S_GLASS = makeStyle({ z: Z.ACTOR - 0.01, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });

/** @param {any} rng */
export function createGlasses(rng) {
  /** @type {{ x: number, y: number, vx: number, vy: number, t: number, on: boolean }[]} */
  const list = Array.from({ length: MAX }, () => ({ x: 0, y: 0, vx: 0, vy: 0, t: 0, on: false }));
  /** @type {{ x: number, y: number, vx: number, vy: number, life: number, c: number, on: boolean }[]} */
  const shards = Array.from({ length: SHARDS }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, c: 0, on: false }));

  /** @param {number} x @param {number} y */
  function shatter(x, y) {
    let n = 0;
    for (const s of shards) {
      if (s.on) continue;
      s.on = true; s.x = x; s.y = y; s.life = 0.35 + rng() * 0.3;
      s.vx = (rng() - 0.5) * 160; s.vy = -40 - rng() * 120;
      s.c = n % 3 === 0 ? BOOZE[2] : GLASS[3];
      if (++n >= 7) break;
    }
  }

  return {
    get active() { return list.filter((g) => g.on).length; },
    clear() { for (const g of list) g.on = false; for (const s of shards) s.on = false; },
    /**
     * Lance un verre de (x, y) vers la cible (tx, ty) : vol de FLIGHT s.
     * @param {number} x @param {number} y @param {number} tx @param {number} ty
     */
    throwAt(x, y, tx, ty) {
      const g = list.find((q) => !q.on);
      if (!g) return;
      g.on = true; g.x = x; g.y = y; g.t = 0;
      g.vx = (tx - x) / FLIGHT;
      g.vy = (ty - y - 0.5 * GRAV * FLIGHT * FLIGHT) / FLIGHT;
    },
    /**
     * @param {number} dt @param {any} map tilemap (rectSolid) @param {any} hero createLevelHero @param {any} cam
     * @returns {number} nombre de coups portés ce tick
     */
    update(dt, map, hero, cam) {
      let hits = 0;
      const hb = hero.box();
      for (const g of list) {
        if (!g.on) continue;
        g.t += dt; g.vy += GRAV * dt;
        g.x += g.vx * dt; g.y += g.vy * dt;
        if (g.x > hb.x - 2 && g.x < hb.x + hb.w + 2 && g.y > hb.y - 2 && g.y < hb.y + hb.h + 2 && hero.vulnerable) {
          if (hero.hurt(g.x - g.vx * 0.05, cam, 'glass')) hits++;
          shatter(g.x, g.y); g.on = false; continue;
        }
        if (map.rectSolid(Math.round(g.x) - 1, Math.round(g.y) - 1, 3, 3) || g.y > map.pxH + 20 || g.t > 4) { shatter(g.x, g.y - 2); g.on = false; }
      }
      for (const s of shards) {
        if (!s.on) continue;
        s.life -= dt; s.vy += GRAV * dt; s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.life <= 0) s.on = false;
      }
      return hits;
    },
    /** @param {any} r */
    draw(r) {
      const b = r.batch;
      b.style(S_GLASS);
      for (const g of list) {
        if (!g.on) continue;
        // le verre tourne par quarts de tour (paliers tenus) : debout, couché
        const x = Math.round(g.x), y = Math.round(g.y), q = Math.floor(g.t / 0.09) % 4;
        if (q % 2 === 0) { b.rect(x - 2, y - 3, 4, 6, GLASS[2]); b.rect(x - 1, y - (q ? 2 : 0), 2, 3, BOOZE[2]); }
        else { b.rect(x - 3, y - 2, 6, 4, GLASS[2]); b.rect(x - (q === 1 ? 2 : 0), y - 1, 3, 2, BOOZE[2]); }
      }
      // éclats : marques non éclairées pour qu'elles se lisent dans le noir de la boîte
      r.fx.style({ blend: 'alpha', lit: false, z: 0 });
      for (const s of shards) if (s.on) r.fx.rect(Math.round(s.x), Math.round(s.y), 2, 2, s.c, Math.min(1, s.life * 4));
    },
  };
}
