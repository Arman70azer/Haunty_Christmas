// @ts-check
// Options : volumes, disposition du clavier (touches affichées), plein écran, réinitialisation de la progression.
import { createMenu, panel, divider, drawKey, keyWidth, font } from '../../engine/pixelcore.js';
import { theme, drawTitle, FONT_H2, FONT_UI, FONT_TINY, INK, TEXT, TEXT_DIM, GOLD } from '../ui-kit.js';
import { flicker } from '../backdrop.js';
import { save, resetProgress } from '../save.js';

// KeyboardEvent.code lit la position PHYSIQUE des touches : ZQSD (AZERTY) et WASD (QWERTY) sont les mêmes
// touches. Le choix de disposition ne change donc que les lettres affichées.
const CONTROLS = {
  AZERTY: [['Gauche / Droite', ['Q', 'D', '\u2190', '\u2192']], ['Sauter', ['Z', 'ESPACE', '\u2191']], ['Roulade', ['SHIFT', 'C']], ['Pause / Retour', ['ECHAP']]],
  QWERTY: [['Gauche / Droite', ['A', 'D', '\u2190', '\u2192']], ['Sauter', ['W', 'ESPACE', '\u2191']], ['Roulade', ['SHIFT', 'C']], ['Pause / Retour', ['ECHAP']]],
};

const isFullscreen = () => !!document.fullscreenElement;

/** @param {any} ctx */
export function optionsScene(ctx) {
  const bd = ctx.backdrops.title;
  const LX = 24, LY = 64, LW = 316, LH = 168;       // panneau des réglages
  const RX = 352, RY = 64, RW = 264, RH = 168;      // panneau des contrôles
  /** @param {any} app @param {any} data */
  return (app, data) => {
    const from = (data && data.from) || 'title';
    const menu = createMenu([
      { id: 'music', label: 'Musique', type: 'slider', value: save.data.music, min: 0, max: 1, step: 0.1 },
      { id: 'sfx', label: 'Effets', type: 'slider', value: save.data.sfx, min: 0, max: 1, step: 0.1 },
      { id: 'layout', label: 'Clavier', type: 'choice', value: save.data.layout, choices: ['AZERTY', 'QWERTY'] },
      { id: 'fullscreen', label: 'Plein écran', type: 'toggle', value: isFullscreen() },
      { id: 'reset', label: 'Réinitialiser la progression' },
      { id: 'back', label: 'Retour' },
    ], { theme, wrap: true });
    const confirm = createMenu([{ id: 'no', label: 'Non' }, { id: 'yes', label: 'Oui' }], { theme });
    let asking = false, notice = 0, t = 0;
    const onFs = () => { const it = menu.get('fullscreen'); if (it) it.value = isFullscreen(); };
    document.addEventListener('fullscreenchange', onFs);

    /** @param {any} e */
    function change(e) {
      if (e.id === 'music' || e.id === 'sfx') {
        save.data[/** @type {'music'|'sfx'} */ (e.id)] = Number(e.value);
        ctx.applyVolumes();
        if (e.id === 'sfx') app.audio.ui('ui_move');
      } else if (e.id === 'layout') {
        save.data.layout = String(e.value);
        app.audio.ui('ui_move');
      } else if (e.id === 'fullscreen') {
        // la requête suit de près l'appui (activation utilisateur encore valide)
        if (e.value) document.documentElement.requestFullscreen?.().catch(onFs);
        else if (isFullscreen()) document.exitFullscreen?.().catch(onFs);
        app.audio.ui('ui_select');
      }
      save.saveSoon(20);
    }

    return {
      camera: bd.camera,
      enter() { bd.enter(app); ctx.music.play('menu'); },
      exit() { document.removeEventListener('fullscreenchange', onFs); save.save(); },
      /** @param {number} dt */
      update(dt) {
        t += dt; notice = Math.max(0, notice - dt);
        if (app.transitioning) return;
        if (asking) {
          const e = confirm.update(dt, app.input);
          if (!e) return;
          if (e.type === 'move') app.audio.ui('ui_move');
          if (e.type === 'back' || (e.type === 'select' && e.id === 'no')) { asking = false; app.audio.ui('ui_back'); }
          if (e.type === 'select' && e.id === 'yes') { resetProgress(); asking = false; notice = 2.5; app.audio.ui('ui_select'); }
          return;
        }
        const e = menu.update(dt, app.input);
        if (!e) return;
        if (e.type === 'move') app.audio.ui('ui_move');
        if (e.type === 'change') change(e);
        if (e.type === 'select' && e.id === 'reset') { asking = true; confirm.select(0); app.audio.ui('ui_select'); }
        if ((e.type === 'select' && e.id === 'back') || e.type === 'back') { app.audio.ui('ui_back'); app.switchTo(from); }
      },
      /** @param {any} r */
      render(r) {
        bd.lights.forEach((/** @type {any} */ l, /** @type {number} */ i) => { l.intensity = bd.base[i] * flicker(t, i + 1, 0.25); r.addLight(l); });
      },
      /** @param {any} ui */
      drawUi(ui) {
        drawTitle(ui, 'OPTIONS', 320, 20, FONT_H2);
        // réglages
        panel(ui, LX, LY, LW, LH, theme.panels.window);
        menu.draw(ui, LX + 22, LY + 16, { align: 'left', width: LW - 44, lineHeight: 24, font: FONT_UI });
        // contrôles
        panel(ui, RX, RY, RW, RH, theme.panels.window);
        font.draw(ui, `CONTROLES (${save.data.layout})`, RX + RW / 2, RY + 12, { font: FONT_UI, color: GOLD, align: 'center', shadow: INK });
        divider(ui, RX + 12, RY + 26, RW - 24, theme.frameLo);
        const rows = CONTROLS[/** @type {'AZERTY'|'QWERTY'} */ (save.data.layout)];
        rows.forEach(([label, keys], i) => {
          const y = RY + 38 + i * 30;
          font.draw(ui, /** @type {string} */ (label), RX + 14, y + 3, { font: FONT_TINY, color: TEXT_DIM, shadow: INK });
          let kx = RX + 14;
          for (const k of /** @type {string[]} */ (keys)) { drawKey(ui, k, kx, y + 11, false, 1, theme); kx += keyWidth(k, theme) + 4; }
        });
        if (notice > 0) font.draw(ui, 'Progression réinitialisée', 320, 246, { font: FONT_UI, color: GOLD, align: 'center', shadow: INK });
        font.draw(ui, '↑↓ choisir   ←→ régler   Echap retour', 320, 344, { font: FONT_TINY, color: TEXT_DIM, align: 'center', shadow: INK });
        if (asking) {
          const W = 220, H = 66, X = 320 - W / 2, Y = 138;
          panel(ui, X, Y, W, H, theme.panels.window);
          font.draw(ui, 'Reverrouiller les niveaux 2 et 3 ?', 320, Y + 12, { font: FONT_UI, color: TEXT, align: 'center', shadow: INK });
          confirm.draw(ui, 320, Y + 32, { align: 'center', lineHeight: 14, font: FONT_UI });
        }
      },
      inspect: () => ({ index: menu.index, asking, data: save.data }),
    };
  };
}
