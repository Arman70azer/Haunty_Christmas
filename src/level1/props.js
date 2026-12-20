// @ts-check
// Accessoires dessinés en direct (éclairés par les lampes) : bouteilles autour du canapé, et la porte de sortie (le déclencheur de fin).
import { makeStyle } from '../../engine/pixelcore.js';
import { BOTTLE_G, BOTTLE_B, GLASS, BOOZE, TIE } from './art.js';

// devant la couche cuite du jeu (z 0,42), derrière les personnages (0,36–0,38)
const S_PROP = makeStyle({ z: 0.41, occ: 0, emis: 0, emisGI: null, outline: 0x0a0810, shade: 'round' });

// bouteilles : x, couchée ?, brune ?, hauteur d'où chercher le support (le y vient de la grille : posées sur ce qu'elles touchent)
// autour du canapé (x 86–214), sur la table basse (x 300–364), sur le comptoir du bar (x 1400–1760)
const BOTTLES = [
  [70, 0, 0, 250], [82, 1, 1, 250], [224, 0, 1, 250], [238, 1, 0, 250], [252, 0, 0, 250], [266, 1, 1, 250],
  [310, 0, 1, 280], [322, 0, 0, 280], [340, 1, 0, 280], [354, 0, 1, 280], [140, 1, 0, 250], [120, 0, 1, 250],
  [600, 1, 1, 250], [905, 1, 0, 250], [1412, 0, 0, 200], [1560, 0, 1, 200], [1745, 1, 0, 200],
];
// verres renversés : x, hauteur d'où chercher le support
const CUPS = [[160, 250], [330, 280], [1500, 200], [1620, 200]];

export const S_COUCH = makeStyle({ z: 0.414, occ: 0, emis: 0, emisGI: null, outline: 0x0a0810, shade: 'round' });

// le canapé du réveil (x 86–214, posé sur le sol à y 312, assise à y ≈ 305 : la hauteur SEAT de la cinématique), velours rouge
/** @param {any} b @param {number} [ox] décalage x @param {number} [oy] décalage y (la vignette de la sélection le dessine ailleurs) */
export function drawCouch(b, ox = 0, oy = 0) {
  b.rect(92 + ox, 278 + oy, 116, 28, TIE[1]);                 // dossier
  b.rect(92 + ox, 278 + oy, 116, 3, TIE[3]);
  for (const x of [120, 150, 180]) b.rect(x + ox, 283 + oy, 1, 20, TIE[0]);   // capitons
  b.rect(98 + ox, 304 + oy, 104, 5, TIE[2]);                  // coussins d'assise
  b.rect(98 + ox, 304 + oy, 104, 1, TIE[3]);
  for (const x of [132, 166]) b.rect(x + ox, 304 + oy, 1, 5, TIE[0]);
  b.rect(94 + ox, 308 + oy, 112, 3, TIE[0]);                  // socle
  for (const x of [86, 200]) { b.rect(x + ox, 294 + oy, 14, 17, TIE[1]); b.rect(x + ox, 294 + oy, 14, 3, TIE[3]); }   // accoudoirs
  for (const x of [90, 206]) b.rect(x + ox, 311 + oy, 3, 1, 0x0a0810);
}

export const EXIT = { x: 10150, y: 144, w: 48, h: 72 };   // la porte de secours, en haut de l'escalier de la terrasse

/** @param {(x: number, fromY?: number) => number} groundTop */
export function createProps(groundTop) {
  const bottles = BOTTLES.map(([x, lying, brown, from]) => ({ x, lying, brown, y: groundTop(x, from) }));
  const cups = CUPS.map(([x, from]) => ({ x, y: groundTop(x, from) }));
  return {
    /** emprises posées au sol (pour le script de contrôle) */
    layout: [...bottles.map((q) => ({ kind: 'bottle', x: q.lying ? q.x - 7 : q.x - 2, w: q.lying ? 14 : 5, y: q.y })), ...cups.map((q) => ({ kind: 'cup', x: q.x - 3, w: 11, y: q.y }))],
    /** @param {any} r @param {number} t */
    draw(r, t) {
      const b = r.batch;
      b.style(S_COUCH);
      drawCouch(b);
      b.style(S_PROP);
      for (const { x, y, lying, brown } of bottles) {
        const R = brown ? BOTTLE_B : BOTTLE_G;
        if (lying) { b.rect(x - 7, y - 4, 10, 4, R[2]); b.rect(x + 3, y - 3, 4, 2, R[1]); }
        else { b.rect(x - 2, y - 11, 5, 11, R[2]); b.rect(x - 1, y - 15, 3, 4, R[1]); }
      }
      for (const { x, y } of cups) { b.rect(x - 3, y - 3, 6, 3, GLASS[2]); b.rect(x + 3, y - 1, 5, 1, BOOZE[2]); }
      void t;
    },
  };
}
