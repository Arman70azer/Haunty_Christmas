// @ts-check
// Niveau 2 : « Château normand ». Inès fuit une bête d'ombre et se réfugie dans le château (hanté) d'Arman.
// Les ennemis ont les mécaniques du niveau 1 : zombies = cogneurs, djinns = lanceurs (boules de feu), fantômes =
// agrippeurs (le mini-jeu de flèches, sinon elle meurt de peur). Elle ne se bat pas : elle saute et roule.
//
//   intro   cinématique (~6,4 s ; une touche la passe) : la nuit, la forêt sous la neige ; Inès court, la bête derrière
//           elle ; elle passe la porterie, la herse tombe derrière elle, la bête cogne contre les barreaux
//   play    le niveau (16 écrans : forêt, cour, grande salle, cuisines, chapelle, bibliothèque, galerie des portraits,
//           chemin de ronde, escalier du donjon) ; 3 cœurs, pas de point de passage
//   chase   (pendant play) sur le chemin de ronde, la bête revient : elle la poursuit jusqu'à la porte de la cave ;
//           la toucher, c'est la mort
//   grab    un fantôme l'a saisie : tout se fige, il faut taper 4–5 flèches avant que la jauge de peur ne déborde
//   dead    game over : le décor s'assombrit, Inès seule au centre dans une pose et avec un message selon la cause
//   won     elle s'engouffre dans la cave et claque la porte ; la bête cogne de l'autre côté ; « Ouf... Karl, tu vas
//           m'entendre ! », NIVEAU TERMINÉ ; une touche (ou 10 s) : completeLevel(2) et retour à la sélection
// Échap : pause (Reprendre / Recommencer / Quitter).
import { createMoverWorld, createCamera, createVirtualInput, makeRng, createMenu, createToasts, panel, font, fade } from '../../engine/pixelcore.js';
import { buildLevel } from '../platformer/build.js';
import { drawBubble, drawQte, drawHearts, readTime } from '../platformer/ui.js';
import { RAMPS } from './art.js';
import { createInes, MAX_HEARTS, BOOST_TIME } from './hero.js';
import { createZombie } from './zombie.js';
import { createDjinn, createFireballs } from './djinn.js';
import { createGhost } from './ghost.js';
import { createMonster } from './monster.js';
import { createDecor } from './decor.js';
import { createPickups, drawCoffee, COFFEE_GLOW } from './pickups.js';
import { flicker } from '../backdrop.js';
import { theme, FONT_UI, FONT_TINY, FONT_SAY, INK, TEXT, TEXT_DIM, GOLD } from '../ui-kit.js';
import { save, completeLevel } from '../save.js';

const W = 640, H = 360;
const SPARE = 72;                         // couleurs gardées pour les sprites (art.js RAMPS : 68)
const param = (/** @type {string} */ k) => (typeof location !== 'undefined' ? new URLSearchParams(location.search).get(k) : null);
// debug : ?l2x=4000 fait partir Inès de x (pour vérifier une zone), et expose __l2tp(x, fromY) ; ?l2god=1 la rend intouchable
const DEBUG_X = +(param('l2x') ?? 0);
const DEBUG_GOD = param('l2god') === '1';

const START_X = 720;
const INTRO = 8.7, RUN_V = 150, GATE_AT = 4.2, GATE_X = 600;
// fin de l'intro : la bête renonce (GIVE_UP), fait demi-tour et repart lentement dans la forêt pendant que l'écran
// passe au noir (FADE_AT, sur FADE_OUT s) ; le jeu reprend en sortant du noir (FADE_IN s)
const GIVE_UP = 6.3, LEAVE_V = 62, FADE_AT = 6.9, FADE_OUT = 1.4, FADE_IN = 1;
const CHASE_X = 8344;
const EXIT = { x: 10136, y: 232, w: 56, h: 80 };     // la porte de la cave
const BEAST_STOP = EXIT.x - 26;

