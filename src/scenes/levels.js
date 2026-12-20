// @ts-check
// Sélection des niveaux : trois portes dans un couloir de pierre. Le niveau 1 débloque le 2, le 2 débloque le 3.
// Une porte verrouillée reste dans l'ombre (sa lampe est presque éteinte), avec un cadenas.
import { createUiHits, createToasts, panel, drawButton, drawIcon, scaleIcon, font } from '../../engine/pixelcore.js';
import { theme, drawTitle, FONT_H2, FONT_UI, FONT_TINY, GOLD, INK, TEXT, TEXT_HI, TEXT_DIM, TEXT_OFF, ICON_LOCK, ICON_STAR } from '../ui-kit.js';
import { flicker } from '../backdrop.js';
import { save, isUnlocked, isCompleted } from '../save.js';
import { LEVELS } from '../levels-data.js';
import { createLevelHero } from '../level1/hero.js';
import { drawCouch, S_COUCH } from '../level1/props.js';
import { BOTTLE_G, BOTTLE_B, GLASS, BOOZE } from '../level1/art.js';
import { makeStyle } from '../../engine/pixelcore.js';

// la vignette du niveau 1 : Karl affalé sur le canapé rouge, qui boit, des bouteilles vides autour (dessinés en direct
// dans la porte 1 ; sol de la vignette à y 216, canapé de x 58 à 186)
const THUMB_FLOOR = 216, COUCH_DX = -28, COUCH_DY = THUMB_FLOOR - 312, KARL_X = 150 + COUCH_DX, SEAT = 8;
const S_BOTTLE = makeStyle({ z: 0.41, occ: 0, emis: 0, emisGI: null, outline: 0x0a0810, shade: 'round' });
// bouteilles : x, couchée ?, brune ?
const THUMB_BOTTLES = [[62, 1, 0], [72, 0, 1], [190, 0, 0], [180, 1, 1], [196, 0, 1]];

// boîtes des portes, en px de la vue (fractions du plan levels.json × 640×360)
const DOORS = [[45, 72, 154, 180], [243, 72, 154, 180], [442, 72, 154, 180]];
const LABEL_Y = 258, LABEL_H = 34;
const LOCK = scaleIcon(ICON_LOCK, 3), STAR = scaleIcon(ICON_STAR, 2);

