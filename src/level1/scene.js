// @ts-check
// Niveau 1 : « La cuite de Karl » (la boîte de nuit). Karl se réveille sur un canapé au milieu des bouteilles et doit sortir.
// Il ne se bat pas : il saute et roule pour esquiver les poings et les verres des fêtards ivres.
//
//   intro   mini-cinématique de réveil (~3,2 s ; une touche la passe)
//   play    le niveau (16 écrans : VIP, piste, bar, couloir, toilettes/loges, étage, cuisine, terrasse) ; 3 cœurs ;
//           la porte SORTIE en haut de l'escalier de secours termine le niveau
//   grab    une séductrice l'a attrapé : tout se fige, il faut taper 4–5 flèches dans l'ordre avant que la jauge de
//           luxure (3 s, +0,15 par erreur) ne déborde ; réussi, il la repousse ; raté : « MORT DE LUXURE... »
//   dead    game over : le décor s'assombrit, le héros seul au centre dans une pose et avec un message selon la cause
//           (verre, poing, luxure) ; une touche après 2,2 s ou 6 s relancent au début (3 cœurs, tout remis à zéro)
// Bulles de dialogue du héros : au réveil, et quand il prend un coup.
//   won     scène de fin : devant la porte de secours, sous la neige qui commence à tomber, Karl vomit, s'essuie la
//           bouche, se redresse : « Plus jamais je bois autant... », NIVEAU TERMINÉ ; une touche (ou 11 s) : il passe la porte,
//           completeLevel(1) et retour à la sélection
// À la première rencontre de chaque sorte d'ennemi, Karl fait une remarque (cogneurs, lanceurs de verres, séductrices).
// Échap : pause (Reprendre / Recommencer / Quitter).
//
// Même câblage que la page "game" de pixelcore : UN plan donne l'image et la collision (planGrid sur les formes
// cast:'slab' du play), blockoutScene peint le reste, groundStage peint les tuiles solides.
import {
  blockoutScene, bakeScene, planGrid, createTilemap, createMoverWorld, createCamera, createVirtualInput,
  buildPalette, registerPalette, withUrlEnv, hexToLinear, makeRng, createMenu, createToasts, panel, font, makeIcon, drawIcon, fade, drawKey, keyWidth,
} from '../../engine/pixelcore.js';
import { RAMPS } from './art.js';
import { groundStage } from './art.js';
import { createLevelHero, MAX_HEARTS, BOOST_TIME } from './hero.js';
import { createPickups } from './pickups.js';
import { createDrunk } from './drunks.js';
import { createSeductress } from './seductress.js';
import { createGlasses } from './glasses.js';
import { createProps, EXIT } from './props.js';
import { createDecor } from './decor.js';
import { flicker } from '../backdrop.js';
import { theme, FONT_UI, FONT_TINY, FONT_H2, FONT_SAY, INK, TEXT, TEXT_DIM, GOLD, drawTitle } from '../ui-kit.js';
import { save, completeLevel } from '../save.js';

const W = 640, H = 360;
// couleurs de la palette gardées pour les rampes des sprites (art.js RAMPS : 70 couleurs) : le décor prend le reste
const SPARE = 72;
// debug : ?l1x=4000 fait partir le héros de x (pour vérifier une zone) ; sans effet en jeu normal
const DEBUG_X = typeof location !== 'undefined' ? +(new URLSearchParams(location.search).get('l1x') ?? 0) : 0;
// debug : ?l1god=1 rend le héros intouchable (pour vérifier qu'on peut traverser tout le niveau)
const DEBUG_GOD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('l1god') === '1';
const INTRO = 3.2, SEAT = 8, COUCH_X = 150;
const WAKE_LINES = ['Je dois retrouver Inès !', "Mon amour j'arrive !!!"];
const HURT_LINES = ['Aïe !', 'Je suis un fragile vous savez ?!', 'Hé, doucement !', 'Ouille...', 'Pour Inès, je tiens bon !', 'Ma tête...'];
// après une mort, quand il se relève au début du niveau (à tour de rôle)
const DEATH_LINES = [['Si seulement je savais', 'me battre comme Arman...'], 'Pour Inès, je dois me réveiller !'];
const BUBBLE = 0xf4f0f8, BUBBLE_INK = 0x1a1424;

/**
 * Bulle de dialogue au-dessus d'un point (pointe vers le bas), texte qui s'écrit lettre par lettre.
 * @param {any} ui @param {string[]} lines @param {number} x px écran (au-dessus de la tête) @param {number} y bas de la bulle @param {number} t s depuis l'ouverture
 */
