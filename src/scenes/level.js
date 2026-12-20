// @ts-check
// Les niveaux : 1 et 2 sont de vrais plateformers (src/level1, src/level2). Le 3 est encore provisoire : le décor du
// thème et sa musique, en attendant le vrai plateformer.
// « Terminer le niveau » (bouton de test) marque le niveau comme terminé et débloque le suivant.
import { createMenu, panel, font } from '../../engine/pixelcore.js';
import { theme, drawTitle, FONT_H2, FONT_UI, FONT_TINY, INK, TEXT, TEXT_DIM, GOLD } from '../ui-kit.js';
import { flicker } from '../backdrop.js';
import { completeLevel, LEVEL_COUNT } from '../save.js';
import { LEVELS } from '../levels-data.js';
import { level1Scene } from '../level1/scene.js';
import { level2Scene } from '../level2/scene.js';

/** @param {any} ctx */
export function levelScene(ctx) {
  const level1 = level1Scene(ctx), level2 = level2Scene(ctx);
  /** @param {any} app @param {any} data */
  return (app, data) => {
    const n = Math.min(LEVEL_COUNT, Math.max(1, (data && data.n) || app.param('level', 1)));
    if (n === 1) return level1(app);                       // les vrais niveaux 1 et 2 ; le 3 reste provisoire
    if (n === 2) return level2(app);
    const lv = LEVELS[n - 1], bd = ctx.backdrops[lv.plan];
    const menu = createMenu([{ id: 'finish', label: 'Terminer le niveau (test)' }, { id: 'back', label: 'Retour' }], { theme });
    let t = 0;
    const PW = 260, PH = 74, PX = 320 - PW / 2, PY = 128;
    return {
      camera: bd.camera,
      enter() { bd.enter(app); ctx.music.play(lv.music); },
      /** @param {number} dt */
      update(dt) {
        t += dt;
        if (app.transitioning) return;
        const e = menu.update(dt, app.input);
        if (!e) return;
        if (e.type === 'move') app.audio.ui('ui_move');
        if (e.type === 'select' && e.id === 'finish') {
          app.audio.ui('ui_select');
          completeLevel(n);
          app.switchTo('levels', n < LEVEL_COUNT ? { unlocked: n + 1 } : { finished: true });
        }
        if ((e.type === 'select' && e.id === 'back') || e.type === 'back') { app.audio.ui('ui_back'); app.switchTo('levels'); }
      },
      /** @param {any} r */
      render(r) {
        bd.lights.forEach((/** @type {any} */ l, /** @type {number} */ i) => {
          let f = 1;
          if (lv.plan === 'club') f = i < 2 ? (Math.floor(t * 124 / 60) % 2 === i ? 1 : 0.35) : flicker(t, 3, 0.2);   // néons au tempo
          else if (lv.plan === 'castle') f = flicker(t, i + 11, i === 0 ? 0.35 : 0.2);                              // feu et torches
          else f = flicker(t, i + 21, 0.12);                                                                         // lanterne, bougie
          l.intensity = bd.base[i] * f;
          r.addLight(l);
        });
      },
      /** @param {any} ui */
      drawUi(ui) {
        drawTitle(ui, `NIVEAU ${n}`, 320, 14, FONT_H2);
        font.draw(ui, lv.name, 320, 36, { font: FONT_UI, color: GOLD, align: 'center', outline: INK });
        panel(ui, PX, PY, PW, PH, theme.panels.window);
        font.draw(ui, 'Niveau en construction...', 320, PY + 10, { font: FONT_UI, color: TEXT, align: 'center', shadow: INK });
        menu.draw(ui, 320, PY + 32, { align: 'center', lineHeight: 16, font: FONT_UI });
        font.draw(ui, 'Echap : retour', 628, 344, { font: FONT_TINY, color: TEXT_DIM, align: 'right', shadow: INK });
      },
      inspect: () => ({ level: n, index: menu.index }),
    };
  };
}