/** @param {any} ctx */
export function levelsScene(ctx) {
  const bd = ctx.backdrops.levels;
  /** @param {any} app @param {any} data */
  return (app, data) => {
    const hits = createUiHits({ theme });
    DOORS.forEach(([x, y, w], i) => hits.add(`lvl${i + 1}`, x, y, w, LABEL_Y + LABEL_H - y));
    hits.add('back', 16, 326, 76, 16);
    // focus de départ : le niveau qu'on vient de débloquer, sinon le plus haut niveau jouable
    hits.focus = `lvl${(data && data.unlocked) || save.data.unlocked}`;
    hits.byKeys = true;
    const toasts = createToasts({ theme });
    if (data && data.unlocked) toasts.push(`Niveau ${data.unlocked} débloqué !`, 2.5);
    else if (data && data.finished) toasts.push('Tous les niveaux sont terminés !', 2.5);
    const shake = [0, 0, 0];
    const karl = createLevelHero({ groundBelow: () => THUMB_FLOOR });
    let t = 0;
    return {
      camera: bd.camera,
      enter() { bd.enter(app); ctx.music.play('menu'); },
      /** @param {number} dt */
      update(dt) {
        t += dt;
        toasts.update(dt);
        for (let i = 0; i < 3; i++) shake[i] = Math.max(0, shake[i] - dt);
        if (app.transitioning) return;
        const prevFocus = hits.focus;
        const id = hits.update(app.input);
        if (hits.focus !== prevFocus && hits.focus) app.audio.ui('ui_move');
        if (hits.back || id === 'back') { app.audio.ui('ui_back'); app.switchTo('title'); return; }
        if (id && id.startsWith('lvl')) {
          const n = Number(id.slice(3));
          if (!isUnlocked(n)) { app.audio.ui('ui_back'); shake[n - 1] = 0.35; return; }
          app.audio.ui('ui_select');
          app.switchTo('level', { n });
        }
      },
      /** @param {any} r */
      render(r) {
        bd.lights.forEach((/** @type {any} */ l, /** @type {number} */ i) => {
          const on = isUnlocked(i + 1);
          // néon qui clignote par paliers, torche qui vacille, cristal qui pulse lentement
          const f = i === 0 ? (Math.floor(t * 3) % 7 === 0 ? 0.55 : 1) : i === 1 ? flicker(t, 7, 0.3) : (Math.floor(t * 2) % 4 === 0 ? 0.8 : 1);
          l.intensity = bd.base[i] * (on ? f : 0.12);
          r.addLight(l);
        });
        // la vignette du niveau 1
        const b = r.batch;
        b.style(S_COUCH);
        drawCouch(b, COUCH_DX, COUCH_DY);
        b.style(S_BOTTLE);
        for (const [x, lying, brown] of THUMB_BOTTLES) {
          const R = brown ? BOTTLE_B : BOTTLE_G, y = THUMB_FLOOR;
          if (lying) { b.rect(x - 7, y - 4, 10, 4, R[2]); b.rect(x + 3, y - 3, 4, 2, R[1]); }
          else { b.rect(x - 2, y - 11, 5, 11, R[2]); b.rect(x - 1, y - 15, 3, 4, R[1]); }
        }
        b.rect(84, THUMB_FLOOR - 3, 6, 3, GLASS[2]); b.rect(90, THUMB_FLOOR - 1, 6, 1, BOOZE[2]);   // un verre renversé
        karl.drawDrinking(r, KARL_X, THUMB_FLOOR, t, SEAT);
      },
      /** @param {any} ui */
      drawUi(ui) {
        drawTitle(ui, 'CHOISIS UN NIVEAU', 320, 20, FONT_H2);
        DOORS.forEach(([x, y, w, h], i) => {
          const n = i + 1, lv = LEVELS[i], open = isUnlocked(n), focus = hits.state(`lvl${n}`) !== 'idle';
          const dx = shake[i] > 0 ? (Math.floor(shake[i] * 40) % 2 ? 2 : -2) : 0;
          // anneau de focus : deux anneaux pleins (pas d'alpha), accent or seulement sur l'élément focalisé
          if (focus) {
            ring(ui, x + dx - 3, y - 3, w + 6, LABEL_Y + LABEL_H - y + 6, open ? GOLD : TEXT_OFF);
            ring(ui, x + dx - 2, y - 2, w + 4, LABEL_Y + LABEL_H - y + 4, INK);
          }
          if (!open) {
            drawIcon(ui, LOCK, x + dx + (w - LOCK.w) / 2, y + (h - LOCK.h) / 2 + 28);
          } else if (isCompleted(n)) {
            drawIcon(ui, STAR, x + dx + w - STAR.w - 6, y + 6);
          }
          panel(ui, x + dx, LABEL_Y, w, LABEL_H, theme.panels.tag);
          font.draw(ui, `NIVEAU ${n}`, x + dx + w / 2, LABEL_Y + 6, { font: FONT_UI, color: open ? (focus ? TEXT_HI : TEXT) : TEXT_OFF, align: 'center', shadow: INK });
          font.draw(ui, open ? lv.name : 'Termine le niveau précédent', x + dx + w / 2, LABEL_Y + 20,
            { font: FONT_TINY, color: open ? (focus ? GOLD : TEXT_DIM) : TEXT_OFF, align: 'center', shadow: INK });
        });
        const b = /** @type {any} */ (hits.rect('back'));
        drawButton(ui, b.x, b.y, b.w, b.h, 'Retour', hits.state('back'), theme);
        toasts.draw(ui, 320, 50);
      },
      inspect: () => ({ focus: hits.focus }),
      boxes: () => DOORS.map(([x, y, w, h], i) => ({ name: `lvl${i + 1}`, state: hits.state(`lvl${i + 1}`), x, y, w, h })),
    };
  };
}

/** contour d'1 px @param {any} ui @param {number} x @param {number} y @param {number} w @param {number} h @param {number} c */
function ring(ui, x, y, w, h, c) {
  ui.rect(x, y, w, 1, c); ui.rect(x, y + h - 1, w, 1, c);
  ui.rect(x, y, 1, h, c); ui.rect(x + w - 1, y, 1, h, c);
}
