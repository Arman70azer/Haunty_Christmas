// @ts-check
// Les projectiles lancés en cloche par les ennemis (verres au niveau 1, boules de feu au niveau 2) : un arc
// balistique qui vise le héros, puis des éclats quand le projectile se brise (contre le héros ou le décor).
// Le niveau donne l'apparence : le dessin du projectile, la couleur des éclats, et la cause de mort qu'il inflige.

const GRAV = 620, FLIGHT = 0.8, MAX = 16, SHARDS = 48;

/**
 * @typedef {{ x: number, y: number, vx: number, vy: number, t: number, on: boolean }} Shot
 * @param {any} rng
 * @param {{ kind: string, draw: (r: any, shots: Shot[]) => void, shard: (n: number) => number, n?: number, rise?: number }} look
 *   kind = la cause de mort ; draw dessine les projectiles en vol ; shard(n) = couleur du n-ième éclat ;
 *   n = éclats par impact ; rise = les éclats flottent vers le haut (braises) au lieu de retomber
 */
export function createProjectiles(rng, look) {
  /** @type {Shot[]} */
  const list = Array.from({ length: MAX }, () => ({ x: 0, y: 0, vx: 0, vy: 0, t: 0, on: false }));
  /** @type {{ x: number, y: number, vx: number, vy: number, life: number, c: number, on: boolean }[]} */
  const shards = Array.from({ length: SHARDS }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, c: 0, on: false }));
  const grav = look.rise ? -look.rise : GRAV;

  /** @param {number} x @param {number} y */
  function shatter(x, y) {
    let n = 0;
    for (const s of shards) {
      if (s.on) continue;
      s.on = true; s.x = x; s.y = y; s.life = 0.35 + rng() * 0.3;
      s.vx = (rng() - 0.5) * 160; s.vy = look.rise ? -10 - rng() * 50 : -40 - rng() * 120;
      s.c = look.shard(n);
      if (++n >= (look.n ?? 7)) break;
    }
  }

  return {
    get active() { return list.filter((g) => g.on).length; },
    clear() { for (const g of list) g.on = false; for (const s of shards) s.on = false; },
    /**
     * Lance un projectile de (x, y) vers la cible (tx, ty) : vol de FLIGHT s.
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
     * @param {number} dt @param {any} map tilemap (rectSolid) @param {any} hero @param {any} cam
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
          if (hero.hurt(g.x - g.vx * 0.05, cam, look.kind)) hits++;
          shatter(g.x, g.y); g.on = false; continue;
        }
        if (map.rectSolid(Math.round(g.x) - 1, Math.round(g.y) - 1, 3, 3) || g.y > map.pxH + 20 || g.t > 4) { shatter(g.x, g.y - 2); g.on = false; }
      }
      for (const s of shards) {
        if (!s.on) continue;
        s.life -= dt; s.vy += grav * dt; s.x += s.vx * dt; s.y += s.vy * dt;
        if (look.rise) s.vx *= 1 - 3 * dt;
        if (s.life <= 0) s.on = false;
      }
      return hits;
    },
    /** @param {any} r */
    draw(r) {
      look.draw(r, list);
      // éclats : marques non éclairées pour qu'elles se lisent dans le noir
      r.fx.style({ blend: look.rise ? 'add' : 'alpha', lit: false, z: 0 });
      for (const s of shards) if (s.on) r.fx.rect(Math.round(s.x), Math.round(s.y), look.rise ? 1 : 2, look.rise ? 1 : 2, s.c, Math.min(1, s.life * 4));
    },
  };
}