function drawBubble(ui, lines, x, y, t) {
  const shown = Math.floor(t * 40);                       // 40 lettres par seconde
  const w = Math.max(...lines.map((l) => font.measure(l, FONT_UI))) + 10, lh = 10, h = lines.length * lh + 6;
  const bx = Math.max(4, Math.min(W - w - 4, Math.round(x - w / 2))), by = Math.round(y - h - 5);
  // contour aux coins arrondis, fond, pointe vers la tête
  ui.rect(bx + 1, by - 1, w - 2, h + 2, BUBBLE_INK); ui.rect(bx - 1, by + 1, w + 2, h - 2, BUBBLE_INK);
  ui.rect(bx, by, w, h, BUBBLE_INK);
  ui.rect(bx + 1, by + 1, w - 2, h - 2, BUBBLE);
  const tx = Math.max(bx + 4, Math.min(bx + w - 9, Math.round(x - 2)));
  ui.rect(tx, by + h - 1, 5, 1, BUBBLE); ui.rect(tx + 1, by + h, 3, 1, BUBBLE); ui.rect(tx + 2, by + h + 1, 1, 1, BUBBLE);
  ui.rect(tx - 1, by + h, 1, 1, BUBBLE_INK); ui.rect(tx + 4, by + h, 1, 1, BUBBLE_INK);
  ui.rect(tx + 1, by + h + 1, 1, 1, BUBBLE_INK); ui.rect(tx + 3, by + h + 1, 1, 1, BUBBLE_INK); ui.rect(tx + 2, by + h + 2, 1, 1, BUBBLE_INK);
  let left = shown;
  lines.forEach((l, i) => {
    if (left <= 0) return;
    font.draw(ui, l.slice(0, left), bx + 5, by + 4 + i * lh, { font: FONT_UI, color: BUBBLE_INK, align: 'left' });
    left -= l.length;
  });
}

/**
 * La bulle du mini-jeu : les flèches à taper (la suivante encadrée d'or, les faites grisées) et la jauge de luxure.
 * @param {any} ui @param {{ seq: string[], i: number, lust: number, miss: number, t: number }} Q @param {number} x @param {number} y bas de la bulle
 */
function drawQte(ui, Q, x, y) {
  const gap = 4, ws = Q.seq.map((k) => keyWidth(k, theme)), kw = ws.reduce((a, b) => a + b, 0) + gap * (Q.seq.length - 1);
  const w = Math.max(kw, 60) + 12, h = 34;
  const bx = Math.max(4, Math.min(W - w - 4, Math.round(x - w / 2))), by = Math.round(y - h - 5);
  const shake = Q.miss > 0 ? (Math.floor(Q.miss * 40) % 2 ? 1 : -1) : 0;
  ui.rect(bx + shake, by, w, h, BUBBLE_INK);
  ui.rect(bx + 1 + shake, by + 1, w - 2, h - 2, Q.miss > 0 ? 0x3a1020 : 0x24142c);
  const tx = Math.max(bx + 4, Math.min(bx + w - 9, Math.round(x - 2)));
  ui.rect(tx, by + h, 5, 1, BUBBLE_INK); ui.rect(tx + 1, by + h + 1, 3, 1, BUBBLE_INK); ui.rect(tx + 2, by + h + 2, 1, 1, BUBBLE_INK);
  let kx = bx + Math.round((w - kw) / 2) + shake;
  Q.seq.forEach((k, j) => {
    const cur = j === Q.i, done = j < Q.i;
    if (cur) { ui.rect(kx - 2, by + 4, ws[j] + 4, 13, GOLD); ui.rect(kx - 1, by + 5, ws[j] + 2, 11, 0x24142c); }
    drawKey(ui, k, kx, by + 6 - (cur && Math.floor(Q.t * 4) % 2 ? 1 : 0), done, done ? 0.35 : 1, theme);
    kx += ws[j] + gap;
  });
  // la jauge de luxure : un cœur, une barre rose qui se remplit
  const gx = bx + 14 + shake, gy = by + 22, gw = w - 22;
  ui.rect(bx + 5 + shake, gy, 2, 2, LUST); ui.rect(bx + 8 + shake, gy, 2, 2, LUST); ui.rect(bx + 5 + shake, gy + 2, 5, 2, LUST); ui.rect(bx + 6 + shake, gy + 4, 3, 1, LUST); ui.rect(bx + 7 + shake, gy + 5, 1, 1, LUST);
  ui.rect(gx, gy, gw, 6, BUBBLE_INK);
  ui.rect(gx + 1, gy + 1, gw - 2, 4, 0x3a2a3a);
  const fill = Math.round((gw - 2) * Math.min(1, Q.lust));
  ui.rect(gx + 1, gy + 1, fill, 4, Q.lust > 0.7 && Math.floor(Q.t * 8) % 2 ? 0xffa0e0 : LUST);
}

/** @type {any} */ let PLAN = null;
/** @type {any} */ let L = null;           // le niveau construit une fois (grille, palette, env, bake)

/** @param {any} plan */
export function setLevel1Plan(plan) { PLAN = plan; }

