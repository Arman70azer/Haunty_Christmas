// @ts-check
// Les fantômes : la mécanique des séductrices du niveau 1 (seductress.js). Ils ne frappent pas, ils SAISISSENT.
// Un drap blanc qui flotte, l'ourlet qui ondule par paliers, deux trous noirs pour les yeux ; ils passent à travers
// les murs (rien ne les arrête dans leur zone).
//
//   idle      il flotte et dérive doucement ; de temps en temps il fait « BOU » : il se gonfle, les bras levés
//   approach  si Inès est à sa hauteur et à moins de 110 px : il fonce vers elle, 52 px/s, les bras tendus
//   grab      à son contact (sauf si elle roule ou clignote encore) : il l'enveloppe, bras autour d'elle. La scène
//             lance le mini-jeu de flèches ; release() le repousse
//   stagger   repoussé : il recule en tournoyant 2 s, presque transparent ; puis 1,5 s sans pouvoir saisir
// On l'évite en roulade (invincible) ou en sautant par-dessus.
import { Z, makeStyle } from '../../engine/pixelcore.js';
import { held, ease } from '../platformer/util.js';
import { SHEET, OUTLINE } from './art.js';

const SEE = 110, SPEED = 52, GRAB = 13, STAGGER = 2.0, AFTER = 1.5, FLOAT = 4;
const GLOW = 0xb0d0ff;

// lumineux par lui-même : il reste d'un blanc froid même à côté d'un feu
const S_SHEET = makeStyle({ z: Z.ACTOR, occ: 0, emis: 120, emisGI: null, outline: OUTLINE, shade: 'round' });
const S_HOLE = makeStyle({ z: Z.ACTOR - 0.004, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });

/**
 * @param {{ x: number, y: number, min?: number, max?: number, keys?: number, facing?: number }} d
 * @param {number} seed
 */
