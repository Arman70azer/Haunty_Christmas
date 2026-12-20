// @ts-check
// Les djinns : la mécanique du lanceur du niveau 1 (drunks.js), en génies bleus qui flottent en tailleur au-dessus
// du sol, sur une traînée de fumée. Au lieu d'un verre, ils font grossir une BOULE DE FEU entre leurs mains levées
// (0,6 s : le signal), puis la lancent en cloche vers Inès (les projectiles communs, platformer/projectiles.js).
import { createBiped, Z, makeStyle, loopSway } from '../../engine/pixelcore.js';
import { createProjectiles } from '../platformer/projectiles.js';
import { held, toward, ease } from '../platformer/util.js';
import { DSKIN, DCLOTH, GOLDR, HAIR, OUTLINE, FLAME } from './art.js';

const THROW_RANGE = 300, WIND = 0.6, THROW_CD = 2.2, FLOAT = 10;
const FIRE = [0xff5010, 0xff9020, 0xffd050, 0xfff0b0];
const EYE = 0xfff0a0;

const S_GOLD = makeStyle({ z: Z.ACTOR - 0.006, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });

/** les boules de feu : un cœur blanc-jaune, un halo orange qui palpite, une traînée ; elles éclatent en braises @param {any} rng */
export function createFireballs(rng) {
  return createProjectiles(rng, {
    kind: 'fire', n: 9, rise: 60,
    shard: (n) => FIRE[n % 3],
    draw(r, list) {
      const fx = r.fx;
      fx.style({ blend: 'add', lit: false, z: Z.ACTOR - 0.012 });
      for (const g of list) {
        if (!g.on) continue;
        const x = Math.round(g.x), y = Math.round(g.y), pulse = Math.floor(g.t * 12) % 2;
        // la traînée : trois points derrière, de plus en plus faibles
        const n = Math.hypot(g.vx, g.vy) || 1, ux = g.vx / n, uy = g.vy / n;
        for (let k = 1; k <= 3; k++) fx.rect(Math.round(x - ux * k * 4), Math.round(y - uy * k * 4), 2, 2, FIRE[1], 0.5 - k * 0.12);
        fx.glow(x, y, 9 + pulse, FIRE[0], 0.35);
        fx.ellipse(x, y, 3, 3, FIRE[1], 0.95);
        fx.rect(x - 1, y - 1, 2, 2, FIRE[3], 1);
      }
    },
  });
}

/**
 * @param {{ x: number, y: number, facing?: number }} d @param {number} seed
 */
