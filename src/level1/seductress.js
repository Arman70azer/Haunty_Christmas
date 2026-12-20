// @ts-check
// Les séductrices : elles ne frappent pas, elles ATTRAPENT. Robe longue, cheveux longs, talons.
//
//   idle      déhanché lent (paliers tenus), une main sur la hanche ; de temps en temps elle envoie un baiser
//             (la main passe à la bouche puis s'ouvre vers le héros) et un petit cœur s'envole
//   approach  si le héros est à sa hauteur et à moins de 110 px : elle vient vers lui, 50 px/s, pas croisés
//   grab      à son contact (sauf s'il roule ou clignote encore) : elle l'enlace, mains sur ses épaules, penchée vers lui.
//             La scène lance alors le mini-jeu de touches ; release() la repousse
//   stagger   repoussée : elle recule en titubant 2 s, les mains en avant ; puis 1,5 s sans pouvoir attraper
//
// On l'évite en roulade (invincible) ou en sautant par-dessus.
import { createBiped, Z, makeStyle, loopSway } from '../../engine/pixelcore.js';
import { SKIN, TIE, PARTY, BOOZE, HAIR, OUTLINE } from './art.js';

const SEE = 110, SPEED = 50, GRAB = 13, STAGGER = 2.0, AFTER = 1.5;
const HEART_C = 0xff40c8;

const S_LIPS = makeStyle({ z: Z.ACTOR - 0.004, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });

