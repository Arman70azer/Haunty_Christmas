// @ts-check
// L'interface commune des niveaux de plateformes : bulles de dialogue, bulle du mini-jeu de flèches, cœurs.
import { font, makeIcon, drawIcon, drawKey, keyWidth } from '../../engine/pixelcore.js';
import { theme, FONT_UI, GOLD } from '../ui-kit.js';

const W = 640;
export const BUBBLE = 0xf4f0f8, BUBBLE_INK = 0x1a1424;
export const HEART = makeIcon('.##.##./#######/#######/.#####./..###../...#...', { '#': 0xe03a40 });
export const HEART_OFF = makeIcon('.##.##./#######/#######/.#####./..###../...#...', { '#': 0x3a2a3a });

/** temps de lecture d'une réplique, s @param {string | string[]} line */
export const readTime = (line) => 1.2 + (Array.isArray(line) ? line.join(' ') : line).length / 18;

/**
 * Bulle de dialogue au-dessus d'un point (pointe vers le bas), texte qui s'écrit lettre par lettre.
 * @param {any} ui @param {string[]} lines @param {number} x px écran (au-dessus de la tête) @param {number} y bas de la bulle @param {number} t s depuis l'ouverture
 */
export function drawBubble(ui, lines, x, y, t) {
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
 * La bulle du mini-jeu : les flèches à taper (la suivante encadrée d'or, les faites grisées) et la jauge qui monte.
 * @param {any} ui @param {{ seq: string[], i: number, lust: number, miss: number, t: number }} Q @param {number} x @param {number} y bas de la bulle
 * @param {{ color: number, flash: number, mark: 'heart' | 'drop' }} o couleur de la jauge, couleur quand elle clignote, signe devant
 */
export function drawQte(ui, Q, x, y, o) {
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
  // la jauge : un signe (cœur ou goutte de sueur), une barre qui se remplit
  const gx = bx + 14 + shake, gy = by + 22, gw = w - 22, c = o.color, mx = bx + 5 + shake;
  if (o.mark === 'heart') {
    ui.rect(mx, gy, 2, 2, c); ui.rect(mx + 3, gy, 2, 2, c); ui.rect(mx, gy + 2, 5, 2, c); ui.rect(mx + 1, gy + 4, 3, 1, c); ui.rect(mx + 2, gy + 5, 1, 1, c);
  } else {
    ui.rect(mx + 2, gy - 1, 1, 1, c); ui.rect(mx + 1, gy, 3, 2, c); ui.rect(mx, gy + 2, 5, 3, c); ui.rect(mx + 1, gy + 5, 3, 1, c); ui.rect(mx + 1, gy + 2, 1, 1, 0xffffff);
  }
  ui.rect(gx, gy, gw, 6, BUBBLE_INK);
  ui.rect(gx + 1, gy + 1, gw - 2, 4, 0x3a2a3a);
  const fill = Math.round((gw - 2) * Math.min(1, Q.lust));
  ui.rect(gx + 1, gy + 1, fill, 4, Q.lust > 0.7 && Math.floor(Q.t * 8) % 2 ? o.flash : c);
}

/** les cœurs en haut à gauche @param {any} ui @param {number} n @param {number} max */
export function drawHearts(ui, n, max) {
  for (let i = 0; i < max; i++) drawIcon(ui, i < n ? HEART : HEART_OFF, 12 + i * 11, 12);
}
