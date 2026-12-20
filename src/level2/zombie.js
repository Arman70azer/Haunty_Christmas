// @ts-check
// Les zombies du château : la mécanique du cogneur du niveau 1 (drunks.js), avec un autre corps et d'autres poses.
//   errance  marche raide sur sa zone, bras tendus devant lui, la tête penchée sur l'épaule, une jambe qui traîne
//            (le pas boite : un temps long, un temps court) ; des pauses où il oscille sur place
//   attaque  s'il voit Inès à sa hauteur, il s'approche, LÈVE les deux bras au-dessus de la tête (signal lisible,
//            0,5 s), les ABAT devant lui (0,15 s, 20 px), puis titube en avant, déséquilibré
// On le passe en roulade ou par-dessus. Ses yeux brillent d'un jaune pâle (fx) : on le repère dans le noir.
import { createBiped, Z } from '../../engine/pixelcore.js';
import { held, toward, ease } from '../platformer/util.js';
import { ZSKIN, RAGS, ZPANTS, OUTLINE } from './art.js';

const SEE = 160, REACH = 24, WALK = 30, WANDER = 12;
const WIND = 0.5, STRIKE = 0.15, RECOVER = 1.1;
const EYE = 0xf0f080;

/**
 * @param {{ x: number, y: number, min?: number, max?: number, H?: number, facing?: number }} d
 * @param {number} seed
 */