const held = (/** @type {number} */ v, /** @type {number} */ q) => Math.round(v / q) * q;
const toward = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ k) => (Number.isNaN(a) || Number.isNaN(b) ? b : a + (b - a) * k);
const ease = (/** @type {number} */ x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

// deux tenues, prises dans les rampes déjà en palette : robe rouge + blonde, robe violette + brune
const LOOKS = [{ dress: TIE, hair: BOOZE }, { dress: PARTY[2], hair: HAIR }];

/**
 * @param {{ x: number, y: number, min?: number, max?: number, look?: number, keys?: number, facing?: number }} d
 * @param {number} seed
 */
export function createSeductress(d, seed) {
  const H = 31, look = LOOKS[(d.look ?? 0) % LOOKS.length];
  const R = createBiped({ H, skin: SKIN, top: look.dress, legs: SKIN, shoes: look.dress, hair: look.hair, brow: look.hair[0],
    outline: OUTLINE, head: 0.36, build: 0.74, hem: 0.08, sleeve: 'short', hairLen: 0.2, folds: 1, face: true, z: Z.ACTOR, name: 'seductress' });
  const anim = { x: d.x, y: d.y, vx: 0, facing: d.facing ?? -1 };
  const p = R.pose;
  const ph = (seed % 7) * 0.71;
  const cur = { bow: 0, lean: 0, nod: 0, hands: new Float64Array([NaN, NaN, NaN, NaN]) };
  const want = { bow: 0, lean: 0, nod: 0, hands: new Float64Array(4) };
  /** petits cœurs qui montent (baisers) @type {{ x: number, y: number, t: number }[]} */
  const hearts = [];

  const e = {
    kind: 'seductress', R, anim, H, keys: d.keys ?? 4,
    state: 'idle', stateT: 0, t: ph, stride: 0, turn: anim.facing, kissT: 2 + (seed % 3), cd: 0,
    reset() {
      anim.x = d.x; anim.y = d.y; anim.vx = 0; anim.facing = d.facing ?? -1;
      e.state = 'idle'; e.stateT = 0; e.cd = 0; e.turn = anim.facing; e.kissT = 2 + (seed % 3);
      hearts.length = 0; cur.hands.fill(NaN);
    },
    /** @param {string} s */
    go(s) { e.state = s; e.stateT = 0; },
    /**
     * @param {number} dt @param {any} hero @returns {boolean} true au moment où elle l'attrape
     */
    update(dt, hero) {
      e.t += dt; e.stateT += dt; e.cd = Math.max(0, e.cd - dt);
      const A = hero.ctl.anim, dx = A.x - anim.x, dist = Math.abs(dx), level = Math.abs(A.y - anim.y) < 14;
      let vx = 0, grabbed = false;
      if (e.state === 'grab') {
        anim.facing = dx > 0 ? 1 : -1;
      } else if (e.state === 'stagger') {
        const k = e.stateT / STAGGER;
        vx = -anim.facing * 34 * (1 - k) * (0.6 + 0.4 * Math.abs(Math.sin(e.stateT * 7)));   // recule par à-coups
        if (e.stateT >= STAGGER) { e.go('idle'); e.cd = AFTER; }
      } else {
        // attrape : contact des corps, à la même hauteur (un saut passe au-dessus), s'il n'esquive pas
        const hb = hero.box();
        const touch = hb.x < anim.x + GRAB / 2 + 5 && hb.x + hb.w > anim.x - GRAB / 2 - 5 && hb.y + hb.h > anim.y - H + 8 && hb.y < anim.y;
        if (touch && e.cd <= 0 && hero.vulnerable && !hero.rolling) { e.go('grab'); anim.facing = dx > 0 ? 1 : -1; grabbed = true; }
        else if (level && dist < SEE && e.cd <= 0 && hero.vulnerable) {
          e.state = 'approach';
          anim.facing = dx > 0 ? 1 : -1;
          if (dist > 6) vx = anim.facing * SPEED;
        } else {
          if (e.state === 'approach') e.go('idle');
          // baiser envoyé de temps en temps, vers le héros s'il est dans les parages
          if (dist < 260) anim.facing = dx > 0 ? 1 : -1;
          if ((e.kissT -= dt) <= 0) { e.kissT = 3.2 + (seed % 4) * 0.4; e.go('kiss'); }
          if (e.state === 'kiss' && e.stateT > 0.5 && hearts.length < 4 && !hearts.some((q) => q.t < 0.2)) {
            hearts.push({ x: anim.x + anim.facing * 8, y: anim.y - H + 6, t: 0 });
          }
          if (e.state === 'kiss' && e.stateT > 0.9) e.go('idle');
        }
      }
      anim.vx = vx;
      anim.x += vx * dt;
      if (d.min !== undefined) anim.x = Math.max(d.min, anim.x);
      if (d.max !== undefined) anim.x = Math.min(d.max, anim.x);
      e.stride += Math.abs(vx) * dt / (H * 0.42);
      e.turn = toward(e.turn, anim.facing, Math.min(1, dt * 14));
      for (const q of hearts) { q.t += dt; q.y -= 14 * dt; q.x += Math.sin(q.t * 5) * 0.3; }
      for (let i = hearts.length - 1; i >= 0; i--) if (hearts[i].t > 1.4) hearts.splice(i, 1);
      pose(vx);
      return grabbed;
    },
    /** repoussée par le héros (mini-jeu réussi) */
    release() { e.go('stagger'); },
    /** la prise s'arrête sans la repousser (mort du héros) */
    drop() { e.go('idle'); e.cd = AFTER; },
    /** @param {any} r */
    draw(r) {
      const rx = Math.round(anim.x), ry = Math.round(anim.y);
      R.draw(r, rx, ry);
      // rouge à lèvres : 2 px sous les yeux, côté visage
      const E = R.eye;
      if (E.on) {
        const b = r.batch;
        b.style(S_LIPS);
        b.rect(rx + E.x + (anim.facing > 0 ? 0 : -1), ry + E.y + 3, 2, 1, TIE[2]);
      }
      // cœurs en fx (lumineux, sans palette)
      const fx = r.fx;
      fx.style({ blend: 'add', lit: false, z: Z.ACTOR - 0.01 });
      for (const q of hearts) {
        const a = 0.9 * (1 - q.t / 1.4), hx = Math.round(q.x), hy = Math.round(q.y);
        fx.rect(hx - 2, hy, 2, 2, HEART_C, a); fx.rect(hx + 1, hy, 2, 2, HEART_C, a); fx.rect(hx - 1, hy + 2, 3, 1, HEART_C, a); fx.rect(hx, hy + 3, 1, 1, HEART_C, a);
      }
      if (e.state === 'grab') {
        // un nuage de cœurs autour du couple
        for (let i = 0; i < 4; i++) {
          const k = (e.t * 0.8 + i / 4) % 1, hx = Math.round(anim.x + anim.facing * 6 + Math.sin(i * 2.1 + e.t * 2) * 12), hy = Math.round(anim.y - H - 4 - k * 18);
          const a = 0.8 * (1 - k);
          fx.rect(hx - 2, hy, 2, 2, HEART_C, a); fx.rect(hx + 1, hy, 2, 2, HEART_C, a); fx.rect(hx - 1, hy + 2, 3, 1, HEART_C, a); fx.rect(hx, hy + 3, 1, 1, HEART_C, a);
        }
      }
    },
    box() { return { x: anim.x - 6, y: anim.y - H, w: 12, h: H }; },
  };

  /** @param {number} vx */
  function pose(vx) {
    const t = e.t, tq = held(t, 1 / 6), k = e.stateT;
    // base : déhanché (le bassin part d'un côté, les épaules de l'autre), menton levé
    want.bow = -0.03; want.nod = -0.05;
    want.lean = 0.07 * Math.sin(tq * 2.2 + ph);
    const hn = want.hands; hn.fill(NaN);
    hn[2] = -H * 0.08; hn[3] = H * 0.42;                                  // main loin sur la hanche
    if (e.state === 'kiss') {
      // la main proche à la bouche, puis s'ouvre vers lui
      const a = ease(k / 0.35), o = ease((k - 0.45) / 0.3);
      hn[0] = H * (0.12 + 0.3 * o); hn[1] = H * (0.45 + 0.28 * a - 0.08 * o);
      want.nod = -0.05 + 0.1 * a - 0.15 * o;
    } else if (e.state === 'approach') {
      want.lean = 0.04 * Math.sin(tq * 4 + ph); want.bow = 0.04;
      hn[0] = H * 0.2; hn[1] = H * 0.62;                                  // main tendue, invitante
    } else if (e.state === 'grab') {
      // enlacé : les deux mains sur ses épaules, penchée vers lui
      want.bow = 0.16; want.lean = 0.05; want.nod = 0.08;
      hn[0] = H * 0.42; hn[1] = H * 0.72 + held(Math.sin(t * 3), 1);
      hn[2] = H * 0.36; hn[3] = H * 0.66;
    } else if (e.state === 'stagger') {
      const a = ease(k / 0.3);
      want.bow = -0.12 * a + 0.1 * Math.sin(k * 7) * (1 - k / STAGGER); want.lean = -0.06; want.nod = -0.2 * a;
      hn[0] = H * 0.34; hn[1] = H * 0.7; hn[2] = H * 0.28; hn[3] = H * 0.78;
    } else {
      hn[0] = H * 0.06; hn[1] = H * 0.34;                                 // bras proche le long du corps
    }
    const kk = e.state === 'grab' || e.state === 'stagger' ? 0.4 : 0.2;
    cur.bow = toward(cur.bow, want.bow, kk); cur.lean = toward(cur.lean, want.lean, kk); cur.nod = toward(cur.nod, want.nod, kk);
    for (let i = 0; i < 4; i++) cur.hands[i] = toward(cur.hands[i], hn[i], kk);
    p.legs = vx !== 0 ? 'walk' : 'stand';
    p.stride = e.stride % 1;
    p.halfStride = H * 0.1;                                               // petits pas sur talons
    p.swing = 0.15;
    p.turn = e.turn;
    p.bow = cur.bow; p.lean = cur.lean; p.nod = cur.nod;
    p.crouch = 0;
    p.breath = 3 * loopSway(t, 3.2, 1);
    p.blink = ((t + ph) % 3.1) < 0.14 || (e.state === 'kiss' && k > 0.4 && k < 0.7) ? 1 : 0;   // clin d'œil avec le baiser
    for (let i = 0; i < 4; i++) p.hands[i] = cur.hands[i];
    R.build();
  }

  e.reset();
  pose(0);
  return e;
}
