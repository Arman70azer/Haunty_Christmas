// @ts-check
// Thème UI commun, icônes et petits helpers de dessin. L'UI est dessinée après le snap de palette, aux couleurs
// exactes, jamais éclairée : peu de tons partagés, UN seul accent (or de bougie) réservé à l'élément focalisé.
import { createUiTheme, makeIcon, scaleFont, font, FONT_BOLD, FONT_UI, FONT_TINY } from '../engine/pixelcore.js';

export const INK = 0x0a0810, NIGHT = 0x16121f, PLUM = 0x2a2236, FRAME = 0x8a7aa0, FRAME_LO = 0x4a3e5c;
export const TEXT = 0xe0d8ea, TEXT_HI = 0xfff4e0, TEXT_DIM = 0x9088a0, TEXT_OFF = 0x5a5068, GOLD = 0xffb040;
export const SNOW = 0xd8e0f0, BLOOD = 0xb03048;

// accents français : les polices du moteur dessinent « è » comme « e ». On ajoute les minuscules accentuées en
// reprenant la lettre de base (petites capitales, 5 px) et en posant l'accent dans les 2 rangées au-dessus.
// Fait AVANT les scaleFont plus bas, qui copient les glyphes.
const ACCENTS = { grave: ['.#..', '..#.'], acute: ['..#.', '.#..'], circ: ['.##.', '#..#'], uml: ['#..#', '....'] };
/** @type {Array<[string, string, keyof typeof ACCENTS]>} */
const ACCENTED = [['è', 'e', 'grave'], ['é', 'e', 'acute'], ['ê', 'e', 'circ'], ['ë', 'e', 'uml'], ['à', 'a', 'grave'], ['â', 'a', 'circ'],
  ['î', 'i', 'circ'], ['ï', 'i', 'uml'], ['ô', 'o', 'circ'], ['ù', 'u', 'grave'], ['û', 'u', 'circ'], ['ç', 'c', 'grave']];
for (const F of [FONT_UI, FONT_BOLD]) {
  for (const [ch, base, kind] of ACCENTED) {
    const g = F.glyphs.get(base.charCodeAt(0));
    if (!g || !g.bits || g.yo < 2 || F.glyphs.has(ch.charCodeAt(0))) continue;
    const w = g.w, h = g.h + 2, bits = new Uint8Array(w * h);
    if (ch === 'ç') {                                  // la cédille va dessous : la lettre, puis une queue
      const hb = g.h + 1, cb = new Uint8Array(w * hb);
      cb.set(g.bits, 0); cb[g.h * w + (w >> 1)] = 1;
      F.glyphs.set(ch.charCodeAt(0), { bits: cb, w, h: hb, adv: g.adv, yo: g.yo });
      continue;
    }
    if (w < 3) {                                       // lettre étroite (i) : glyphe élargi à 3 px, accent à sa mesure
      const NARROW = { grave: ['#..', '.#.'], acute: ['..#', '.#.'], circ: ['.#.', '#.#'], uml: ['#.#', '...'] };
      const W3 = 3, nb = new Uint8Array(W3 * h), acc3 = NARROW[kind], ox = (W3 - w) >> 1;
      for (let y = 0; y < 2; y++) for (let x = 0; x < W3; x++) if (acc3[y][x] === '#') nb[y * W3 + x] = 1;
      for (let y = 0; y < g.h; y++) for (let x = 0; x < w; x++) nb[(y + 2) * W3 + x + ox] = g.bits[y * w + x];
      F.glyphs.set(ch.charCodeAt(0), { bits: nb, w: W3, h, adv: g.adv + (W3 - w), yo: g.yo - 2 });
      continue;
    }
    const acc = ACCENTS[kind], off = Math.max(0, (w - 4) >> 1);
    for (let y = 0; y < 2; y++) for (let x = 0; x < 4 && x + off < w; x++) if (acc[y][x] === '#') bits[y * w + x + off] = 1;
    bits.set(g.bits, 2 * w);
    F.glyphs.set(ch.charCodeAt(0), { bits, w, h, adv: g.adv, yo: g.yo - 2 });
  }
}

export const theme = createUiTheme({
  ink: INK, fill: NIGHT, fillAlpha: 0.92, cell: PLUM, frame: FRAME, frameLo: FRAME_LO, inner: INK,
  text: TEXT, textHi: TEXT_HI, textDim: TEXT_DIM, textOff: TEXT_OFF, accent: GOLD,
  barFrom: FRAME_LO, barTo: FRAME, keyCap: 0xc8c0d4, keyLip: 0x6a5e7c, keyLegend: INK,
});

export const FONT_TITLE = scaleFont(FONT_BOLD, 3);
export const FONT_H2 = scaleFont(FONT_BOLD, 2);
// grand texte AVEC accents (FONT_BOLD n'a pas la place de les poser) : petites capitales de FONT_UI ×2
export const FONT_SAY = scaleFont(FONT_UI, 2);
export { FONT_UI, FONT_BOLD, FONT_TINY };

export const ICON_LOCK = makeIcon(
  '..####../.#....#./.#....#./.#....#./########/##oooo##/##o##o##/##oooo##/###oo###/########',
  { '#': 0x6a5e7c, o: 0x3a3048 });
export const ICON_STAR = makeIcon(
  '....#..../....#..../...###.../#########/.#######./..#####../..##.##../.##...##./.#.....#.',
  { '#': GOLD });
export const ICON_SKULL = makeIcon(
  '..####../.######./##o##o##/##o##o##/########/.##..##./..####../..#.#.#.',
  { '#': SNOW, o: INK });

/**
 * Titre avec contour sombre et une ombre décalée de 2 px (anneaux pleins, pas d'alpha).
 * @param {any} ui @param {string} text @param {number} x @param {number} y @param {any} [font] @param {number} [color]
 */
export function drawTitle(ui, text, x, y, f = FONT_TITLE, color = TEXT_HI) {
  const s = f.scale;
  font.draw(ui, text, x + s, y + s, { font: f, color: INK, align: 'center', outline: INK });
  font.draw(ui, text, x, y, { font: f, color, align: 'center', outline: INK });
}
