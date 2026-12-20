// @ts-check
// Musique synthétisée (aucun fichier) : des boucles du séquenceur du moteur, jouées sur le bus "music".
// Elles sont avancées par l'horloge de simulation (app.tick / 60) depuis le onTick de l'app : la musique continue
// pendant les fondus entre scènes, et un changement de morceau reprend sur le temps courant.
import { createSequencer } from '../engine/pixelcore.js';

/** une note sur le temps 1 d'une mesure de 16 pas, le reste en silences @param {...(string|null)} n */
const bars = (...n) => n.flatMap((x) => [x, ...Array(15).fill(null)]);
/** croches (un pas sur deux) @param {...string} n */
const eighths = (...n) => n.flatMap((x) => [x, null]);

const TRACKS = {
  // menu : petite valse de Noël hantée en mi mineur (cloches + nappe + basse)
  menu: () => createSequencer({ bpm: 84, stepsPerBeat: 4, tracks: [
    { voice: 'bell', gain: 0.32, steps: eighths(
      'E5', 'G5', 'B5', 'G5', 'F#5', 'G5', 'E5', 'B4',
      'C5', 'E5', 'G5', 'E5', 'D5', 'E5', 'C5', 'G4',
      'A4', 'C5', 'E5', 'C5', 'B4', 'C5', 'A4', 'E4',
      'B4', 'D#5', 'F#5', 'D#5', 'B4', 'A4', 'G4', 'F#4') },
    { voice: 'pad', gain: 0.22, len: 15, steps: bars('E3', 'C3', 'A2', 'B2') },
    { voice: 'bass', gain: 0.4, len: 3, steps: bars('E2', 'C2', 'A1', 'B1').map((x, i) => x ?? (i % 16 === 8 ? ['B1', 'G1', 'E2', 'F#2'][i >> 4] : null)) },
  ] }),
  // boîte de nuit : quatre temps, charleston, basse qui rebondit
  club: () => createSequencer({ bpm: 124, stepsPerBeat: 4, tracks: [
    { voice: 'kick', gain: 0.7, steps: 'x...x...x...x...' },
    { voice: 'hat', gain: 0.25, steps: '..x...x...x...xx' },
    { voice: 'clap', gain: 0.35, steps: '....x.......x...' },
    { voice: 'bass', gain: 0.45, len: 1.5, steps: ['E2', null, 'E3', null, 'E2', null, 'E3', null, 'C2', null, 'C3', null, 'D2', null, 'D3', null] },
    { voice: 'lead', gain: 0.14, steps: eighths('B4', 'E5', 'G5', 'E5', 'B4', 'E5', 'F#5', 'D5') },
  ] }),
  // château normand : orgue lent
  castle: () => createSequencer({ bpm: 70, stepsPerBeat: 2, tracks: [
    { voice: 'organ', gain: 0.28, len: 7, steps: ['D3', null, null, null, null, null, null, null, 'A2', null, null, null, null, null, null, null, 'Bb2', null, null, null, null, null, null, null, 'A2', null, null, null, null, null, null, null] },
    { voice: 'organ', gain: 0.2, len: 1.6, steps: ['D4', null, 'F4', null, 'A4', null, 'F4', null, 'E4', null, 'C#4', null, 'E4', null, 'A4', null, 'F4', null, 'D4', null, 'Bb3', null, 'D4', null, 'E4', null, 'C#4', null, 'A3', null, 'C#4', null] },
  ] }),
  // la poursuite du niveau 2 : la même tonalité que le château (ré mineur), deux fois plus vite, tambours et basse
  chase: () => createSequencer({ bpm: 150, stepsPerBeat: 4, tracks: [
    { voice: 'kick', gain: 0.6, steps: 'x..x..x.x..x..x.' },
    { voice: 'hat', gain: 0.18, steps: '..x...x...x...x.' },
    { voice: 'bass', gain: 0.45, len: 1, steps: ['D2', null, 'D2', 'D3', null, 'D2', 'C3', null, 'Bb1', null, 'Bb1', 'Bb2', null, 'A1', 'A2', null] },
    { voice: 'organ', gain: 0.16, len: 3.5, steps: ['D4', null, null, null, 'F4', null, null, null, 'E4', null, null, null, 'C#4', null, null, null] },
  ] }),
  // cave : gouttes et bourdon
  cellar: () => createSequencer({ bpm: 60, stepsPerBeat: 4, tracks: [
    { voice: 'bowed', gain: 0.22, len: 15, steps: bars('A2', 'A2', 'F2', 'E2') },
    { voice: 'pluck', gain: 0.18, steps: ['A5', null, null, null, null, null, null, null, null, null, 'E5', null, null, null, null, null, null, null, null, null, null, null, 'C6', null, null, null, null, null, null, null, null, null] },
  ] }),
};

/** @typedef {keyof typeof TRACKS} TrackName */

export function createMusic() {
  /** @type {Partial<Record<TrackName, ReturnType<typeof createSequencer>>>} */
  const seqs = {};
  /** @type {TrackName|null} */ let current = null;
  let t = 0;
  return {
    /** @param {TrackName|null} name */
    play(name) {
      if (name === current) return;
      current = name;
      if (!name) return;
      const s = (seqs[name] ??= TRACKS[name]());
      s.seek(t);                       // reprend au temps courant, sans rattraper les pas passés
    },
    /** à chaque tick @param {any} app */
    tick(app) {
      t = app.tick / 60;
      if (current && app.audio) /** @type {any} */ (seqs[current]).update(t, app.audio);
    },
    get current() { return current; },
  };
}
