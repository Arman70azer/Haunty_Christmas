// @ts-check
// Le héros du niveau 1 : il ne se bat pas. Il court, saute (contrôleur createPlatformer du moteur) et ROULE :
// une esquive au sol, rapide, pendant laquelle il est invincible. Dessiné par createHero (biped + états de jeu,
// cheveux brun foncé, lunettes) ; pendant la roulade, une boule repliée qui tourne par paliers de 45°.
import { createHero, createPlatformer, createVirtualInput, makeStyle, Z, loopSway } from '../../engine/pixelcore.js';
import { SKIN, SHIRT, JEANS, HAIR, OUTLINE, SPECS, BOTTLE_G } from './art.js';

export const HERO_H = 30;
export const MAX_HEARTS = 3;
const ROLL_TIME = 0.45, ROLL_SPEED = 215, ROLL_INVULN = 0.42, ROLL_COOLDOWN = 0.35;
const HURT_INVULN = 1.2, KNOCK_X = 150, KNOCK_Y = -170;
// boisson énergisante : course plus rapide un moment (vitesse et accélération ×)
export const BOOST_TIME = 6, BOOST_SPEED = 1.55;
const GLASS_C = 0xd8f0f8;                // éclats de verre de l'écran de game over
const PUKE = [0x8a8c28, 0xa8a838, 0x6a7a20];   // la scène de fin : jaune-vert, en fx (hors palette)

