// @ts-check
// Sauvegarde (localStorage via createStore du moteur) : progression des niveaux + réglages.
import { createStore } from '../engine/pixelcore.js';

export const LEVEL_COUNT = 3;

export const save = createStore({
  key: 'haunty-christmas.save',
  version: 1,
  defaults: {
    unlocked: 1,            // plus haut niveau jouable (1..3)
    completed: /** @type {number[]} */ ([]),
    music: 0.7,             // 0..1
    sfx: 0.8,               // 0..1
    layout: 'AZERTY',       // 'AZERTY' | 'QWERTY' : seulement les touches affichées
  },
  sanitize(d) {
    d.unlocked = Math.min(LEVEL_COUNT, Math.max(1, Math.round(Number(d.unlocked) || 1)));
    d.completed = Array.isArray(d.completed) ? d.completed.filter((n) => n >= 1 && n <= LEVEL_COUNT) : [];
    d.music = Math.min(1, Math.max(0, Number(d.music)));
    d.sfx = Math.min(1, Math.max(0, Number(d.sfx)));
    if (d.layout !== 'AZERTY' && d.layout !== 'QWERTY') d.layout = 'AZERTY';
    return d;
  },
});
save.load();

/** @param {number} n */
export const isUnlocked = (n) => n <= save.data.unlocked;
/** @param {number} n */
export const isCompleted = (n) => save.data.completed.includes(n);

/** Niveau n terminé : il est marqué et le suivant se débloque. @param {number} n */
export function completeLevel(n) {
  if (!save.data.completed.includes(n)) save.data.completed.push(n);
  save.data.unlocked = Math.min(LEVEL_COUNT, Math.max(save.data.unlocked, n + 1));
  save.save();
}

export function resetProgress() {
  save.data.unlocked = 1;
  save.data.completed = [];
  save.save();
}