function build() {
  if (L) return L;
  const plan = PLAN;
  const isSlab = (/** @type {any} */ s) => s.plane === 'play' && s.material?.cast === 'slab';
  const B = blockoutScene(plan, { view: [W, H], figures: false, spare: SPARE });
  const ART = blockoutScene({ ...plan, shapes: plan.shapes.filter((/** @type {any} */ s) => !isSlab(s)) }, { view: [W, H], figures: false, spare: SPARE });
  // les dalles solides en px monde : decor.js redessine leur façade (caisse, comptoir, passerelle…) sur leur boîte
  const SLABS = plan.shapes.filter(isSlab).map((/** @type {any} */ s) => {
    const [bx, by, bw, bh] = s.shape.box;
    return { id: s.id, x: Math.round(bx * B.size[0]), y: Math.round(by * B.size[1]), w: Math.round(bw * B.size[0]), h: Math.round(bh * B.size[1]) };
  });
  const GRID = planGrid(plan, [W, H], { slopes: true });
  const MAP = createTilemap(GRID, { inset: 15 });
  const groundShape = plan.shapes.find((/** @type {any} */ s) => s.id === 'ground');
  const GROUND = plan.palette.ramps[groundShape.material.ramp];
  const ground = groundStage(GROUND, Math.min(GROUND.length - 2, Math.max(1, groundShape.material.body ?? 2)));
  registerPalette('level1', buildPalette({ colors: B.colors, ramps: RAMPS }));
  const ENV = withUrlEnv(B.stack.apply({ ...B.env, palette: 'level1', bloom: { halo: 0 }, lights: { dither: 0.02 } }));
  const LIGHTS = B.lamps.map((/** @type {any} */ l, /** @type {number} */ i) => ({ name: `l1lamp${i}`, ...l, color: hexToLinear(l.color), kind: 'point', intensity: 1 }));
  const base = LIGHTS.map((/** @type {any} */ l) => l.intensity);
  /** le haut du sol sous x (px monde), en partant d'en haut @param {number} x @param {number} [fromY] */
  const groundTop = (x, fromY = 0) => {
    const tx = Math.max(0, Math.min(GRID.w - 1, Math.floor(x / 8)));
    for (let ty = Math.max(1, Math.floor(fromY / 8)); ty < GRID.h; ty++) if (GRID.kinds[ty * GRID.w + tx] && !GRID.kinds[(ty - 1) * GRID.w + tx]) return ty * 8;
    return GRID.pxH - 8;
  };
  /** @type {any} */ let baked = null;
  L = {
    B, GRID, MAP, ENV, LIGHTS, base, groundTop, SLABS,
    bake() { return (baked ??= bakeScene({ grid: GRID, layers: B.stack.layers, stages: [...ART.stages, ground], view: [W, H], size: B.size, seed: B.seed })); },
  };
  return L;
}

// les fêtards : position de départ et zone ; y = le sol sous eux (calculé depuis la grille, à partir de fromY)
const DRUNKS = [
  // piste, bar, couloir
  { kind: 'puncher', x: 900, min: 830, max: 1060, shirt: 0 },
  { kind: 'puncher', x: 1230, min: 1175, max: 1270, shirt: 2, facing: -1 },
  { kind: 'thrower', x: 1700, shirt: 1, fromY: 200 },
  { kind: 'puncher', x: 1840, min: 1790, max: 1900, shirt: 0 },
  { kind: 'thrower', x: 2120, shirt: 2, fromY: 150 },
  { kind: 'thrower', x: 2250, shirt: 1, fromY: 150 },
  { kind: 'puncher', x: 2420, min: 2340, max: 2460, shirt: 2, H: 36 },
  // toilettes, loges
  { kind: 'puncher', x: 2700, min: 2610, max: 2780, shirt: 1 },
  { kind: 'thrower', x: 3100, shirt: 0 },
  { kind: 'puncher', x: 3220, min: 3080, max: 3320, shirt: 2, H: 36 },
  { kind: 'puncher', x: 4060, min: 3920, max: 4180, shirt: 0, fromY: 250 },
  // étage : lanceurs sur les passerelles, cogneurs en bas
  { kind: 'thrower', x: 4980, shirt: 2, fromY: 150 },
  { kind: 'puncher', x: 5000, min: 4870, max: 5080, shirt: 1 },
  { kind: 'thrower', x: 5460, shirt: 0, fromY: 150 },
  { kind: 'puncher', x: 6160, min: 6060, max: 6280, shirt: 2, fromY: 150 },
  { kind: 'puncher', x: 6600, min: 6480, max: 6680, shirt: 0, H: 36 },
  { kind: 'thrower', x: 6720, shirt: 1, fromY: 250 },
  // cuisine
  { kind: 'puncher', x: 7350, min: 7280, max: 7400, shirt: 1 },
  { kind: 'thrower', x: 7740, shirt: 2, fromY: 250 },
  { kind: 'puncher', x: 8100, min: 8000, max: 8200, shirt: 0 },
  { kind: 'thrower', x: 8648, shirt: 1, fromY: 250 },
  // terrasse
  { kind: 'puncher', x: 9300, min: 9210, max: 9400, shirt: 2 },
  { kind: 'thrower', x: 9560, shirt: 0 },
];
// les séductrices : zone, tenue, nombre de flèches à taper pour s'en défaire
const SEDUCERS = [
  { x: 3640, min: 3430, max: 3860, look: 0, keys: 4 },
  { x: 5420, min: 5180, max: 5580, look: 1, keys: 4 },
  { x: 6000, min: 5790, max: 6250, look: 0, keys: 4, fromY: 150 },
  { x: 8300, min: 8220, max: 8560, look: 1, keys: 5 },
  { x: 9990, min: 9880, max: 10120, look: 0, keys: 5, fromY: 150 },
];
const QTE_TIME = 3.0, QTE_MISS = 0.15;
const DIRS = ['left', 'up', 'right', 'down'];
const FREE_LINES = ["Non ! Inès m'attend !", 'Désolé, je suis pris !', "Mon cœur est à Inès !"];
const LUST = 0xff40c8;
// l'écran de game over : un message et une couleur par cause de mort
/** @type {Record<string, { text: string, color: number }>} */
const DEFEAT = {
  glass: { text: "Elle venait d'où ?", color: 0xf0b040 },
  punch: { text: 'Arman aide moi...', color: TEXT },
  lust: { text: 'Inès... c\'est qui déjà ?', color: LUST },
};
const RETRY_AT = 2.2, RETRY_AUTO = 6;
// la première fois qu'il voit chaque sorte d'ennemi
/** @type {Record<string, string[]>} */
const FIRST_SIGHT = {
  puncher: ['Merde... des alcooliques', 'me bloquent la sortie !'],
  thrower: ['Les VIP ne savent plus quoi', 'faire de leur argent !'],
  seductress: ['Je dois résister', 'aux tentations...'],
};
const OUTRO_LINE = 'Plus jamais je bois autant...';
// la fin : il vomit (1–3,6 s), se redresse, parle à 3,9 s ; titre, invite, départ automatique
const OUTRO_SAY = 3.9, OUTRO_TITLE = 6.2, OUTRO_PROMPT = 7.6, OUTRO_AUTO = 11, OUTRO_LEAVE = 1.0;
const SKIP_KEYS = ['confirm', 'jump', 'dash', 'left', 'right', 'pause'];
const HEAL_LINES = ['Ah, ça va mieux !', 'Un peu de courage en plus !', "Inès, j'arrive !"];
const DRINK_LINES = ['Waouh, je pète la forme !', 'À fond pour Inès !', 'Turbo !'];
const CAN = makeIcon('.mmm./#####/ooooo/##o##/#####/.###.', { '#': 0x40b060, o: 0xeef0f4, m: 0x8a8a94 });

