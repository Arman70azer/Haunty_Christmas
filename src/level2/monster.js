// @ts-check
// La bête d'ombre qui poursuit Inès : deux fois sa taille, voûtée, de longs bras griffus, deux cornes, des yeux rouges
// qui brillent. Presque noire : on la lit à sa silhouette et à ses yeux, et à la brume sombre qui traîne derrière elle.
//   run    elle court à grandes enjambées, le buste en avant, les bras qui balancent loin (cinématique et poursuite)
//   pound  arrêtée devant une porte : elle lève les deux poings et cogne (la scène secoue la porte et la caméra)
//   idle   à l'arrêt, elle respire lourdement, les épaules qui montent et descendent
// La toucher, c'est la mort (la scène vérifie le contact avec box()).
import { createBiped, Z, loopSway } from '../../engine/pixelcore.js';
import { held, toward } from '../platformer/util.js';
import { SHADOW, OUTLINE } from './art.js';

const H = 56;
const EYE = 0xff2020;

export function createMonster() {
  /** @type {any} */ let ids = null;
  const R = createBiped({ H, skin: SHADOW, top: SHADOW, legs: SHADOW, hair: SHADOW, brow: SHADOW[0], outline: OUTLINE,
    head: 0.3, build: 1.25, hem: 0.3, face: true, z: Z.ACTOR + 0.004, name: 'monster',
    parts: { horn: { ramp: SHADOW, layer: 'head' } },
    add: (/** @type {any} */ f, /** @type {any} */ J, /** @type {string} */ layer) => {
      if (layer !== 'head' || !ids) return;
      const u = J.headU, v = J.headV, r = J.headR;
      f.capsule(u - 0.2 * r, v + 0.7 * r, u - 0.9 * r, v + 1.7 * r, 0.3 * r, 0.08 * r, ids.horn);   // les cornes, vers l'arrière
      if (f.front > -0.2) f.capsule(u + 0.3 * r, v + 0.75 * r, u - 0.2 * r, v + 1.8 * r, 0.26 * r, 0.06 * r, ids.horn);
    } });
  ids = R.part;
  const p = R.pose;
  const anim = { x: -200, y: 312, vx: 0, facing: 1 };
  const cur = { bow: 0.3, nod: 0, hands: new Float64Array([NaN, NaN, NaN, NaN]) };
  /** la brume sombre qui traîne derrière elle @type {{ x: number, y: number, t: number }[]} */
  const mist = [];
  const m = {
    R, anim, H,
    state: 'hidden', t: 0, stateT: 0, stride: 0, turn: 1, hits: 0,
    get on() { return m.state !== 'hidden'; },
    /** @param {number} x @param {number} y @param {string} [state] */
    place(x, y, state = 'run') { anim.x = x; anim.y = y; anim.vx = 0; anim.facing = 1; m.turn = 1; m.go(state); mist.length = 0; cur.hands.fill(NaN); },
    hide() { m.state = 'hidden'; mist.length = 0; },
    /** @param {string} s */
    go(s) { if (m.state !== s) { m.state = s; m.stateT = 0; } },
    /**
     * Un tick : elle avance de vx px/s (0 : arrêtée) ; y suit le sol (elle monte les marches, saute les obstacles bas).
     * @param {number} dt @param {number} vx @param {((x: number, fromY: number) => number) | null} groundTop
     */
    update(dt, vx, groundTop) {
      if (m.state === 'hidden') return;
      m.t += dt; m.stateT += dt;
      anim.vx = vx; anim.x += vx * dt;
      if (vx) anim.facing = Math.sign(vx);
      if (groundTop) {
        const gy = groundTop(anim.x, anim.y - 36);
        anim.y = gy < anim.y ? Math.max(gy, anim.y - 200 * dt) : Math.min(gy, anim.y + 260 * dt);   // monte et descend sans téléporter
      }
      m.stride += Math.abs(vx) * dt / (H * 0.9);
      m.turn = toward(m.turn, anim.facing, Math.min(1, dt * 8));
      if (Math.abs(vx) > 20 && Math.floor(m.t * 12) !== Math.floor((m.t - dt) * 12)) mist.push({ x: anim.x - anim.facing * 10, y: anim.y - 12 - Math.random() * 30, t: 0 });
      for (const q of mist) { q.t += dt; q.y -= 6 * dt; }
      for (let i = mist.length - 1; i >= 0; i--) if (mist[i].t > 0.8) mist.splice(i, 1);
      pose();
    },
    /** @param {any} r */
    draw(r) {
      if (m.state === 'hidden') return;
      const rx = Math.round(anim.x), ry = Math.round(anim.y), fx = r.fx;
      fx.style({ blend: 'alpha', lit: false, z: Z.ACTOR + 0.008 });
      for (const q of mist) fx.ellipse(Math.round(q.x), Math.round(q.y), 4 + q.t * 8, 3 + q.t * 5, 0x0a0614, 0.55 * (1 - q.t / 0.8));
      R.draw(r, rx, ry);
      // les yeux rouges : un halo et deux points
      fx.style({ blend: 'add', lit: false, z: Z.ACTOR - 0.01 });
      const E = R.eye, F = R.eyeFar;
      if (E.on) { fx.glow(rx + E.x, ry + E.y + 1, 7, EYE, 0.35); fx.rect(rx + E.x - 1, ry + E.y, 2, Math.max(1, E.h), EYE, 1); }
      if (F.on) fx.rect(rx + F.x - 1, ry + F.y, 2, Math.max(1, F.h), EYE, 0.85);
    },
    /** la zone mortelle : le corps, un peu plus étroit que la silhouette (les griffes qui frôlent ne tuent pas) */
    box() { return { x: anim.x - 11, y: anim.y - H + 6, w: 22, h: H - 6 }; },
  };

  function pose() {
    const t = m.t, k = m.stateT, hn = new Float64Array(4);
    let bow = 0.3, nod = -0.15;
    p.legs = 'stand'; p.seat = NaN; p.crouch = 0; p.lean = 0;
    if (m.state === 'run') {
      p.legs = 'walk'; p.stride = m.stride % 1; p.halfStride = H * 0.24; p.swing = 0.9;
      bow = 0.42; nod = -0.3;
      hn.fill(NaN);
    } else if (m.state === 'walk') {                                    // elle renonce : pas lourds, dos voûté
      p.legs = 'walk'; p.stride = m.stride % 1; p.halfStride = H * 0.14; p.swing = 0.5;
      bow = 0.16; nod = 0.12;
      hn.fill(NaN);
    } else if (m.state === 'pound') {
      // les deux poings levés, puis abattus sur la porte, toutes les 0,55 s
      const c = (k % 0.55) / 0.55, up = c < 0.6;
      bow = up ? 0.05 : 0.36; nod = up ? -0.25 : 0.05;
      hn[0] = H * (up ? 0.2 : 0.44); hn[1] = H * (up ? 1.02 : 0.62); hn[2] = H * (up ? 0.12 : 0.4); hn[3] = H * (up ? 1.0 : 0.58);
      p.crouch = up ? 0 : 2;
    } else {
      bow = 0.36; nod = -0.1 + 0.05 * held(Math.sin(t * 2), 1);
      hn[0] = H * 0.22; hn[1] = H * 0.3; hn[2] = H * 0.16; hn[3] = H * 0.28;          // les bras qui pendent, griffes au niveau des genoux
    }
    const kk = 0.3;
    cur.bow = toward(cur.bow, bow, kk); cur.nod = toward(cur.nod, nod, kk);
    for (let i = 0; i < 4; i++) cur.hands[i] = Number.isNaN(hn[i]) ? NaN : toward(cur.hands[i], hn[i], 0.5);
    p.turn = m.turn; p.bow = cur.bow; p.nod = cur.nod;
    p.breath = 3 * loopSway(t, m.state === 'idle' ? 1.1 : 0.6, 1);
    p.blink = 0;
    for (let i = 0; i < 4; i++) p.hands[i] = cur.hands[i];
    R.build();
  }

  pose();
  return m;
}