const S_SPECS = makeStyle({ z: Z.HERO - 0.006, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const S_BALL = makeStyle({ z: Z.HERO, occ: 0, emis: 0, emisGI: null, outline: OUTLINE, shade: 'round' });

/**
 * @param {{ groundBelow: (x: number, y: number) => number, onEvent?: (type: string, e: any) => void }} o
 */
export function createLevelHero(o) {
  /** @type {any} */ let partIds = null;   // ids des pièces de la coiffure, connus une fois le corps créé
  const fig = createHero({ H: HERO_H, skin: SKIN, top: SHIRT, legs: JEANS, hair: HAIR, brow: HAIR[0], outline: OUTLINE,
    head: 0.38, build: 0.82, hem: 0.4, belt: true, face: true, name: 'hero', z: Z.HERO,
    // coiffure : un peu longue sur le dessus, courte derrière et en bas, des mèches qui tombent sur les côtés
    parts: { nape: { ramp: SKIN, layer: 'head' }, hairTop: { ramp: HAIR, layer: 'head' }, hairSide: { ramp: HAIR, layer: 'head' } },
    add: (/** @type {any} */ f, /** @type {any} */ J, /** @type {string} */ layer) => {
      if (layer !== 'head' || !partIds) return;
      const u = J.headU, v = J.headV, r = J.headR;
      if (f.front < 0.6 && f.front > -0.25) f.ellipse(u - 0.62 * r, v - 0.38 * r, 0.34 * r, 0.4 * r, partIds.nape);   // la nuque dégagée : court en bas
      f.ellipse(u - 0.1 * r, v + 0.86 * r, 0.9 * r, 0.42 * r, partIds.hairTop, -0.15);               // le volume du dessus
      f.capsule(u + 0.3 * r, v + 1.05 * r, u + 0.85 * r, v + 0.6 * r, 0.34 * r, 0.16 * r, partIds.hairTop);   // la mèche qui retombe devant
      if (f.front > -0.25) {
        f.capsule(u - 0.1 * r, v + 0.8 * r, u - 0.02 * r, v + 0.05 * r, 0.22 * r, 0.12 * r, partIds.hairSide); // la mèche tombante sur le côté
      }
    },
    ground: (x, y) => o.groundBelow(x, y) });
  // lunettes : une petite monture carrée autour de chaque œil visible, une branche vers l'oreille et un pont
  // entre les deux verres de 3/4 ; posées après le dessin du corps, aux mêmes px que les yeux (R.eye / R.eyeFar)
  const R0 = fig.R, drawBody = R0.draw;
  R0.draw = (/** @type {any} */ r, /** @type {number} */ x, /** @type {number} */ y, /** @type {any} */ z, /** @type {any} */ name) => {
    drawBody(r, x, y, z, name);
    const b = r.batch, rx = Math.round(x), ry = Math.round(y), f = R0.fig.facing > 0 ? 1 : -1;
    b.style(S_SPECS);
    /** @param {{x:number,y:number,h:number,on:boolean}} e */
    const lens = (e) => {
      const ex = rx + e.x, ey = ry + e.y, h = Math.max(1, e.h);
      b.rect(ex - 1, ey - 1, 3, 1, SPECS[0]); b.rect(ex - 1, ey + h, 3, 1, SPECS[0]);   // haut et bas de la monture
      b.rect(ex + f, ey, 1, h, R0.pose.blink ? SPECS[1] : SPECS[2]);                    // le verre devant l'œil, un reflet
      if (R0.pose.blink) b.rect(ex, ey, 1, h, SPECS[1]);
    };
    const E = R0.eye, F = R0.eyeFar;
    if (!E.on) return;
    lens(E);
    if (F.on) {
      lens(F);
      const x0 = Math.min(E.x, F.x) + 2, x1 = Math.max(E.x, F.x) - 2;
      if (x1 >= x0) b.rect(rx + x0, ry + Math.min(E.y, F.y) - 1, x1 - x0 + 1, 1, SPECS[0]);   // le pont
    } else {
      b.rect(rx + E.x + (f > 0 ? -4 : 2), ry + E.y - 1, 3, 1, SPECS[0]);                       // la branche, vers l'oreille
    }
  };
  partIds = fig.R.part;
  const roller = createVirtualInput(['left', 'right', 'up', 'down', 'jump']);
  const emit = o.onEvent ?? (() => {});

  const h = {
    fig,
    /** @type {any} */ ctl: null,
    hearts: MAX_HEARTS,
    roll: 0,            // s restantes de roulade (> 0 : en train de rouler)
    rollCd: 0,          // recharge
    rollDir: 1,
    invuln: 0,          // s d'invincibilité restantes
    hurtFlash: 0,
    boost: 0,           // s de boisson énergisante restantes
    puddle: /** @type {{ x: number, y: number, f: number, pool: number } | null} */ (null),
    lastHit: 'punch',   // d'où venait le dernier coup : 'punch' | 'glass' (pour l'écran de game over)
    baseFeel: /** @type {any} */ (null),
    /** contrôleur neuf au point (x, y) = pieds @param {any} world @param {number} x @param {number} y */
    spawn(world, x, y) {
      h.ctl = createPlatformer(world, Math.round(x) - 4, Math.round(y) - 16, { onEvent: emit });
      h.baseFeel = { RUN_MAX: h.ctl.feel.RUN_MAX, RUN_ACCEL: h.ctl.feel.RUN_ACCEL, RUN_DECEL: h.ctl.feel.RUN_DECEL };
      h.roll = 0; h.rollCd = 0; h.invuln = 0; h.hurtFlash = 0; h.boost = 0; h.puddle = null;
      fig.reset(h.ctl.anim.x, h.ctl.anim.y, 1);
    },
    get rolling() { return h.roll > 0; },
    get vulnerable() { return h.invuln <= 0; },
    /** boîte de dégâts, px monde */
    box() {
      const A = h.ctl.anim, tall = h.roll > 0 ? 14 : HERO_H - 2;
      return { x: A.x - 5, y: A.y - tall, w: 10, h: tall };
    },
    /**
     * Un tick. input = les touches du joueur (ou une entrée vide pendant la cinématique).
     * @param {number} dt @param {any} input
     */
    update(dt, input) {
      const ctl = h.ctl, A = ctl.anim;
      h.rollCd = Math.max(0, h.rollCd - dt);
      h.invuln = Math.max(0, h.invuln - dt);
      h.hurtFlash = Math.max(0, h.hurtFlash - dt);
      h.boost = Math.max(0, h.boost - dt);
      // déclencher une roulade : dash (Shift / C / L), ou bas + saut, au sol seulement
      const wantRoll = input.pressed('dash') || (input.down('down') && input.pressed('jump'));
      if (h.roll <= 0 && h.rollCd <= 0 && ctl.grounded && wantRoll) {
        if (input.pressed('jump')) input.consume('jump');      // bas + saut : une roulade, pas un saut
        h.roll = ROLL_TIME;
        const ax = input.axisX();
        h.rollDir = ax !== 0 ? Math.sign(ax) : A.facing;
        h.invuln = Math.max(h.invuln, ROLL_INVULN);
        Object.assign(ctl.feel, { RUN_MAX: ROLL_SPEED, RUN_ACCEL: 6000 });
        ctl.vx = h.rollDir * ROLL_SPEED;
        emit('roll', { x: A.x, y: A.y });
      }
      if (h.roll > 0) {
        h.roll -= dt;
        roller.set('left', h.rollDir < 0).set('right', h.rollDir > 0);
        roller.update();
        ctl.update(dt, roller);
        if (h.roll <= 0 || !ctl.grounded) {                     // fin de roulade (ou on tombe d'un rebord)
          h.roll = 0; h.rollCd = ROLL_COOLDOWN;
          Object.assign(ctl.feel, h.baseFeel);
          roller.releaseAll(); roller.update();
        }
      } else {
        // la vitesse de course du moment : normale, ou dopée par la boisson énergisante
        const B = h.baseFeel, k = h.boost > 0 ? BOOST_SPEED : 1;
        ctl.feel.RUN_MAX = B.RUN_MAX * k; ctl.feel.RUN_ACCEL = B.RUN_ACCEL * k; ctl.feel.RUN_DECEL = B.RUN_DECEL;
        ctl.update(dt, input);
      }
      fig.update(dt, A);
    },
    /**
     * Touché par un poing ou un verre. Renvoie true si le coup porte.
     * @param {number} fromX d'où vient le coup (pour le recul) @param {any} cam @param {'punch' | 'glass'} [kind]
     */
    hurt(fromX, cam, kind = 'punch') {
      if (h.invuln > 0) return false;
      h.lastHit = kind;
      h.hearts--;
      h.invuln = HURT_INVULN; h.hurtFlash = 0.2;
      const dir = Math.sign(h.ctl.anim.x - fromX) || 1;
      h.ctl.vx = dir * KNOCK_X; h.ctl.vy = KNOCK_Y;
      if (h.roll > 0) { h.roll = 0; Object.assign(h.ctl.feel, h.baseFeel); }
      if (cam && cam.addTrauma) cam.addTrauma(0.35);
      emit('hurt', { hearts: h.hearts });
      return true;
    },
    /** @param {any} r */
    draw(r) {
      // clignotement d'invincibilité après un coup : paliers de 0,1 s (pas pendant une roulade, qui a sa propre forme)
      if (h.invuln > 0 && h.roll <= 0 && h.hearts < MAX_HEARTS + 1 && Math.floor(h.invuln * 10) % 2 === 1 && h.invuln < HURT_INVULN - 0.05) return;
      if (h.roll > 0) drawBall(r, h.ctl.anim.x, h.ctl.anim.y, h.rollDir, ROLL_TIME - h.roll);
      else fig.draw(r);
    },
    /**
     * La cinématique de réveil : assis sur le canapé, endormi, puis réveillé, puis debout.
     * @param {any} r @param {number} x pieds @param {number} y sol @param {number} t s depuis le début @param {number} seatH
     */
    drawWaking(r, x, y, t, seatH) {
      const R = fig.R, p = R.pose;
      const asleep = t < 1.6, standing = t >= 2.6;
      p.legs = standing ? 'stand' : 'sit';
      p.seat = seatH;
      p.bow = asleep ? 0.2 : standing ? 0 : 0.08;
      p.nod = asleep ? 0.6 : 0;
      p.blink = asleep ? 1 : (t > 1.9 && t < 2.0 ? 1 : 0);
      p.breath = asleep ? 3 * loopSway(t, 4, 1) : 0;
      p.look = !asleep && !standing ? (t < 2.2 ? -1 : 1) : 0;       // regarde à gauche, puis à droite
      p.turn = 1;
      R.build();
      R.draw(r, x, standing ? y : y);
    },
    /**
     * Attrapé par une séductrice : tourné vers elle, buste en arrière, les mains qui la repoussent de plus en plus fort
     * à chaque bonne touche ; il tremble quand la jauge de luxure monte.
     * @param {any} r @param {number} facing vers elle @param {number} t s depuis la prise @param {number} done part des touches réussies 0–1 @param {number} lust 0–1
     */
    drawGrabbed(r, facing, t, done, lust) {
      const R = fig.R, p = R.pose, A = h.ctl.anim;
      // debout, les deux pieds au sol : on efface ce que le cycle de course a laissé (squash, rebond, pieds posés…)
      p.legs = 'stand'; p.turn = facing; p.look = 0; p.seat = NaN; p.sy = 1; p.bob = 0; p.dx = 0; p.air = 0; p.toe = 0; p.yaw = NaN;
      p.feet.fill(NaN);
      p.bow = -0.1 - 0.06 * done; p.lean = -0.03; p.nod = lust > 0.5 ? 0.15 : -0.12; p.crouch = 0;
      p.breath = 3 * loopSway(t, 0.8, 1);                              // il respire vite
      p.blink = lust > 0.75 && Math.floor(t * 6) % 3 === 0 ? 1 : 0;   // les yeux qui chavirent
      p.hands[0] = HERO_H * (0.24 + 0.14 * done); p.hands[1] = HERO_H * 0.62;
      p.hands[2] = HERO_H * (0.2 + 0.12 * done); p.hands[3] = HERO_H * 0.7;
      R.build();
      const shake = lust > 0.6 ? (Math.floor(t * 20) % 2 ? 1 : 0) : 0;
      R.draw(r, Math.round(A.x) + shake, Math.round(A.y));
      p.hands.fill(NaN);                                                // le corps du jeu reprend la main ensuite
    },
    /**
     * La scène de fin (t = s depuis l'arrivée devant la porte de secours) :
     *   0–1,0    essoufflé, plié, mains sur les genoux
     *   1,0–1,6  deux haut-le-cœur : le buste se jette en avant, une main sur le ventre, les joues gonflées
     *   1,6–3,0  il vomit : un jet qui retombe devant lui et fait une flaque (fx), le corps secoué
     *   3,0–3,6  il s'essuie la bouche d'un revers de main, toujours penché
     *   3,6–     il se redresse et lève les yeux vers la neige ; la buée sort de sa bouche dans le froid
     * @param {any} r @param {number} t
     */
    drawOutro(r, t) {
      const R = fig.R, p = R.pose, A = h.ctl.anim, f = A.facing >= 0 ? 1 : -1, H = HERO_H;
      p.legs = 'stand'; p.turn = f; p.look = 0; p.seat = NaN; p.sy = 1; p.bob = 0; p.dx = 0; p.air = 0; p.toe = 0; p.yaw = NaN;
      p.feet.fill(NaN); p.hands.fill(NaN); p.lean = 0; p.blink = 0;
      const up = Math.min(1, Math.max(0, (t - 3.6) / 0.6)), u = up * up * (3 - 2 * up);
      const heave = t >= 1.0 && t < 1.6, puke = t >= 1.6 && t < 3.0, wipe = t >= 3.0 && t < 3.6;
      // la base : plié en deux, mains sur les genoux
      p.crouch = Math.round(3 * (1 - u));
      p.bow = 0.42 * (1 - u); p.nod = 0.1 * (1 - u) - 0.25 * u;
      p.breath = 3 * loopSway(t, u > 0.5 ? 2.4 : 0.6, 1);
      if (u < 0.5) { p.hands[0] = H * 0.2; p.hands[1] = H * 0.28; p.hands[2] = H * 0.16; p.hands[3] = H * 0.27; }
      if (heave) {
        const k = ((t - 1.0) % 0.3) / 0.3, jerk = k < 0.35 ? 1 : 0;           // deux secousses, tenues par paliers
        p.bow = 0.42 + 0.2 * jerk; p.nod = 0.1 + 0.2 * jerk; p.crouch = 3 + jerk;
        p.hands[0] = H * 0.12; p.hands[1] = H * 0.42;                        // la main sur le ventre
        p.blink = jerk;
      } else if (puke) {
        p.bow = 0.62 + 0.04 * (Math.floor(t * 10) % 2); p.nod = 0.35; p.crouch = 4;   // penché très bas, secoué
        p.blink = 1;
      } else if (wipe) {
        const k = (t - 3.0) / 0.6;
        p.bow = 0.45; p.nod = 0.2;
        p.hands[0] = H * (0.32 - 0.2 * k); p.hands[1] = H * 0.58;           // le revers de la main passe sur la bouche
      }
      if (u > 0.5) p.blink = (t % 3.3) < 0.12 ? 1 : 0;
      R.build();
      const rx = Math.round(A.x), ry = Math.round(A.y);
      R.draw(r, rx, ry);
      p.hands.fill(NaN); p.crouch = 0;
      const E = R.eye, fx = r.fx;
      const mx = rx + E.x + f * 2, my = ry + E.y + 3;                       // la bouche, juste sous l'œil
      // la flaque : elle grandit pendant qu'il vomit, puis reste
      const pool = Math.min(1, Math.max(0, (t - 1.8) / 1.2));
      h.puddle = { x: rx + f * 12, y: ry, f, pool };
      h.drawPuddle(r);
      if (heave && E.on && Math.floor(((t - 1.0) % 0.3) / 0.3 * 3) === 0) {
        fx.style({ blend: 'alpha', lit: true, z: 0.355 });
        fx.rect(mx - f, my - 1, 2, 2, SKIN[3], 1);                             // les joues gonflées
      }
      if (puke && E.on) {
        // le jet : des gouttes sur un arc, de la bouche jusqu'au sol devant lui
        fx.style({ blend: 'alpha', lit: false, z: 0.355 });
        const tx = rx + f * 12, ty = ry - 1;
        for (let i = 0; i < 9; i++) {
          const k = ((t * 3.2 + i / 9) % 1), x = mx + (tx - mx) * k + f * Math.sin(k * Math.PI) * 4, y = my + (ty - my) * k * k;
          fx.rect(Math.round(x), Math.round(y), 2, 2, PUKE[i % 3], 0.9);
        }
      }
      if (u > 0.3 && E.on) {
        // la buée dans l'air froid : une bouffée par respiration, qui monte et s'efface
        const per = 1.2, k = (t % per) / per;
        fx.style({ blend: 'add', lit: false, z: 0.355 });
        fx.ellipse(rx + E.x + f * (3 + Math.round(k * 6)), ry + E.y + 3 - Math.round(k * 5), 1 + k * 2, 1 + k * 1.5, 0xe8f4fa, 0.35 * (1 - k));
      }
    },
    /**
     * La vignette du niveau 1 : affalé sur le canapé, il boit au goulot. Cycle de 3,2 s : la bouteille posée sur le
     * genou, la tête qui dodeline (0–1,8 s), puis il la porte à la bouche, tête en arrière (1,8–2,8 s), et la repose.
     * @param {any} r @param {number} x pieds @param {number} y sol @param {number} t s @param {number} seatH
     */
    drawDrinking(r, x, y, t, seatH) {
      const R = fig.R, p = R.pose, H = HERO_H, c = t % 3.2;
      p.legs = 'sit'; p.seat = seatH; p.turn = 1; p.look = 0; p.sy = 1; p.bob = 0; p.dx = 0; p.air = 0; p.toe = 0; p.yaw = NaN;
      p.feet.fill(NaN); p.hands.fill(NaN); p.crouch = 0;
      const up = c < 1.8 ? 0 : c < 2.1 ? (c - 1.8) / 0.3 : c < 2.6 ? 1 : c < 2.9 ? 1 - (c - 2.6) / 0.3 : 0;
      const u = up * up * (3 - 2 * up), sway = Math.round(Math.sin(t * 1.7) * 2) / 2;
      p.bow = -0.12 - 0.08 * u; p.lean = 0.04 * sway * (1 - u);
      p.nod = 0.22 + 0.1 * sway - 0.55 * u;                              // tête lourde, puis renversée pour boire
      p.hands[0] = H * (0.24 - 0.1 * u); p.hands[1] = H * (0.3 + 0.42 * u);
      p.hands[2] = -H * 0.12; p.hands[3] = H * 0.36;                   // l'autre bras sur le dossier
      p.breath = 3 * loopSway(t, 3.2, 1);
      p.blink = u > 0.6 || (t % 2.7) < 0.3 ? 1 : 0;                    // les yeux fermés quand il boit, lourds sinon
      R.build();
      const rx = Math.round(x), ry = Math.round(y);
      R.draw(r, rx, ry);
      // la bouteille dans la main proche : droite sur le genou, inclinée goulot à la bouche quand il boit
      const AT = new Float64Array(2);
      R.at(R.J.handU[0], R.J.handV[0], AT);
      const hx = rx + Math.round(AT[0]), hy = ry + Math.round(AT[1]);
      const b = r.batch, E = R.eye;
      b.style(S_SPECS);
      if (u > 0.5 && E.on) {
        // il boit : le goulot à la bouche, le cul de la bouteille relevé vers l'avant
        const mx = rx + E.x + 1, my = ry + E.y + 3;
        let dx = hx - mx, dy = hy - my; const n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n;
        const bx = Math.round(hx + dx * 6), by = Math.round(hy + dy * 6 - 3);
        b.line(mx, my, hx, hy, 1, BOTTLE_G[1]);                         // le goulot
        b.line(hx, hy, bx, by, 3, BOTTLE_G[2]);                         // le corps
      } else {
        // posée sur le genou, debout dans la main
        b.rect(hx - 1, hy - 7, 3, 7, BOTTLE_G[2]); b.rect(hx, hy - 10, 1, 3, BOTTLE_G[1]); b.rect(hx - 1, hy - 6, 1, 4, BOTTLE_G[3]);
      }
      p.hands.fill(NaN); p.seat = NaN;
    },
    /** la flaque de la scène de fin, qui reste quand il passe la porte @param {any} r */
    drawPuddle(r) {
      const P = h.puddle;
      if (!P || P.pool <= 0) return;
      const fx = r.fx, { x, y, f, pool } = P;
      fx.style({ blend: 'alpha', lit: false, z: 0.365 });
      fx.ellipse(x, y - 1, 2 + 7 * pool, 1 + pool, PUKE[0], 0.85);
      fx.ellipse(x - f * 2, y - 1, 1 + 4 * pool, 1, PUKE[1], 0.8);
      if (pool > 0.6) { fx.rect(x + f * 6, y - 1, 2, 1, PUKE[2], 0.8); fx.rect(x - f * 7, y - 1, 1, 1, PUKE[2], 0.8); }
    },
    /**
     * L'écran de game over : il s'effondre (0,4 s), puis une pose selon ce qui l'a tué.
     *   glass  sonné, assis par terre jambes tendues, la tête qui dodeline ; étoiles qui tournent, éclats de verre
     *   punch  K.-O. à genoux, tête basse, une main sur la joue ; petits traits de choc
     *   lust   sous le charme, assis, buste en arrière, le regard en l'air, yeux mi-clos ; cœurs, rouge à lèvres
     * Les effets sont en fx à z 0,355 : devant le voile noir de la scène (0,372), comme le héros (0,36).
     * @param {any} r @param {string} cause @param {number} t s depuis la mort
     */
    drawDefeat(r, cause, t) {
      const R = fig.R, p = R.pose, A = h.ctl.anim, f = A.facing >= 0 ? 1 : -1;
      const k = Math.min(1, t / 0.4), down = k * k * (3 - 2 * k);      // la chute, en douceur
      p.turn = f; p.look = 0; p.seat = NaN; p.sy = 1; p.bob = 0; p.dx = 0; p.air = 0; p.toe = 0; p.yaw = NaN;
      p.feet.fill(NaN); p.hands.fill(NaN); p.crouch = 0; p.lean = 0; p.blink = 0; p.breath = 0;
      const H = HERO_H, final = down > 0.55;
      if (!final) {
        // il vacille : genoux qui plient, buste qui part
        p.legs = 'stand'; p.crouch = Math.round(4 * down);
        p.bow = (cause === 'lust' ? -0.25 : 0.3) * down; p.nod = cause === 'lust' ? -0.2 : 0.3;
        p.hands[0] = H * 0.2; p.hands[1] = H * 0.45; p.hands[2] = H * 0.1; p.hands[3] = H * 0.4;
      } else if (cause === 'punch') {
        p.legs = 'kneel'; p.crouch = 3;
        p.bow = 0.32; p.nod = 0.5 + 0.05 * Math.round(Math.sin(t * 2));
        p.hands[0] = H * 0.22; p.hands[1] = H * 0.72;                  // la main sur la joue
        p.hands[2] = H * 0.12; p.hands[3] = H * 0.12;                  // l'autre au sol
        p.breath = 3 * loopSway(t, 1.6, 1);
      } else {
        // assis par terre, jambes tendues devant lui
        p.legs = 'sit'; p.seat = 3;
        p.feet[0] = H * 0.27; p.feet[1] = 0; p.feet[2] = H * 0.24; p.feet[3] = 0;
        if (cause === 'lust') {
          p.bow = -0.22; p.nod = -0.3;
          p.hands[0] = -H * 0.12; p.hands[1] = H * 0.06; p.hands[2] = -H * 0.14; p.hands[3] = H * 0.05;   // en appui derrière lui
          p.blink = Math.floor(t * 1.5) % 3 === 0 ? 1 : 0;                                              // les yeux mi-clos
          p.breath = 3 * loopSway(t, 1.2, 1);
        } else {
          const sway = Math.round(Math.sin(t * 2.4) * 2) / 2;                                           // la tête qui dodeline, par crans
          p.bow = 0.18; p.nod = 0.25 + 0.15 * sway; p.lean = 0.05 * sway;
          p.hands[0] = H * 0.22; p.hands[1] = H * 0.1; p.hands[2] = H * 0.18; p.hands[3] = H * 0.08;      // bras ballants sur les jambes
          p.blink = Math.floor(t * 3) % 4 === 0 ? 1 : 0;
        }
      }
      R.build();
      const rx = Math.round(A.x), ry = Math.round(A.y);
      R.draw(r, rx, ry);
      p.feet.fill(NaN); p.hands.fill(NaN); p.seat = NaN; p.crouch = 0;   // rien ne reste pour la réapparition
      // --- effets ---
      const AT = new Float64Array(2);
      R.at(R.J.headU, R.J.headV, AT);
      const hx = rx + Math.round(AT[0]), hy = ry + Math.round(AT[1]), fx = r.fx;
      fx.style({ blend: 'add', lit: false, z: 0.355 });
      if (final && cause === 'glass') {
        for (let i = 0; i < 3; i++) {                                    // des étoiles qui tournent autour de la tête
          const a = t * 3 + i * 2.1, sx = hx + Math.round(Math.cos(a) * 9), sy = hy - 8 + Math.round(Math.sin(a) * 3);
          fx.rect(sx, sy - 1, 1, 3, 0xffd040, 0.9); fx.rect(sx - 1, sy, 3, 1, 0xffd040, 0.9);
        }
        for (const [dx, c] of [[-14, GLASS_C], [-9, 0xf0b040], [12, GLASS_C], [17, GLASS_C], [21, 0xf0b040]]) fx.rect(rx + dx, ry - 1, 2, 1, c, 0.7);
      } else if (final && cause === 'punch') {
        const on = Math.floor(t * 4) % 2 === 0;                          // traits de choc qui pulsent près de la tête
        if (on) for (const [dx, dy, w, hh] of [[8, -6, 3, 1], [7, -10, 1, 3], [10, -2, 3, 1]]) fx.rect(hx + f * dx - (f < 0 ? w - 1 : 0), hy + dy, w, hh, 0xffffff, 0.8);
      } else if (final && cause === 'lust') {
        for (let i = 0; i < 4; i++) {                                    // des cœurs qui tournent autour de lui
          const a = t * 1.6 + i * Math.PI / 2, cx = hx + Math.round(Math.cos(a) * 13), cy = hy - 4 + Math.round(Math.sin(a) * 5);
          const al = 0.5 + 0.4 * Math.sin(a);
          fx.rect(cx - 2, cy, 2, 2, 0xff40c8, al); fx.rect(cx + 1, cy, 2, 2, 0xff40c8, al); fx.rect(cx - 1, cy + 2, 3, 1, 0xff40c8, al); fx.rect(cx, cy + 3, 1, 1, 0xff40c8, al);
        }
        const E = R.eye;                                                  // une trace de rouge à lèvres sur la joue
        if (E.on) fx.rect(rx + E.x - f * 1, ry + E.y + 2, 2, 1, 0xe03a40, 0.9);
      }
    },
  };
  return h;
}

/**
 * La roulade : le héros replié en boule (dos en chemise, tête, genoux en jean), tourné par paliers de 45°.
 * @param {any} r @param {number} x @param {number} y pieds @param {number} dir @param {number} t s depuis le début
 */
function drawBall(r, x, y, dir, t) {
  const b = r.batch;
  b.style(S_BALL);
  const step = Math.floor(t / 0.055) % 8;                       // 8 paliers de 45° par tour
  const a = dir * step * Math.PI / 4;
  const cx = Math.round(x), cy = Math.round(y - 7), c = Math.cos(a), s = Math.sin(a);
  const at = (/** @type {number} */ u, /** @type {number} */ v) => [cx + Math.round(u * c - v * s), cy + Math.round(u * s + v * c)];
  // groupé de profil : le dos rond (chemise), les cuisses ramenées contre la poitrine (jean), les pieds, la tête
  // rentrée entre les genoux et les épaules ; u vers l'avant de la roulade, v vers le bas
  b.circle(cx, cy, 6, SHIRT[2]);
  const [bx, by] = at(-dir * 2, -2);
  b.circle(bx, by, 3, SHIRT[3]);                                  // le haut du dos, plus clair
  const [hx, hy] = at(dir * 1, 3), [kx, ky] = at(dir * 5, -2);
  b.capsule(hx, hy, kx, ky, 3, 2.5, JEANS[2]);                    // la cuisse, du bassin au genou
  const [fx, fy] = at(dir * 3, 5);
  b.capsule(kx, ky, fx, fy, 2, 2, JEANS[1]);                      // le tibia replié
  b.circle(fx, fy, 1.5, JEANS[0]);                                // la chaussure
  const [qx, qy] = at(dir * 3, -5);
  b.circle(qx, qy, 3, SKIN[3]);                                   // la tête rentrée
  const [cx2, cy2] = at(dir * 1, -6);
  b.circle(cx2, cy2, 2.5, HAIR[2]);                               // les cheveux, du côté du dos
}