const HEART = makeIcon('.##.##./#######/#######/.#####./..###../...#...', { '#': 0xe03a40 });
const HEART_OFF = makeIcon('.##.##./#######/#######/.#####./..###../...#...', { '#': 0x3a2a3a });

/** @param {any} ctx */
export function level1Scene(ctx) {
  /** @param {any} app */
  return (app) => {
    const Lv = build();
    const rng = makeRng(app.seed * 7 + 1);
    const cam = createCamera({ viewW: W, viewH: H, seed: app.seed });
    cam.setScene({ pxW: Lv.GRID.pxW, pxH: Lv.GRID.pxH });
    const idle = createVirtualInput(['left', 'right', 'up', 'down', 'jump', 'dash']);
    const toasts = createToasts({ theme });
    const pause = createMenu([{ id: 'resume', label: 'Reprendre' }, { id: 'retry', label: 'Recommencer le niveau' }, { id: 'quit', label: 'Quitter le niveau' }], { theme });
    const props = createProps(Lv.groundTop);
    const decor = createDecor(Lv.groundTop, Lv.SLABS);
    const pickups = createPickups(Lv.groundTop);
    let healN = 0, drinkN = 0, toldHeart = false, toldDrink = false;
    /** sortes d'ennemis déjà vues (pour les remarques de première rencontre), et répliques en attente d'une bulle libre */
    const seen = new Set(), pending = /** @type {string[][]} */ ([]);
    /** la neige de la scène de fin : flocons en coordonnées d'écran */
    const snow = Array.from({ length: 170 }, () => ({ x: rng() * W, y: rng() * H, v: 14 + rng() * 22, p: rng() * 6, big: rng() < 0.2 }));
    let leaveT = -1;
    const glasses = createGlasses(rng);
    const hero = createLevelHero({ groundBelow: (x, y) => Lv.MAP.groundBelow(x, y - 2, H), onEvent: onHeroEvent });
    const drunks = DRUNKS.map((d, i) => createDrunk(/** @type {any} */ ({ ...d, y: Lv.groundTop(d.x, d.fromY ?? 250) }), i * 13 + 5));
    const seducers = SEDUCERS.map((d, i) => createSeductress({ ...d, y: Lv.groundTop(d.x, d.fromY ?? 250) }, i * 17 + 3));
    /** le mini-jeu de touches pendant une prise
     * @type {{ who: any, seq: string[], i: number, lust: number, t: number, miss: number, dir: number } | null} */
    let qte = null;
    let freeN = 0, taught = false;
    const s = { mode: 'intro', t: 0, modeT: 0, paused: false, said: false,
      say: /** @type {{ lines: string[], t: number, dur: number } | null} */ (null), hint: 0, deaths: 0, done: false, world: /** @type {any} */ (null),
      cause: '', outroSaid: false };
    const target = { x: COUCH_X - 4, y: 294, w: 8, h: 16, vx: 0, vy: 0, onGround: true };

    /** @param {string} type */
    function onHeroEvent(type) {
      if (type === 'jump') app.audio.play('jump', { gain: 0.5 * save.data.sfx });
      if (type === 'land') app.audio.play('land', { gain: 0.4 * save.data.sfx });
      if (type === 'roll') app.audio.play('dash', { gain: 0.5 * save.data.sfx });
      if (type === 'hurt') {
        app.audio.play('hit', { gain: 0.8 * save.data.sfx });
        if (hero.hearts > 0) {
          const line = HURT_LINES[hurtN++ % HURT_LINES.length];
          say(line, 1.2 + String(line).length / 18);          // le temps de lire : plus long pour les longues répliques
        }
      }
    }

    /** une bulle au-dessus du héros @param {string | string[]} text @param {number} dur */
    function say(text, dur) { s.say = { lines: Array.isArray(text) ? text : [text], t: 0, dur }; }
    let hurtN = 0;

    /** une séductrice l'attrape : tout se fige, le mini-jeu commence @param {any} who */
    function startGrab(who) {
      const A = hero.ctl.anim, dir = Math.sign(who.anim.x - A.x) || A.facing || 1;
      who.anim.x = A.x + dir * 11;                       // collée à lui
      hero.ctl.vx = 0;
      /** @type {string[]} */ const seq = [];
      while (seq.length < who.keys) { const k = DIRS[Math.floor(rng() * 4)]; if (k !== seq[seq.length - 1]) seq.push(k); }
      qte = { who, seq, i: 0, lust: 0, t: 0, miss: 0, dir };
      s.mode = 'grab'; s.modeT = 0; s.say = null;
      app.audio.play('land', { gain: 0.6 * save.data.sfx });
      if (!taught) { taught = true; toasts.push('Tape les flèches dans l\'ordre !', 3); }
    }

    /** un tick du mini-jeu @param {number} dt @param {any} input */
    function updateGrab(dt, input) {
      const Q = /** @type {NonNullable<typeof qte>} */ (qte);
      Q.t += dt; Q.miss = Math.max(0, Q.miss - dt);
      Q.lust += dt / QTE_TIME;
      const key = DIRS.find((k) => input.pressed(k));
      if (key) {
        if (key === Q.seq[Q.i]) { Q.i++; app.audio.ui('ui_move'); }
        else { Q.lust += QTE_MISS; Q.miss = 0.25; app.audio.ui('ui_back'); cam.addTrauma?.(0.15); }
      }
      Q.who.update(dt, hero);
      if (Q.i >= Q.seq.length) {
        // libéré : il la repousse, petit recul, une seconde d'invincibilité
        Q.who.release();
        hero.invuln = 1.0;
        hero.ctl.vx = -Q.dir * 90;
        for (const k of ['left', 'right', 'up', 'jump']) input.consume?.(k);
        qte = null; s.mode = 'play'; s.modeT = 0;
        const line = FREE_LINES[freeN++ % FREE_LINES.length];
        say(line, 1.2 + line.length / 18);
        app.audio.ui('ui_select');
      } else if (Q.lust >= 1) {
        // la jauge déborde : mort de luxure
        Q.who.drop();
        qte = null; hero.hearts = 0;
        s.mode = 'dead'; s.modeT = 0; s.deaths++; s.cause = 'lust';
        app.audio.play('hit', { gain: 0.8 * save.data.sfx });
      }
      cam.update(dt, hero.ctl.body);
    }

    /** remet le monde au début du niveau, le héros debout à côté du canapé */
    function respawn() {
      s.world = createMoverWorld(Lv.MAP);
      const x = DEBUG_X || COUCH_X;
      hero.spawn(s.world, x, Lv.groundTop(x, 250));
      hero.hearts = MAX_HEARTS;
      glasses.clear();
      for (const d of drunks) d.reset();
      for (const q of seducers) q.reset();
      pickups.reset();
      qte = null;
      cam.snap(hero.ctl.body);
    }
    respawn();
    cam.snap(target);
    // debug (avec ?l1x=…) : téléporter le héros, pour les captures de chaque zone
    if (DEBUG_X) /** @type {any} */ (globalThis).__l1tp = (/** @type {number} */ x, /** @type {number} */ fromY = 250) => {
      for (const q of seducers) q.reset();
      qte = null; s.mode = 'play'; s.modeT = 0; s.say = null; s.hint = 0;
      hero.spawn(s.world, x, Lv.groundTop(x, fromY)); hero.invuln = 2; cam.snap(hero.ctl.body);
    };

    function startPlay() {
      s.mode = 'play'; s.modeT = 0; s.hint = 6;
      respawn();
      if (!s.said) { s.said = true; say(WAKE_LINES, 3.8); }
    }

    return {
      camera: cam,
      enter() {
        app.renderer.setEnvironment(Lv.ENV);
        app.renderer.preloadPalette('level1');
        app.setLayers(Lv.bake());
        ctx.music.play('club');
      },
      /** @param {number} dt */
      update(dt) {
        s.t += dt; s.modeT += dt;
        toasts.update(dt);
        if (s.say && (s.say.t += dt) > s.say.dur) s.say = null;
        if (app.transitioning) return;
        const input = app.input;
        // pause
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
          const skip = s.modeT > 0.3 && ['confirm', 'jump', 'dash', 'left', 'right', 'pause'].some((a) => input.pressed(a));
          cam.update(dt, target);
          if (s.modeT >= 2.6 && !s.said) { s.said = true; say(WAKE_LINES, 3.8); }   // debout : il se souvient d'Inès
          if (skip || s.modeT >= INTRO) startPlay();
          return;
        }
        if (s.mode === 'dead') {
          // game over : la scène se joue ; une touche (après RETRY_AT s) ou RETRY_AUTO s relance au début
          cam.update(dt, hero.ctl.body);
          const go = (s.modeT > RETRY_AT && SKIP_KEYS.some((a) => input.pressed(a))) || s.modeT > RETRY_AUTO;
          if (go) { s.mode = 'play'; s.modeT = 0; s.cause = ''; respawn(); const line = DEATH_LINES[(s.deaths - 1) % DEATH_LINES.length]; say(line, 1.2 + String(line).length / 18); }
          return;
        }
        if (s.mode === 'grab') { updateGrab(dt, input); return; }
        if (s.mode === 'won') {
          // la scène de fin
          for (const f of snow) { f.y += f.v * dt; f.x += Math.sin(s.t * 0.8 + f.p) * 6 * dt; if (f.y > H) { f.y = -2; f.x = rng() * W; } }
          if (s.modeT > OUTRO_SAY && !s.outroSaid) { s.outroSaid = true; say(OUTRO_LINE, 4); }
          // les séductrices du palier continuent leur manège (il est intouchable pendant la scène)
          if (leaveT < 0) { hero.invuln = 1; for (const q of seducers) if (Math.abs(q.anim.x - hero.ctl.anim.x) < W) q.update(dt, hero); }
          if (leaveT < 0 && ((s.modeT > OUTRO_PROMPT && SKIP_KEYS.some((a) => input.pressed(a))) || s.modeT > OUTRO_AUTO)) { leaveT = 0; s.say = null; }
          if (leaveT >= 0) {
            // il pousse la porte et sort : il marche vers la droite pendant que tout passe au noir
            leaveT += dt; hero.invuln = 0;
            idle.set('right', true); idle.update();
            s.world.update(dt); hero.update(dt, idle);
            if (leaveT > OUTRO_LEAVE && !s.done) {
              s.done = true;
              completeLevel(1);
              app.switchTo('levels', { unlocked: 2 });
            }
          }
          cam.update(dt, hero.ctl.body);
          return;
        }
        // --- jeu ---
        s.hint = Math.max(0, s.hint - dt);
        s.world.update(dt);
        if (DEBUG_GOD) hero.invuln = Math.max(hero.invuln, 0.2);
        hero.update(dt, input);
        const A = hero.ctl.anim;
        // objets ramassés : un cœur, ou une boisson énergisante
        const got = pickups.update(dt, hero);
        if (got && got.kind === 'heart') {
          hero.hearts = Math.min(MAX_HEARTS, hero.hearts + 1);
          app.audio.ui('ui_select');
          const line = HEAL_LINES[healN++ % HEAL_LINES.length]; say(line, 1.2 + line.length / 18);
          if (!toldHeart) { toldHeart = true; toasts.push('Cœur : +1 vie', 2.5); }
        } else if (got) {
          hero.boost = BOOST_TIME;
          app.audio.play('dash', { gain: 0.6 * save.data.sfx });
          const line = DRINK_LINES[drinkN++ % DRINK_LINES.length]; say(line, 1.2 + line.length / 18);
          if (!toldDrink) { toldDrink = true; toasts.push(`Boisson énergisante : plus rapide pendant ${BOOST_TIME} s`, 3); }
        }
        for (const d of drunks) d.update(dt, hero, glasses, cam);
        for (const q of seducers) if (q.update(dt, hero) && s.mode === 'play' && hero.hearts > 0) startGrab(q);
        if (s.mode === 'grab') return;
        glasses.update(dt, Lv.MAP, hero, cam);
        // chute hors du monde (ne devrait pas arriver) : retour au début
        if (A.y > Lv.GRID.pxH + 40) hero.hearts = 0;
        if (hero.hearts <= 0) { s.mode = 'dead'; s.modeT = 0; s.deaths++; s.cause = hero.lastHit; app.audio.ui('ui_back'); }
        // première rencontre de chaque sorte d'ennemi : une remarque (en attente si une bulle est déjà ouverte)
        const view = cam.x + W / 2;
        for (const e of [...drunks, ...seducers]) {
          if (seen.has(e.kind)) continue;
          if (Math.abs(e.anim.x - view) < W / 2 - 20 && Math.abs(e.anim.x - A.x) < 280 && Math.abs(e.anim.y - A.y) < 140) { seen.add(e.kind); pending.push(FIRST_SIGHT[e.kind]); }
        }
        if (!s.say && pending.length && s.mode === 'play') { const l = /** @type {string[]} */ (pending.shift()); say(l, 1.4 + l.join(' ').length / 18); }
        // la porte de sortie : arrivé sur le palier devant elle, la scène de fin commence
        const hb = hero.box();
        if (s.mode === 'play' && hb.x + hb.w > EXIT.x - 44 && hb.y + hb.h > EXIT.y && hb.y < EXIT.y + EXIT.h) {
          s.mode = 'won'; s.modeT = 0; s.say = null; pending.length = 0; leaveT = -1;
          hero.ctl.vx = 0; hero.ctl.anim.facing = 1; hero.boost = 0;
          app.audio.ui('ui_select');
        }
        cam.update(dt, hero.ctl.body);
        app.renderer.setScreenShake?.(cam.shakeX, cam.shakeY);
      },
      /** @param {any} r */
      render(r) {
        const t = s.t;
        // néons au tempo de la musique (124 bpm) : roses et bleus en alternance ; panneaux verts (WC, SORTIE) stables ;
        // lampes chaudes et tubes qui vacillent. Seules les lumières proches de la vue sont envoyées au renderer.
        const beat = Math.floor(t * 124 / 60) % 2, cx = cam.x + W / 2;
        Lv.LIGHTS.forEach((/** @type {any} */ l, /** @type {number} */ i) => {
          if (Math.abs(l.x - cx) > W / 2 + l.radius) return;
          let f = 1;
          if (i === 1 || i === 13) f = beat === 0 ? 1 : 0.35;
          else if (i === 2 || i === 11) f = beat === 1 ? 1 : 0.35;
          else if (i === 7 || i === 17) f = 1;
          else f = flicker(t, i + 31, 0.18);
          l.intensity = Lv.base[i] * f;
          r.addLight(l);
        });
        decor.draw(r, t, cam.x);
        decor.lights(r, t, cam.x);
        props.draw(r, t);
        pickups.draw(r, cam.x);
        // dopé : des traînées vertes derrière lui quand il court
        if (s.mode === 'play' && hero.boost > 0 && Math.abs(hero.ctl.anim.vx) > 40) {
          const A = hero.ctl.anim, dir = Math.sign(A.vx);
          r.fx.style({ blend: 'add', lit: false, z: 0.365 });
          for (let k = 1; k <= 3; k++) r.fx.rect(Math.round(A.x - dir * (6 + k * 5)), Math.round(A.y - 26 + k * 6 + (Math.floor(t * 20) % 2)), 6 - k, 1, 0x40ff80, 0.6 - k * 0.15);
        }
        for (const d of drunks) d.draw(r);
        for (const q of seducers) if (Math.abs(q.anim.x - cx) < W) q.draw(r);
        if (s.mode === 'grab' && qte) hero.drawGrabbed(r, qte.dir, qte.t, qte.i / qte.seq.length, qte.lust);
        else if (s.mode === 'intro') hero.drawWaking(r, COUCH_X, Lv.groundTop(COUCH_X, 250), s.modeT, SEAT);
        else if (s.mode === 'dead') {
          // le décor s'assombrit : un voile noir caché derrière le héros (z 0,36 ; le voile à 0,372 laisse de la marge à la
          // précision du tampon de profondeur), devant les ennemis (0,38) ; un halo de projecteur sur lui
          const A = hero.ctl.anim, veil = Math.min(1, s.modeT / 0.8);
          r.fx.style({ blend: 'alpha', lit: false, z: 0.372 });
          r.fx.rect(Math.floor(cam.x) - 8, -8, W + 16, H + 16, 0x000000, 0.92 * veil);
          r.fx.style({ blend: 'add', lit: false, z: 0.372 });
          r.fx.glow(Math.round(A.x), Math.round(A.y) - 14, 34, s.cause === 'lust' ? LUST : 0xc0b0e0, 0.12 * veil);
          hero.drawDefeat(r, s.cause, s.modeT);
        } else if (s.mode === 'won' && leaveT < 0) hero.drawOutro(r, s.modeT);
        else { if (s.mode === 'won') hero.drawPuddle(r); hero.draw(r); }
        glasses.draw(r);
        // la neige de la fin : elle commence doucement, devant tout
        if (s.mode === 'won') {
          const k = Math.min(1, s.modeT / 2.5), n = Math.round(snow.length * k);
          r.fx.style({ blend: 'add', lit: false, z: 0 });
          for (let i = 0; i < n; i++) { const f = snow[i]; r.fx.rect(Math.round(cam.x + f.x), Math.round(f.y), f.big ? 2 : 1, f.big ? 2 : 1, 0xf4f8ff, f.big ? 0.9 : 0.6); }
        }
      },
      /** @param {any} ui */
      drawUi(ui) {
        const cx = Math.round(cam.x);
        // cœurs
        if (s.mode !== 'dead' && s.mode !== 'won') for (let i = 0; i < MAX_HEARTS; i++) drawIcon(ui, i < hero.hearts || s.mode === 'intro' ? HEART : HEART_OFF, 12 + i * 11, 12);
        // boisson énergisante : une canette et le temps qui reste (la barre clignote à la fin)
        if (s.mode === 'play' && hero.boost > 0 && (hero.boost > 1.5 || Math.floor(hero.boost * 8) % 2 === 0)) {
          drawIcon(ui, CAN, 12, 23);
          ui.rect(20, 25, 32, 4, INK); ui.rect(21, 26, Math.round(30 * hero.boost / BOOST_TIME), 2, 0x40ff80);
        }
        // cinématique : Zz qui montent au-dessus du dormeur, puis un « ... ? »
        if (s.mode === 'intro') {
          const hx = COUCH_X - cx + 10, hy = Lv.groundTop(COUCH_X, 250) - 40;
          if (s.modeT < 1.6) {
            for (let k = 0; k < 3; k++) {
              const ph = (s.modeT * 1.2 + k / 3) % 1, step = Math.floor(ph * 6);
              font.draw(ui, k % 2 ? 'Z' : 'z', hx + step * 2, hy - step * 3, { font: FONT_UI, color: TEXT, align: 'left', shadow: INK });
            }
          } else if (s.modeT < 2.6) font.draw(ui, '...?', hx, hy - 6, { font: FONT_UI, color: GOLD, shadow: INK });
          font.draw(ui, 'Une touche pour passer', 628, 344, { font: FONT_TINY, color: TEXT_DIM, align: 'right', shadow: INK });
        }
        // rappel des touches au début
        if (s.mode === 'play' && s.hint > 0 && Math.floor(s.hint * 4) % 8 !== 0) {
          const az = save.data.layout === 'AZERTY';
          const lines = [`${az ? 'Q D' : 'A D'} / ← → : courir`, `${az ? 'Z' : 'W'} / Espace : sauter`, 'Shift / C : roulade (esquive)', 'Sors de la boîte de nuit !'];
          panel(ui, 200, 60, 240, 62, theme.panels.window);
          lines.forEach((l, i) => font.draw(ui, l, 320, 68 + i * 13, { font: i === 3 ? FONT_UI : FONT_TINY, color: i === 3 ? GOLD : TEXT, align: 'center', shadow: INK }));
        }
        // bulle de dialogue du héros
        if (s.say && (s.mode === 'play' || s.mode === 'intro' || s.mode === 'won')) {
          const hx = (s.mode === 'intro' ? COUCH_X : hero.ctl.anim.x) - cx, hy = (s.mode === 'intro' ? Lv.groundTop(COUCH_X, 250) : hero.ctl.anim.y) - 36;
          drawBubble(ui, s.say.lines, hx, hy, s.say.t);
        }
        if (s.mode === 'grab' && qte) drawQte(ui, qte, hero.ctl.anim.x + qte.dir * 5 - cx, hero.ctl.anim.y - 40);
        toasts.draw(ui, 320, 40);
        if (s.mode === 'dead') {
          // le message de la cause, en haut au milieu (le héros est toujours plus bas : il ne le cache jamais), qui s'écrit
          // lettre par lettre ; puis l'invite à recommencer
          const D = DEFEAT[s.cause] ?? DEFEAT.punch;
          const shown = Math.max(0, Math.floor((s.modeT - 0.9) * 22));
          const my = 112;
          if (shown > 0) {
            const full = font.measure(D.text, FONT_SAY), x0 = Math.round(320 - full / 2);
            font.draw(ui, D.text.slice(0, shown), x0, my, { font: FONT_SAY, color: D.color, align: 'left', shadow: INK });
          }
          if (s.modeT > RETRY_AT && Math.floor((s.modeT - RETRY_AT) * 2) % 2 === 0) {
            font.draw(ui, 'Une touche pour recommencer', 320, my + 26, { font: FONT_TINY, color: TEXT_DIM, align: 'center', shadow: INK });
          }
        }
        if (s.mode === 'won') {
          // NIVEAU TERMINÉ, l'invite à continuer, puis le noir quand il passe la porte
          if (s.modeT > OUTRO_TITLE) {
            const txt = 'Niveau terminé !', shown = Math.floor((s.modeT - OUTRO_TITLE) * 24);
            font.draw(ui, txt.slice(0, shown), Math.round(320 - font.measure(txt, FONT_SAY) / 2), 70, { font: FONT_SAY, color: GOLD, align: 'left', shadow: INK });
          }
          if (leaveT < 0 && s.modeT > OUTRO_PROMPT && Math.floor((s.modeT - OUTRO_PROMPT) * 2) % 2 === 0) {
            font.draw(ui, 'Une touche pour continuer', 320, 96, { font: FONT_TINY, color: TEXT_DIM, align: 'center', shadow: INK });
          }
          if (leaveT >= 0) fade(ui, Math.min(1, leaveT / OUTRO_LEAVE), 0x000000);
        }
        if (s.paused) {
          panel(ui, 200, 120, 240, 90, theme.panels.window);
          font.draw(ui, 'PAUSE', 320, 130, { font: FONT_UI, color: GOLD, align: 'center', shadow: INK });
          pause.draw(ui, 320, 152, { align: 'center', lineHeight: 16, font: FONT_UI });
        }
      },
      inspect() {
        const A = hero.ctl.anim;
        return { mode: s.mode, x: Math.round(A.x), y: Math.round(A.y), vx: Math.round(A.vx), grounded: !!A.grounded, state: A.state,
          hearts: hero.hearts, rolling: hero.rolling, invuln: +hero.invuln.toFixed(2), deaths: s.deaths, say: s.say ? s.say.lines.join(' ') : '',
          camX: Math.round(cam.x), lastHit: hero.lastHit, modeT: +s.modeT.toFixed(2), glasses: glasses.active, paused: s.paused, boost: +hero.boost.toFixed(2),
          picked: pickups.list.filter((q) => q.taken).map((q) => `${q.kind}:${q.x}`).join(' '),
          drunks: drunks.map((d) => `${d.kind[0]}:${Math.round(d.anim.x)}:${d.state}`).join(' '),
          seducers: seducers.map((q) => `${Math.round(q.anim.x)}:${q.state}`).join(' '), cause: s.cause,
          seen: [...seen].join(','), leaveT: +leaveT.toFixed(2),
          qte: qte ? { seq: qte.seq.join(','), i: qte.i, lust: +qte.lust.toFixed(2) } : null };
      },
      boxes() {
        const A = hero.ctl.anim;
        return [{ name: 'hero', role: 'hero', x: A.x - 8, y: A.y - 32, w: 16, h: 32 },
          ...drunks.map((d, i) => ({ name: `drunk${i}`, x: d.anim.x - 9, y: d.anim.y - d.H - 2, w: 18, h: d.H + 2 })),
          ...seducers.map((q, i) => ({ name: `seducer${i}`, x: q.anim.x - 9, y: q.anim.y - q.H - 2, w: 18, h: q.H + 2 }))];
      },
    };
  };
}