export function createGhost(d, seed) {
  const H = 28;
  const anim = { x: d.x, y: d.y, vx: 0, facing: d.facing ?? -1 };
  const ph = (seed % 7) * 0.71;
  /** des « bou » qui montent en petites volutes @type {{ x: number, y: number, t: number }[]} */
  const puffs = [];

  const e = {
    kind: 'ghost', anim, H, keys: d.keys ?? 4,
    state: 'idle', stateT: 0, t: ph, booT: 2 + (seed % 3), cd: 0, reach: 0, spin: 0,
    reset() {
      anim.x = d.x; anim.y = d.y; anim.vx = 0; anim.facing = d.facing ?? -1;
      e.state = 'idle'; e.stateT = 0; e.cd = 0; e.booT = 2 + (seed % 3); e.reach = 0; e.spin = 0;
      puffs.length = 0;
    },
    /** @param {string} s */
    go(s) { e.state = s; e.stateT = 0; },
    /** @param {number} dt @param {any} hero @returns {boolean} true au moment où il la saisit */
    update(dt, hero) {
      e.t += dt; e.stateT += dt; e.cd = Math.max(0, e.cd - dt);
      const A = hero.ctl.anim, dx = A.x - anim.x, dist = Math.abs(dx), level = Math.abs(A.y - anim.y) < 14;
      let vx = 0, grabbed = false, reach = 0;
      if (e.state === 'grab') {
        anim.facing = dx > 0 ? 1 : -1; reach = 1;
      } else if (e.state === 'stagger') {
        const k = e.stateT / STAGGER;
        vx = -anim.facing * 40 * (1 - k);
        if (e.stateT >= STAGGER) { e.go('idle'); e.cd = AFTER; }
      } else {
        const hb = hero.box();
        const touch = hb.x < anim.x + GRAB / 2 + 5 && hb.x + hb.w > anim.x - GRAB / 2 - 5 && hb.y + hb.h > anim.y - H + 8 && hb.y < anim.y;
        if (touch && e.cd <= 0 && hero.vulnerable && !hero.rolling) { e.go('grab'); anim.facing = dx > 0 ? 1 : -1; grabbed = true; }
        else if (level && dist < SEE && e.cd <= 0 && hero.vulnerable) {
          e.state = 'approach';
          anim.facing = dx > 0 ? 1 : -1;
          if (dist > 6) vx = anim.facing * SPEED;
          reach = 1;
        } else {
          if (e.state === 'approach') e.go('idle');
          vx = Math.sin(e.t * 0.6 + ph) * 8;                           // il dérive
          if (dist < 260) anim.facing = dx > 0 ? 1 : -1;
          if ((e.booT -= dt) <= 0) { e.booT = 3.4 + (seed % 4) * 0.4; e.go('boo'); }
          if (e.state === 'boo') reach = Math.sin(Math.min(1, e.stateT / 0.9) * Math.PI);
          if (e.state === 'boo' && e.stateT > 0.3 && puffs.length < 3 && !puffs.some((q) => q.t < 0.25)) puffs.push({ x: anim.x + anim.facing * 6, y: anim.y - H - 2, t: 0 });
          if (e.state === 'boo' && e.stateT > 0.9) e.go('idle');
        }
      }
      e.reach += (reach - e.reach) * Math.min(1, dt * 10);
      e.spin = e.state === 'stagger' ? e.stateT : 0;
      anim.vx = vx;
      anim.x += vx * dt;
      if (d.min !== undefined) anim.x = Math.max(d.min, anim.x);
      if (d.max !== undefined) anim.x = Math.min(d.max, anim.x);
      for (const q of puffs) { q.t += dt; q.y -= 12 * dt; }
      for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].t > 1.2) puffs.splice(i, 1);
      return grabbed;
    },
    release() { e.go('stagger'); },
    drop() { e.go('idle'); e.cd = AFTER; },
    /** @param {any} r */
    draw(r) {
      const t = e.t, f = anim.facing, bob = held(Math.sin(t * 2.2 + ph) * 2, 1);
      const x = Math.round(anim.x), base = Math.round(anim.y) - FLOAT + bob, top = base - H;
      const fx = r.fx, b = r.batch;
      // le halo froid autour de lui (on le voit venir dans le noir)
      fx.style({ blend: 'add', lit: false, z: Z.ACTOR + 0.006 });
      fx.glow(x, top + 12, 18, GLOW, e.state === 'stagger' ? 0.06 : 0.14);
      // repoussé : il tournoie (le drap passe par le profil, par paliers) et pâlit en clignotant
      const turn = e.state === 'stagger' ? Math.cos(e.spin * 9) : 1, w = Math.max(3, Math.round(7 * Math.abs(turn)));
      if (e.state === 'stagger' && Math.floor(e.stateT * 12) % 2) return;
      b.style(S_SHEET);
      // la tête ronde, le corps qui s'évase, l'ourlet en festons qui ondulent (paliers de 1/8 s)
      const wave = Math.floor(t * 8);
      b.circle(x, top + 7, w, SHEET[2]);
      b.tri(x - w, top + 8, x + w, top + 8, x + f * 2 - (w + 4), base - 2, SHEET[2]);
      b.tri(x + w, top + 8, x + f * 2 + (w + 4), base - 2, x + f * 2 - (w + 4), base - 2, SHEET[2]);
      b.rect(x - w + 1, top + 9, 2 * w - 2, base - top - 11, SHEET[2]);
      for (let i = 0; i < 4; i++) {
        const fxp = x + f * 2 - (w + 4) + 2 + i * Math.round((2 * w + 8) / 4), dy = (i + wave) % 2;
        b.circle(fxp + 1, base - 2 + dy, 2, SHEET[2]);
      }
      b.circle(x - f * Math.round(w * 0.4), top + 5, Math.max(1, w - 4), SHEET[3]);   // le reflet sur le dessus
      // les bras : deux pans du drap, tendus vers elle quand il approche ou la tient, levés pour « BOU »
      const reach = e.reach, armY = top + 13 - Math.round(reach * (e.state === 'boo' ? 8 : 2));
      if (reach > 0.1) {
        b.capsule(x + f * (w - 1), top + 13, x + f * (w + 2 + Math.round(8 * reach)), armY, 3, 2, SHEET[2]);
        if (e.state === 'boo') b.capsule(x - f * (w - 1), top + 13, x - f * (w + 2 + Math.round(6 * reach)), armY, 3, 2, SHEET[1]);
      }
      // les yeux et la bouche : des trous noirs (la bouche s'ouvre en « O » pour BOU et quand il saisit)
      if (Math.abs(turn) > 0.4) {
        b.style(S_HOLE);
        const ex = x + f * 2;
        b.rect(ex - 4, top + 5, 2, 3, OUTLINE); b.rect(ex + 2, top + 5, 2, 3, OUTLINE);
        const open = e.state === 'boo' || e.state === 'grab' || e.state === 'approach';
        if (open) b.rect(ex - 1, top + 10, 2, 3, OUTLINE); else b.rect(ex - 1, top + 11, 2, 1, OUTLINE);
      }
      // « BOU » : de petites volutes froides qui montent
      fx.style({ blend: 'add', lit: false, z: Z.ACTOR - 0.01 });
      for (const q of puffs) {
        const a = 0.8 * (1 - q.t / 1.2);
        fx.ellipse(Math.round(q.x + Math.sin(q.t * 5) * 2), Math.round(q.y), 2 + q.t * 2, 1 + q.t, GLOW, a);
      }
      if (e.state === 'grab') {
        // des volutes froides qui s'enroulent autour d'elle
        for (let i = 0; i < 4; i++) {
          const a = t * 3 + i * Math.PI / 2, cx = x + f * 10 + Math.round(Math.cos(a) * 11), cy = base - 14 + Math.round(Math.sin(a) * 4);
          fx.rect(cx, cy, 2, 1, GLOW, 0.5 + 0.3 * Math.sin(a));
        }
      }
    },
    box() { return { x: anim.x - 7, y: anim.y - H - FLOAT, w: 14, h: H }; },
  };
  e.reset();
  void ease;
  return e;
}
