// @ts-check
// Décor vivant du niveau 1, dessiné à chaque image par-dessus le décor cuit (plan level1).
//
// Profondeur : la couche cuite du jeu (murs, sol) est à z 0,42 ; les acteurs à 0,36–0,38. Tout ce qui est ici est
// entre les deux (0,405–0,416) : devant les murs, derrière les personnages. Les façades des dalles sont plus près
// (0,395) : le relief cuit des dalles bombe vers la caméra et cacherait leur milieu.
//
//   - FAÇADES : chaque dalle solide du plan (caisses, comptoir, passerelles, marches, enceintes…) est redessinée avec
//     sa vraie matière, exactement sur sa boîte de collision : ce qui a l'air solide est solide, et rien d'autre.
//   - ACCESSOIRES : posés par x seul ; leur y vient de la grille (groundTop) : jamais enfoncés, jamais dans le vide.
//     layoutDecor() est pure (sans rendu) : le script de contrôle vérifie que chaque objet repose à plat.
//   - LUMIÈRES en fx : pistes lumineuses au tempo (124 bpm), projecteurs, lasers, néons de service, étoiles.
// Seules les choses proches de la caméra sont dessinées. Toutes les couleurs viennent de rampes déjà dans la palette.
import { makeStyle, Z, hexToLinear, makeRng } from '../../engine/pixelcore.js';
import { POLE, TIE, BOOZE, BOTTLE_G, BOTTLE_B, GLASS, PARTY, CP_RED, PANTS, SHIRT } from './art.js';

const G = 312;                                   // le haut du sol (multiple de 8 : la grille de collision)
const BPM = 124;
const OUT = 0x0a0810;
const PINK = 0xff40c8, CYAN = 0x40e0ff, GOLD = 0xffd040, LILAC = 0xc0a0ff, GREEN = 0x40ff80, TUBE = 0xe8f4fa, WARM = 0xffb060;

