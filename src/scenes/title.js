// @ts-check
// Menu principal : le manoir hanté sous la lune, le titre, et le menu Jouer / Options.
import { createMenu, panel, font } from '../../engine/pixelcore.js';
import { theme, drawTitle, FONT_TINY, FONT_UI, TEXT_DIM, GOLD, ICON_SKULL } from '../ui-kit.js';
import { flicker } from '../backdrop.js';
import { drawIcon } from '../../engine/pixelcore.js';

/** @param {any} ctx */
export function titleScene(ctx) {
  const bd = ctx.backdrops.title;
  const PX = 40, PY = 176, PW = 132, PH = 62;
  /** @param {any} app */
  return (app) => {
    const menu = createMenu([
      { id: 'play', label: 'Jouer' },
      { id: 'options', label: 'Options' },
    ], { theme });
    let t = 0;
    return {
      camera: bd.camera,
      enter() { bd.enter(app); ctx.music.play('menu'); },
      /** @param {number} dt */
      update(dt) {
        t += dt;
        if (app.transitioning) return;
        const e = menu.update(dt, app.input);
        if (!e) return;
        if (e.type === 'move') app.audio.ui('ui_move');
        if (e.type === 'select') {
          app.audio.ui('ui_select');
          if (e.id === 'play') app.switchTo('levels');
          if (e.id === 'options') app.switchTo('options', { from: 'title' });
        }
      },
      /** @param {any} r */
      render(r) {
        // les fenêtres du manoir vacillent, chacune à son rythme
        bd.lights.forEach((/** @type {any} */ l, /** @type {number} */ i) => {
          l.intensity = bd.base[i] * flicker(t, i + 1, 0.25);
          r.addLight(l);
        });
      },
      /** @param {any} ui */
      drawUi(ui) {
        drawTitle(ui, 'HAUNTY', 320, 14);
        drawTitle(ui, 'CHRISTMAS', 320, 40);
        panel(ui, PX, PY, PW, PH, theme.panels.window);
        menu.draw(ui, PX + PW / 2, PY + 18, { align: 'center', lineHeight: 18, font: FONT_UI });
        drawIcon(ui, ICON_SKULL, PX + PW / 2 - 4, PY - 4);
        // indice de touches, en bas à droite
        const blink = Math.floor(t * 2) % 2 === 0;
        font.draw(ui, 'Flèches + Entrée', 628, 344, { font: FONT_TINY, color: blink ? GOLD : TEXT_DIM, align: 'right', shadow: theme.ink });
      },
      inspect: () => ({ index: menu.index }),
    };
  };
}
