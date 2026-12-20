// @ts-check
// L'héroïne du niveau 2, Inès : petite (26 px contre 30 pour Karl), peau mate, longs cheveux noirs (une mèche qui
// flotte derrière elle quand elle court), pull framboise, jean, baskets blanches. Comme Karl elle ne se bat pas :
// elle court, saute et roule (le cœur commun platformer/runner.js). Elle a peur de tout ce qui est surnaturel : quand
// un monstre est tout près, elle tremble (1 px, par paliers).
// Ici : son corps et ses poses de scène (cinématique d'intro, prise du fantôme, game over).
import { createHero, makeStyle, Z, loopSway } from '../../engine/pixelcore.js';
import { createRunner } from '../platformer/runner.js';
import { neutralPose } from '../platformer/util.js';
import { SKIN, HAIR, SWEATER, JEANS, SHEET, OUTLINE, FLAME } from './art.js';

export const HERO_H = 26;
export const MAX_HEARTS = 3;
export { BOOST_TIME } from '../platformer/runner.js';

const S_BALL = makeStyle({ z: Z.HERO, occ: 0, emis: 0, emisGI: null, outline: OUTLINE, shade: 'round' });

/**
 * @param {{ groundBelow: (x: number, y: number) => number, onEvent?: (type: string, e: any) => void }} o
 */
