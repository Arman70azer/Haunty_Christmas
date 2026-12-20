// @ts-check
// Décor vivant du niveau 2 (le château normand), dessiné à chaque image par-dessus le décor cuit (plan level2).
// Même méthode que le niveau 1 (src/level1/decor.js) :
//   - profondeur : couche cuite à z 0,42, acteurs à 0,36–0,38 ; le décor entre les deux (0,405–0,416) ; les façades
//     des dalles plus près (0,395) : le relief cuit des dalles bombe vers la caméra et cacherait leur milieu
//   - FAÇADES : chaque dalle solide du plan est redessinée avec sa vraie matière, exactement sur sa boîte de collision
//   - ACCESSOIRES : posés par x seul, leur y vient de la grille (groundTop) ; layoutDecor() est pure (sans rendu) :
//     le script de contrôle vérifie que chaque objet repose à plat
//   - en fx : flammes, lumière des vitraux, braises, livres hantés, lune et étoiles dehors
// Seules les choses proches de la caméra sont dessinées. Toutes les couleurs viennent de rampes déjà dans la palette.
import { makeStyle, hexToLinear, makeRng } from '../../engine/pixelcore.js';
import { STONE, IRON, RED, IVY, FLAME, RAGS, GOLDR, SHEET, ZPANTS, DCLOTH, JEANS, ZSKIN, SKIN, SHADOW } from './art.js';

const G = 312;
const OUT = 0x0a0810;
const FIRE = [0xff5010, 0xff9020, 0xffd050, 0xfff0b0];
const MOON = 0xd8e8f8, COLD = 0x8ab0e0;