export function createDjinn(d, seed) {
  const H = 28;
  const R = createBiped({ H, skin: DSKIN, top: DCLOTH, legs: DCLOTH, shoes: GOLDR, hair: HAIR, brow: HAIR[0], outline: OUTLINE,
    head: 0.38, build: 0.9, hem: 0.3, sleeve: 'short', face: true, z: Z.ACTOR, name: 'djinn' });
  const anim = { x: d.x, y: d.y, vx: 0, facing: d.facing ?? -1 };
  const p = R.pose;
  const ph = (seed % 9) * 0.63;
  const cur = { bow: 0, lean: 0, nod: 0, hands: new Float64Array([NaN, NaN, NaN, NaN]) };
  const want = { bow: 0, lean: 0, nod: 0, hands: new Float64Array(4) };
  const AT = new Float64Array(2);
  let hover = 0;

  const e = {
    kind: 'djinn', R, anim, H,
    state: 'idle', timer: 0, stateT: 0, cd: 0, t: ph, turn: anim.facing, charge: 0,
    reset() {
      anim.x = d.x; anim.y = d.y; anim.facing = d.facing ?? -1;
      e.state = 'idle'; e.timer = 0; e.stateT = 0; e.cd = 1 + (seed % 4) * 0.3; e.turn = anim.facing; e.charge = 0;
      cur.hands.fill(NaN);
    },
    /** @param {string} s @param {number} time */
    go(s, time) { e.state = s; e.timer = time; e.stateT = 0; },
    /** @param {number} dt @param {any} hero @param {any} shots @param {any} _cam */
    update(dt, hero, shots, _cam) {
      e.t += dt; e.stateT += dt; e.cd = Math.max(0, e.cd - dt);
      const A = hero.ctl.anim, dx = A.x - anim.x, dist = Math.abs(dx);
      hover = held(Math.sin(e.t * 1.8 + ph) * 2, 1);                // il flotte, par crans d'1 px
      if (e.state === 'windup') {
        e.charge = Math.min(1, e.stateT / WIND);
        if ((e.timer -= dt) <= 0) {
          hands(AT);
          shots.throwAt(AT[0], AT[1], A.x + A.vx * 0.6, A.y - 12);
          e.charge = 0;
          e.go('recover', 0.4); e.cd = THROW_CD + (seed % 3) * 0.3;
        }
      } else if (e.state === 'recover') {
        if ((e.timer -= dt) <= 0) e.go('idle', 0);
      } else if (dist < THROW_RANGE && A.y > anim.y - 60) {
        anim.facing = dx > 0 ? 1 : -1;
        if (e.cd <= 0) e.go('windup', WIND);
      }
      e.turn = toward(e.turn, anim.facing, Math.min(1, dt * 10));
      pose();
    },
    /** @param {any} r */
    draw(r) {
      const rx = Math.round(anim.x), ry = Math.round(anim.y) - FLOAT + hover;
      const fx = r.fx;
      // la traînée de fumée sous lui (avant le corps : derrière)
      fx.style({ blend: 'alpha', lit: true, z: Z.ACTOR + 0.004 });
      for (let i = 0; i < 4; i++) {
        const k = (e.t * 0.8 + i / 4) % 1;
        fx.ellipse(rx + Math.round(Math.sin(k * 6 + i + ph) * 2) - anim.facing * Math.round(k * 4), ry + 2 + Math.round(k * 8), 4 - k * 2, 2, DSKIN[1], 0.6 * (1 - k));
      }
      R.draw(r, rx, ry);
      // une ceinture d'or et un bracelet
      const b = r.batch;
      b.style(S_GOLD);
      R.at(R.J.handU[0], R.J.handV[0], AT);
      b.rect(rx + Math.round(AT[0]) - 1, ry + Math.round(AT[1]) + 1, 3, 1, GOLDR[2]);
      // les yeux qui brillent
      const E = R.eye;
      fx.style({ blend: 'add', lit: false, z: Z.ACTOR - 0.012 });
      if (E.on) fx.rect(rx + E.x, ry + E.y, 1, Math.max(1, E.h), EYE, 1);
      if (R.eyeFar.on) fx.rect(rx + R.eyeFar.x, ry + R.eyeFar.y, 1, Math.max(1, R.eyeFar.h), EYE, 0.85);
      // la boule de feu qui grossit entre ses mains
      if (e.charge > 0) {
        hands(AT);
        const s = 1 + e.charge * 3, x = Math.round(AT[0]), y = Math.round(AT[1]);
        fx.glow(x, y, 6 + e.charge * 8, FIRE[0], 0.2 + 0.25 * e.charge);
        fx.ellipse(x, y, s, s, FIRE[1], 0.9);
        fx.rect(x - 1, y - 1, 2, 2, FIRE[3], 1);
      }
    },
    box() { return { x: anim.x - 7, y: anim.y - FLOAT - H, w: 14, h: H + 4 }; },
  };

  /** le point entre ses mains, px monde @param {Float64Array} out */
  function hands(out) {
    const rx = Math.round(anim.x), ry = Math.round(anim.y) - FLOAT + hover;
    R.at(R.J.handU[0], R.J.handV[0], out);
    const x0 = out[0], y0 = out[1];
    R.at(R.J.handU[1], R.J.handV[1], out);
    out[0] = rx + (x0 + out[0]) / 2; out[1] = ry + (y0 + out[1]) / 2 - 3;
  }

  function pose() {
    const t = e.t, tq = held(t, 1 / 6), k = e.stateT;
    // base : en tailleur, bras croisés devant la poitrine, menton levé (il toise)
    want.bow = -0.04; want.nod = -0.08; want.lean = 0.03 * Math.sin(tq * 1.4 + ph);
    const hn = want.hands;
    hn[0] = H * 0.12; hn[1] = H * 0.55; hn[2] = H * 0.1; hn[3] = H * 0.5;
    if (e.state === 'windup') {
      // les deux mains montent au-dessus de la tête, la boule grossit entre elles
      const a = ease(k / (WIND * 0.5));
      want.bow = -0.04 - 0.16 * a; want.nod = -0.08 - 0.12 * a;
      hn[0] = H * (0.12 + 0.02 * a); hn[1] = H * (0.55 + 0.5 * a); hn[2] = H * (0.1 - 0.04 * a); hn[3] = H * (0.5 + 0.55 * a);
    } else if (e.state === 'recover') {
      // le lancer : les bras partent devant, le buste suit
      const a = ease(k / 0.4);
      want.bow = 0.22 - 0.2 * a; want.nod = 0.05;
      hn[0] = H * 0.5; hn[1] = H * (0.66 - 0.1 * a); hn[2] = H * 0.44; hn[3] = H * (0.62 - 0.1 * a);
    }
    const kk = e.state === 'recover' ? 0.5 : 0.25;
    cur.bow = toward(cur.bow, want.bow, kk); cur.lean = toward(cur.lean, want.lean, kk); cur.nod = toward(cur.nod, want.nod, kk);
    for (let i = 0; i < 4; i++) cur.hands[i] = toward(cur.hands[i], hn[i], kk);
    p.legs = 'sit'; p.seat = 0;
    p.feet[0] = H * 0.16; p.feet[1] = 0; p.feet[2] = H * 0.06; p.feet[3] = 0;   // jambes repliées, en tailleur
    p.turn = e.turn;
    p.bow = cur.bow; p.lean = cur.lean; p.nod = cur.nod; p.crouch = 0;
    p.breath = 3 * loopSway(t, 3, 1);
    p.blink = ((t + ph) % 3.7) < 0.12 ? 1 : 0;
    for (let i = 0; i < 4; i++) p.hands[i] = cur.hands[i];
    R.build();
  }

  e.reset();
  pose();
  return e;
}
void FLAME;