const INTRO_LINES = ['Au secours !', "Karl, t'es où ?!"];
const START_LINES = ['Arman, je te maudis,', 'toi et ton château hanté !'];
/** @type {(string | string[])[]} */
const HURT_LINES = ['Aïe !', ["Karl, t'es où quand", "j'ai besoin de toi ?!"], 'Maudit sois-tu, Arman !', "J'ai peur...", ["Espèce d'incapable", 'alcoolique !']];
/** @type {(string | string[])[]} */
const DEATH_LINES = ['Karl doit encore cuver...', 'Allez Inès, courage !'];
/** @type {Record<string, string[]>} */
const FIRST_SIGHT = {
  zombie: ['Un zombie ?!', "Arman, c'est quoi cette maison ?!"],
  djinn: ['Un djinn !', 'Yemma, au secours !'],
  ghost: ['Un fantôme...', 'Je déteste cet endroit !'],
};
const CHASE_LINES = ['Encore lui ?!', 'Cours, Inès, cours !'];
const FREE_LINES = ['Lâche-moi, sale drap !', 'Va hanter Arman !', ['Même pas peur !', '...Si, un peu.']];
const HEAL_LINES = ['Ouf, ça va mieux.', 'Courage, Inès !', 'Je vais y arriver !'];
const COFFEE_LINES = ['Un café, vite !', 'Réveillée !', 'Plus vite que les fantômes !'];
const OUTRO_LINE = ['Ouf...', "Karl, tu vas m'entendre !"];
/** @type {Record<string, { text: string, color: number }>} */
const DEFEAT = {
  punch: { text: 'Karl... espèce d\'incapable...', color: 0xb0e0a0 },
  fire: { text: 'Arman, ta maison est maudite !', color: 0xff9020 },
  fear: { text: 'MORTE DE PEUR...', color: 0x9ad0ff },
  monster: { text: "Il m'a eue...", color: 0xff4040 },
};
const DEFEAT_GLOW = { punch: 0xa0d090, fire: 0xff9040, fear: 0x9ad0ff, monster: 0xff3030 };
const RETRY_AT = 2.2, RETRY_AUTO = 6;
const OUT_SLAM = 0.75, OUT_SAY = 1.8, OUT_TITLE = 4.8, OUT_PROMPT = 6.2, OUT_AUTO = 10, OUT_LEAVE = 1.0;
const SKIP_KEYS = ['confirm', 'jump', 'dash', 'left', 'right', 'pause'];
const QTE_TIME = 3.0, QTE_MISS = 0.15;
const DIRS = ['left', 'up', 'right', 'down'];
const FEAR = 0x9ad0ff;

// les monstres : position de départ et zone ; y = le sol sous eux (depuis la grille, à partir de fromY)
const ZOMBIES = [
  { x: 1000, min: 960, max: 1150 }, { x: 1640, min: 1520, max: 1700, H: 32 },
  { x: 3720, min: 3680, max: 3790 }, { x: 4220, min: 4170, max: 4290, H: 32 },
  { x: 5110, min: 5050, max: 5170 },
  { x: 6200, min: 6020, max: 6390, facing: 1 },
  { x: 7260, min: 7100, max: 7420 }, { x: 8040, min: 7960, max: 8150, H: 32 },
];
const DJINNS = [
  { x: 1320 }, { x: 3080, fromY: 150 }, { x: 4080, fromY: 200 }, { x: 5320, fromY: 250 },
  { x: 6780, fromY: 150 }, { x: 7456, fromY: 250 },
];
const GHOSTS = [
  { x: 2620, min: 2480, max: 2730, keys: 4 }, { x: 3290, min: 3210, max: 3590, keys: 4 },
  { x: 4560, min: 4490, max: 4620, keys: 4 }, { x: 5600, min: 5440, max: 5740, keys: 5 },
  { x: 6600, min: 6480, max: 6800, keys: 5, fromY: 150 }, { x: 7600, min: 7480, max: 7670, keys: 5 },
];

/** @type {any} */ let PLAN = null;
/** @type {any} */ let L = null;
/** @param {any} plan */
export function setLevel2Plan(plan) { PLAN = plan; }
function build() { return (L ??= buildLevel(PLAN, { key: 'level2', ramps: RAMPS, spare: SPARE })); }