export function createZombie(d, seed) {
  const H = d.H ?? 30;
  const R = createBiped({ H, skin: ZSKIN, top: RAGS, legs: ZPANTS, hair: ZPANTS, brow: ZPANTS[0], outline: OUTLINE,
    head: 0.36, build: H > 32 ? 1.0 : 0.8, hem: 0.36, sleeve: 'short', folds: 1, face: true, z: Z.ACTOR, name: 'zombie' });
  const anim = { x: d.x, y: d.y, vx: 0, facing: d.facing ?? -1 };
  const p = R.pose;
  const cur = { bow: 0.12, lean: 0.06, nod: 0.2, crouch: 0, hands: new Float64Array([NaN, NaN, NaN, NaN]) };
  const want = { bow: 0, lean: 0, nod: 0, crouch: 0, hands: new Float64Array(4) };
  const ph = (seed % 11) * 0.57;

  const e = {
    kind: 'zombie', R, anim, H,
    state: 'idle', timer: 0, stateT: 0, cd: 0, t: ph, pauseT: 0, wanderDir: (seed & 1) ? 1 : -1,
    stride: 0, turn: anim.facing,
    reset() {
      anim.x = d.x; anim.y = d.y; anim.vx = 0; anim.facing = d.facing ?? -1;
      e.state = 'idle'; e.timer = 0; e.stateT = 0; e.cd = 0.8 + (seed % 5) * 0.25; e.pauseT = 0;
      e.turn = anim.facing; cur.hands.fill(NaN);
    },
    /** @param {string} s @param {number} time */
    go(s, time) { e.state = s; e.timer = time; e.stateT = 0; },
    /** @param {number} dt @param {any} hero @param {any} _shots @param {any} cam */
    update(dt, hero, _shots, cam) {
      e.t += dt; e.stateT += dt; e.cd = Math.max(0, e.cd - dt);
      const A = hero.ctl.anim, dx = A.x - anim.x, dist = Math.abs(dx), level = Math.abs(A.y - anim.y) < 26;
      let vx = 0;
      if (e.state === 'windup') {
        if ((e.timer -= dt) <= 0) e.go('strike', STRIKE);
      } else if (e.state === 'strike') {
        const hx = anim.facing > 0 ? anim.x + 4 : anim.x - 24, hb = hero.box();
        if (hb.x < hx + 20 && hb.x + hb.w > hx && hb.y < anim.y - 6 && hb.y + hb.h > anim.y - 26 && hero.vulnerable) hero.hurt(anim.x, cam, 'punch');
        vx = anim.facing * 30;
        if ((e.timer -= dt) <= 0) e.go('recover', RECOVER);
      } else if (e.state === 'recover') {
        if (e.stateT < 0.3) vx = anim.facing * 22 * (1 - e.stateT / 0.3);
        if ((e.timer -= dt) <= 0) e.go('idle', 0);
      } else if (level && dist < SEE) {
        anim.facing = dx > 0 ? 1 : -1;
        if (dist < REACH && e.cd <= 0 && !hero.rolling) { e.go('windup', WIND); e.cd = WIND + STRIKE + RECOVER; }
        else if (dist > REACH - 6) vx = anim.facing * WALK * limp();
      } else {
        if (e.pauseT > 0) e.pauseT -= dt;
        else {
          vx = e.wanderDir * WANDER * limp();
          if ((d.min !== undefined && anim.x < d.min && e.wanderDir < 0) || (d.max !== undefined && anim.x > d.max && e.wanderDir > 0)) { e.wanderDir *= -1; e.pauseT = 1.6; }
        }
        if (vx) anim.facing = vx > 0 ? 1 : -1;
      }
      anim.vx = vx;
      anim.x += vx * dt;
      if (d.min !== undefined) anim.x = Math.max(d.min - 10, anim.x);
      if (d.max !== undefined) anim.x = Math.min(d.max + 10, anim.x);
      e.stride += Math.abs(vx) * dt / (H * 0.46);
      e.turn = toward(e.turn, anim.facing, Math.min(1, dt * 10));
      pose(vx);
    },
    /** @param {any} r */
    draw(r) {
      const rx = Math.round(anim.x), ry = Math.round(anim.y);
      R.draw(r, rx, ry);
      const E = R.eye;
      if (E.on) {
        r.fx.style({ blend: 'add', lit: false, z: Z.ACTOR - 0.012 });
        r.fx.rect(rx + E.x, ry + E.y, 1, Math.max(1, E.h), EYE, 0.95);
        if (R.eyeFar.on) r.fx.rect(rx + R.eyeFar.x, ry + R.eyeFar.y, 1, Math.max(1, R.eyeFar.h), EYE, 0.8);
      }
    },
    box() { return { x: anim.x - 7, y: anim.y - H, w: 14, h: H }; },
  };

  /** la boiterie : la vitesse suit le pas, un temps long (jambe valide), un temps court (la jambe qui traîne) */
  function limp() { const c = e.stride % 1; return c < 0.5 ? 1.25 : 0.55; }

  /** @param {number} vx */
  function pose(vx) {
    const t = e.t, moving = vx !== 0 && e.state !== 'strike' && e.state !== 'recover';
    const tq = held(t, 0.125), c = e.stride % 1;
    // base : bras tendus devant, tête penchée sur l'épaule, le corps qui penche du côté de la jambe qui traîne
    want.bow = 0.12 + 0.03 * Math.sin(tq * 1.1 + ph);
    want.lean = moving ? (c < 0.5 ? 0.02 : 0.09) : 0.05 * Math.sin(tq * 0.9 + ph);
    want.nod = 0.18 + 0.06 * Math.sin(tq * 0.7 + ph);
    want.crouch = 0;
    const hn = want.hands;
    hn[0] = H * 0.42; hn[1] = H * (0.6 + 0.02 * held(Math.sin(t * 1.3 + ph), 1));
    hn[2] = H * 0.36; hn[3] = H * (0.56 + 0.02 * held(Math.sin(t * 1.1 + ph + 1), 1));
    const k = e.stateT;
    if (e.state === 'windup') {
      // 1. il se redresse, les deux bras montent au-dessus de la tête
      const a = ease(k / (WIND * 0.6));
      want.bow = 0.12 - 0.26 * a; want.lean = -0.04 * a; want.nod = 0.18 - 0.3 * a;
      hn[0] = H * (0.42 - 0.3 * a); hn[1] = H * (0.6 + 0.48 * a); hn[2] = H * (0.36 - 0.32 * a); hn[3] = H * (0.56 + 0.5 * a);
      if (a >= 1) { hn[1] += held(Math.sin(t * 40), 1) * 0.5; hn[3] -= held(Math.sin(t * 40), 1) * 0.5; }
    } else if (e.state === 'strike') {
      // 2. les bras s'abattent devant lui, tout le poids vers l'avant
      want.bow = 0.34; want.lean = 0.05; want.nod = 0.1; want.crouch = 1;
      hn[0] = H * 0.6; hn[1] = H * 0.44; hn[2] = H * 0.54; hn[3] = H * 0.4;
    } else if (e.state === 'recover') {
      // 3. emporté, plié en avant, bras ballants ; il se redresse lentement
      const a = ease(k / (RECOVER * 0.8));
      want.bow = 0.36 - 0.24 * a; want.nod = 0.4 - 0.22 * a; want.crouch = 1 - a;
      hn[0] = H * (0.36 + 0.06 * a); hn[1] = H * (0.26 + 0.34 * a); hn[2] = H * (0.3 + 0.06 * a); hn[3] = H * (0.24 + 0.32 * a);
    }
    const kk = e.state === 'strike' ? 0.6 : e.state === 'windup' ? 0.35 : 0.2;
    cur.bow = toward(cur.bow, want.bow, kk); cur.lean = toward(cur.lean, want.lean, kk);
    cur.nod = toward(cur.nod, want.nod, kk); cur.crouch = toward(cur.crouch, want.crouch, kk);
    for (let i = 0; i < 4; i++) cur.hands[i] = toward(cur.hands[i], hn[i], kk);
    p.legs = moving ? 'walk' : 'stand';
    p.stride = e.stride % 1;
    p.halfStride = H * 0.12;
    p.swing = 0;                                                    // les bras restent tendus : pas de balancier
    p.turn = e.turn;
    p.bow = cur.bow; p.lean = cur.lean; p.nod = cur.nod;
    p.crouch = Math.round(cur.crouch);
    p.breath = 0;                                                   // il ne respire pas
    p.blink = 0;
    for (let i = 0; i < 4; i++) p.hands[i] = cur.hands[i];
    R.build();
  }

  e.reset();
  pose(0);
  return e;
}
