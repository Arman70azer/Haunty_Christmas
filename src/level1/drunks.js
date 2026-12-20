// @ts-check
// Les fêtards ivres morts. Deux sortes :
//   cogneur  titube sur sa zone ; s'il voit le héros à sa hauteur, il s'approche, ARME son poing (signal lisible :
//            poing levé derrière l'épaule, 0,45 s), frappe (0,15 s, 20 px devant lui), puis part en avant, déséquilibré.
//            Il ne bloque pas le passage : on le passe en roulade ou par-dessus.
//   lanceur  reste à son poste, un verre à la main ; lève le bras derrière la tête (0,55 s) et lance le verre en cloche.
//
// Animation : le squelette createBiped du moteur, posé à la main à chaque tick (pas le cycle de course du héros) :
//   - marche à petits pas (legs 'walk'), à cadence irrégulière : un ivrogne ne marche pas au métronome
//   - balancement de tout le corps et tête qui dodeline, en PALIERS tenus (pas de glissement sous le px)
//   - chaque attaque en trois temps qui se lisent : préparation (on voit le bras partir), coup, conséquence
//   - les poses passent de l'une à l'autre en quelques ticks (mélange), jamais d'un coup
import { createBiped, Z, makeStyle, loopSway } from '../../engine/pixelcore.js';
import { DRUNK_SKIN, PARTY, PANTS, DRUNK_HAIR, OUTLINE, GLASS, BOOZE } from './art.js';

const SEE = 170, REACH = 24, WALK = 44, WANDER = 16;
const WIND_PUNCH = 0.45, STRIKE = 0.15, RECOVER = 1.1;
const THROW_RANGE = 300, WIND_THROW = 0.55, THROW_CD = 2.0;

const S_CUP = makeStyle({ z: Z.ACTOR - 0.006, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });

/** palier tenu : arrondit v au pas `q` (les petits mouvements avancent par crans, comme une animation dessinée) */
const held = (/** @type {number} */ v, /** @type {number} */ q) => Math.round(v / q) * q;
/** rapproche a de b (mélange de pose sur quelques ticks) */
const toward = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ k) => (Number.isNaN(a) || Number.isNaN(b) ? b : a + (b - a) * k);
/** 0 → 1 en douceur */
const ease = (/** @type {number} */ x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

/**
 * @param {{ kind: 'puncher' | 'thrower', x: number, y: number, min?: number, max?: number, shirt?: number, H?: number, facing?: number }} d
 * @param {number} seed
 */
export function createDrunk(d, seed) {
  const H = d.H ?? 31;
  const R = createBiped({ H, skin: DRUNK_SKIN, top: PARTY[(d.shirt ?? 0) % PARTY.length], legs: PANTS, hair: DRUNK_HAIR,
    brow: DRUNK_HAIR[0], outline: OUTLINE, head: 0.36, build: H > 33 ? 1.05 : 0.82, hem: 0.37, face: true, z: Z.ACTOR, name: 'drunk' });
  const anim = { x: d.x, y: d.y, vx: 0, facing: d.facing ?? -1 };
  const p = R.pose;
  const AT = new Float64Array(2);
  // pose courante (mélangée) et pose voulue : bow, lean, nod, crouch, mains
  const cur = { bow: 0.1, lean: 0, nod: 0.2, crouch: 0, hands: new Float64Array([NaN, NaN, NaN, NaN]) };
  const want = { bow: 0, lean: 0, nod: 0, crouch: 0, hands: new Float64Array(4) };
  const ph = (seed % 11) * 0.57;                     // chaque fêtard a son propre rythme

  const e = {
    kind: d.kind, R, anim, H,
    state: 'idle', timer: 0, stateT: 0, cd: 0, t: ph, pauseT: 0, wanderDir: (seed & 1) ? 1 : -1,
    stride: 0, turn: anim.facing, holding: d.kind === 'thrower',
    reset() {
      anim.x = d.x; anim.y = d.y; anim.vx = 0; anim.facing = d.facing ?? -1;
      e.state = 'idle'; e.timer = 0; e.stateT = 0; e.cd = 0.8 + (seed % 5) * 0.25; e.pauseT = 0;
      e.turn = anim.facing; e.holding = d.kind === 'thrower';
      cur.hands.fill(NaN);
    },
    /** @param {string} s @param {number} time */
    go(s, time) { e.state = s; e.timer = time; e.stateT = 0; },
    /**
     * @param {number} dt @param {any} hero createLevelHero @param {any} glasses @param {any} cam
     */
    update(dt, hero, glasses, cam) {
      e.t += dt; e.stateT += dt; e.cd = Math.max(0, e.cd - dt);
      const A = hero.ctl.anim, dx = A.x - anim.x, dist = Math.abs(dx), level = Math.abs(A.y - anim.y) < 26;
      let vx = 0;
      if (e.kind === 'puncher') {
        if (e.state === 'windup') {
          if ((e.timer -= dt) <= 0) e.go('strike', STRIKE);
        } else if (e.state === 'strike') {
          // zone de frappe : devant lui, à hauteur de poitrine
          const hx = anim.facing > 0 ? anim.x + 4 : anim.x - 24, hb = hero.box();
          if (hb.x < hx + 20 && hb.x + hb.w > hx && hb.y < anim.y - 12 && hb.y + hb.h > anim.y - 24 && hero.vulnerable) hero.hurt(anim.x, cam, 'punch');
          vx = anim.facing * 30;                                   // le poids part avec le coup
          if ((e.timer -= dt) <= 0) e.go('recover', RECOVER);
        } else if (e.state === 'recover') {
          if (e.stateT < 0.3) vx = anim.facing * 22 * (1 - e.stateT / 0.3);   // emporté par son élan
          if ((e.timer -= dt) <= 0) e.go('idle', 0);
        } else if (level && dist < SEE) {
          anim.facing = dx > 0 ? 1 : -1;
          if (dist < REACH && e.cd <= 0 && !hero.rolling) { e.go('windup', WIND_PUNCH); e.cd = WIND_PUNCH + STRIKE + RECOVER; }
          else if (dist > REACH - 6) vx = anim.facing * WALK;
        } else {
          // titube sur sa zone, avec des pauses
          if (e.pauseT > 0) e.pauseT -= dt;
          else {
            vx = e.wanderDir * WANDER;
            if ((d.min !== undefined && anim.x < d.min && e.wanderDir < 0) || (d.max !== undefined && anim.x > d.max && e.wanderDir > 0)) { e.wanderDir *= -1; e.pauseT = 1.2; }
          }
          if (vx) anim.facing = vx > 0 ? 1 : -1;
        }
      } else {
        // lanceur
        if (e.state === 'windup') {
          if ((e.timer -= dt) <= 0) {
            const hx = anim.x + anim.facing * 4, hy = anim.y - H - 2;
            glasses.throwAt(hx, hy, A.x + A.vx * 0.6, A.y - 14);
            e.holding = false;
            e.go('recover', 0.35); e.cd = THROW_CD + (seed % 3) * 0.3;
          }
        } else if (e.state === 'recover') {
          if ((e.timer -= dt) <= 0) e.go('idle', 0);
        } else {
          // il reprend un verre un peu après le lancer
          if (!e.holding && e.cd < THROW_CD - 0.6) e.holding = true;
          if (dist < THROW_RANGE && A.y > anim.y - 40) {
            anim.facing = dx > 0 ? 1 : -1;
            if (e.cd <= 0 && e.holding) e.go('windup', WIND_THROW);
          }
        }
      }
      // marche bornée à la zone ; cadence irrégulière : le pas accélère et ralentit
      anim.vx = vx;
      anim.x += vx * dt;
      if (d.min !== undefined) anim.x = Math.max(d.min - 10, anim.x);
      if (d.max !== undefined) anim.x = Math.min(d.max + 10, anim.x);
      const stepLen = H * 0.5;                                     // un cycle (deux pas) en px
      e.stride += Math.abs(vx) * dt / stepLen * (1 + 0.35 * Math.sin(e.t * 2.3 + ph));
      // demi-tour : la largeur passe par le profil en quelques ticks (pas de retournement sec)
      e.turn = toward(e.turn, anim.facing, Math.min(1, dt * 14));
      pose(vx);
    },
    /** @param {any} r */
    draw(r) {
      const rx = Math.round(anim.x), ry = Math.round(anim.y);
      R.draw(r, rx, ry);
      if (e.holding && e.state !== 'recover') {
        // le verre dans la main proche (rest space → px)
        R.at(R.J.handU[0], R.J.handV[0], AT);
        const gx = rx + Math.round(AT[0]) - 1, gy = ry + Math.round(AT[1]) - 4;
        const b = r.batch;
        b.style(S_CUP);
        b.rect(gx, gy, 3, 5, GLASS[3]);
        b.rect(gx, gy + 2, 3, 3, BOOZE[3]);
        b.rect(gx, gy, 1, 2, GLASS[1]);
      }
    },
    /** @returns {{x:number,y:number,w:number,h:number}} */
    box() { return { x: anim.x - 7, y: anim.y - H, w: 14, h: H }; },
  };

  /** la pose voulue selon l'état, puis mélange vers elle et construction du squelette @param {number} vx */
  function pose(vx) {
    const t = e.t, moving = vx !== 0 && e.state !== 'strike' && e.state !== 'recover';
    // --- base ivre : balancement lent du corps, tête lourde qui dodeline (paliers d'1/8 s) ---
    const tq = held(t, 0.125);
    want.bow = 0.07 + 0.04 * Math.sin(tq * 1.3 + ph);
    want.lean = 0.05 * Math.sin(tq * 1.7 + ph);
    want.nod = 0.22 + 0.12 * Math.sin(tq * 1.1 + ph * 2);
    want.crouch = 0;
    const hn = want.hands;
    hn.fill(NaN);
    if (e.kind === 'thrower' && e.holding) { hn[0] = H * 0.16; hn[1] = H * 0.56 + held(Math.sin(t * 1.4 + ph), 1); }   // verre tenu devant la poitrine

    const k = e.stateT;
    if (e.kind === 'puncher') {
      if (e.state === 'windup') {
        // 1. préparation : il se redresse, recule le buste, le poing monte derrière l'épaule ; l'autre main en garde
        const a = ease(k / (WIND_PUNCH * 0.55));
        want.bow = 0.07 - 0.22 * a; want.lean = -0.04 * a; want.nod = 0.22 - 0.2 * a; want.crouch = a;
        hn[0] = H * (0.05 - 0.27 * a); hn[1] = H * (0.45 + 0.42 * a);          // poing au-dessus et derrière l'épaule
        hn[2] = H * 0.2; hn[3] = H * 0.62;
        if (a >= 1) hn[1] += held(Math.sin(t * 40), 1) * 0.5;     // le poing tremble, armé
      } else if (e.state === 'strike') {
        // 2. le coup : tout le poids vers l'avant, bras tendu à hauteur d'épaule
        want.bow = 0.26; want.lean = 0.05; want.nod = 0.05; want.crouch = 1;
        hn[0] = H * 0.58; hn[1] = H * 0.68;
        hn[2] = -H * 0.12; hn[3] = H * 0.5;
      } else if (e.state === 'recover') {
        // 3. la conséquence : emporté, plié en avant, bras ballants ; il se redresse lentement
        const a = ease(k / (RECOVER * 0.8));
        want.bow = 0.3 - 0.23 * a; want.nod = 0.45 - 0.23 * a; want.lean = 0.05 * (1 - a); want.crouch = 1 - a;
        hn[0] = H * (0.3 - 0.15 * a); hn[1] = H * (0.32 + 0.05 * a);
        hn[2] = H * (0.2 - 0.1 * a); hn[3] = H * 0.3;
      }
    } else {
      if (e.state === 'windup') {
        // le bras avec le verre part derrière la tête, l'autre main vise devant
        const a = ease(k / (WIND_THROW * 0.6));
        want.bow = 0.07 - 0.25 * a; want.lean = -0.04 * a; want.nod = 0.22 - 0.25 * a;
        hn[0] = H * (0.16 - 0.36 * a); hn[1] = H * (0.56 + 0.48 * a);
        hn[2] = H * 0.26 * a; hn[3] = H * (0.4 + 0.25 * a);
      } else if (e.state === 'recover') {
        // le bras est passé : accompagnement vers le bas, le buste suit
        const a = ease(k / 0.35);
        want.bow = 0.26 - 0.19 * a; want.lean = 0.04 * (1 - a); want.nod = 0.1;
        hn[0] = H * 0.42; hn[1] = H * (0.6 - 0.2 * a);
      }
    }

    // --- mélange vers la pose voulue : rapide pendant le coup, plus mou ailleurs ---
    const kk = e.state === 'strike' ? 0.6 : e.state === 'windup' ? 0.35 : 0.2;
    cur.bow = toward(cur.bow, want.bow, kk); cur.lean = toward(cur.lean, want.lean, kk);
    cur.nod = toward(cur.nod, want.nod, kk); cur.crouch = toward(cur.crouch, want.crouch, kk);
    for (let i = 0; i < 4; i++) cur.hands[i] = toward(cur.hands[i], hn[i], kk);

    p.legs = moving ? 'walk' : 'stand';
    p.stride = e.stride % 1;
    p.halfStride = H * 0.13;                                       // petits pas
    p.swing = 0.25;
    p.turn = e.turn;
    p.bow = cur.bow; p.lean = cur.lean; p.nod = cur.nod;
    p.crouch = Math.round(cur.crouch);
    p.breath = 3 * loopSway(t, 3.6, 1);
    p.blink = ((t + ph) % 2.3) < 0.28 ? 1 : 0;                     // yeux lourds : il cligne souvent et longtemps
    for (let i = 0; i < 4; i++) p.hands[i] = cur.hands[i];
    R.build();
  }

  e.reset();
  pose(0);
  return e;
}