export function createInes(o) {
  /** @type {any} */ let partIds = null;
  const fig = createHero({ H: HERO_H, skin: SKIN, top: SWEATER, legs: JEANS, shoes: SHEET, hair: HAIR, brow: HAIR[0], outline: OUTLINE,
    head: 0.4, build: 0.72, hem: 0.36, hairLen: 0.2, face: true, name: 'ines', z: Z.HERO,
    // les cheveux longs : une frange qui retombe sur le front, une longue mèche de chaque côté du visage
    parts: { fringe: { ramp: HAIR, layer: 'head' }, lock: { ramp: HAIR, layer: 'head' } },
    add: (/** @type {any} */ f, /** @type {any} */ J, /** @type {string} */ layer) => {
      if (layer !== 'head' || !partIds) return;
      const u = J.headU, v = J.headV, r = J.headR;
      f.ellipse(u + 0.05 * r, v + 0.78 * r, 0.92 * r, 0.4 * r, partIds.fringe, 0.1);                       // le dessus, lisse
      f.capsule(u + 0.35 * r, v + 0.95 * r, u + 0.8 * r, v + 0.45 * r, 0.3 * r, 0.14 * r, partIds.fringe);   // la frange de côté
      if (f.front > -0.25) f.capsule(u - 0.2 * r, v + 0.6 * r, u - 0.32 * r, v - 1.1 * r, 0.3 * r, 0.2 * r, partIds.lock);   // la mèche le long de la joue
    },
    // une queue de cheveux qui flotte derrière la tête quand elle court
    cloth: { joint: 'head', ramp: HAIR, n: 6, seg: 2, w0: 4, w1: 2, gravity: 140, breeze: 10, rise: 6, flutter: 8, knot: false, du: -0.1, dv: -0.2 },
    ground: (x, y) => o.groundBelow(x, y) });
  partIds = fig.R.part;

  /** @type {any} */
  const h = Object.assign(createRunner({ fig, H: HERO_H, maxHearts: MAX_HEARTS, onEvent: o.onEvent, drawBall, speed: 1.04 }), {
    fear: 0,             // 0–1 : un monstre est tout près (elle tremble)
    /** une fausse fiche d'animation pour les cinématiques (le corps suit un x imposé) */
    cine: { x: 0, y: 0, vx: 0, vy: 0, facing: 1, grounded: true, state: 'idle' },
    /**
     * Cinématique : elle court (ou s'arrête) à x imposé ; le cycle de course du corps suit la vitesse.
     * @param {number} dt @param {number} x @param {number} y @param {number} vx
     */
    cineStep(dt, x, y, vx) {
      const C = h.cine;
      C.vx = vx; C.x = x; C.y = y; C.grounded = true; C.vy = 0;
      if (vx) C.facing = Math.sign(vx);
      C.state = Math.abs(vx) > 5 ? 'run' : 'idle';
      fig.update(dt, C);
    },
    /** @param {any} r */
    drawCine(r) { fig.draw(r); },
    /**
     * Effrayée (fin de l'intro, sur place) : tournée vers la herse, les mains sur la bouche, elle recule d'un pas et tremble.
     * @param {any} r @param {number} x @param {number} y @param {number} facing @param {number} t
     */
    drawScared(r, x, y, facing, t) {
      const R = fig.R, p = R.pose;
      neutralPose(p);
      p.turn = facing; p.bow = -0.08; p.nod = -0.06; p.lean = -0.03;
      p.breath = 3 * loopSway(t, 0.7, 1);
      p.hands[0] = HERO_H * 0.14; p.hands[1] = HERO_H * 0.74; p.hands[2] = HERO_H * 0.1; p.hands[3] = HERO_H * 0.7;   // les mains sur la bouche
      p.blink = (t % 2.1) < 0.1 ? 1 : 0;
      R.build();
      R.draw(r, Math.round(x) + (Math.floor(t * 16) % 2), Math.round(y));
      p.hands.fill(NaN);
    },
    /**
     * La vignette du niveau 2 : debout, une bougie tenue devant elle, elle pivote sur elle-même, effrayée : elle fixe
     * un côté, sursaute, se retourne d'un coup (le corps passe par paliers du profil à la face puis à l'autre profil),
     * fixe l'autre côté, et ainsi de suite ; elle tremble sans arrêt, les épaules rentrées.
     * Renvoie la position de la main qui tient la bougie (px), pour y dessiner la bougie.
     * @param {any} r @param {number} x @param {number} y @param {number} t @returns {[number, number]}
     */
    drawCandle(r, x, y, t) {
      const R = fig.R, p = R.pose, H = HERO_H;
      neutralPose(p);
      // cycle de 3,2 s : fixe à droite, pivote (0,35 s), fixe à gauche, pivote
      const c = t % 3.2, half = c < 1.6 ? 0 : 1, u = c - half * 1.6, from = half ? -1 : 1;
      const k = u < 1.25 ? 0 : Math.min(1, (u - 1.25) / 0.35);
      p.turn = Math.round((from - 2 * from * k) * 2) / 2;                // paliers de 0,5 : profil, trois-quarts, face…
      p.look = u > 0.55 && u < 0.8 ? -from : 0;                         // un coup d'œil inquiet par-dessus l'épaule
      p.bow = -0.08; p.nod = u > 1.05 && u < 1.25 ? 0.12 : -0.12;       // elle sursaute juste avant de se retourner
      p.crouch = 0;
      p.breath = 3 * loopSway(t, 0.9, 1);
      p.hands[0] = H * 0.24; p.hands[1] = H * 0.52;                     // la bougie, tenue devant elle
      p.hands[2] = H * 0.16; p.hands[3] = H * 0.5;                      // l'autre main protège la flamme
      p.blink = (t % 2.6) < 0.12 ? 1 : 0;
      R.build();
      const rx = Math.round(x) + (Math.floor(t * 12) % 5 === 0 ? 1 : 0), ry = Math.round(y);
      R.draw(r, rx, ry);
      const AT = new Float64Array(2);
      R.at(R.J.handU[0], R.J.handV[0], AT);
      p.hands.fill(NaN);
      return [rx + Math.round(AT[0]), ry + Math.round(AT[1])];
    },
    /**
     * Attrapée par un fantôme : figée, elle se débat, les mains qui le repoussent de plus en plus fort à chaque bonne
     * touche ; elle tremble de plus en plus quand la jauge de peur monte.
     * @param {any} r @param {number} facing vers lui @param {number} t @param {number} done 0–1 @param {number} fear 0–1
     */
    drawGrabbed(r, facing, t, done, fear) {
      const R = fig.R, p = R.pose, A = h.ctl.anim;
      neutralPose(p);
      p.turn = facing;
      p.bow = -0.14 - 0.05 * done; p.lean = -0.04; p.nod = fear > 0.5 ? 0.1 : -0.15;
      p.crouch = fear > 0.7 ? 1 : 0;
      p.breath = 3 * loopSway(t, 0.5, 1);                              // elle halète
      p.blink = fear > 0.8 && Math.floor(t * 6) % 3 === 0 ? 1 : 0;
      p.hands[0] = HERO_H * (0.22 + 0.16 * done); p.hands[1] = HERO_H * 0.66;
      p.hands[2] = HERO_H * (0.18 + 0.12 * done); p.hands[3] = HERO_H * 0.74;
      R.build();
      const shake = Math.floor(t * (12 + 14 * fear)) % 2;
      R.draw(r, Math.round(A.x) + shake, Math.round(A.y));
      p.hands.fill(NaN);
    },
    /**
     * L'écran de game over : elle s'effondre (0,4 s), puis une pose selon ce qui l'a tuée.
     *   zombie   à genoux, une main sur la tête, l'autre au sol ; petits traits de choc
     *   fire     assise par terre, noircie, des volutes de fumée et des braises qui montent
     *   fear     recroquevillée, genoux contre la poitrine, les mains sur la tête ; elle tremble, des gouttes de sueur
     *   monster  à terre, appuyée sur un bras, trois griffures rouges qui brillent ; l'ombre de la bête passe sur elle
     * Les effets sont en fx à z 0,355 : devant le voile noir de la scène (0,372), comme l'héroïne (0,36).
     * @param {any} r @param {string} cause @param {number} t
     */
    drawDefeat(r, cause, t) {
      const R = fig.R, p = R.pose, A = h.ctl.anim, f = A.facing >= 0 ? 1 : -1, H = HERO_H;
      const k = Math.min(1, t / 0.4), down = k * k * (3 - 2 * k), final = down > 0.55;
      neutralPose(p);
      p.turn = f;
      if (!final) {
        p.crouch = Math.round(4 * down); p.bow = 0.3 * down; p.nod = 0.3;
        p.hands[0] = H * 0.2; p.hands[1] = H * 0.45; p.hands[2] = H * 0.1; p.hands[3] = H * 0.4;
      } else if (cause === 'punch') {
        p.legs = 'kneel'; p.crouch = 3;
        p.bow = 0.3; p.nod = 0.45 + 0.05 * Math.round(Math.sin(t * 2));
        p.hands[0] = H * 0.12; p.hands[1] = H * 0.9;                  // la main sur la tête
        p.hands[2] = H * 0.14; p.hands[3] = H * 0.1;                  // l'autre au sol
        p.breath = 3 * loopSway(t, 1.4, 1);
      } else if (cause === 'fear') {
        p.legs = 'sit'; p.seat = 3;
        p.feet[0] = H * 0.12; p.feet[1] = 0; p.feet[2] = H * 0.1; p.feet[3] = 0;   // genoux ramenés
        p.bow = 0.3; p.nod = 0.4;
        p.hands[0] = H * 0.08; p.hands[1] = H * 0.82; p.hands[2] = H * 0.02; p.hands[3] = H * 0.84;   // les mains sur la tête
        p.blink = 1;
        p.breath = 3 * loopSway(t, 0.5, 1);
      } else if (cause === 'monster') {
        p.legs = 'sit'; p.seat = 2;
        p.feet[0] = H * 0.3; p.feet[1] = 0; p.feet[2] = H * 0.26; p.feet[3] = 0;
        p.bow = -0.2; p.nod = -0.1;
        p.hands[0] = -H * 0.14; p.hands[1] = H * 0.06; p.hands[2] = H * 0.3; p.hands[3] = H * 0.6;   // un bras en appui, l'autre levé pour se protéger
        p.breath = 3 * loopSway(t, 0.8, 1);
      } else {
        // la boule de feu : assise par terre, jambes tendues, sonnée
        p.legs = 'sit'; p.seat = 3;
        p.feet[0] = H * 0.27; p.feet[1] = 0; p.feet[2] = H * 0.24; p.feet[3] = 0;
        const sway = Math.round(Math.sin(t * 2.4) * 2) / 2;
        p.bow = 0.16; p.nod = 0.25 + 0.15 * sway; p.lean = 0.05 * sway;
        p.hands[0] = H * 0.22; p.hands[1] = H * 0.1; p.hands[2] = H * 0.18; p.hands[3] = H * 0.08;
        p.blink = Math.floor(t * 3) % 4 === 0 ? 1 : 0;
      }
      R.build();
      const shake = final && cause === 'fear' ? Math.floor(t * 14) % 2 : 0;
      const rx = Math.round(A.x) + shake, ry = Math.round(A.y);
      R.draw(r, rx, ry);
      p.feet.fill(NaN); p.hands.fill(NaN); p.seat = NaN; p.crouch = 0;
      // --- effets ---
      const AT = new Float64Array(2);
      R.at(R.J.headU, R.J.headV, AT);
      const hx = rx + Math.round(AT[0]), hy = ry + Math.round(AT[1]), fx = r.fx;
      fx.style({ blend: 'add', lit: false, z: 0.355 });
      if (!final) return;
      if (cause === 'punch') {
        const on = Math.floor(t * 4) % 2 === 0;
        if (on) for (const [dx, dy, w, hh] of [[7, -6, 3, 1], [6, -10, 1, 3], [9, -2, 3, 1]]) fx.rect(hx + f * dx - (f < 0 ? w - 1 : 0), hy + dy, w, hh, 0xd0ffd0, 0.8);
      } else if (cause === 'fire') {
        for (let i = 0; i < 5; i++) {                                    // braises qui montent
          const ph = (t * 0.7 + i / 5) % 1, ex = rx - 8 + i * 4 + Math.round(Math.sin(ph * 6 + i) * 2), ey = ry - 4 - Math.round(ph * 26);
          fx.rect(ex, ey, 1, 1, FLAME[2 + (i % 2)], 0.9 * (1 - ph));
        }
        fx.style({ blend: 'alpha', lit: false, z: 0.355 });
        for (let i = 0; i < 3; i++) {                                    // volutes de fumée grise
          const ph = (t * 0.5 + i / 3) % 1;
          fx.ellipse(hx + Math.round(Math.sin(ph * 5 + i * 2) * 3), hy - 6 - ph * 18, 2 + ph * 3, 2 + ph * 2, 0x6a6a72, 0.5 * (1 - ph));
        }
        fx.rect(hx - 3, hy + 1, 2, 1, 0x1a1414, 0.8); fx.rect(hx + 1, hy + 3, 2, 1, 0x1a1414, 0.7);   // des traces de suie sur le visage
      } else if (cause === 'fear') {
        for (let i = 0; i < 3; i++) {                                    // gouttes de sueur qui sautent de la tête
          const ph = (t * 1.5 + i / 3) % 1, a = -1.2 + i * 1.2, sx = hx + Math.round(Math.sin(a) * (6 + ph * 6)), sy = hy - 8 - Math.round(Math.cos(a) * (3 + ph * 5) - ph * ph * 8);
          fx.rect(sx, sy, 1, 2, 0x9ad0ff, 0.9 * (1 - ph));
        }
      } else if (cause === 'monster') {
        const g = 0.7 + 0.3 * Math.sin(t * 4);                           // trois griffures qui brillent sur le bras
        for (let i = 0; i < 3; i++) fx.band(rx - 6 + i * 3, ry - 18, rx - 2 + i * 3, ry - 10, 1, 1, 0xff2030, 0.8 * g);
      }
    },
  });
  return h;
}