const S_WALL = makeStyle({ z: 0.416, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const S_FACE = makeStyle({ z: 0.395, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const S_RAIL = makeStyle({ z: 0.411, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const S_ITEM = makeStyle({ z: 0.408, occ: 0, emis: 0, emisGI: null, outline: OUT, shade: 'round' });
const S_FLAT = makeStyle({ z: 0.408, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const S_FLOOR = makeStyle({ z: 0.394, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const S_GATE = makeStyle({ z: 0.39, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });

// ---------------------------------------------------------------- façades des dalles

/** le genre de façade d'une dalle, d'après son id dans le plan @param {string} id */
function kindOf(id) {
  if (/^crate/.test(id)) return 'crate';
  if (/^barrel/.test(id)) return 'barrel';
  if (/^hay/.test(id)) return 'hay';
  if (/^table/.test(id)) return 'table';
  if (/^(st|ru|kd)\d/.test(id)) return 'stoneStair';
  if (/^(up|dn)\d/.test(id)) return 'woodStair';
  if (/^(tribune|mezz)/.test(id)) return 'walk';
  if (/^pew/.test(id)) return 'pew';
  if (/^rubble/.test(id)) return 'rubble';
  return id;                                     // portcullis, well, cart, worktable, shelfK, dais, altar, plinth, bench, chest, rampart, cannon
}

/**
 * La géométrie du décor, sans rien dessiner : façades (depuis les dalles du plan) et accessoires posés au sol.
 * @param {(x: number, fromY?: number) => number} groundTop
 * @param {{ id: string, x: number, y: number, w: number, h: number }[]} slabs
 */
export function layoutDecor(groundTop, slabs) {
  const faces = slabs.filter((s) => s.id !== 'ground').map((s) => ({ ...s, kind: kindOf(s.id) }));
  /** @type {{ x: number, y0: number, y1: number }[]} */
  const posts = [];
  for (const f of faces) {
    if (f.kind !== 'walk') continue;
    const n = Math.max(2, Math.round(f.w / 130) + 1);
    for (let i = 0; i < n; i++) {
      const x = Math.round(f.x + 6 + (f.w - 16) * i / (n - 1));
      posts.push({ x, y0: f.y + f.h, y1: groundTop(x + 2, f.y + f.h + 1) });
    }
  }
  /** @param {string} kind @param {number} x @param {number} w @param {number} [on] @param {any} [extra] */
  const put = (kind, x, w, on = 250, extra = {}) => ({ kind, x, w, y: groundTop(x + (w >> 1), on), on, ...extra });
  const items = [
    // forêt
    put('stump', 120, 18), put('rock', 300, 22), put('signpost', 440, 14), put('rock', 210, 12),
    // cour : tombes, lanternes sur poteau, seau près du puits, charrette à bras
    put('tomb', 760, 14), put('cross', 812, 12), put('tomb', 1072, 14), put('tomb', 1296, 16), put('cross', 1344, 12), put('tomb', 1600, 14), put('cross', 1800, 12),
    put('lamppost', 1034, 6), put('lamppost', 1594, 6), put('bucket', 960, 10),
    // grande salle : armures, vaisselle sur les tables
    put('armor', 1976, 16), put('armor', 2496, 16),
    put('plate', 2072, 10, 270), put('goblet', 2104, 5, 270), put('candle', 2128, 4, 270), put('roast', 2160, 18, 270),
    put('plate', 2328, 10, 270), put('candle', 2360, 4, 270), put('goblet', 2392, 5, 270), put('plate', 2424, 10, 270),
    // cuisines : chaudron dans l'âtre, sacs, jarres sur l'étagère, de quoi cuisiner sur la table
    put('cauldron', 3424, 32), put('sacks', 3224, 40), put('jar', 4008, 8, 220), put('jar', 4040, 10, 220), put('jar', 4120, 8, 220),
    put('bread', 3816, 16, 250), put('knife', 3864, 14, 250), put('pot', 3920, 16, 250), put('broom', 4400, 12),
    // chapelle : candélabres, croix sur l'autel, cierges sur l'estrade
    put('candelabra', 4528, 12), put('candelabra', 5456, 12), put('altarCross', 5314, 12, 250), put('candle', 5192, 4, 280), put('candle', 5416, 4, 280),
    // bibliothèque : globe, piles de livres, pupitre
    put('globe', 5784, 16), put('books', 6096, 16, 150), put('books', 6600, 14, 150), put('desk', 6420, 36), put('books', 6300, 14),
    // galerie : armures, buste sur son socle, vase
    put('armor', 7136, 16), put('armor', 7568, 16), put('armor', 8104, 16), put('bust', 7448, 16, 250), put('vase', 7984, 10),
    // chemin de ronde : boulets, une hampe avec un étendard
    put('balls', 8704, 20, 150), put('flagpole', 9100, 6, 150), put('balls', 9320, 16, 150),
    // escalier du donjon
    put('skull', 9800, 8), put('bones', 9880, 18), put('barrelS', 10040, 18),
  ];
  return { faces, posts, items };
}

/** @param {any} b @param {any} f */
function drawFace(b, f) {
  const { x, y, w, h } = f;
  switch (f.kind) {
    case 'crate': {
      const n = Math.max(1, Math.round(h / 24)), ch = h / n;
      for (let k = 0; k < n; k++) {
        const cy = Math.round(y + k * ch), hh = Math.round(y + (k + 1) * ch) - cy;
        b.rect(x, cy, w, hh, RAGS[1]);
        for (let yy = cy + 5; yy < cy + hh - 2; yy += 6) b.rect(x + 2, yy, w - 4, 1, RAGS[0]);
        b.rect(x, cy, w, 2, RAGS[3]); b.rect(x, cy + hh - 2, w, 2, RAGS[0]);
        b.rect(x, cy, 2, hh, RAGS[2]); b.rect(x + w - 2, cy, 2, hh, RAGS[0]);
        b.line(x + 3, cy + hh - 3, x + w - 4, cy + 3, 1, RAGS[2]);
      }
      break;
    }
    case 'barrel': case 'barrelS': {
      const n = Math.max(1, Math.round(h / 28)), ch = h / n;
      for (let k = 0; k < n; k++) {
        const cy = Math.round(y + k * ch), hh = Math.round(y + (k + 1) * ch) - cy;
        b.rect(x + 2, cy, w - 4, hh, RAGS[1]); b.rect(x, cy + 3, w, hh - 6, RAGS[1]);
        b.rect(x + 4, cy + 1, 3, hh - 2, RAGS[2]); b.rect(x + w - 5, cy + 2, 2, hh - 4, RAGS[0]);
        for (const yy of [cy + 3, cy + hh - 5]) b.rect(x, yy, w, 2, IRON[2]);
      }
      break;
    }
    case 'hay': {
      b.rect(x, y, w, h, GOLDR[1]); b.rect(x, y, w, 2, GOLDR[3]);
      for (let yy = y + 4; yy < y + h; yy += 5) b.rect(x + 1, yy, w - 2, 1, GOLDR[2]);
      for (const xx of [x + 8, x + w - 10]) b.rect(xx, y, 2, h, RAGS[0]);              // les liens
      for (let i = 0; i < 6; i++) b.rect(x + 3 + i * 6, y - 1 - (i % 2), 1, 2, GOLDR[3]);   // brins qui dépassent
      break;
    }
    case 'well': {
      // margelle de pierre, toit de bois sur deux poteaux, treuil et corde
      b.rect(x, y, w, h, STONE[1]); b.rect(x - 2, y, w + 4, 4, STONE[3]);
      for (let yy = y + 8; yy < y + h; yy += 8) for (let xx = x + ((yy >> 3) % 2) * 6; xx < x + w; xx += 12) b.rect(xx, yy, 1, 8, STONE[0]);
      for (let yy = y + 8; yy < y + h; yy += 8) b.rect(x, yy, w, 1, STONE[0]);
      b.rect(x + 3, y - 34, 3, 34, RAGS[1]); b.rect(x + w - 6, y - 34, 3, 34, RAGS[1]);
      b.tri(x - 6, y - 32, x + w + 6, y - 32, x + (w >> 1), y - 46, RAGS[2]); b.rect(x - 6, y - 33, w + 12, 2, RAGS[0]);
      b.rect(x + 4, y - 24, w - 8, 3, RAGS[2]); b.rect(x + (w >> 1), y - 21, 1, 14, SHEET[1]);
      b.rect(x + (w >> 1) - 3, y - 8, 7, 6, RAGS[1]); b.rect(x + (w >> 1) - 3, y - 8, 7, 1, IRON[2]);
      break;
    }
    case 'cart': {
      b.rect(x, y, w, 10, RAGS[2]); b.rect(x, y, w, 2, RAGS[3]); for (let xx = x + 8; xx < x + w; xx += 12) b.rect(xx, y + 2, 1, 8, RAGS[0]);
      b.rect(x - 2, y - 10, 3, 12, RAGS[1]); b.rect(x + w - 1, y - 10, 3, 12, RAGS[1]);
      b.rect(x + 4, y - 6, w - 8, 6, GOLDR[1]); b.rect(x + 4, y - 7, w - 8, 1, GOLDR[3]);     // le foin dans la charrette
      b.rect(x + 2, y + 10, w - 4, h - 10, ZPANTS[0]);                                      // l'ombre dessous
      const wx = x + (w >> 1), wy = y + h - 11;
      b.circle(wx, wy, 11, RAGS[0]); b.circle(wx, wy, 9, RAGS[1]); b.circle(wx, wy, 2, IRON[2]);
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; b.line(Math.round(wx - Math.cos(a) * 8), Math.round(wy - Math.sin(a) * 8), Math.round(wx + Math.cos(a) * 8), Math.round(wy + Math.sin(a) * 8), 1, RAGS[3]); }
      b.line(x + w, y + 4, x + w + 22, y + h - 2, 2, RAGS[1]);                               // le brancard posé au sol
      break;
    }
    case 'table': {
      // une longue table de banquet : nappe rouge qui tombe, pieds sculptés
      b.rect(x - 2, y, w + 4, 3, RAGS[2]); b.rect(x - 2, y, w + 4, 1, RAGS[3]);
      b.rect(x, y + 3, w, 9, RED[1]); b.rect(x, y + 3, w, 1, RED[2]);
      for (let xx = x + 10; xx < x + w; xx += 20) b.rect(xx, y + 4, 1, 8, RED[0]);
      for (let xx = x + 2; xx < x + w; xx += 8) b.rect(xx, y + 12, 4, 1, RED[1]);       // les festons de la nappe
      b.rect(x + 4, y + 13, w - 8, h - 13, ZPANTS[0]);
      for (const xx of [x + 8, x + w - 12, x + (w >> 1) - 2]) { b.rect(xx, y + 12, 4, h - 12, RAGS[1]); b.rect(xx - 1, y + h - 2, 6, 2, RAGS[0]); }
      break;
    }
    case 'stoneStair': {
      b.rect(x, y, w, h, STONE[1]);
      b.rect(x, y, w, 2, STONE[3]); b.rect(x, y + 2, w, 2, STONE[2]); b.rect(x, y + 4, w, 1, STONE[0]);
      for (let yy = y + 12; yy < y + h; yy += 8) { b.rect(x, yy, w, 1, STONE[0]); b.rect(x + ((yy >> 3) % 2 ? 12 : 26), yy - 7, 1, 7, STONE[0]); }
      b.rect(x + w - 2, y + 4, 2, h - 4, STONE[0]);
      break;
    }
    case 'woodStair': {
      // une marche de menuiserie pleine (comme les boiseries) : nez de marche clair, panneaux encadrés sur la face
      b.rect(x, y, w, h, RAGS[1]);
      b.rect(x - 1, y, w + 2, 2, RAGS[3]); b.rect(x, y + 2, w, 2, RAGS[2]); b.rect(x, y + 4, w, 1, RAGS[0]);
      for (let py = y + 8; py < y + h - 8; py += 26) {
        const ph = Math.min(20, y + h - 4 - py);
        b.rect(x + 4, py, w - 8, ph, RAGS[0]); b.rect(x + 5, py + 1, w - 10, ph - 2, RAGS[1]);
        b.rect(x + 5, py + 1, w - 10, 1, RAGS[2]);
      }
      b.rect(x, y, 1, h, RAGS[2]); b.rect(x + w - 1, y, 1, h, RAGS[0]);
      break;
    }
    case 'walk': {
      // plancher de bois sur poutres : lattes claires dessus, poutre sombre dessous
      b.rect(x, y, w, h, RAGS[1]);
      b.rect(x, y, w, 1, RAGS[3]); b.rect(x, y + 1, w, 2, RAGS[2]);
      for (let xx = x + 12; xx < x + w; xx += 24) b.rect(xx, y + 1, 1, h - 2, RAGS[0]);
      b.rect(x, y + h - 2, w, 2, RAGS[0]);
      break;
    }
    case 'shelfK': {
      b.rect(x, y, w, h, RAGS[1]); b.rect(x, y, w, 2, RAGS[3]); b.rect(x, y + h - 1, w, 1, RAGS[0]);
      for (const xx of [x + 10, x + w - 14]) { b.rect(xx, y + h, 3, 14, IRON[1]); b.line(xx, y + h + 12, xx + (xx < x + w / 2 ? -8 : 8), y + h + 1, 1, IRON[1]); }
      break;
    }
    case 'worktable': {
      b.rect(x - 2, y, w + 4, 4, RAGS[2]); b.rect(x - 2, y, w + 4, 1, RAGS[3]);
      b.rect(x + 2, y + 4, w - 4, h - 4, ZPANTS[0]);
      for (const xx of [x + 3, x + w - 8, x + (w >> 1) - 2]) b.rect(xx, y + 4, 5, h - 4, RAGS[1]);
      b.rect(x + 6, y + h - 10, w - 12, 2, RAGS[0]);                                   // la traverse
      for (let i = 0; i < 4; i++) b.circle(x + 20 + i * 36, y + h - 5, 4, i % 2 ? GOLDR[1] : RAGS[2]);   // courges et paniers dessous
      break;
    }
    case 'pew': {
      b.rect(x, y, w, 3, RAGS[2]); b.rect(x, y, w, 1, RAGS[3]);
      b.rect(x + 2, y + 3, w - 4, h - 3, ZPANTS[0]);
      b.rect(x, y + 3, 4, h - 3, RAGS[1]); b.rect(x + w - 4, y + 3, 4, h - 3, RAGS[1]);
      b.rect(x + w - 4, y - 18, 4, 18, RAGS[1]); b.rect(x + w - 5, y - 20, 6, 3, RAGS[2]);   // le dossier, côté autel
      b.rect(x + 4, y - 12, w - 8, 2, RAGS[1]);
      break;
    }
    case 'dais': {
      b.rect(x, y, w, h, STONE[2]); b.rect(x, y, w, 2, STONE[3]);
      b.rect(x + 16, y, w - 32, h, RED[1]); b.rect(x + 16, y, w - 32, 1, RED[2]);   // le tapis qui monte à l'autel
      break;
    }
    case 'altar': {
      b.rect(x, y, w, h, STONE[2]); b.rect(x - 3, y, w + 6, 3, STONE[3]);
      b.rect(x + 4, y + 3, w - 8, h - 3, SHEET[2]); b.rect(x + 4, y + 3, w - 8, 1, SHEET[3]);   // la nappe d'autel
      b.rect(x + (w >> 1) - 5, y + 6, 10, 2, GOLDR[2]); b.rect(x + (w >> 1) - 1, y + 4, 2, 10, GOLDR[2]);
      break;
    }
    case 'plinth': {
      b.rect(x, y, w, h, STONE[2]); b.rect(x - 2, y, w + 4, 3, STONE[3]); b.rect(x - 2, y + h - 4, w + 4, 4, STONE[1]);
      b.rect(x + 3, y + 6, 1, h - 12, STONE[1]); b.rect(x + w - 4, y + 6, 1, h - 12, STONE[1]);
      break;
    }
    case 'bench': {
      b.rect(x, y, w, h - 6, RED[1]); b.rect(x, y, w, 2, RED[2]); for (let xx = x + 8; xx < x + w; xx += 16) b.rect(xx, y + 4, 2, 2, GOLDR[2]);
      b.rect(x + 2, y + h - 6, 3, 6, GOLDR[1]); b.rect(x + w - 5, y + h - 6, 3, 6, GOLDR[1]);
      break;
    }
    case 'chest': {
      b.rect(x, y + 4, w, h - 4, RAGS[1]); b.rect(x + 1, y, w - 2, 5, RAGS[2]); b.rect(x + 2, y - 1, w - 4, 1, RAGS[3]);
      for (const xx of [x + 4, x + w - 7]) b.rect(xx, y, 3, h, IRON[2]);
      b.rect(x + (w >> 1) - 3, y + 6, 6, 6, GOLDR[2]); b.rect(x + (w >> 1) - 1, y + 9, 2, 2, OUT);
      break;
    }
    case 'rampart': {
      // la muraille vue de face : grand appareil de pierre, meurtrières, lierre qui grimpe
      b.rect(x, y, w, h, STONE[1]); b.rect(x, y, w, 3, STONE[3]); b.rect(x, y + 3, w, 1, STONE[0]);
      for (let yy = y + 12; yy < y + h; yy += 12) {
        b.rect(x, yy, w, 1, STONE[0]);
        for (let xx = x + ((yy / 12) % 2 ? 0 : 16); xx < x + w; xx += 32) b.rect(xx, yy - 11, 1, 11, STONE[0]);
      }
      for (let xx = x + 96; xx < x + w; xx += 192) { b.rect(xx, y + 28, 4, 22, OUT); b.rect(xx - 1, y + 26, 6, 2, STONE[3]); }
      for (const [ix, ih] of [[x + 40, 60], [x + 450, 80], [x + 900, 70]]) for (let k = 0; k < ih; k += 3) b.rect(ix + Math.round(Math.sin(k * 0.3) * 4), y + h - k, 4 + (k % 7 === 0 ? 3 : 0), 2, IVY[1 + (k % 2)]);
      break;
    }
    case 'rubble': {
      b.rect(x, y + 8, w, h - 8, STONE[1]);
      b.circle(x + 6, y + 10, 6, STONE[2]); b.circle(x + w - 8, y + 12, 7, STONE[1]); b.circle(x + (w >> 1), y + 6, 6, STONE[2]);
      b.rect(x + 4, y + 4, 4, 2, STONE[3]); b.rect(x + w - 10, y + 7, 4, 2, STONE[3]);
      break;
    }
    case 'cannon': {
      b.rect(x + 2, y + 12, w - 4, h - 12, RAGS[1]); b.rect(x + 2, y + 12, w - 4, 2, RAGS[2]);   // l'affût
      b.circle(x + 10, y + h - 5, 5, RAGS[0]); b.circle(x + w - 10, y + h - 5, 5, RAGS[0]);
      b.circle(x + 10, y + h - 5, 1, IRON[2]); b.circle(x + w - 10, y + h - 5, 1, IRON[2]);
      b.capsule(x + 6, y + 9, x + w + 4, y + 4, 6, 4, IRON[1]); b.rect(x + 8, y + 5, w - 8, 1, IRON[2]);   // le fût, pointé vers l'extérieur
      break;
    }
    default: break;
  }
}

/** rambarde de bois au bord d'une mezzanine @param {any} b @param {any} f */
function drawRail(b, f) {
  const top = f.y - 14;
  b.rect(f.x, top, f.w, 2, RAGS[2]); b.rect(f.x, top, f.w, 1, RAGS[3]);
  for (let xx = f.x + 2; xx < f.x + f.w; xx += 10) b.rect(xx, top + 2, 2, 12, RAGS[1]);
  b.rect(f.x + f.w - 2, top, 2, 14, RAGS[1]);
}

/** @param {any} b @param {any} it @param {number} t */
function drawItem(b, it, t) {
  const { x, y, w } = it;
  switch (it.kind) {
    case 'stump': b.rect(x + 2, y - 8, w - 4, 8, RAGS[1]); b.rect(x, y - 9, w, 2, RAGS[2]); b.rect(x + 5, y - 9, w - 10, 1, RAGS[3]); b.rect(x - 2, y - 2, 4, 2, RAGS[0]); b.rect(x + w - 2, y - 2, 4, 2, RAGS[0]); b.rect(x + 2, y - 11, w - 4, 2, SHEET[3]); break;
    case 'rock': b.circle(x + (w >> 1), y - 3, w >> 1, STONE[1]); b.rect(x, y - 3, w, 3, STONE[1]); b.rect(x + 3, y - (w >> 1) - 1, w - 8, 2, SHEET[3]); break;
    case 'signpost':
      b.rect(x + 6, y - 30, 2, 30, RAGS[1]); b.rect(x - 2, y - 30, 18, 7, RAGS[2]); b.tri(x + 16, y - 30, x + 16, y - 23, x + 20, y - 27, RAGS[2]);
      b.rect(x, y - 28, 12, 1, RAGS[0]); b.rect(x, y - 26, 9, 1, RAGS[0]); b.rect(x - 2, y - 31, 18, 1, SHEET[3]);
      break;
    case 'tomb':
      b.rect(x, y - 14, w, 14, STONE[2]); b.circle(x + (w >> 1), y - 14, w >> 1, STONE[2]); b.rect(x + w - 2, y - 14, 2, 14, STONE[1]);
      b.rect(x + 3, y - 12, w - 6, 1, STONE[0]); b.rect(x + 3, y - 9, w - 7, 1, STONE[0]); b.rect(x + (w >> 1) - 3, y - 19, 6, 1, SHEET[3]);
      b.rect(x - 2, y - 2, w + 4, 2, ZPANTS[1]);                                       // la terre retournée
      break;
    case 'cross': b.rect(x + (w >> 1) - 1, y - 20, 3, 20, STONE[2]); b.rect(x, y - 16, w, 3, STONE[2]); b.rect(x + (w >> 1) - 1, y - 21, 3, 1, SHEET[3]); b.rect(x - 2, y - 2, w + 4, 2, ZPANTS[1]); break;
    case 'lamppost': b.rect(x + 1, y - 100, 3, 100, IRON[1]); b.rect(x - 2, y - 3, 9, 3, IRON[1]); b.rect(x - 3, y - 102, 11, 2, IRON[2]); break;
    case 'bucket': b.rect(x, y - 8, w, 8, RAGS[1]); b.rect(x - 1, y - 9, w + 2, 2, IRON[2]); b.rect(x, y - 5, w, 1, IRON[2]); break;
    case 'armor': {
      // une armure sur son support : heaume à visière, plastron, jambières, une hallebarde
      const cx = x + (w >> 1);
      b.rect(cx - 6, y - 2, 12, 2, RAGS[0]);
      b.rect(cx - 4, y - 14, 3, 12, IRON[2]); b.rect(cx + 1, y - 14, 3, 12, IRON[2]);
      b.rect(cx - 6, y - 28, 12, 15, IRON[2]); b.rect(cx - 6, y - 28, 3, 15, STONE[3]); b.rect(cx - 2, y - 26, 1, 10, IRON[1]);
      b.rect(cx - 9, y - 28, 3, 12, IRON[1]); b.rect(cx + 6, y - 28, 3, 12, IRON[1]);
      b.rect(cx - 4, y - 37, 8, 9, IRON[2]); b.rect(cx - 4, y - 37, 2, 9, STONE[3]); b.rect(cx - 3, y - 33, 6, 1, OUT);   // le heaume et sa visière
      b.rect(cx - 1, y - 40, 2, 3, RED[2]);                                              // le plumet
      b.rect(cx + 10, y - 54, 2, 54, RAGS[1]); b.tri(cx + 8, y - 54, cx + 15, y - 50, cx + 11, y - 60, IRON[2]);
      break;
    }
    case 'plate': b.rect(x, y - 2, w, 2, SHEET[2]); b.rect(x + 1, y - 2, w - 2, 1, SHEET[3]); break;
    case 'goblet': b.rect(x + 1, y - 7, 3, 4, GOLDR[2]); b.rect(x + 2, y - 3, 1, 2, GOLDR[1]); b.rect(x, y - 1, 5, 1, GOLDR[1]); break;
    case 'candle': b.rect(x + 1, y - 7, 2, 7, SHEET[3]); b.rect(x, y - 1, 4, 1, GOLDR[1]); break;
    case 'roast': b.rect(x, y - 2, w, 2, SHEET[2]); b.circle(x + 8, y - 5, 5, RAGS[2]); b.rect(x + 3, y - 6, 11, 4, RAGS[2]); b.rect(x + 13, y - 9, 3, 4, SHEET[3]); b.rect(x + 5, y - 9, 4, 2, RAGS[3]); break;
    case 'cauldron': {
      const cx = x + (w >> 1);
      b.rect(x + 2, y - 4, 3, 4, IRON[1]); b.rect(x + w - 5, y - 4, 3, 4, IRON[1]);
      b.circle(cx, y - 13, 13, IRON[1]); b.rect(x - 1, y - 24, w + 2, 3, IRON[2]); b.rect(x + 4, y - 22, w - 8, 2, IVY[2]);   // la soupe verte
      b.rect(x + 3, y - 18, 3, 8, IRON[2]);
      break;
    }
    case 'sacks':
      for (const [dx, dy] of [[0, 0], [20, 0], [10, 12]]) { const sx = x + dx, sy = y - 12 - dy; b.rect(sx, sy, 20, 12, GOLDR[1]); b.rect(sx + 2, sy - 2, 16, 3, GOLDR[2]); b.rect(sx + 8, sy - 4, 4, 2, RAGS[0]); }
      break;
    case 'jar': b.rect(x, y - 10, w, 10, it.x % 3 ? RAGS[2] : STONE[3]); b.rect(x + 1, y - 12, w - 2, 2, RAGS[0]); b.rect(x + 1, y - 7, w - 2, 3, SHEET[2]); break;
    case 'bread': b.rect(x, y - 4, w, 4, GOLDR[1]); b.rect(x + 2, y - 5, w - 4, 1, GOLDR[2]); for (let i = 3; i < w - 2; i += 4) b.rect(x + i, y - 4, 1, 2, RAGS[1]); break;
    case 'knife': b.rect(x, y - 2, 8, 1, STONE[3]); b.rect(x + 8, y - 2, 5, 2, RAGS[1]); break;
    case 'pot': b.rect(x, y - 9, w, 9, IRON[1]); b.rect(x - 2, y - 10, w + 4, 2, IRON[2]); b.rect(x + 2, y - 7, 2, 5, IRON[2]); break;
    case 'broom': b.line(x + 6, y - 4, x + 9, y - 46, 2, RAGS[2]); b.tri(x, y, x + 12, y, x + 7, y - 10, GOLDR[1]); break;
    case 'candelabra': {
      const cx = x + (w >> 1);
      b.rect(cx - 4, y - 2, 8, 2, GOLDR[1]); b.rect(cx - 1, y - 34, 2, 32, GOLDR[2]);
      b.rect(cx - 6, y - 34, 12, 2, GOLDR[2]); for (const dx of [-6, 0, 5]) b.rect(cx + dx, y - 40, 2, 6, SHEET[3]);
      break;
    }
    case 'altarCross': b.rect(x + 5, y - 22, 2, 22, GOLDR[2]); b.rect(x, y - 17, w, 2, GOLDR[2]); b.rect(x + 5, y - 22, 1, 22, GOLDR[3]); break;
    case 'globe': b.rect(x + 6, y - 6, 4, 6, RAGS[1]); b.rect(x + 2, y - 2, 12, 2, RAGS[0]); b.circle(x + 8, y - 13, 7, JEANS[1]); b.rect(x + 4, y - 16, 5, 3, IVY[2]); b.rect(x + 9, y - 11, 4, 3, IVY[2]); b.line(x + 1, y - 13, x + 14, y - 13, 1, GOLDR[2]); break;
    case 'books': {
      const cs = [RED[1], IVY[1], DCLOTH[1], JEANS[1], RAGS[2]];
      for (let i = 0; i < 4; i++) b.rect(x + (i % 2) * 2, y - 3 - i * 3, w - 2, 3, cs[(i + (x >> 3)) % 5]);
      break;
    }
    case 'desk': {
      b.rect(x, y - 14, w, 3, RAGS[2]); b.rect(x + 2, y - 11, 4, 11, RAGS[1]); b.rect(x + w - 6, y - 11, 4, 11, RAGS[1]);
      b.rect(x + 6, y - 18, 14, 4, SHEET[2]); b.rect(x + 7, y - 17, 5, 1, ZPANTS[1]);    // un grimoire ouvert
      b.rect(x + 26, y - 21, 2, 7, SHEET[3]);                                           // une bougie
      break;
    }
    case 'bust': b.rect(x + 2, y - 4, 12, 4, STONE[3]); b.circle(x + 8, y - 12, 6, STONE[3]); b.rect(x + 1, y - 7, 14, 3, STONE[2]); b.rect(x + 9, y - 13, 1, 1, STONE[0]); break;
    case 'vase': b.rect(x + 2, y - 3, w - 4, 3, JEANS[1]); b.circle(x + (w >> 1), y - 8, w >> 1, JEANS[2]); b.rect(x + 3, y - 16, w - 6, 4, JEANS[2]); b.rect(x + 2, y - 9, w - 4, 1, SHEET[3]); break;
    case 'balls': for (const [dx, dy] of [[0, 0], [7, 0], [14, 0], [3, 6], [10, 6]]) if (dx < w) b.circle(x + dx + 3, y - 3 - dy, 3, IRON[1]); break;
    case 'flagpole': {
      b.rect(x + 2, y - 80, 2, 80, RAGS[1]); b.rect(x, y - 3, 6, 3, IRON[1]);
      const wv = Math.floor(t * 6) % 2;
      b.rect(x + 4, y - 78, 22, 14, RED[1]); b.rect(x + 4, y - 64 + wv, 22, 2, RED[0]); b.rect(x + 12, y - 74, 6, 6, GOLDR[2]);
      break;
    }
    case 'skull': b.circle(x + 4, y - 4, 4, SHEET[2]); b.rect(x + 2, y - 4, 1, 2, OUT); b.rect(x + 5, y - 4, 1, 2, OUT); b.rect(x + 3, y - 1, 3, 1, SHEET[1]); break;
    case 'bones': b.line(x, y - 2, x + w, y - 4, 1, SHEET[2]); b.line(x + 4, y - 5, x + w - 6, y - 1, 1, SHEET[2]); b.rect(x, y - 3, 2, 2, SHEET[3]); b.rect(x + w - 2, y - 5, 2, 2, SHEET[3]); break;
    case 'barrelS': b.rect(x + 2, y - 22, w - 4, 22, RAGS[1]); b.rect(x, y - 19, w, 16, RAGS[1]); b.rect(x + 4, y - 21, 3, 20, RAGS[2]); for (const yy of [y - 19, y - 5]) b.rect(x, yy, w, 2, IRON[2]); break;
    default: break;
  }
}

/**
 * Une langue de feu (en fx) : large et jaune à la base, qui s'affine en orange puis en rouge, et ondule par paliers.
 * @param {any} fx @param {number} x @param {number} y bas @param {number} h hauteur @param {number} w largeur @param {number} t @param {number} seed
 */
function tongue(fx, x, y, h, w, t, seed) {
  const k = Math.floor(t * 10 + seed) % 3, hh = h + k - 1, ph = Math.floor(t * 8 + seed);
  for (let j = 0; j < hh; j++) {
    const f = j / hh, ww = Math.max(1, Math.round(w * (1 - f * f))), sway = Math.round(Math.sin(f * 3 + ph * 0.9) * f * 2);
    fx.rect(x - (ww >> 1) + sway, y - j - 1, ww, 1, f < 0.3 ? FIRE[2] : f < 0.65 ? FIRE[1] : FIRE[0], 0.9);
  }
  fx.rect(x - 1, y - 3, 2, 3, FIRE[3], 0.9);
}

/**
 * L'appareil de pierre d'un massif (cheminée) : joints en quinconce, sauf dans la bouche du foyer.
 * @param {any} b @param {number} x @param {number} y @param {number} w @param {number} h @param {number[]} mouth [x, y, w]
 */
function masonry(b, x, y, w, h, mouth) {
  const [mx, my, mw] = mouth, inMouth = (/** @type {number} */ xx, /** @type {number} */ yy) => xx >= mx - 1 && xx < mx + mw + 1 && yy >= my - 1;
  for (let yy = y + 10, row = 0; yy < y + h; yy += 10, row++) {
    for (let xx = x; xx < x + w; xx++) if (!inMouth(xx, yy)) { let e = xx; while (e < x + w && !inMouth(e, yy)) e++; b.rect(xx, yy, e - xx, 1, STONE[0]); xx = e; }
    for (let xx = x + (row % 2 ? 8 : 20); xx < x + w; xx += 24) if (!inMouth(xx, yy - 9)) b.rect(xx, yy - 9, 1, 9, STONE[0]);
  }
}

/** une flamme qui danse par paliers (en fx) @param {any} fx @param {number} x @param {number} y bas @param {number} s taille @param {number} t @param {number} seed */
function flame(fx, x, y, s, t, seed) {
  const k = Math.floor(t * 10 + seed) % 3;
  fx.rect(x - s, y - 2 * s - k, 2 * s, 2 * s + k, FIRE[0], 0.8);
  fx.rect(x - s + 1, y - 2 * s - k + 1, Math.max(1, 2 * s - 2), 2 * s + k - 1, FIRE[1], 0.9);
  fx.rect(x - 1, y - s - 1, 2, s, FIRE[3], 0.95);
}

// les tableaux de la galerie : x, y, largeur, hauteur, teint, fond
const PORTRAITS = [[7112, 112, 40, 52, 0], [7232, 104, 48, 64, 1], [7352, 112, 40, 52, 2], [7616, 108, 44, 58, 0], [7736, 112, 40, 52, 1], [7976, 104, 48, 64, 2], [8200, 112, 40, 52, 0]];
// les étagères de livres de la bibliothèque : x, largeur
const SHELVES = [[5784, 104], [6016, 120], [6176, 120], [6336, 120], [6488, 120], [6648, 120], [6808, 104]];

/**
 * @param {(x: number, fromY?: number) => number} groundTop
 * @param {{ id: string, x: number, y: number, w: number, h: number }[]} slabs
 */
export function createDecor(groundTop, slabs) {
  const L = layoutDecor(groundTop, slabs);
  const rng = makeRng(808);
  // les dos des livres sur les étagères : couleur et hauteur, tirés une fois
  const BOOK_C = [RED[1], RED[2], IVY[1], IVY[2], DCLOTH[1], DCLOTH[2], JEANS[1], JEANS[2], RAGS[2], GOLDR[1]];
  const spines = SHELVES.map(([x, w]) => { const rows = []; for (let r = 0; r < 4; r++) { const row = []; for (let xx = 2; xx < w - 3;) { const bw = 2 + Math.floor(rng() * 3); row.push([xx, bw, 9 + Math.floor(rng() * 6), BOOK_C[Math.floor(rng() * BOOK_C.length)]]); xx += bw + (rng() < 0.1 ? 3 : 0); } rows.push(row); } return { x, w, rows }; });
  // les livres hantés qui volent dans la bibliothèque : centre, rayons, phase
  const BOOKS = [[6160, 150, 40, 14, 0], [6560, 140, 50, 18, 2.1], [6900, 160, 34, 12, 4.2]];
  // étoiles dehors (forêt, cour, chemin de ronde)
  const stars = Array.from({ length: 110 }, () => { const out = rng() < 0.55 ? rng() * 1920 : 8320 + rng() * 1280; return { x: Math.round(out), y: Math.round(10 + rng() * 150), p: rng() * 6, big: rng() < 0.15 }; });
  // la neige au sol dehors
  const L_MOON1 = { name: 'decoMoon1', x: 300, y: 50, color: hexToLinear(COLD), intensity: 0.55, radius: 320, kind: 'point' };
  const L_MOON2 = { name: 'decoMoon2', x: 9000, y: 50, color: hexToLinear(COLD), intensity: 0.5, radius: 320, kind: 'point' };
  const L_CHAND = { name: 'decoChand', x: 2200, y: 110, color: hexToLinear(0xffc860), intensity: 0.5, radius: 120, kind: 'point' };
  const near = (/** @type {number} */ x0, /** @type {number} */ x1, /** @type {number} */ cx) => x1 > cx - 60 && x0 < cx + 700;

  return {
    layout: L,
    /**
     * @param {any} r @param {number} t @param {number} camX
     * @param {{ gate: number, heroX: number, door: number, doorShake: number, dark?: boolean }} S gate 0 levée → 1 baissée ; heroX pour les
     *   yeux des tableaux ; door 0 fermée → 1 ouverte (la porte de la cave) ; doorShake px (la bête cogne) ; dark : l'écran de
   *   game over (les étoiles, ajoutées en fx, passeraient par-dessus le voile noir)
     */
    draw(r, t, camX, S) {
      const b = r.batch, fx = r.fx;
      const N = (/** @type {number} */ x0, /** @type {number} */ x1) => near(x0, x1, camX);

      // ======== au mur, au fond ========
      b.style(S_WALL);
      // forêt : sapins noirs sous la neige
      if (N(0, 600)) for (const [px, ph, s] of [[30, 120, 1], [96, 90, 0], [170, 140, 1], [250, 100, 0], [350, 130, 1], [410, 84, 0], [480, 116, 1], [560, 96, 0]]) {
        if (!N(px - 30, px + 30)) continue;
        b.rect(px - 2, G - 20, 5, 20, RAGS[0]);
        for (let k = 0; k < 4; k++) { const ty = G - 18 - k * (ph / 5), hw = 22 - k * 4; b.tri(px - hw, ty, px + hw, ty, px, ty - ph / 3, s ? IVY[0] : IVY[1]); b.rect(px - hw + 4, ty - 2, 2 * hw - 8, 2, SHEET[2]); }
      }
      // pont-levis : planches sur le sol, chaînes vers la porterie
      if (N(504, 700)) {
        b.style(S_FLOOR);
        b.rect(512, G - 3, 112, 3, RAGS[2]); for (let xx = 516; xx < 624; xx += 8) b.rect(xx, G - 3, 1, 3, RAGS[0]);
        b.style(S_WALL);
        // deux chaînes parallèles, du bout du tablier jusqu'aux poulies hautes de la tour (loin de la torche)
        b.line(514, G - 4, 601, 98, 1, IRON[2]); b.line(517, G - 4, 601, 104, 1, IRON[1]);
        b.circle(603, 100, 3, IRON[1]); b.circle(603, 100, 1, OUT);
        // la porterie : claveaux de l'arche, merlons, une bannière
        for (let k = 0; k < 9; k++) { const a = Math.PI * k / 8, ax = Math.round(648 - Math.cos(a) * 30), ay = Math.round(222 - Math.sin(a) * 22); b.rect(ax - 3, ay - 3, 6, 6, STONE[3]); }
        for (let xx = 600; xx < 688; xx += 22) b.rect(xx, 28, 12, 12, STONE[2]);
        // l'appareil de pierre de la tour : des joints sombres, en quinconce (la pierre se lit sous la lumière de la torche)
        for (let yy = 52; yy < 208; yy += 12) {
          b.rect(600, yy, 88, 1, STONE[0]);
          for (let xx = 600 + ((yy / 12) % 2 ? 0 : 11); xx < 688; xx += 22) b.rect(xx, yy - 11, 1, 11, STONE[0]);
        }
        b.rect(584, 186, 9, 3, IRON[2]); b.rect(587, 189, 3, 8, IRON[1]); b.rect(589, 195, 11, 2, IRON[2]);   // la torche : coupelle, manche, potence au mur
      }
      // cour : merlons sur la courtine, lierre
      if (N(688, 1920)) {
        for (let xx = 688; xx < 1888; xx += 32) if (N(xx, xx + 16)) { b.rect(xx, 172, 16, 12, STONE[1]); b.rect(xx, 172, 16, 1, SHEET[2]); }
        for (const ix of [740, 1180, 1520, 1860]) if (N(ix - 10, ix + 10)) for (let k = 0; k < 90; k += 3) b.rect(ix + Math.round(Math.sin(k * 0.25) * 5), 300 - k, 4 + (k % 9 === 0 ? 4 : 0), 2, IVY[1 + (k % 2)]);
        for (const [lx] of [[1032], [1592]]) if (N(lx - 6, lx + 16)) { b.rect(lx, 198, 10, 2, IRON[2]); b.rect(lx + 1, 212, 8, 2, IRON[2]); b.rect(lx, 200, 1, 12, IRON[2]); b.rect(lx + 9, 200, 1, 12, IRON[2]); }
      }
      // l'entrée de la grande salle, dans son pignon sur la cour : une porte en arc, vantail ouvert contre le mur
      if (N(1880, 1928)) {
        for (let yy = 52; yy < G; yy += 12) { b.rect(1888, yy, 32, 1, STONE[0]); b.rect(1888 + ((yy / 4) % 2 ? 9 : 21), yy - 11, 1, 11, STONE[0]); }
        b.rect(1892, 266, 24, G - 266, OUT); b.circle(1904, 266, 12, OUT);
        for (let k = 0; k < 9; k++) { const a = Math.PI * k / 8, ax = Math.round(1904 - Math.cos(a) * 14), ay = Math.round(266 - Math.sin(a) * 14); b.rect(ax - 2, ay - 2, 4, 4, STONE[3]); }
        b.rect(1888, 266, 4, G - 266, STONE[3]); b.rect(1916, 266, 4, G - 266, STONE[3]);
        b.rect(1880, 268, 8, G - 268, RAGS[1]); b.rect(1880, 278, 8, 2, IRON[2]); b.rect(1880, 300, 8, 2, IRON[2]); b.rect(1887, 268, 1, G - 268, RAGS[0]);
        b.rect(1897, 288, 14, G - 288, ZPANTS[0]);                                   // la lueur de la salle, au fond
      }
      // grande salle : fenêtres en ogive (clair de lune), tentures, boucliers, lustre, cheminée
      if (N(1920, 3200)) {
        // la cimaise de pierre au-dessus du soubassement, qui le sépare du mur enduit
        b.rect(1920, 229, 1280, 3, STONE[3]); b.rect(1920, 232, 1280, 1, STONE[0]);
        for (const wx of [2120, 2440, 3040]) if (N(wx - 20, wx + 40)) {
          b.rect(wx - 2, 120, 28, 76, STONE[2]); b.rect(wx, 124, 24, 72, ZPANTS[0]); b.circle(wx + 12, 124, 12, ZPANTS[0]);
          b.rect(wx + 11, 116, 2, 80, IRON[1]); b.rect(wx, 156, 24, 2, IRON[1]);
        }
        for (const tx of [1992, 2272, 2760]) if (N(tx, tx + 34)) {
          b.rect(tx, 60, 34, 120, RED[1]); b.rect(tx, 60, 34, 3, GOLDR[2]); b.rect(tx + 2, 63, 2, 117, RED[2]);
          for (let xx = tx; xx < tx + 34; xx += 6) b.tri(xx, 180, xx + 6, 180, xx + 3, 186, RED[1]);
          b.circle(tx + 17, 110, 8, GOLDR[2]); b.rect(tx + 15, 100, 4, 20, RED[0]); b.rect(tx + 9, 108, 16, 4, RED[0]);   // un blason
        }
        for (const sx of [2560, 2720]) if (N(sx, sx + 20)) { b.circle(sx + 8, 160, 9, IRON[2]); b.circle(sx + 8, 160, 6, JEANS[1]); b.line(sx - 6, 146, sx + 22, 174, 1, STONE[3]); b.line(sx + 22, 146, sx - 6, 174, 1, STONE[3]); }
        if (N(2160, 2240)) {
          b.rect(2199, 14, 2, 80, IRON[1]);
          b.rect(2172, 94, 56, 3, IRON[2]); b.rect(2178, 97, 44, 2, IRON[1]);
          for (let xx = 2174; xx < 2230; xx += 10) b.rect(xx, 88, 2, 6, SHEET[3]);
        }
        if (N(2576, 2704)) {
          masonry(b, 2576, 184, 128, G - 184, [2600, 240, 80]);
          b.rect(2594, 234, 92, 4, STONE[3]); b.rect(2594, 238, 92, 1, STONE[0]);   // le linteau du foyer
          b.rect(2568, 180, 144, 6, STONE[3]); b.rect(2572, 186, 136, 2, STONE[0]); b.rect(2600, 300, 80, 4, IRON[1]); for (let xx = 2606; xx < 2680; xx += 10) b.rect(xx, 292, 2, 8, IRON[1]); }
        if (N(2940, 2970)) { b.rect(2950, 170, 3, 14, IRON[2]); b.rect(2946, 168, 10, 3, IRON[2]); }
      }
      // cuisines : la hotte de l'âtre, une crémaillère, jambons et chapelets d'ail, ustensiles pendus
      if (N(3200, 4480)) {
        if (N(3344, 3536)) {
          masonry(b, 3344, 162, 192, G - 162, [3376, 216, 128]);
          b.rect(3368, 210, 144, 5, STONE[3]); b.rect(3368, 215, 144, 1, STONE[0]);  // le manteau, juste au-dessus du foyer
          b.rect(3344, 162, 4, G - 162, STONE[2]); b.rect(3532, 162, 4, G - 162, STONE[2]);   // les jambages de la hotte
          b.rect(3336, 156, 208, 6, STONE[3]); b.rect(3438, 216, 2, 58, IRON[1]); b.rect(3420, 216, 40, 2, IRON[1]); }
        if (N(3600, 3800)) { b.rect(3600, 120, 200, 2, RAGS[0]); for (let i = 0; i < 5; i++) { const hx = 3616 + i * 40; b.rect(hx + 3, 122, 1, 10 + (i % 2) * 6, RAGS[0]); if (i % 2) { b.circle(hx + 3, 140, 5, RAGS[2]); b.rect(hx, 140, 7, 8, RAGS[2]); b.rect(hx + 2, 147, 3, 3, SHEET[3]); } else for (let k = 0; k < 4; k++) b.circle(hx + 3, 134 + k * 4, 2, SHEET[3]); } }
        if (N(3800, 3960)) { b.rect(3810, 200, 140, 2, IRON[2]); for (let i = 0; i < 6; i++) { const ux = 3818 + i * 22; b.rect(ux + 2, 202, 1, 6, IRON[2]); if (i % 3 === 0) b.circle(ux + 2, 214, 5, IRON[1]); else if (i % 3 === 1) { b.rect(ux + 1, 208, 2, 14, RAGS[2]); b.rect(ux, 220, 4, 4, RAGS[2]); } else { b.rect(ux + 1, 208, 2, 10, RAGS[2]); b.rect(ux - 1, 218, 6, 5, IRON[2]); } } }
        if (N(4080, 4110)) { b.rect(4094, 146, 3, 14, IRON[2]); b.rect(4090, 144, 10, 3, IRON[2]); }
      }
      // chapelle : le réseau de plomb des vitraux, des voûtes peintes
      if (N(4480, 5760)) {
        for (const [vx, vy, vw, vh] of [[4664, 72, 40, 96], [4968, 72, 40, 96], [5304, 56, 56, 112]]) if (N(vx, vx + vw)) {
          b.rect(vx - 3, vy, 3, vh, STONE[3]); b.rect(vx + vw, vy, 3, vh, STONE[3]); b.rect(vx - 3, vy + vh, vw + 6, 3, STONE[3]);
          b.tri(vx - 3, vy, vx + vw + 3, vy, vx + (vw >> 1), vy - 22, STONE[3]); b.tri(vx, vy + 1, vx + vw, vy + 1, vx + (vw >> 1), vy - 18, ZPANTS[0]);
          b.rect(vx + (vw >> 1) - 1, vy, 2, vh, IRON[0]);
          for (let yy = vy + 16; yy < vy + vh; yy += 16) b.rect(vx, yy, vw, 1, IRON[0]);
          b.line(vx, vy + 8, vx + vw, vy + vh - 8, 1, IRON[0]); b.line(vx + vw, vy + 8, vx, vy + vh - 8, 1, IRON[0]);
        }
      }
      // bibliothèque : les grandes étagères de livres contre les boiseries
      if (N(5760, 7040)) for (const sh of spines) {
        if (!N(sh.x, sh.x + sh.w)) continue;
        b.rect(sh.x, 96, sh.w, G - 96, RAGS[0]); b.rect(sh.x - 2, 92, sh.w + 4, 4, RAGS[2]); b.rect(sh.x, 96, 2, G - 96, RAGS[1]); b.rect(sh.x + sh.w - 2, 96, 2, G - 96, RAGS[1]);
        sh.rows.forEach((row, k) => {
          const ry = 120 + k * 48;
          b.rect(sh.x, ry, sh.w, 3, RAGS[1]);
          for (const [xx, bw, bh, c] of row) b.rect(sh.x + xx, ry - bh, bw, bh, c);
        });
        b.rect(sh.x + sh.w - 18, 100, 2, G - 100, RAGS[2]);                          // une échelle appuyée
      }
      // galerie : les portraits (leurs yeux suivent Inès), des appliques
      if (N(7040, 8320)) {
        PORTRAITS.forEach(([px, py, pw, ph, k]) => {
          if (!N(px, px + pw)) return;
          b.rect(px - 4, py - 4, pw + 8, ph + 8, GOLDR[1]); b.rect(px - 4, py - 4, pw + 8, 2, GOLDR[3]); b.rect(px - 2, py - 2, pw + 4, ph + 4, GOLDR[2]);
          b.rect(px, py, pw, ph, [ZPANTS[1], DCLOTH[0], IVY[0]][k]);
          const cx = px + (pw >> 1), hy = py + Math.round(ph * 0.34), skin = [SKIN[2], ZSKIN[3], SHEET[2]][k];
          b.rect(cx - 12, py + Math.round(ph * 0.6), 24, ph - Math.round(ph * 0.6), [RED[1], ZPANTS[2], JEANS[1]][k]);   // les épaules
          b.circle(cx, hy, 8, skin); b.rect(cx - 8, hy - 9, 16, 4, [ZPANTS[0], GOLDR[1], SHEET[3]][k]);                 // visage, cheveux ou perruque
          // les yeux : le blanc, et la pupille tournée vers Inès
          const look = Math.max(-1, Math.min(1, Math.round((S.heroX - cx) / 60)));
          for (const ex of [cx - 4, cx + 2]) { b.rect(ex, hy - 1, 3, 2, SHEET[3]); b.rect(ex + 1 + look, hy - 1, 1, 2, OUT); }
          b.rect(cx - 2, hy + 4, 4, 1, RED[0]);
        });
        // le soubassement de bois : cimaise, montants qui le divisent en panneaux, plinthe
        b.rect(7040, 245, 1280, 3, RAGS[2]); b.rect(7040, 245, 1280, 1, RAGS[3]); b.rect(7040, 248, 1280, 1, RAGS[0]);
        for (let xx = 7056; xx < 8320; xx += 32) if (N(xx, xx + 3)) { b.rect(xx, 249, 2, G - 252, RAGS[0]); b.rect(xx + 2, 249, 1, G - 252, RAGS[2]); }
        b.rect(7040, G - 4, 1280, 3, RAGS[0]);
        // en haut de l'escalier, la porte qui donne sur le chemin de ronde
        if (N(8290, 8330)) { b.rect(8296, 164, 4, 52, STONE[3]); b.rect(8318, 164, 4, 52, STONE[3]); b.rect(8292, 160, 34, 5, STONE[3]); b.rect(8300, 165, 18, 51, JEANS[0]); b.rect(8306, 172, 1, 1, SHEET[3]); b.rect(8313, 184, 1, 1, SHEET[3]); /* la nuit, dehors */ }
        for (const tx of [7296, 7808]) if (N(tx - 6, tx + 10)) { b.rect(tx + 2, 170, 3, 14, IRON[2]); b.rect(tx - 2, 168, 10, 3, IRON[2]); }
      }
      // chemin de ronde : les merlons du parapet derrière le passage, une échauguette
      if (N(8320, 9600)) {
        for (let xx = 8320; xx < 9600; xx += 32) if (N(xx, xx + 20)) { b.rect(xx, 196, 20, 20, STONE[1]); b.rect(xx, 196, 20, 2, SHEET[2]); b.rect(xx + 20, 206, 12, 10, STONE[0]); }
        if (N(8780, 8810)) { b.rect(8794, 156, 3, 60, IRON[1]); b.rect(8790, 154, 10, 3, IRON[2]); }
      }
      // escalier du donjon : chaînes, la porte de la cave (bois cerclé de fer)
      if (N(9600, 10240)) {
        if (N(9600, 9660)) { b.rect(9604, 148, 48, 4, STONE[3]); b.rect(9604, 152, 4, 64, STONE[3]); b.rect(9648, 152, 4, 64, STONE[3]); }
        for (const cx of [9780, 9960]) if (N(cx, cx + 4)) for (let yy = 14; yy < 150 + (cx % 3) * 20; yy += 4) b.rect(cx + ((yy >> 2) % 2), yy, 2, 3, IRON[1]);
        if (N(10104, 10130)) { b.rect(10122, 206, 3, 14, IRON[2]); b.rect(10118, 204, 10, 3, IRON[2]); }
        // l'escalier en colimaçon qui monte dans la tour (marches en biais contre le mur), une meurtrière au clair de lune
        if (N(9700, 9960)) b.line(9722, 300, 9950, 96, 5, STONE[0]);
        if (N(9700, 9960)) for (let k = 0; k < 9; k++) { const sx = 9720 + k * 26, sy = 290 - k * 26; b.rect(sx, sy, 30, 4, STONE[2]); b.rect(sx, sy, 30, 1, STONE[3]); b.rect(sx + 2, sy + 4, 26, 3, STONE[0]); }
        if (N(10000, 10020)) { b.rect(10004, 60, 8, 40, OUT); b.rect(10002, 58, 12, 2, STONE[3]); b.rect(10002, 100, 12, 2, STONE[3]); b.rect(10007, 64, 2, 32, COLD); }
        // deux bannières à la gloire de la famille d'Arman, un râtelier d'armes
        for (const bx of [9656, 10040]) if (N(bx, bx + 28)) {
          b.rect(bx, 40, 28, 90, RED[1]); b.rect(bx, 40, 28, 3, GOLDR[2]); b.rect(bx + 2, 43, 2, 87, RED[2]);
          for (let xx = bx; xx < bx + 28; xx += 7) b.tri(xx, 130, xx + 7, 130, xx + 3, 137, RED[1]);
          b.rect(bx + 10, 70, 8, 8, GOLDR[2]); b.tri(bx + 8, 78, bx + 20, 78, bx + 14, 90, GOLDR[2]);   // un léopard d'or (en écu)
        }
        if (N(9880, 9940)) { b.rect(9884, 236, 52, 3, RAGS[1]); b.rect(9884, 262, 52, 3, RAGS[1]); for (let i = 0; i < 4; i++) { b.rect(9890 + i * 13, 222, 2, 60, RAGS[2]); b.tri(9887 + i * 13, 222, 9895 + i * 13, 222, 9891 + i * 13, 212, IRON[2]); } }
        if (N(10120, 10200)) {
          const dx = 10136, dy = 232, dw = 56, dh = G - 232, sh = Math.round(S.doorShake);
          for (let k = 0; k < 9; k++) { const a = Math.PI * k / 8, ax = Math.round(dx + dw / 2 - Math.cos(a) * (dw / 2 + 4)), ay = Math.round(dy + 4 - Math.sin(a) * 14); b.rect(ax - 3, ay - 3, 6, 6, STONE[3]); }
          if (S.door < 1) {
            // la porte fermée (elle tremble quand la bête cogne) ; entrouverte, on voit le noir de la cave
            const open = Math.round(dw * S.door);
            b.rect(dx + open + sh, dy, dw - open, dh, RAGS[1]);
            for (let xx = dx + open + 7; xx < dx + dw; xx += 8) b.rect(xx + sh, dy, 1, dh, RAGS[0]);
            for (const yy of [dy + 10, dy + dh - 16]) b.rect(dx + open + sh, yy, dw - open, 3, IRON[1]);
            if (S.door < 0.5) { b.circle(dx + dw - 12 + sh, dy + 40, 4, IRON[2]); b.circle(dx + dw - 12 + sh, dy + 40, 2, RAGS[1]); }
          }
          b.rect(dx - 6, dy - 6, 2, dh + 6, STONE[2]); b.rect(dx + dw + 4, dy - 6, 2, dh + 6, STONE[2]);
        }
      }

      // ======== façades des dalles, piliers, rambardes ========
      b.style(S_FACE);
      for (const f of L.faces) if (f.kind !== 'portcullis' && N(f.x - 24, f.x + f.w + 24)) drawFace(b, f);
      b.style(S_RAIL);
      for (const p of L.posts) if (N(p.x, p.x + 4)) { b.rect(p.x, p.y0, 4, p.y1 - p.y0, RAGS[1]); b.rect(p.x, p.y0, 1, p.y1 - p.y0, RAGS[2]); b.rect(p.x - 2, p.y0, 8, 3, RAGS[0]); }
      for (const f of L.faces) if (f.kind === 'walk' && N(f.x, f.x + f.w)) drawRail(b, f);
      // la herse, plus près que tout (elle tombe devant l'arche)
      const gate = L.faces.find((f) => f.kind === 'portcullis');
      if (gate && N(gate.x - 30, gate.x + 30)) drawGate(b, gate, S.gate);

      // ======== objets posés ========
      b.style(S_ITEM);
      // les bûches dans les deux foyers
      for (const [lx, lw] of [[2608, 64], [3384, 112]]) if (N(lx, lx + lw)) {
        b.rect(lx, G - 5, lw, 4, RAGS[0]); b.rect(lx + 4, G - 8, lw - 8, 3, RAGS[1]);
        for (let xx = lx + 6; xx < lx + lw - 4; xx += 18) b.circle(xx, G - 5, 2, RAGS[2]);
      }
      for (const it of L.items) if (N(it.x - 30, it.x + it.w + 30)) drawItem(b, it, t);
      // la neige posée sur le sol dehors
      b.style(S_FLOOR);
      for (const [x0, x1, gy] of [[0, 512, G], [688, 1888, G], [8320, 9600, 216]]) if (N(x0, x1)) for (let xx = Math.max(x0, Math.floor(camX / 4) * 4 - 8); xx < Math.min(x1, camX + 660); xx += 4) {
        const h = 1 + (((xx * 13) >> 3) % 3 === 0 ? 1 : 0), top = groundTop(xx + 2, gy - 40);
        b.rect(xx, top - h + 1, 4, h, SHEET[(xx >> 2) % 5 === 0 ? 2 : 3]);
      }
      // le tapis de la galerie
      if (N(7040, 8160)) { b.rect(7060, G - 1, 1080, 1, RED[1]); }

      // ======== lumière en fx ========
      // dehors : étoiles et lune
      if (!S.dark && (N(0, 1920) || N(8320, 9600))) {
        fx.style({ blend: 'add', lit: false, z: 0.99 });
        for (const s of stars) if (N(s.x, s.x + 1)) fx.rect(s.x, s.y, s.big ? 2 : 1, 1, MOON, Math.sin(t * 2 + s.p) > 0.6 ? 0.35 : 0.85);
        for (const [mx, my] of [[300, 50], [9000, 60]]) if (N(mx - 20, mx + 20)) { fx.ellipse(mx, my, 12, 12, MOON, 0.85); fx.ellipse(mx + 4, my - 2, 9, 9, 0x101830, 0.0); fx.glow(mx, my, 44, COLD, 0.15); }
      }
      fx.style({ blend: 'add', lit: false, z: 0.405 });
      // flammes : torches, lanternes, cheminée, âtre, cierges, chandelles
      for (const [x, y, s, seed] of [[588, 186, 2, 1], [1037, 210, 2, 2], [1597, 210, 2, 3], [2956, 170, 2, 4], [4100, 146, 2, 5], [7300, 170, 2, 6], [7812, 170, 2, 7], [8796, 154, 2, 8], [10124, 206, 2, 9]]) {
        if (!N(x - 10, x + 10)) continue;
        flame(fx, x, y, s, t, seed); fx.glow(x, y - 3, 12, FIRE[1], 0.2);
      }
      if (N(2600, 2680)) { for (let i = 0; i < 6; i++) tongue(fx, 2614 + i * 10, G - 4, 12 + ((i * 5) % 7), 8, t, i * 3); fx.glow(2640, 290, 46, FIRE[0], 0.18); }
      if (N(3376, 3504)) {
        for (let i = 0; i < 9; i++) { const fxp = 3388 + i * 13, under = fxp > 3418 && fxp < 3462; tongue(fx, fxp, G - 4, under ? 7 : 12 + ((i * 5) % 8), under ? 6 : 9, t, i * 2); }
        fx.glow(3440, 286, 60, FIRE[0], 0.2);
        // la soupe du chaudron qui bouillonne, et la vapeur
        for (let i = 0; i < 3; i++) fx.rect(3432 + i * 6, 288 - (Math.floor(t * 8 + i) % 3), 2, 2, 0x80ff80, 0.4);
      }
      for (const it of L.items) {
        if (!(it.kind === 'candle' || it.kind === 'candelabra' || it.kind === 'desk') || !N(it.x - 10, it.x + 10)) continue;
        if (it.kind === 'candle') { fx.rect(it.x + 1, it.y - 10 - (Math.floor(t * 9 + it.x) % 2), 2, 3, FIRE[2], 0.9); fx.glow(it.x + 2, it.y - 9, 6, FIRE[1], 0.18); }
        else if (it.kind === 'desk') { fx.rect(it.x + 26, it.y - 24 - (Math.floor(t * 9) % 2), 2, 3, FIRE[2], 0.9); fx.glow(it.x + 27, it.y - 23, 8, FIRE[1], 0.2); }
        else { const cx = it.x + (it.w >> 1); for (const dx of [-6, 0, 5]) fx.rect(cx + dx, it.y - 43 - (Math.floor(t * 9 + dx) % 2), 2, 3, FIRE[2], 0.9); fx.glow(cx, it.y - 42, 10, FIRE[1], 0.2); }
      }
      if (N(2160, 2240)) for (let xx = 2174; xx < 2230; xx += 10) fx.rect(xx, 85 - (Math.floor(t * 9 + xx) % 2), 2, 3, FIRE[2], 0.9);
      // les vitraux : des rais de lumière colorée qui tombent en biais sur le sol de la chapelle
      if (N(4480, 5760)) {
        fx.style({ blend: 'add', lit: false, z: 0.417 });
        for (const [vx, vy, vw, vh, c] of [[4664, 72, 40, 96, 0xff4060], [4968, 72, 40, 96, 0x4070ff], [5304, 56, 56, 112, 0xffc040]]) {
          if (!N(vx - 80, vx + vw + 120)) continue;
          fx.band(vx + vw / 2, vy + vh / 2, vx + vw / 2 + 70, G, vw * 0.7, vw * 1.2, c, 0.08);
          fx.style({ blend: 'add', lit: false, z: 0.405 });
          fx.ellipse(vx + vw / 2 + 70, G + 1, vw * 0.7, 3, c, 0.2);
          fx.style({ blend: 'add', lit: false, z: 0.417 });
          fx.rect(vx, vy, vw, vh, c, 0.12);
        }
      }
      // les livres hantés : ils volent en boucle, les pages qui battent (paliers)
      if (N(6000, 7000)) {
        b.style(S_FLAT);
        for (const [bx, by, rx, ry, p] of BOOKS) {
          const a = t * 1.1 + p, x = Math.round(bx + Math.cos(a) * rx), y = Math.round(by + Math.sin(a * 2) * ry), flap = Math.floor(t * 8 + p) % 2;
          b.rect(x - 3, y - 1, 6, 3, RED[1]); b.rect(x - 1, y - 1, 2, 3, RED[0]);
          if (flap) { b.rect(x - 6, y - 4, 4, 3, SHEET[3]); b.rect(x + 2, y - 4, 4, 3, SHEET[3]); } else { b.rect(x - 6, y + 1, 4, 2, SHEET[2]); b.rect(x + 2, y + 1, 4, 2, SHEET[2]); }
        }
        fx.style({ blend: 'add', lit: false, z: 0.405 });
        for (const [bx, by, rx, ry, p] of BOOKS) { const a = t * 1.1 + p; fx.glow(Math.round(bx + Math.cos(a) * rx), Math.round(by + Math.sin(a * 2) * ry), 8, 0x80a0ff, 0.15); }
      }
      // la porte de la cave entrouverte : un souffle froid en sort
      if (S.door > 0 && N(10130, 10200)) { fx.style({ blend: 'alpha', lit: false, z: 0.4 }); fx.rect(10136, 232, Math.round(56 * S.door), G - 232, 0x020104, 0.95); }
      void SHADOW;
    },
    /** @param {any} r @param {number} t @param {number} camX */
    lights(r, t, camX) {
      L_CHAND.intensity = 0.5 * (0.85 + 0.15 * (Math.floor(t * 10) % 3) / 2);
      for (const l of [L_MOON1, L_MOON2, L_CHAND]) if (near(l.x - l.radius, l.x + l.radius, camX)) r.addLight(l);
    },
  };
}

/** la herse : levée (k 0) → baissée (k 1) ; les barreaux et les traverses glissent dans l'arche @param {any} b @param {any} f @param {number} k */
function drawGate(b, f, k) {
  const { x, y, h } = f, rise = Math.round((h - 6) * (1 - k)), bottom = y + h - rise;
  b.style(S_GATE);
  const top = y - 6, x0 = x - 14, x1 = x + f.w + 14;
  b.rect(x - 16, y, f.w + 32, h, ZPANTS[0]);                     // le passage sombre de l'arche (cache la dalle cuite)
  for (let xx = x0; xx < x1; xx += 6) { b.rect(xx, top, 2, bottom - top, IRON[2]); b.rect(xx, bottom - 3, 2, 3, STONE[3]); }
  for (let yy = bottom - 8; yy > top; yy -= 12) b.rect(x0, yy, x1 - x0, 2, IRON[1]);
}
