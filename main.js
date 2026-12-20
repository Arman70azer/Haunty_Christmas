// @ts-check
// Haunty Christmas : point d'entrée. Charge les plans des décors, crée l'app pixelcore et ses scènes.
//   title   → menu principal (Jouer / Options)
//   levels  → sélection des 3 niveaux (1 débloque 2, 2 débloque 3)
//   options → volumes, clavier, plein écran, réinitialisation
//   level   → les niveaux (1 et 2 jouables, 3 provisoire)
// Ouvrir une scène directement : index.html?scene=options, index.html?scene=level&level=2
import { createApp, setFrame, readParam } from './engine/pixelcore.js';
import { makeBackdrop, loadPlan } from './src/backdrop.js';
import { THUMB_RAMPS } from './src/level1/art.js';
import { THUMB_RAMPS as THUMB_RAMPS2 } from './src/level2/art.js';
import { createMusic } from './src/music.js';
import { save } from './src/save.js';
import { titleScene } from './src/scenes/title.js';
import { levelsScene } from './src/scenes/levels.js';
import { optionsScene } from './src/scenes/options.js';
import { levelScene } from './src/scenes/level.js';
import { setLevel1Plan } from './src/level1/scene.js';
import { setLevel2Plan } from './src/level2/scene.js';

const W = 640, H = 360;
setFrame(W, H);

const NAMES = ['title', 'levels', 'club', 'castle', 'cellar'];
const level1Plan = loadPlan('plans/level1.json'), level2Plan = loadPlan('plans/level2.json');
const plans = await Promise.all(NAMES.map((n) => loadPlan(`plans/${n}.json`)));
/** @type {Record<string, ReturnType<typeof makeBackdrop>>} */
const backdrops = {};
// la sélection des niveaux dessine Karl (vignette 1) et Inès (vignette 2) en direct : leurs couleurs restent en palette
NAMES.forEach((n, i) => { backdrops[n] = makeBackdrop(n, plans[i], n === 'levels' ? { ramps: [...THUMB_RAMPS, ...THUMB_RAMPS2] } : {}); });

const music = createMusic();
setLevel1Plan(await level1Plan);
setLevel2Plan(await level2Plan);
const ctx = {
  backdrops, music,
  applyVolumes() {
    if (!app.audio) return;
    app.audio.setVolume('music', save.data.music);
    app.audio.setVolume('sfx', save.data.sfx);
    app.audio.setVolume('ui', save.data.sfx);
  },
};

// Les passes GI (illumination globale) et sun (ombres de la lumière principale) coûtent très cher à compiler sous
// Chrome/Windows (ANGLE D3D11) : GI bloque la page, sun ajoute ~6 s. Elles changent très peu ces décors, donc
// elles sont coupées par défaut (?gi=1 pour les remettre).
const gi = readParam(location.search, 'gi', false);

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
const app = await createApp({
  canvas, width: W, height: H, seed: 1,
  scenes: { title: titleScene(ctx), levels: levelsScene(ctx), options: optionsScene(ctx), level: levelScene(ctx) },
  initial: readParam(location.search, 'scene', 'title'),
  // KeyW = la touche Z d'un AZERTY (et W d'un QWERTY), et la flèche haut : elles sautent aussi
  input: { preset: 'platformer', extraKeys: { KeyW: ['up', 'jump'], ArrowUp: ['up', 'jump'] } },
  audio: { manifest: {} },
  rendererOptions: { depth: backdrops.title.B.stack.depth, ...(gi ? {} : { nopasses: 'gi,sun' }) },
  onTick(a) { music.tick(a); save.tick(); },
});
ctx.applyVolumes();
document.getElementById('loading')?.remove();
app.start();
canvas.focus();