/**
 * La roulade : Inès repliée en boule (dos en pull, tête, genoux en jean, la queue de cheveux), par paliers de 45°.
 * @param {any} r @param {number} x @param {number} y pieds @param {number} dir @param {number} t s depuis le début
 */
function drawBall(r, x, y, dir, t) {
  const b = r.batch;
  b.style(S_BALL);
  const step = Math.floor(t / 0.055) % 8;
  const a = dir * step * Math.PI / 4;
  const cx = Math.round(x), cy = Math.round(y - 6), c = Math.cos(a), s = Math.sin(a);
  const at = (/** @type {number} */ u, /** @type {number} */ v) => [cx + Math.round(u * c - v * s), cy + Math.round(u * s + v * c)];
  b.circle(cx, cy, 5, SWEATER[2]);
  const [bx, by] = at(-dir * 2, -2);
  b.circle(bx, by, 2.5, SWEATER[3]);
  const [hx, hy] = at(dir * 1, 3), [kx, ky] = at(dir * 4, -2);
  b.capsule(hx, hy, kx, ky, 2.5, 2, JEANS[2]);
  const [fx, fy] = at(dir * 3, 4);
  b.capsule(kx, ky, fx, fy, 2, 1.5, JEANS[1]);
  b.circle(fx, fy, 1.5, SHEET[3]);
  const [qx, qy] = at(dir * 2, -4);
  b.circle(qx, qy, 3, SKIN[3]);
  const [cx2, cy2] = at(dir * 0, -5);
  b.circle(cx2, cy2, 3, HAIR[1]);
  const [tx, ty] = at(-dir * 4, -5);
  b.capsule(cx2, cy2, tx, ty, 2, 1, HAIR[2]);                       // la queue de cheveux qui suit la rotation
}