/** @param {any} ctx */
export function level2Scene(ctx) {
  /** @param {any} app */
  return (app) => {
    const Lv = build();
    const rng = makeRng(app.seed * 11 + 2);
    const cam = createCamera({ viewW: W, viewH: H, seed: app.seed });
    cam.setScene({ pxW: Lv.GRID.pxW, pxH: Lv.GRID.pxH });
    const idle = createVirtualInput(['left', 'right', 'up', 'down', 'jump', 'dash']);
    const toasts = createToasts({ theme });
    const pause = createMenu([{ id: 'resume', label: 'Reprendre' }, { id: 'retry', label: 'Recommencer le niveau' }, { id: 'quit', label: 'Quitter le niveau' }], { theme });
    const decor = createDecor(Lv.groundTop, Lv.SLABS);
    const pickups = createPickups(Lv.groundTop);
    const fire = createFireballs(rng);
    const ines = createInes({ groundBelow: (x, y) => Lv.MAP.groundBelow(x, y - 2, H), onEvent: onHeroEvent });
    const beast = createMonster();
    const zombies = ZOMBIES.map((d, i) => createZombie({ ...d, y: Lv.groundTop(d.x, 250) }, i * 13 + 5));
    const djinns = DJINNS.map((d, i) => createDjinn({ ...d, y: Lv.groundTop(d.x, d.fromY ?? 250) }, i * 7 + 2));
    const ghosts = GHOSTS.map((d, i) => createGhost({ ...d, y: Lv.groundTop(d.x, d.fromY ?? 250) }, i * 17 + 3));
    const foes = [...zombies, ...djinns, ...ghosts];
    // la neige dehors : flocons en coordonnées d'écran (on ne les montre qu'au-dessus des zones à ciel ouvert)
    const snow = Array.from({ length: 140 }, () => ({ x: rng() * W, y: rng() * H, v: 12 + rng() * 20, p: rng() * 6, big: rng() < 0.2 }));
    const seen = new Set(), pending = /** @type {string[][]} */ ([]);
    /** @type {{ who: any, seq: string[], i: number, lust: number, t: number, miss: number, dir: number } | null} */
    let qte = null;
    let hurtN = 0, freeN = 0, healN = 0, coffeeN = 0, taught = false, toldHeart = false, toldCoffee = false;
    const s = { mode: 'intro', t: 0, modeT: 0, paused: false, said: false, deaths: 0, done: false, world: /** @type {any} */ (null),
      say: /** @type {{ lines: string[], t: number, dur: number, at?: number[] } | null} */ (null), hint: 0, cause: '',
      chase: false, gate: 0, door: 0, doorShake: 0, inside: false, outroSaid: false, leaveT: -1, slam: false, lastPound: -1, fadeIn: 0 };
    const introCam = { x: 40, y: 294, w: 8, h: 16, vx: 0, vy: 0, onGround: true };

    /** @param {string} type */
    function onHeroEvent(type) {
      if (type === 'jump') app.audio.play('jump', { gain: 0.5 * save.data.sfx });
      if (type === 'land') app.audio.play('land', { gain: 0.4 * save.data.sfx });
      if (type === 'roll') app.audio.play('dash', { gain: 0.5 * save.data.sfx });
      if (type === 'hurt') {
        app.audio.play('hit', { gain: 0.8 * save.data.sfx });
        if (ines.hearts > 0) { const line = HURT_LINES[hurtN++ % HURT_LINES.length]; say(line, readTime(line)); }
      }
    }
    /** une bulle au-dessus d'Inès (ou d'un point du monde) @param {string | string[]} text @param {number} dur @param {number[]} [at] */
    function say(text, dur, at) { s.say = { lines: Array.isArray(text) ? text : [text], t: 0, dur, at }; }

    /** un fantôme la saisit : tout se fige, le mini-jeu commence @param {any} who */
    function startGrab(who) {
      const A = ines.ctl.anim, dir = Math.sign(who.anim.x - A.x) || A.facing || 1;
      who.anim.x = A.x + dir * 11;
      ines.ctl.vx = 0;
      /** @type {string[]} */ const seq = [];
      while (seq.length < who.keys) { const k = DIRS[Math.floor(rng() * 4)]; if (k !== seq[seq.length - 1]) seq.push(k); }
      qte = { who, seq, i: 0, lust: 0, t: 0, miss: 0, dir };
      s.mode = 'grab'; s.modeT = 0; s.say = null;
      app.audio.play('land', { gain: 0.6 * save.data.sfx });
      if (!taught) { taught = true; toasts.push('Tape les flèches pour te débattre !', 3); }
    }
    /** @param {number} dt @param {any} input */
    function updateGrab(dt, input) {
      const Q = /** @type {NonNullable<typeof qte>} */ (qte);
      Q.t += dt; Q.miss = Math.max(0, Q.miss - dt);
      Q.lust += dt / QTE_TIME;
      const key = DIRS.find((k) => input.pressed(k));
      if (key) {
        if (key === Q.seq[Q.i]) { Q.i++; app.audio.ui('ui_move'); }
        else { Q.lust += QTE_MISS; Q.miss = 0.25; app.audio.ui('ui_back'); cam.addTrauma?.(0.15); }
      }
      Q.who.update(dt, ines);
      if (Q.i >= Q.seq.length) {
        Q.who.release();
        ines.invuln = 1.0;
        ines.ctl.vx = -Q.dir * 90;
        for (const k of ['left', 'right', 'up', 'jump']) input.consume?.(k);
        qte = null; s.mode = 'play'; s.modeT = 0;
        const line = FREE_LINES[freeN++ % FREE_LINES.length]; say(line, readTime(line));
        app.audio.ui('ui_select');
      } else if (Q.lust >= 1) {
        Q.who.drop();
        qte = null; die('fear');
      }
      cam.update(dt, ines.ctl.body);
    }
    /** @param {string} cause */
    function die(cause) {
      ines.hearts = 0;
      s.mode = 'dead'; s.modeT = 0; s.deaths++; s.cause = cause;
      app.audio.play('hit', { gain: 0.8 * save.data.sfx });
    }

    /** remet le monde au début du niveau (Inès dans la cour, la herse baissée) */
    function respawn() {
      s.world = createMoverWorld(Lv.MAP);
      const x = DEBUG_X || START_X;
      ines.spawn(s.world, x, Lv.groundTop(x, 250));
      ines.hearts = MAX_HEARTS;
      fire.clear();
      for (const e of foes) e.reset();
      pickups.reset();
      beast.hide();
      qte = null; s.chase = false; s.gate = 1; s.door = 0; s.doorShake = 0; s.inside = false; s.leaveT = -1; s.slam = false; s.outroSaid = false;
      ctx.music.play('castle');
      cam.snap(ines.ctl.body);
    }
    if (DEBUG_X) /** @type {any} */ (globalThis).__l2tp = (/** @type {number} */ x, /** @type {number} */ fromY = 250) => {
      for (const g of ghosts) g.reset();
      qte = null; s.mode = 'play'; s.modeT = 0; s.say = null; s.hint = 0;
      ines.spawn(s.world, x, Lv.groundTop(x, fromY)); ines.invuln = 2; cam.snap(ines.ctl.body);
    };
    function startPlay() {
      s.mode = 'play'; s.modeT = 0; s.hint = 6; s.fadeIn = FADE_IN;
      respawn();
      say(START_LINES, 3.8);
    }
    /** la bête prend la poursuite, à gauche hors de l'écran */
    function startChase() {
      const A = ines.ctl.anim, x = Math.max(7960, A.x - 330);
      s.chase = true;
      beast.place(x, Lv.groundTop(x, 100), 'run');                  // sur ce qui est en haut (le sol, une marche, la muraille)
      say(CHASE_LINES, 2.6); pending.length = 0;
      toasts.push('Fuis jusqu\'à la cave !', 2.5);
      ctx.music.play('chase');
      cam.addTrauma?.(0.3);
      app.audio.play('hit', { gain: 0.5 * save.data.sfx });
    }
    /** vitesse de la bête : un peu moins vite qu'Inès quand elle est près, plus vite quand elle est loin */
    function beastSpeed() {
      const run = ines.baseFeel ? ines.baseFeel.RUN_MAX : 125, d = ines.ctl.anim.x - beast.anim.x;
      return run * (d > 260 ? 1.3 : d > 130 ? 0.98 : 0.9);
    }
    /** contact entre deux boîtes @param {any} a @param {any} b */
    const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

    // l'intro démarre dans la forêt (le contrôleur est déjà prêt dans la cour, la herse levée)
    respawn();
    s.gate = 0;
    ines.cineStep(0, 40, 312, RUN_V);
    beast.place(-150, 312, 'run');
    cam.snap(introCam);

    return {
      camera: cam,
      enter() {
        app.renderer.setEnvironment(Lv.ENV);
        app.renderer.preloadPalette('level2');
        app.setLayers(Lv.bake());
        ctx.music.play('castle');
      },
      /** @param {number} dt */
      update(dt) {
        s.t += dt; s.modeT += dt;
        toasts.update(dt);
        if (s.say && (s.say.t += dt) > s.say.dur) s.say = null;
        for (const f of snow) { f.y += f.v * dt; f.x += Math.sin(s.t * 0.8 + f.p) * 6 * dt; if (f.y > H) { f.y = -2; f.x = rng() * W; } }
        if (app.transitioning) return;
        const input = app.input;
        if (s.paused) {
          const e = pause.update(dt, input);
          if (e && e.type === 'move') app.audio.ui('ui_move');
          if (e && (e.type === 'back' || (e.type === 'select' && e.id === 'resume'))) { s.paused = false; app.audio.ui('ui_back'); }
          if (e && e.type === 'select' && e.id === 'retry') { s.paused = false; app.audio.ui('ui_select'); s.mode = 'play'; respawn(); }
          if (e && e.type === 'select' && e.id === 'quit') { s.paused = false; app.audio.ui('ui_select'); app.switchTo('levels'); }
          return;
        }
        if (s.mode !== 'intro' && s.mode !== 'dead' && s.mode !== 'won' && input.pressed('pause')) { s.paused = true; pause.select(0); app.audio.ui('ui_select'); return; }

        if (s.mode === 'intro') {
          // Inès court vers la porterie et s'arrête dans la cour ; la bête la suit et bute contre la herse
          const t = s.modeT, ix = Math.min(START_X, 40 + RUN_V * t), stopped = ix >= START_X;
          ines.cineStep(dt, ix, 312, stopped ? 0 : RUN_V);
          const bx = beast.anim.x;
          if (t >= GIVE_UP) { beast.go('walk'); beast.update(dt, -LEAVE_V, null); }      // elle renonce et s'éloigne
          else if (bx < GATE_X - 4) beast.update(dt, RUN_V * 0.98, null);
          else { beast.anim.x = GATE_X - 4; beast.go('pound'); beast.update(dt, 0, null); }
          if (beast.state === 'pound') {
            const k = (beast.stateT % 0.55) / 0.55;
            if (k >= 0.6 && s.lastPound < 0) { s.lastPound = 1; cam.addTrauma?.(0.25); app.audio.play('land', { gain: 0.7 * save.data.sfx }); }
            if (k < 0.6) s.lastPound = -1;
          }
          const g = Math.min(1, Math.max(0, (t - GATE_AT) / 0.25));
          if (g >= 1 && s.gate < 1) { cam.addTrauma?.(0.4); app.audio.play('hit', { gain: 0.7 * save.data.sfx }); }
          s.gate = g;
          if (t >= 0.5 && !s.said) { s.said = true; say(INTRO_LINES, 2.8); }
          introCam.x = Math.min(ix, 760) - 4;
          cam.update(dt, introCam);
          const skip = t > 0.3 && SKIP_KEYS.some((a) => input.pressed(a));
          if (skip || t >= INTRO) startPlay();
          return;
        }
        if (s.fadeIn > 0) s.fadeIn = Math.max(0, s.fadeIn - dt);
        if (s.mode === 'dead') {
          cam.update(dt, ines.ctl.body);
          const go = (s.modeT > RETRY_AT && SKIP_KEYS.some((a) => input.pressed(a))) || s.modeT > RETRY_AUTO;
          if (go) { s.mode = 'play'; s.modeT = 0; s.cause = ''; respawn(); const line = DEATH_LINES[(s.deaths - 1) % DEATH_LINES.length]; say(line, readTime(line)); }
          return;
        }
        if (s.mode === 'grab') { updateGrab(dt, input); return; }
        if (s.mode === 'won') {
          // la fin : elle entre dans la cave, la porte claque, la bête cogne de l'autre côté
          const t = s.modeT;
          // la porte s'ouvre devant elle ; une fois entrée, elle la claque (0,15 s)
          if (!s.inside) {
            s.door = Math.min(1, s.door + dt / 0.25);
            idle.set('right', true); idle.update();
            s.world.update(dt); ines.update(dt, idle);
            if (ines.ctl.anim.x > EXIT.x + 30) s.inside = true;
          } else if (t > OUT_SLAM) s.door = Math.max(0, s.door - dt / 0.15);
          if (s.inside && !s.slam && s.door <= 0) { s.slam = true; cam.addTrauma?.(0.35); app.audio.play('hit', { gain: 0.7 * save.data.sfx }); }
          if (beast.on) {
            if (beast.anim.x < BEAST_STOP) beast.update(dt, beastSpeed(), Lv.groundTop);
            else { beast.anim.x = BEAST_STOP; beast.go('pound'); beast.update(dt, 0, Lv.groundTop); }
            s.doorShake = 0;
            if (beast.state === 'pound' && s.slam) {
              const k = (beast.stateT % 0.55) / 0.55;
              if (k >= 0.6 && k < 0.8) s.doorShake = Math.floor(t * 30) % 2 ? 1 : -1;
              if (k >= 0.6 && s.lastPound < 0) { s.lastPound = 1; cam.addTrauma?.(0.2); app.audio.play('land', { gain: 0.8 * save.data.sfx }); }
              if (k < 0.6) s.lastPound = -1;
            }
          }
          if (t > OUT_SAY && !s.outroSaid) { s.outroSaid = true; say(OUTRO_LINE, 3.8, [EXIT.x + EXIT.w / 2, EXIT.y - 4]); }
          if (s.leaveT < 0 && ((t > OUT_PROMPT && SKIP_KEYS.some((a) => input.pressed(a))) || t > OUT_AUTO)) s.leaveT = 0;
          if (s.leaveT >= 0) {
            s.leaveT += dt;
            if (s.leaveT > OUT_LEAVE && !s.done) { s.done = true; completeLevel(2); app.switchTo('levels', { unlocked: 3 }); }
          }
          cam.update(dt, { x: EXIT.x - 120, y: 294, w: 8, h: 16, vx: 0, vy: 0, onGround: true });
          return;
        }
        // --- jeu ---
        s.hint = Math.max(0, s.hint - dt);
        s.world.update(dt);
        if (DEBUG_GOD) ines.invuln = Math.max(ines.invuln, 0.2);
        ines.update(dt, input);
        const A = ines.ctl.anim;
        const got = pickups.update(dt, ines);
        if (got && got.kind === 'heart') {
          ines.hearts = Math.min(MAX_HEARTS, ines.hearts + 1);
          app.audio.ui('ui_select');
          const line = HEAL_LINES[healN++ % HEAL_LINES.length]; say(line, readTime(line));
          if (!toldHeart) { toldHeart = true; toasts.push('Cœur : +1 vie', 2.5); }
        } else if (got) {
          ines.boost = BOOST_TIME;
          app.audio.play('dash', { gain: 0.6 * save.data.sfx });
          const line = COFFEE_LINES[coffeeN++ % COFFEE_LINES.length]; say(line, readTime(line));
          if (!toldCoffee) { toldCoffee = true; toasts.push(`Café : plus rapide pendant ${BOOST_TIME} s`, 3); }
        }
        const cx = cam.x + W / 2;
        for (const z of zombies) if (Math.abs(z.anim.x - cx) < W) z.update(dt, ines, fire, cam);
        for (const d of djinns) if (Math.abs(d.anim.x - cx) < W) d.update(dt, ines, fire, cam);
        for (const g of ghosts) if (Math.abs(g.anim.x - cx) < W && g.update(dt, ines) && s.mode === 'play' && ines.hearts > 0) startGrab(g);
        if (s.mode === 'grab') return;
        fire.update(dt, Lv.MAP, ines, cam);
        // la poursuite
        if (!s.chase && A.x > CHASE_X && A.y <= 230) startChase();
        if (s.chase) {
          beast.update(dt, beast.anim.x < BEAST_STOP ? beastSpeed() : 0, Lv.groundTop);
          if (beast.anim.x >= BEAST_STOP && beast.state !== 'idle') beast.go('idle');
          if (!DEBUG_GOD && overlap(beast.box(), ines.box())) { die('monster'); cam.addTrauma?.(0.5); }
        }
        if (s.mode === 'dead') return;
        // elle a peur : un monstre tout près
        let near = 1e9;
        for (const e of foes) near = Math.min(near, Math.abs(e.anim.x - A.x) + Math.abs(e.anim.y - A.y));
        if (s.chase) near = Math.min(near, Math.abs(beast.anim.x - A.x) - 30);
        ines.fear = near < 70 ? 1 : 0;
        if (A.y > Lv.GRID.pxH + 40) ines.hearts = 0;
        if (ines.hearts <= 0) { s.mode = 'dead'; s.modeT = 0; s.deaths++; s.cause = ines.lastHit; app.audio.ui('ui_back'); return; }
        // première rencontre de chaque sorte de monstre
        for (const e of foes) {
          if (seen.has(e.kind)) continue;
          if (Math.abs(e.anim.x - cx) < W / 2 - 20 && Math.abs(e.anim.x - A.x) < 280 && Math.abs(e.anim.y - A.y) < 140) { seen.add(e.kind); pending.push(FIRST_SIGHT[e.kind]); }
        }
        if (!s.say && pending.length) { const l = /** @type {string[]} */ (pending.shift()); say(l, 1.4 + l.join(' ').length / 18); }
        // la porte de la cave
        const hb = ines.box();
        if (hb.x + hb.w > EXIT.x + 6 && hb.y + hb.h > EXIT.y && hb.y < EXIT.y + EXIT.h) {
          s.mode = 'won'; s.modeT = 0; s.say = null; pending.length = 0; ines.boost = 0; ines.invuln = 0; ines.fear = 0;
          app.audio.ui('ui_select');
        }
        cam.update(dt, ines.ctl.body);
        app.renderer.setScreenShake?.(cam.shakeX, cam.shakeY);
      },
      /** @param {any} r */
      render(r) {
        const t = s.t, cx = cam.x + W / 2;
        // feux qui vacillent ; les vitraux (9, 10, 11) restent fixes
        Lv.LIGHTS.forEach((/** @type {any} */ l, /** @type {number} */ i) => {
          if (Math.abs(l.x - cx) > W / 2 + l.radius) return;
          const f = i >= 9 && i <= 11 ? 1 : flicker(t, i + 41, i === 4 || i === 6 ? 0.32 : 0.2);
          l.intensity = Lv.base[i] * f;
          r.addLight(l);
        });
        const heroX = s.mode === 'intro' ? ines.cine.x : ines.ctl.anim.x;
        decor.draw(r, t, cam.x, { gate: s.gate, heroX, door: s.door, doorShake: s.doorShake, dark: s.mode === 'dead' });
        decor.lights(r, t, cam.x);
        pickups.draw(r, cam.x);
        if (s.mode === 'play' && ines.boost > 0 && Math.abs(ines.ctl.anim.vx) > 40) {
          const A = ines.ctl.anim, dir = Math.sign(A.vx);
          r.fx.style({ blend: 'add', lit: false, z: 0.365 });
          for (let k = 1; k <= 3; k++) r.fx.rect(Math.round(A.x - dir * (6 + k * 5)), Math.round(A.y - 22 + k * 5 + (Math.floor(t * 20) % 2)), 6 - k, 1, COFFEE_GLOW, 0.6 - k * 0.15);
        }
        for (const e of foes) if (Math.abs(e.anim.x - cx) < W) e.draw(r);
        beast.draw(r);
        if (s.mode === 'intro') {
          if (ines.cine.x >= START_X) ines.drawScared(r, ines.cine.x, 312, -1, s.modeT);
          else ines.drawCine(r);
        } else if (s.mode === 'grab' && qte) ines.drawGrabbed(r, qte.dir, qte.t, qte.i / qte.seq.length, qte.lust);
        else if (s.mode === 'dead') {
          const A = ines.ctl.anim, veil = Math.min(1, s.modeT / 0.8);
          r.fx.style({ blend: 'alpha', lit: false, z: 0.372 });
          r.fx.rect(Math.floor(cam.x) - 8, -8, W + 16, H + 16, 0x000000, 0.92 * veil);
          r.fx.style({ blend: 'add', lit: false, z: 0.372 });
          r.fx.glow(Math.round(A.x), Math.round(A.y) - 12, 30, /** @type {any} */ (DEFEAT_GLOW)[s.cause] ?? 0xc0b0e0, 0.12 * veil);
          ines.drawDefeat(r, s.cause, s.modeT);
        } else if (!(s.mode === 'won' && s.inside)) {
          ines.draw(r);
          // la peur : une goutte de sueur qui saute au-dessus de sa tête
          if (s.mode === 'play' && ines.fear && ines.roll <= 0) {
            const A = ines.ctl.anim, ph = (t * 2) % 1;
            r.fx.style({ blend: 'add', lit: false, z: 0.355 });
            r.fx.rect(Math.round(A.x) + 6 * A.facing, Math.round(A.y) - 30 - Math.round(ph * 3), 1, 2, FEAR, 0.9 * (1 - ph));
          }
        }
        fire.draw(r);
        // la neige, devant tout, seulement au-dessus des zones à ciel ouvert
        const outdoors = (/** @type {number} */ x) => (x < 600 || (x >= 688 && x < 1888) || (x >= 8320 && x < 9600));
        if (s.mode !== 'dead') r.fx.style({ blend: 'add', lit: false, z: 0 });
        if (s.mode !== 'dead') for (const f of snow) { const wx = cam.x + f.x; if (outdoors(wx)) r.fx.rect(Math.round(wx), Math.round(f.y), f.big ? 2 : 1, f.big ? 2 : 1, 0xf4f8ff, f.big ? 0.85 : 0.55); }
      },
      /** @param {any} ui */
      drawUi(ui) {
        const cx = Math.round(cam.x);
        if (s.mode !== 'dead' && s.mode !== 'won') drawHearts(ui, s.mode === 'intro' ? MAX_HEARTS : ines.hearts, MAX_HEARTS);
        if (s.mode === 'play' && ines.boost > 0 && (ines.boost > 1.5 || Math.floor(ines.boost * 8) % 2 === 0)) {
          drawCoffee(ui, 16, 28);
          ui.rect(26, 25, 32, 4, INK); ui.rect(27, 26, Math.round(30 * ines.boost / BOOST_TIME), 2, COFFEE_GLOW);
        }
        if (s.mode === 'intro' && s.modeT < FADE_AT) font.draw(ui, 'Une touche pour passer', 628, 344, { font: FONT_TINY, color: TEXT_DIM, align: 'right', shadow: INK });
        if (s.mode === 'play' && s.hint > 0 && Math.floor(s.hint * 4) % 8 !== 0) {
          const az = save.data.layout === 'AZERTY';
          const lines = [`${az ? 'Q D' : 'A D'} / ← → : courir`, `${az ? 'Z' : 'W'} / Espace : sauter`, 'Shift / C : roulade (esquive)', 'Traverse le château hanté !'];
          panel(ui, 200, 60, 240, 62, theme.panels.window);
          lines.forEach((l, i) => font.draw(ui, l, 320, 68 + i * 13, { font: i === 3 ? FONT_UI : FONT_TINY, color: i === 3 ? GOLD : TEXT, align: 'center', shadow: INK }));
        }
        if (s.say && (s.mode === 'play' || s.mode === 'intro' || s.mode === 'won')) {
          if (s.say.at) drawBubble(ui, s.say.lines, s.say.at[0] - cx, s.say.at[1], s.say.t);
          else {
            const hx = (s.mode === 'intro' ? ines.cine.x : ines.ctl.anim.x) - cx, hy = (s.mode === 'intro' ? 312 : ines.ctl.anim.y) - 32;
            drawBubble(ui, s.say.lines, hx, hy, s.say.t);
          }
        }
        if (s.mode === 'grab' && qte) drawQte(ui, qte, ines.ctl.anim.x + qte.dir * 5 - cx, ines.ctl.anim.y - 36, { color: FEAR, flash: 0xe0f0ff, mark: 'drop' });
        toasts.draw(ui, 320, 40);
        if (s.mode === 'dead') {
          const D = DEFEAT[s.cause] ?? DEFEAT.punch;
          const shown = Math.max(0, Math.floor((s.modeT - 0.9) * 22)), my = 112;
          if (shown > 0) {
            const full = font.measure(D.text, FONT_SAY), x0 = Math.round(320 - full / 2);
            font.draw(ui, D.text.slice(0, shown), x0, my, { font: FONT_SAY, color: D.color, align: 'left', shadow: INK });
          }
          if (s.modeT > RETRY_AT && Math.floor((s.modeT - RETRY_AT) * 2) % 2 === 0) font.draw(ui, 'Une touche pour recommencer', 320, my + 26, { font: FONT_TINY, color: TEXT_DIM, align: 'center', shadow: INK });
        }
        if (s.mode === 'won') {
          if (s.modeT > OUT_TITLE) {
            const txt = 'Niveau terminé !', shown = Math.floor((s.modeT - OUT_TITLE) * 24);
            font.draw(ui, txt.slice(0, shown), Math.round(320 - font.measure(txt, FONT_SAY) / 2), 70, { font: FONT_SAY, color: GOLD, align: 'left', shadow: INK });
          }
          if (s.leaveT < 0 && s.modeT > OUT_PROMPT && Math.floor((s.modeT - OUT_PROMPT) * 2) % 2 === 0) font.draw(ui, 'Une touche pour continuer', 320, 96, { font: FONT_TINY, color: TEXT_DIM, align: 'center', shadow: INK });
          if (s.leaveT >= 0) fade(ui, Math.min(1, s.leaveT / OUT_LEAVE), 0x000000);
        }
        // le passage au noir de la fin de l'intro, puis la sortie du noir au début du jeu
        if (s.mode === 'intro' && s.modeT > FADE_AT) fade(ui, Math.min(1, (s.modeT - FADE_AT) / FADE_OUT), 0x000000);
        if (s.mode === 'play' && s.fadeIn > 0) fade(ui, s.fadeIn / FADE_IN, 0x000000);
        if (s.paused) {
          panel(ui, 200, 120, 240, 90, theme.panels.window);
          font.draw(ui, 'PAUSE', 320, 130, { font: FONT_UI, color: GOLD, align: 'center', shadow: INK });
          pause.draw(ui, 320, 152, { align: 'center', lineHeight: 16, font: FONT_UI });
        }
      },
      inspect() {
        const A = ines.ctl.anim;
        return { mode: s.mode, x: Math.round(A.x), y: Math.round(A.y), vx: Math.round(A.vx), grounded: !!A.grounded, state: A.state,
          hearts: ines.hearts, rolling: ines.rolling, invuln: +ines.invuln.toFixed(2), deaths: s.deaths, say: s.say ? s.say.lines.join(' ') : '',
          camX: Math.round(cam.x), lastHit: ines.lastHit, modeT: +s.modeT.toFixed(2), shots: fire.active, paused: s.paused, boost: +ines.boost.toFixed(2),
          picked: pickups.list.filter((q) => q.taken).map((q) => `${q.kind}:${q.x}`).join(' '), cause: s.cause, seen: [...seen].join(','),
          chase: s.chase, beast: beast.on ? `${Math.round(beast.anim.x)}:${Math.round(beast.anim.y)}:${beast.state}` : '', gate: s.gate, door: +s.door.toFixed(2), inside: s.inside, fear: ines.fear,
          zombies: zombies.map((z) => `${Math.round(z.anim.x)}:${z.state}`).join(' '),
          djinns: djinns.map((d) => `${Math.round(d.anim.x)}:${d.state}`).join(' '),
          ghosts: ghosts.map((g) => `${Math.round(g.anim.x)}:${g.state}`).join(' '),
          introX: Math.round(ines.cine.x),
          qte: qte ? { seq: qte.seq.join(','), i: qte.i, lust: +qte.lust.toFixed(2) } : null };
      },
      boxes() {
        const A = ines.ctl.anim;
        return [{ name: 'hero', role: 'hero', x: A.x - 6, y: A.y - 28, w: 12, h: 28 },
          ...foes.map((e, i) => ({ name: `${e.kind}${i}`, ...e.box() })),
          ...(beast.on ? [{ name: 'beast', ...beast.box() }] : [])];
      },
    };
  };
}
void TEXT;
