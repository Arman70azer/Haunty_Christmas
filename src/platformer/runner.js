// @ts-check
// Le cœur commun des héros de plateformes : ils ne se battent pas. Ils courent, sautent (contrôleur createPlatformer
// du moteur) et ROULENT : une esquive au sol, rapide, pendant laquelle ils sont invincibles. Cœurs, recul quand un
// coup porte, boost de vitesse (boisson énergisante, café).
// Le corps (createHero) et la boule de la roulade sont donnés par chaque niveau ; ses poses de scène s'ajoutent au
// héros renvoyé.
import { createPlatformer, createVirtualInput } from '../../engine/pixelcore.js';

const ROLL_TIME = 0.45, ROLL_SPEED = 215, ROLL_INVULN = 0.42, ROLL_COOLDOWN = 0.35;
export const HURT_INVULN = 1.2;
const KNOCK_X = 150, KNOCK_Y = -170;
export const BOOST_TIME = 6, BOOST_SPEED = 1.55;

/**
 * @param {{ fig: any, H: number, maxHearts: number, onEvent?: (type: string, e: any) => void,
 *   drawBall: (r: any, x: number, y: number, dir: number, t: number) => void, speed?: number }} o
 *   speed : multiplie la vitesse de course de base (une petite héroïne court un peu moins vite… ou plus)
 */
export function createRunner(o) {
  const fig = o.fig, HH = o.H;
  const roller = createVirtualInput(['left', 'right', 'up', 'down', 'jump']);
  const emit = o.onEvent ?? (() => {});
  const h = {
    fig,
    /** @type {any} */ ctl: null,
    hearts: o.maxHearts,
    roll: 0,            // s restantes de roulade (> 0 : en train de rouler)
    rollCd: 0,          // recharge
    rollDir: 1,
    invuln: 0,          // s d'invincibilité restantes
    hurtFlash: 0,
    boost: 0,           // s de boost restantes
    lastHit: 'punch',   // d'où venait le dernier coup (pour l'écran de game over)
    baseFeel: /** @type {any} */ (null),
    /** contrôleur neuf au point (x, y) = pieds @param {any} world @param {number} x @param {number} y */
    spawn(world, x, y) {
      h.ctl = createPlatformer(world, Math.round(x) - 4, Math.round(y) - 16, { onEvent: emit });
      const F = h.ctl.feel, k = o.speed ?? 1;
      h.baseFeel = { RUN_MAX: F.RUN_MAX * k, RUN_ACCEL: F.RUN_ACCEL * k, RUN_DECEL: F.RUN_DECEL };
      h.roll = 0; h.rollCd = 0; h.invuln = 0; h.hurtFlash = 0; h.boost = 0;
      fig.reset(h.ctl.anim.x, h.ctl.anim.y, 1);
    },
    get rolling() { return h.roll > 0; },
    get vulnerable() { return h.invuln <= 0; },
    /** boîte de dégâts, px monde */
    box() {
      const A = h.ctl.anim, tall = h.roll > 0 ? 14 : HH - 2;
      return { x: A.x - 5, y: A.y - tall, w: 10, h: tall };
    },
    /**
     * Un tick. input = les touches du joueur (ou une entrée virtuelle pendant une cinématique).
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
        // la vitesse de course du moment : normale, ou dopée
        const B = h.baseFeel, k = h.boost > 0 ? BOOST_SPEED : 1;
        ctl.feel.RUN_MAX = B.RUN_MAX * k; ctl.feel.RUN_ACCEL = B.RUN_ACCEL * k; ctl.feel.RUN_DECEL = B.RUN_DECEL;
        ctl.update(dt, input);
      }
      fig.update(dt, A);
    },
    /**
     * Touché. Renvoie true si le coup porte.
     * @param {number} fromX d'où vient le coup (pour le recul) @param {any} cam @param {string} [kind] la cause, pour l'écran de game over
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
      if (h.invuln > 0 && h.roll <= 0 && Math.floor(h.invuln * 10) % 2 === 1 && h.invuln < HURT_INVULN - 0.05) return;
      if (h.roll > 0) o.drawBall(r, h.ctl.anim.x, h.ctl.anim.y, h.rollDir, ROLL_TIME - h.roll);
      else fig.draw(r);
    },
  };
  return h;
}
