// @ts-check
// Objets à ramasser dans le niveau 1 (les objets communs, platformer/pickups.js) :
//   cœur      rend un cœur
//   boisson   canette énergisante : il court plus vite pendant BOOST_TIME s
// Souvent en récompense : sur une passerelle, un comptoir, une étagère.
import { createPickups as createCommon } from '../platformer/pickups.js';
import { CP_RED, TIE, PARTY, POLE, SHIRT } from './art.js';
import { MAX_HEARTS } from './hero.js';

// x, hauteur d'où chercher le support
const HEARTS = [[2180, 150], [3990, 250], [5420, 150], [6120, 150], [8100, 200], [9180, 250], [10000, 150]];
const DRINKS = [[1560, 200], [2900, 250], [4900, 150], [6560, 250], [7248, 200], [8648, 200], [9560, 250]];

/** @param {(x: number, fromY?: number) => number} groundTop */
export function createPickups(groundTop) {
  return createCommon(groundTop, {
    hearts: HEARTS, drinks: DRINKS, maxHearts: MAX_HEARTS, heart: CP_RED, heartDark: TIE, drinkGlow: 0x40ff80,
    drawDrink(b, x, y) {
      // une canette verte, bandeau clair et éclair, opercule métallique
      b.rect(x - 3, y - 5, 7, 11, PARTY[1][2]); b.rect(x - 3, y - 5, 1, 11, PARTY[1][3]); b.rect(x + 3, y - 5, 1, 11, PARTY[1][1]);
      b.rect(x - 3, y - 7, 7, 2, POLE[2]); b.rect(x - 2, y - 8, 5, 1, POLE[3]); b.rect(x - 3, y + 6, 7, 1, POLE[2]);
      b.rect(x - 3, y - 2, 7, 4, SHIRT[3]);
      b.rect(x, y - 2, 2, 1, PARTY[1][1]); b.rect(x - 1, y - 1, 2, 1, PARTY[1][1]); b.rect(x, y, 2, 1, PARTY[1][1]); b.rect(x - 1, y + 1, 1, 1, PARTY[1][1]);
    },
  });
}