const S_WALL = makeStyle({ z: 0.416, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });      // au mur
const S_FACE = makeStyle({ z: 0.395, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });      // façades des dalles
const S_RAIL = makeStyle({ z: 0.411, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });      // rambardes, piliers
const S_ITEM = makeStyle({ z: 0.408, occ: 0, emis: 0, emisGI: null, outline: OUT, shade: 'round' });     // objets posés
const S_FLAT = makeStyle({ z: 0.408, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const S_FLOOR = makeStyle({ z: 0.394, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const S_NEON = makeStyle({ z: 0.414, occ: 0, emis: 125, emisGI: null, outline: null, shade: 'flat' });
const S_SIGN = makeStyle({ z: 0.409, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });      // lettres sur un panneau lumineux

// lettres des enseignes (3 de large, W et M en 5)
/** @type {Record<string, string[]>} */
const GLYPH = {
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'], I: ['###', '.#.', '.#.', '.#.', '###'], P: ['##.', '#.#', '##.', '#..', '#..'],
  B: ['##.', '#.#', '##.', '#.#', '##.'], A: ['.#.', '#.#', '###', '#.#', '#.#'], R: ['##.', '#.#', '##.', '#.#', '#.#'],
  C: ['.##', '#..', '#..', '#..', '.##'], S: ['.##', '#..', '.#.', '..#', '##.'], O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'], E: ['###', '#..', '##.', '#..', '###'], U: ['#.#', '#.#', '#.#', '#.#', '###'],
  N: ['#.#', '###', '###', '#.#', '#.#'], D: ['##.', '#.#', '#.#', '#.#', '##.'], K: ['#.#', '#.#', '##.', '#.#', '#.#'],
  W: ['#...#', '#...#', '#.#.#', '#.#.#', '.#.#.'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
};
/** largeur d'un texte d'enseigne, px @param {string} txt @param {number} s */
const textW = (txt, s) => [...txt].reduce((w, ch) => w + ((GLYPH[ch]?.[0].length ?? 3) + 1) * s, 0) - s;
/** @param {any} b @param {string} txt @param {number} x @param {number} y @param {number} s @param {number} c */
function signText(b, txt, x, y, s, c) {
  let cx = x;
  for (const ch of txt) {
    const g = GLYPH[ch];
    if (g) g.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') b.rect(cx + i * s, y + j * s, s, s, c); });
    cx += ((g?.[0].length ?? 3) + 1) * s;
  }
}

/** corde qui pend entre deux points (flèche `sag`), px par px @param {any} b @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 @param {number} sag @param {number} c @returns {(x: number) => number} */
function rope(b, x0, y0, x1, y1, sag, c) {
  const at = (/** @type {number} */ x) => { const u = (x - x0) / (x1 - x0); return Math.round(y0 + (y1 - y0) * u + sag * 4 * u * (1 - u)); };
  for (let x = x0; x <= x1; x++) b.rect(x, at(x), 1, 1, c);
  return at;
}

// ---------------------------------------------------------------- façades des dalles

/** le genre de façade d'une dalle, d'après son id dans le plan @param {string} id */
function kindOf(id) {
  if (/^crate/.test(id)) return 'crate';
  if (/^keg/.test(id)) return 'keg';
  if (/^(walk|mezz|landing)/.test(id)) return 'walk';
  if (/^shelf/.test(id)) return 'shelf';
  if (/^(st|up|dn|fe)\d/.test(id)) return 'stair';
  if (/^spk/.test(id)) return 'speaker';
  if (/^wcWall/.test(id)) return 'partition';
  return id;                                     // counter, table, stool, wcStage, prep, bench1, planter
}

/**
 * La géométrie du décor, sans rien dessiner : façades (depuis les dalles du plan) et accessoires posés au sol.
 * @param {(x: number, fromY?: number) => number} groundTop le haut du solide sous x, en partant de fromY
 * @param {{ id: string, x: number, y: number, w: number, h: number }[]} slabs les dalles solides du plan, px monde
 */
export function layoutDecor(groundTop, slabs) {
  const faces = slabs.filter((s) => s.id !== 'ground').map((s) => ({ ...s, kind: kindOf(s.id) }));
  // piliers sous les passerelles : du dessous de la dalle jusqu'au sol, tous les ~150 px, jamais au-dessus d'un trou
  /** @type {{ x: number, y0: number, y1: number }[]} */
  const posts = [];
  for (const f of faces) {
    if (f.kind !== 'walk') continue;
    const n = Math.max(2, Math.round(f.w / 150) + 1);
    for (let i = 0; i < n; i++) {
      const x = Math.round(f.x + 6 + (f.w - 16) * i / (n - 1));
      posts.push({ x, y0: f.y + f.h, y1: groundTop(x + 2, f.y + f.h + 1) });
    }
  }
  /** un objet posé : x gauche, largeur, y du dessus du support (calculé) ; `on` = chercher le support à partir de cette hauteur
   * @param {string} kind @param {number} x @param {number} w @param {number} [on] @param {any} [extra] */
  const put = (kind, x, w, on = 250, extra = {}) => ({ kind, x, w, y: groundTop(x + (w >> 1), on), on, ...extra });
  const items = [
    // VIP
    put('stanchion', 418, 7), put('stanchion', 478, 7), put('stanchion', 538, 7), put('plant', 586, 18),
    put('icebucket', 334, 10, 280),
    // bar : tireuses sur le comptoir, tabourets devant
    put('tap', 1468, 7, 200), put('tap', 1498, 7, 200), put('tap', 1528, 7, 200),
    put('glassRow', 1600, 30, 200), put('register', 1700, 18, 200),
    // couloir
    put('coatrack', 1980, 23), put('beercrates', 2016, 34), put('bin', 2198, 20), put('puddle', 2250, 16),
    // toilettes
    put('wetsign', 2680, 12), put('bucket', 3368, 22), put('paper', 3190, 10), put('paper', 3612, 8),
    put('plunger', 3780, 8), put('bin', 3858, 20),
    // loges : portant à costumes, coiffeuse sur l'estrade
    put('rack', 3940, 64, 280), put('vanity', 4090, 40, 280), put('trunk', 4160, 30, 280),
    // étage
    put('bottle', 4900, 5), put('cup', 5010, 8), put('cup', 5300, 8), put('bottle', 5520, 5), put('cup', 6160, 8, 150),
    put('bottle', 6610, 5), put('cup', 6780, 8),
    // cuisine
    put('pot', 7640, 18, 250), put('pot', 7700, 16, 250), put('pan', 7770, 20, 250), put('cutting', 7810, 20, 250),
    put('cans', 8020, 22, 200), put('boxes', 8150, 40, 200), put('sacks', 8520, 40), put('mop', 8470, 14), put('bin', 7290, 20),
    // terrasse
    put('ashtray', 9166, 10, 280), put('butts', 9240, 20), put('butts', 9520, 16), put('cup', 9470, 8),
  ];
  return { faces, posts, items };
}

/** @param {any} b @param {any} f @param {number} beat */
function drawFace(b, f, beat) {
  const { x, y, w, h } = f;
  switch (f.kind) {
    case 'crate': {
      // une ou deux caisses empilées (cases de ~24 px), planches et croisillon
      const n = Math.max(1, Math.round(h / 24)), ch = h / n;
      for (let k = 0; k < n; k++) {
        const cy = Math.round(y + k * ch), hh = Math.round(y + (k + 1) * ch) - cy;
        b.rect(x, cy, w, hh, BOTTLE_B[1]);
        for (let yy = cy + 5; yy < cy + hh - 2; yy += 6) b.rect(x + 2, yy, w - 4, 1, BOTTLE_B[0]);
        b.rect(x, cy, w, 2, BOTTLE_B[3]); b.rect(x, cy + hh - 2, w, 2, BOTTLE_B[0]);
        b.rect(x, cy, 2, hh, BOTTLE_B[2]); b.rect(x + w - 2, cy, 2, hh, BOTTLE_B[0]);
        b.line(x + 3, cy + hh - 3, x + w - 4, cy + 3, 1, BOTTLE_B[2]);
        if ((x >> 5) % 2 === k % 2) b.rect(x + (w >> 1) - 4, cy + (hh >> 1) - 1, 8, 3, BOTTLE_B[3]);   // l'étiquette au pochoir
      }
      break;
    }
    case 'keg': {
      b.rect(x + 1, y, w - 2, h, BOTTLE_B[1]); b.rect(x, y + 3, w, h - 6, BOTTLE_B[1]);
      b.rect(x + 3, y + 1, 3, h - 2, BOTTLE_B[2]); b.rect(x + w - 4, y + 2, 2, h - 4, BOTTLE_B[0]);
      for (const yy of [y + 3, y + (h >> 1), y + h - 5]) b.rect(x, yy, w, 2, POLE[3]);
      b.rect(x + (w >> 1) - 2, y - 3, 4, 3, POLE[2]);                  // la tête du fût
      break;
    }
    case 'walk': case 'shelf': {
      // caillebotis métallique : plaque claire dessus, trous, cornière dessous
      b.rect(x, y, w, h, POLE[0]);
      b.rect(x, y, w, 1, POLE[3]); b.rect(x, y + 1, w, 2, POLE[2]);
      for (let xx = x + 3; xx < x + w - 3; xx += 6) b.rect(xx, y + 4, 3, Math.max(1, h - 6), PANTS[0]);
      b.rect(x, y + h - 1, w, 1, POLE[1]);
      if (f.kind === 'shelf') {
        for (const xx of [x + 10, x + w - 14]) { b.rect(xx, y + h, 3, 14, POLE[1]); b.line(xx + 3, y + h + 1, xx + 3, y + h + 13, 1, POLE[0]); b.line(xx, y + h + 12, xx + (xx < x + w / 2 ? -8 : 8), y + h + 1, 1, POLE[1]); }
      }
      break;
    }
    case 'stair': {
      // marche métallique : nez de marche clair, contremarche sombre, montant de côté jusqu'au sol
      b.rect(x, y, w, h, POLE[0]);
      b.rect(x, y, w, 2, POLE[3]); b.rect(x, y + 2, w, 3, POLE[2]); b.rect(x, y + 5, w, 2, PANTS[0]);
      for (let yy = y + 11; yy < y + h; yy += 8) { b.rect(x + 2, yy, w - 4, 1, PANTS[0]); b.rect(x + 2, yy + 1, w - 4, 1, POLE[1]); }
      b.rect(x + w - 3, y + 5, 3, h - 5, POLE[1]); b.rect(x, y + 5, 2, h - 5, POLE[1]);
      break;
    }
    case 'speaker': {
      b.rect(x, y, w, h, PANTS[0]); b.rect(x, y, w, 1, PANTS[2]); b.rect(x, y, 1, h, PANTS[1]); b.rect(x + w - 1, y, 1, h, OUT);
      const cx = x + (w >> 1), big = Math.min(w, h) * 0.32 | 0, pump = beat % 2 === 0 ? 1 : 0;
      b.circle(cx, y + h - big - 4, big + pump, POLE[1]); b.circle(cx, y + h - big - 4, big - 3, POLE[0]); b.circle(cx, y + h - big - 4, 2, POLE[2]);
      if (h > 26) { b.circle(cx, y + 7, 3, POLE[1]); b.circle(cx, y + 7, 1, POLE[2]); }
      for (const [dx, dy] of [[2, 2], [w - 4, 2], [2, h - 4], [w - 4, h - 4]]) b.rect(x + dx, y + dy, 2, 2, POLE[2]);   // coins de flight-case
      break;
    }
    case 'counter': {
      b.rect(x, y, w, h, BOTTLE_B[1]);
      b.rect(x - 4, y, w + 8, 3, BOTTLE_B[3]); b.rect(x - 4, y + 3, w + 8, 1, BOTTLE_B[0]);   // le zinc qui dépasse
      for (let xx = x + 20; xx < x + w; xx += 40) { b.rect(xx, y + 7, 1, h - 12, BOTTLE_B[0]); b.rect(xx + 1, y + 7, 1, h - 12, BOTTLE_B[2]); }
      b.rect(x, y + h - 10, w, 2, BOOZE[2]); b.rect(x, y + h - 8, w, 1, BOOZE[0]);              // la barre repose-pieds en laiton
      b.rect(x, y + h - 3, w, 3, BOTTLE_B[0]);
      break;
    }
    case 'table': {
      b.rect(x, y, w, 3, BOTTLE_B[2]); b.rect(x, y, w, 1, BOTTLE_B[3]); b.rect(x + 2, y + 3, w - 4, 2, BOTTLE_B[0]);
      b.rect(x + 2, y + 5, w - 4, h - 5, PANTS[0]);                     // l'ombre sous la table
      for (const xx of [x + 3, x + w - 7]) { b.rect(xx, y + 3, 4, h - 3, BOTTLE_B[1]); b.rect(xx, y + 3, 1, h - 3, BOTTLE_B[2]); }
      break;
    }
    case 'stool': {
      // une caisse de transport de matériel (flight-case) posée près du bar
      b.rect(x, y, w, h, PANTS[1]); b.rect(x, y, w, 2, PANTS[2]); b.rect(x, y + (h >> 1), w, 1, POLE[1]);
      for (const [dx, dy] of [[0, 0], [w - 3, 0], [0, h - 3], [w - 3, h - 3]]) b.rect(x + dx, y + dy, 3, 3, POLE[2]);
      b.rect(x + (w >> 1) - 3, y + 4, 6, 2, POLE[2]);
      break;
    }
    case 'partition': {
      // cloison carrelée basse entre deux cabines
      b.rect(x, y, w, h, GLASS[1]); b.rect(x, y, w, 2, POLE[3]); b.rect(x + w - 2, y, 2, h, GLASS[0]);
      for (let yy = y + 7; yy < y + h; yy += 6) b.rect(x, yy, w, 1, GLASS[0]);
      b.rect(x + (w >> 1), y + 2, 1, h - 2, GLASS[0]);
      break;
    }
    case 'wcStage': {
      // l'estrade des loges : parquet clair, bordure noire, marche-pied
      b.rect(x, y, w, h, BOTTLE_B[1]); b.rect(x, y, w, 2, BOOZE[2]); b.rect(x, y + 2, w, 1, BOTTLE_B[0]);
      for (let xx = x + 16; xx < x + w; xx += 32) b.rect(xx, y + 3, 1, h - 3, BOTTLE_B[0]);
      b.rect(x, y + h - 3, w, 3, PANTS[0]);
      break;
    }
    case 'prep': {
      // plan de travail inox : dessus brillant, portes, plinthe
      b.rect(x, y, w, h, POLE[2]); b.rect(x - 3, y, w + 6, 3, POLE[3]); b.rect(x - 3, y + 3, w + 6, 1, POLE[0]);
      for (let xx = x; xx < x + w - 4; xx += 40) {
        b.rect(xx + 3, y + 7, 34, h - 13, POLE[1]); b.rect(xx + 4, y + 8, 32, h - 15, POLE[2]);
        b.rect(xx + 16, y + 10, 8, 2, POLE[3]);
      }
      b.rect(x, y + h - 4, w, 4, POLE[0]);
      break;
    }
    case 'bench1': {
      b.rect(x, y, w, 3, BOTTLE_B[2]); b.rect(x, y, w, 1, BOTTLE_B[3]); b.rect(x, y + 3, w, 1, BOTTLE_B[0]);
      b.rect(x + 2, y + 4, w - 4, h - 4, PANTS[0]);
      for (const xx of [x + 3, x + w - 6]) b.rect(xx, y + 4, 3, h - 4, POLE[1]);
      b.rect(x, y - 10, w, 2, BOTTLE_B[2]); b.rect(x + 3, y - 8, 2, 8, POLE[1]); b.rect(x + w - 5, y - 8, 2, 8, POLE[1]);   // le dossier
      break;
    }
    case 'planter': {
      b.rect(x, y, w, h, BOTTLE_B[1]); b.rect(x - 1, y, w + 2, 3, BOTTLE_B[2]); b.rect(x + w - 3, y + 3, 3, h - 3, BOTTLE_B[0]);
      for (const [dx, hh, s] of [[3, 18, -1], [8, 26, 0], [13, 22, 1], [18, 15, 1], [6, 12, -1]]) {
        b.tri(x + dx - 3, y, x + dx + 3, y, x + dx + s * 5, y - hh, BOTTLE_G[1 + (hh > 18 ? 1 : 0)]);
      }
      break;
    }
    default: break;
  }
}

/** rambarde au bord d'une passerelle : poteaux tous les 32 px, main courante, lisse @param {any} b @param {any} f */
function drawRail(b, f) {
  const top = f.y - 16;
  b.rect(f.x, top, f.w, 2, POLE[2]); b.rect(f.x, top, f.w, 1, POLE[3]);
  b.rect(f.x, f.y - 8, f.w, 1, POLE[1]);
  for (let xx = f.x + 2; xx < f.x + f.w; xx += 32) b.rect(xx, top, 2, 16, POLE[1]);
  b.rect(f.x + f.w - 2, top, 2, 16, POLE[1]);
}

/** @param {any} b @param {any} it @param {number} t */
function drawItem(b, it, t) {
  const { x, y, w } = it;
  switch (it.kind) {
    case 'stanchion': b.rect(x + 2, y - 22, 3, 22, POLE[2]); b.rect(x, y - 3, 7, 3, POLE[1]); b.rect(x + 1, y - 25, 5, 3, BOOZE[3]); break;
    case 'plant':
      b.rect(x + 2, y - 14, 14, 14, BOTTLE_B[1]); b.rect(x, y - 16, 18, 3, BOTTLE_B[2]);
      for (const [dx, h, s] of [[-8, 22, -1], [-2, 30, 0], [4, 26, 1], [9, 18, 1], [-5, 16, -1]]) {
        b.tri(x + 9 + dx - 3, y - 15, x + 9 + dx + 3, y - 15, x + 9 + dx + s * 5, y - 15 - h, BOTTLE_G[2 + (h > 20 ? 1 : 0)]);
      }
      break;
    case 'icebucket': b.rect(x, y - 8, 10, 8, POLE[2]); b.rect(x - 1, y - 9, 12, 2, POLE[3]); b.rect(x + 5, y - 16, 3, 8, BOTTLE_G[2]); b.rect(x + 6, y - 19, 1, 3, BOOZE[3]); break;
    case 'tap': b.rect(x + 2, y - 12, 3, 12, POLE[2]); b.rect(x, y - 14, 7, 2, POLE[3]); b.rect(x + 5, y - 8, 3, 2, POLE[2]); b.rect(x + 2, y - 20, 3, 6, BOOZE[2]); break;
    case 'glassRow': for (let i = 0; i < w; i += 6) { b.rect(x + i, y - 6, 4, 6, GLASS[2]); b.rect(x + i, y - 6, 1, 6, GLASS[3]); } break;
    case 'register': b.rect(x, y - 10, w, 10, POLE[1]); b.rect(x + 2, y - 14, w - 4, 4, POLE[0]); b.rect(x + 3, y - 13, w - 6, 2, GREEN); break;
    case 'coatrack':
      b.rect(x + 10, y - 74, 3, 74, POLE[1]); b.rect(x + 4, y - 3, 15, 3, POLE[1]); b.rect(x + 2, y - 72, 19, 2, POLE[2]);
      b.rect(x, y - 70, 8, 22, PARTY[2][1]); b.rect(x + 14, y - 70, 9, 26, PARTY[1][1]); b.rect(x + 1, y - 70, 6, 3, PARTY[2][2]);
      break;
    case 'beercrates':
      for (const [dx, dy] of [[0, 0], [18, 0], [9, 14]]) {
        const cx = x + dx, cy = y - 14 - dy;
        b.rect(cx, cy, 16, 14, BOTTLE_B[1]); b.rect(cx, cy, 16, 2, BOTTLE_B[3]); b.rect(cx + 7, cy + 4, 2, 10, BOTTLE_B[0]);
        for (let i = 0; i < 4; i++) b.rect(cx + 1 + i * 4, cy - 4, 2, 4, (i & 1) ? BOTTLE_G[2] : BOTTLE_B[3]);
      }
      break;
    case 'bin':
      b.rect(x + 2, y - 20, 16, 20, POLE[1]); b.rect(x, y - 22, 20, 3, POLE[2]);
      for (let i = 0; i < 5; i++) b.rect(x + 2 + i * 3, y - 27 + (i % 2) * 2, 2, 5, i % 2 ? GLASS[2] : BOTTLE_G[2]);
      break;
    case 'puddle': b.rect(x, y - 1, w, 1, BOOZE[1]); b.rect(x + 4, y - 4, 10, 3, BOTTLE_B[2]); b.rect(x + 14, y - 3, 4, 2, BOTTLE_B[1]); break;
    case 'wetsign':
      // panneau jaune « sol glissant » en A
      b.tri(x, y, x + 6, y - 18, x + 12, y, BOOZE[2]); b.tri(x + 3, y - 2, x + 6, y - 12, x + 9, y - 2, BOOZE[3]);
      b.rect(x + 5, y - 10, 2, 5, OUT); b.rect(x + 5, y - 4, 2, 1, OUT);
      break;
    case 'bucket':
      b.rect(x, y - 11, 13, 11, BOOZE[2]); b.rect(x - 1, y - 12, 15, 2, BOOZE[3]); b.rect(x + 11, y - 11, 2, 11, BOOZE[1]);
      b.line(x + 6, y - 11, x + 18, y - 42, 2, BOTTLE_B[2]);              // le manche de la serpillière
      b.rect(x + 2, y - 14, 9, 3, SHIRT[1]);
      break;
    case 'paper': b.rect(x, y - 2, w, 2, SHIRT[2]); b.rect(x + 2, y - 3, 3, 1, SHIRT[3]); break;
    case 'plunger': b.rect(x + 3, y - 18, 2, 14, BOTTLE_B[2]); b.rect(x, y - 5, 8, 5, CP_RED[1]); b.rect(x + 1, y - 5, 6, 1, CP_RED[2]); break;
    case 'rack': {
      // portant à costumes : tube, robes à paillettes
      b.rect(x, y - 52, 2, 52, POLE[2]); b.rect(x + w - 2, y - 52, 2, 52, POLE[2]); b.rect(x, y - 52, w, 2, POLE[3]);
      const cs = [TIE[2], PARTY[2][2], BOOZE[2], PARTY[1][2], TIE[1]];
      for (let i = 0; i < 5; i++) { const cx = x + 6 + i * 11; b.rect(cx + 3, y - 50, 1, 3, POLE[2]); b.tri(cx, y - 47, cx + 8, y - 47, cx + 4 + (i % 2 ? 2 : -2), y - 20, cs[i]); b.rect(cx + 1, y - 47, 6, 4, cs[i]); }
      b.rect(x - 2, y - 2, w + 4, 2, POLE[1]);
      break;
    }
    case 'vanity':
      // coiffeuse : miroir à ampoules (les ampoules sont des néons), tablette, pots
      b.rect(x, y - 16, w, 16, BOTTLE_B[1]); b.rect(x - 2, y - 18, w + 4, 3, BOTTLE_B[3]);
      b.rect(x + 6, y - 46, w - 12, 26, POLE[1]); b.rect(x + 8, y - 44, w - 16, 22, GLASS[1]); b.line(x + 10, y - 26, x + 20, y - 42, 1, GLASS[3]);
      b.rect(x + 8, y - 22, 4, 4, CP_RED[1]); b.rect(x + w - 14, y - 23, 3, 5, PARTY[2][2]);
      break;
    case 'trunk': b.rect(x, y - 16, w, 16, TIE[0]); b.rect(x, y - 16, w, 3, TIE[1]); b.rect(x + (w >> 1) - 2, y - 13, 4, 4, BOOZE[3]); b.rect(x, y - 8, w, 1, BOOZE[1]); break;
    case 'bottle': b.rect(x, y - 11, 5, 11, BOTTLE_G[2]); b.rect(x + 1, y - 15, 3, 4, BOTTLE_G[1]); b.rect(x + 1, y - 9, 1, 6, BOTTLE_G[3]); break;
    case 'cup': b.rect(x, y - 3, 6, 3, GLASS[2]); b.rect(x + 6, y - 1, 5, 1, BOOZE[2]); break;
    case 'pot':
      b.rect(x, y - 12, w, 12, POLE[1]); b.rect(x - 2, y - 13, w + 4, 2, POLE[2]); b.rect(x - 4, y - 9, 3, 2, POLE[0]); b.rect(x + w + 1, y - 9, 3, 2, POLE[0]);
      b.rect(x + 2, y - 10, 2, 8, POLE[2]);
      break;
    case 'pan': b.rect(x, y - 4, 14, 4, POLE[0]); b.rect(x + 14, y - 4, 7, 2, BOTTLE_B[1]); b.rect(x + 3, y - 6, 8, 2, BOOZE[2]); break;
    case 'cutting': b.rect(x, y - 3, w, 3, BOTTLE_B[2]); b.rect(x + 4, y - 5, 6, 2, PARTY[0][2]); b.rect(x + 12, y - 4, 7, 1, POLE[3]); break;
    case 'cans': for (let i = 0; i < 3; i++) { b.rect(x + i * 8, y - 10, 6, 10, i === 1 ? CP_RED[1] : POLE[2]); b.rect(x + i * 8, y - 7, 6, 3, i === 1 ? SHIRT[2] : TIE[1]); } break;
    case 'boxes': b.rect(x, y - 14, 22, 14, BOTTLE_B[2]); b.rect(x + 22, y - 10, 18, 10, BOTTLE_B[1]); b.rect(x + 4, y - 18, 14, 4, BOTTLE_B[3]); b.rect(x + 9, y - 14, 4, 14, BOTTLE_B[1]); break;
    case 'sacks':
      for (const [dx, dy] of [[0, 0], [20, 0], [10, 12]]) { const sx = x + dx, sy = y - 12 - dy; b.rect(sx, sy, 20, 12, SHIRT[1]); b.rect(sx + 2, sy - 2, 16, 3, SHIRT[2]); b.rect(sx + 6, sy + 4, 8, 3, SHIRT[0]); }
      break;
    case 'mop': b.line(x + 6, y - 2, x + 10, y - 50, 2, BOTTLE_B[2]); b.rect(x, y - 6, 12, 6, SHIRT[1]); break;
    case 'ashtray': b.rect(x, y - 3, 10, 3, POLE[2]); b.rect(x + 3, y - 4, 5, 1, SHIRT[2]); break;
    case 'butts': for (let i = 0; i < w; i += 5) b.rect(x + i, y - 1, 3, 1, i % 2 ? SHIRT[2] : BOOZE[2]); break;
    default: break;
  }
}

/**
 * @param {(x: number, fromY?: number) => number} groundTop
 * @param {{ id: string, x: number, y: number, w: number, h: number }[]} slabs
 */
export function createDecor(groundTop, slabs) {
  const L = layoutDecor(groundTop, slabs);
  const rng = makeRng(707);
  // confettis au sol : les deux pistes et le bar
  const confetti = Array.from({ length: 220 }, () => {
    const x = Math.round(rng() < 0.5 ? 640 + rng() * 1300 : 4700 + rng() * 2000);
    return { x, y: groundTop(x, rng() < 0.3 ? 150 : 250) + (rng() < 0.7 ? 0 : 1), c: PARTY[(rng() * 3) | 0][2 + ((rng() * 2) | 0)] };
  });
  // étoiles au-dessus de la terrasse
  const stars = Array.from({ length: 70 }, () => ({ x: Math.round(8970 + rng() * 1270), y: Math.round(16 + rng() * 150), p: rng() * 6, big: rng() < 0.15 }));
  // fanions : deux guirlandes (piste, bar) + une à l'étage
  const BUNTING = [[660, 34, 1290, 34, 14], [1310, 30, 1930, 30, 12], [4700, 70, 5150, 70, 16], [5780, 70, 6290, 70, 16]];
  // projecteurs (piste du bas) et lasers (étage)
  const SPOTS = [[720, 0.0], [880, 1.7], [1060, 3.1], [1220, 4.4], [4920, 0.8], [5280, 2.6]];
  const LASERS = [[4760, 0], [5000, 1.3], [5420, 2.1], [5900, 0.4], [6150, 3.3], [6380, 1.9]];
  const SPOT_C = [PINK, CYAN, GOLD, LILAC];
  const L_VIP = { name: 'decoVip', x: 448, y: 98, color: hexToLinear(PINK), intensity: 0.8, radius: 90, kind: 'point' };
  const L_BAR = { name: 'decoBar', x: 1580, y: 112, color: hexToLinear(CYAN), intensity: 0.7, radius: 90, kind: 'point' };
  const L_STRING = { name: 'decoString', x: 9130, y: 90, color: hexToLinear(GOLD), intensity: 0.6, radius: 120, kind: 'point' };
  const L_MOON = { name: 'decoMoon', x: 9700, y: 60, color: hexToLinear(0x8ab0e0), intensity: 0.5, radius: 260, kind: 'point' };
  // ampoules de la guirlande de la terrasse : du mur à la lampe sur poteau, puis jusqu'à l'escalier de secours
  const STRINGS = [[8962, 70, 9300, 128, 18], [9304, 128, 9700, 150, 22], [9704, 150, 9860, 120, 8]];

  /** dans la vue (avec une marge) ? @param {number} x0 @param {number} x1 @param {number} cx */
  const near = (x0, x1, cx) => x1 > cx - 60 && x0 < cx + 700;

  return {
    layout: L,
    /** @param {any} r @param {number} t secondes @param {number} camX bord gauche de la vue, px monde */
    draw(r, t, camX) {
      const b = r.batch, beat = Math.floor(t * BPM / 60);
      const N = (/** @type {number} */ x0, /** @type {number} */ x1) => near(x0, x1, camX);

      // ======== au mur ========
      b.style(S_WALL);
      // tuyaux du couloir et des toilettes
      if (N(1940, 4480)) {
        b.rect(1940, 66, 2540, 3, POLE[1]); b.rect(1940, 66, 2540, 1, POLE[2]); b.rect(1940, 76, 2540, 2, POLE[0]);
        for (let x = 1980; x < 4480; x += 96) if (N(x, x + 4)) { b.rect(x, 64, 4, 7, POLE[2]); b.rect(x + 1, 74, 2, 6, POLE[1]); }
      }
      BUNTING.forEach(([x0, y0, x1, y1, sag], k) => {
        if (!N(x0, x1)) return;
        const at = rope(b, x0, y0, x1, y1, sag, POLE[0]);
        let n = 0;
        for (let x = x0 + 8; x < x1 - 8; x += 14, n++) { const yy = at(x) + 1; b.tri(x - 4, yy, x + 4, yy, x, yy + 7, PARTY[(n + k) % 3][3]); }
      });
      // extincteurs (couloir, cuisine)
      for (const ex of [2340, 7520]) if (N(ex, ex + 10)) {
        b.rect(ex, 262, 7, 16, CP_RED[1]); b.rect(ex, 262, 7, 2, CP_RED[2]); b.rect(ex + 1, 258, 4, 4, POLE[2]);
        b.rect(ex + 6, 259, 4, 2, POLE[1]); b.rect(ex + 8, 260, 2, 10, POLE[0]);
      }
      // portes : passage vers les toilettes, porte de la terrasse, porte de secours SORTIE (entrouvertes)
      for (const [dx, dy, dw, dh] of [[2500, 222, 52, G - 222], [8900, 222, 40, G - 222], [10150, 144, 48, 72]]) if (N(dx - 6, dx + dw + 6)) {
        b.rect(dx - 4, dy - 4, dw + 8, 4, POLE[1]); b.rect(dx - 4, dy, 4, dh, POLE[1]); b.rect(dx + dw, dy, 4, dh, POLE[1]);
        b.rect(dx - 4, dy - 4, dw + 8, 1, POLE[2]);
        b.tri(dx + dw, dy, dx + dw - 12, dy + 6, dx + dw - 12, dy + dh - 4, POLE[0]);       // le battant ouvert, vu de biais
        b.tri(dx + dw, dy, dx + dw, dy + dh, dx + dw - 12, dy + dh - 4, POLE[0]);
        b.rect(dx + dw - 9, dy + (dh >> 1), 6, 2, POLE[2]);                                 // la barre anti-panique
      }
      // toilettes : cadres des miroirs, reflets, lavabos sur une tablette, sèche-mains, portes des cabines
      if (N(2960, 3340)) {
        b.rect(2960, 250, 380, 5, POLE[2]); b.rect(2960, 250, 380, 1, POLE[3]); b.rect(2960, 255, 380, 2, POLE[0]);
        for (let k = 0; k < 4; k++) {
          const mx = 2980 + k * 90;
          b.rect(mx - 2, 194, 64, 2, POLE[2]); b.rect(mx - 2, 240, 64, 2, POLE[2]); b.rect(mx - 2, 196, 2, 44, POLE[2]); b.rect(mx + 60, 196, 2, 44, POLE[2]);
          b.line(mx + 8, 236, mx + 24, 200, 2, GLASS[3]); b.line(mx + 30, 236, mx + 38, 220, 1, GLASS[2]);
          b.rect(mx + 18, 247, 24, 3, GLASS[2]); b.rect(mx + 20, 248, 20, 2, GLASS[1]);        // la vasque
          b.rect(mx + 29, 242, 2, 5, POLE[3]); b.rect(mx + 29, 242, 5, 2, POLE[3]);            // le robinet
          b.rect(mx + 28, 257, 4, G - 257, POLE[1]);                                                // le siphon
        }
        { b.rect(3360, 222, 16, 20, SHIRT[2]);   // le sèche-mains
          b.rect(3362, 240, 12, 3, POLE[1]); b.rect(3360, 222, 16, 2, SHIRT[3]); }
      }
      if (N(3440, 3760)) for (let k = 0; k < 5; k++) {
        const cx = 3440 + k * 64;
        b.rect(cx - 2, 218, 48, 4, BOTTLE_B[0]); b.rect(cx - 2, 222, 2, G - 228, BOTTLE_B[0]); b.rect(cx + 44, 222, 2, G - 228, BOTTLE_B[0]);
        b.rect(cx + 36, 262, 3, 6, POLE[2]);                                                   // la poignée
        b.rect(cx + 34, 252, 6, 4, k === 1 ? CP_RED[1] : BOTTLE_G[2]);                         // le voyant libre / occupé
        b.rect(cx, G - 6, 44, 6, PANTS[0]);                                                      // le jour sous la porte
        if (k === 1) { b.rect(cx + 12, G - 4, 7, 4, PANTS[1]); b.rect(cx + 24, G - 4, 7, 4, PANTS[1]); }   // des pieds : occupé
      }
      // loges : rangée d'ampoules au-dessus de l'estrade
      if (N(3896, 4200)) { b.rect(3896, 150, 304, 2, POLE[1]); }
      // étage : cabine du DJ (platines), rampe d'escalier
      if (N(5350, 5470)) {
        b.rect(5372, 228, 30, 8, PANTS[1]); b.circle(5380, 231, 3, POLE[0]); b.circle(5394, 231, 3, POLE[0]);
        b.rect(5380 + Math.round(Math.cos(t * 6) * 2), 231 + Math.round(Math.sin(t * 6) * 2), 1, 1, POLE[3]);
        b.rect(5420, 226, 18, 10, POLE[0]); b.rect(5421, 227, 16, 7, CYAN);                  // l'ordinateur
      }
      // cuisine : hotte (lamelles, conduit), barre à casseroles, barre aimantée à couteaux, chambre froide
      if (N(7600, 8460)) {
        for (let x = 7606; x < 7836; x += 8) b.rect(x, 140, 4, 16, POLE[0]);
        b.rect(7700, 14, 20, 106, POLE[1]); b.rect(7702, 14, 3, 106, POLE[2]);
        b.rect(7870, 176, 110, 2, POLE[2]);
        for (let i = 0; i < 6; i++) { const px = 7878 + i * 18; b.rect(px + 4, 178, 1, 6, POLE[1]); b.circle(px + 4, 190 + (i % 2) * 3, 5 + (i % 3), POLE[0]); b.circle(px + 4, 190 + (i % 2) * 3, 3, POLE[1]); }
        b.rect(7880, 214, 60, 3, PANTS[1]);
        for (let i = 0; i < 5; i++) { b.rect(7884 + i * 11, 210, 2, 4, BOTTLE_B[2]); b.rect(7884 + i * 11, 217, 2, 12 - (i % 2) * 3, POLE[3]); }
        // la porte de la chambre froide : battant inox, hublot givré, grosse poignée
        b.rect(8380, 200, 70, G - 200, POLE[1]); b.rect(8384, 204, 62, G - 206, POLE[2]); b.rect(8384, 204, 62, 1, POLE[3]);
        for (let yy = 214; yy < G - 8; yy += 14) b.rect(8386, yy, 58, 1, POLE[1]);
        b.rect(8400, 220, 22, 16, POLE[0]); b.rect(8402, 222, 18, 12, GLASS[1]); b.rect(8404, 223, 6, 2, GLASS[3]);
        b.rect(8432, 250, 8, 26, POLE[3]); b.rect(8432, 250, 2, 26, POLE[0]);
      }
      // terrasse : rambarde sur le muret, escalier de secours (montants, main courante)
      if (N(8960, 9700)) {
        b.rect(8960, 246, 736, 2, POLE[2]); for (let x = 8964; x < 9696; x += 24) b.rect(x, 246, 2, 16, POLE[1]);
      }
      if (N(9696, 10240)) {
        b.line(9696, 270, 9856, 190, 2, POLE[2]); for (const x of [9700, 9740, 9780, 9820]) b.rect(x, 190 + (9860 - x) / 2 - 20, 2, 300, POLE[0]);
      }

      // ======== enseignes ========
      b.style(S_NEON);
      if (N(430, 470)) signText(b, 'VIP', 430, 88, 3, beat % 8 === 7 ? LILAC : PINK);   // un petit raté de néon toutes les 8 mesures
      if (N(1562, 1600)) signText(b, 'BAR', 1562, 102, 3, CYAN);
      if (N(3000, 3100)) signText(b, 'WC', 3010, 150, 4, (Math.floor(t * 9) % 11) > 1 ? GREEN : POLE[1]);   // néon qui grésille
      if (N(4740, 4820)) signText(b, 'DANCE', 4760, 104, 3, beat % 2 ? PINK : CYAN);
      if (N(7900, 8040)) signText(b, 'CUISINE', 7900, 92, 2, WARM);
      // ampoules de la coiffeuse des loges et de la guirlande de la terrasse
      if (N(3896, 4200)) for (let x = 3904; x < 4200; x += 16) b.rect(x, 152, 3, 3, (x >> 4) % 2 ? GOLD : WARM);
      const bulbs = /** @type {number[][]} */ ([]);
      if (N(8960, 9860)) for (const [x0, y0, x1, y1, sag] of STRINGS) {
        b.style(S_WALL);
        const at = rope(b, x0, y0, x1, y1, sag, POLE[0]);
        b.style(S_NEON);
        let n = 0;
        for (let x = x0 + 10; x < x1 - 4; x += 20, n++) { const c = [GOLD, PINK, CYAN, WARM][n % 4]; b.rect(x, at(x) + 1, 2, 3, c); bulbs.push([x + 1, at(x) + 3, c]); }
      }
      // lettres sombres sur les panneaux lumineux du plan
      b.style(S_SIGN);
      if (N(2506, 2546)) signText(b, 'WC', 2516, 208, 1, OUT);
      if (N(10154, 10194)) signText(b, 'SORTIE', 10162, 128, 1, OUT);

      // ======== façades des dalles, rambardes, piliers ========
      b.style(S_FACE);
      for (const f of L.faces) if (N(f.x - 6, f.x + f.w + 6)) drawFace(b, f, beat);
      b.style(S_RAIL);
      for (const p of L.posts) if (N(p.x, p.x + 4)) { b.rect(p.x, p.y0, 4, p.y1 - p.y0, POLE[1]); b.rect(p.x, p.y0, 1, p.y1 - p.y0, POLE[2]); b.rect(p.x - 2, p.y1 - 2, 8, 2, POLE[0]); }
      for (const f of L.faces) if ((f.kind === 'walk') && N(f.x, f.x + f.w)) drawRail(b, f);

      // ======== objets posés ========
      b.style(S_ITEM);
      for (const it of L.items) if (N(it.x - 20, it.x + it.w + 20)) drawItem(b, it, t);
      // cordon de velours entre les poteaux du VIP
      if (N(418, 546)) { b.style(S_FLAT); rope(b, 422, 287, 481, 287, 7, TIE[2]); rope(b, 482, 287, 541, 287, 7, TIE[2]); }

      // ======== confettis ========
      b.style(S_FLOOR);
      for (const c of confetti) if (c.x > camX - 4 && c.x < camX + 644) b.rect(c.x, c.y, 1, 1, c.c);

      // ======== lumière en fx ========
      const fx = r.fx;
      // pistes de danse lumineuses (bas et étage)
      fx.style({ blend: 'add', lit: false, z: 0.405 });
      for (const [x0, x1] of [[660, 1280], [4880, 5340]]) {
        if (!N(x0, x1)) continue;
        for (let x = x0, k = 0; x < x1; x += 20, k++) {
          const c = SPOT_C[(k + beat) % 4], on = ((k + beat) % 3) !== 0;
          fx.rect(x + 1, G, 18, 3, c, on ? 0.45 : 0.12);
        }
      }
      SPOTS.forEach(([ox, ph], i) => {
        if (!N(ox - 200, ox + 200)) return;
        const a = Math.sin(t * 0.7 + ph) * 0.55, fxp = ox + Math.tan(a) * (G - 18), c = SPOT_C[(i + (beat >> 2)) % 4];
        fx.style({ blend: 'add', lit: false, z: 0.417 });
        fx.band(ox, 18, fxp, G, 2, 26, c, 0.1);
        fx.style({ blend: 'add', lit: false, z: 0.405 });
        fx.ellipse(Math.round(fxp), G + 1, 16, 2, c, 0.35);
        fx.rect(ox - 3, 16, 7, 4, c, 0.9);                       // le projecteur lui-même
      });
      // lasers de l'étage : fins rayons qui balaient depuis le plafond, couleur au tempo
      LASERS.forEach(([ox, ph], i) => {
        if (!N(ox - 250, ox + 250)) return;
        fx.style({ blend: 'add', lit: false, z: 0.417 });
        const c = [PINK, CYAN, GREEN][(i + (beat >> 1)) % 3];
        for (let k = -1; k <= 1; k++) {
          const a = Math.sin(t * 1.1 + ph) * 0.7 + k * 0.18, ex = ox + Math.tan(a) * 180;
          fx.band(ox, 16, ex, 196, 1, 1, c, 0.35);
        }
        fx.rect(ox - 2, 14, 5, 3, c, 0.9);
      });
      fx.style({ blend: 'add', lit: false, z: 0.405 });
      // flaques de lumière sous les portes vertes, flaques d'alcool qui brillent
      if (N(2470, 2540)) fx.ellipse(2526, G + 1, 34, 3, GREEN, 0.25);
      if (N(10140, 10200)) fx.ellipse(10174, 216, 30, 2, GREEN, 0.25);
      if (N(1600, 2300)) { fx.ellipse(1640, G + 1, 12, 1, GLASS[2], 0.2); fx.ellipse(2260, G + 1, 10, 1, BOOZE[2], 0.25); }
      // brume douce au plafond de la piste du bas seulement
      if (N(660, 1300)) {
        fx.style({ blend: 'alpha', lit: true, z: 0.417, absorb: 0.15 });
        fx.veilStyle({ edge: 1 });
        fx.veilRect(680, 22, 600, 80, LILAC, 0.05, t * 6, 0);
      }
      // néons de service (couloir, toilettes, cuisine), dont certains qui grésillent
      fx.style({ blend: 'add', lit: false, z: 0.417 });
      for (const [x, buzz] of [[2010, 0], [2140, 1], [2390, 0], [3200, 1], [3900, 0], [7300, 0], [8600, 1]]) {
        if (!N(x, x + 26)) continue;
        const on = !buzz || (Math.floor(t * 9 + x) % 7) > 1;
        fx.rect(x, 24, 26, 2, TUBE, on ? 0.8 : 0.15);
        if (on) fx.glow(x + 13, 30, 22, TUBE, 0.12);
      }
      // cuisine : flammes bleues sous les marmites, vapeur
      if (N(7600, 7840)) {
        for (const it of L.items) if (it.kind === 'pot') {
          for (let i = 0; i < 3; i++) fx.rect(it.x + 2 + i * 5, it.y - 1 - (Math.floor(t * 12 + i) % 2), 3, 2, CYAN, 0.6);
          fx.style({ blend: 'alpha', lit: true, z: 0.406, absorb: 0.1 });
          for (let i = 0; i < 3; i++) { const ph = (t * 0.6 + i / 3) % 1; fx.ellipse(it.x + (it.w >> 1) + Math.round(Math.sin(ph * 6 + i) * 3), it.y - 16 - ph * 30, 4 + ph * 4, 3 + ph * 2, SHIRT[3], 0.25 * (1 - ph)); }
          fx.style({ blend: 'add', lit: false, z: 0.405 });
        }
      }
      // terrasse : étoiles, lune, halo des ampoules, fumée de cigarette
      if (N(8960, 10240)) {
        fx.style({ blend: 'add', lit: false, z: 0.99 });
        for (const s of stars) if (N(s.x, s.x + 1)) fx.rect(s.x, s.y, s.big ? 2 : 1, 1, TUBE, (Math.sin(t * 2 + s.p) > 0.6 ? 0.35 : 0.85));
        fx.ellipse(9700, 60, 11, 11, 0xd8e8f8, 0.85);                                              // la pleine lune
        fx.glow(9700, 60, 40, 0x8ab0e0, 0.15);
        fx.style({ blend: 'add', lit: false, z: 0.405 });
        for (const [x, y, c] of bulbs) fx.glow(x, y, 7, c, 0.35);
        fx.style({ blend: 'alpha', lit: true, z: 0.406, absorb: 0.1 });
        for (let i = 0; i < 4; i++) { const ph = (t * 0.35 + i / 4) % 1; fx.ellipse(9170 + Math.round(Math.sin(ph * 5 + i) * 4), 286 - ph * 50, 3 + ph * 5, 2 + ph * 3, SHIRT[2], 0.22 * (1 - ph)); }
      }
    },
    /** @param {any} r @param {number} t @param {number} camX */
    lights(r, t, camX) {
      const beat = Math.floor(t * BPM / 60);
      L_VIP.intensity = beat % 8 === 7 ? 0.4 : 0.8;
      for (const l of [L_VIP, L_BAR, L_STRING, L_MOON]) if (near(l.x - l.radius, l.x + l.radius, camX)) r.addLight(l);
    },
  };
}
