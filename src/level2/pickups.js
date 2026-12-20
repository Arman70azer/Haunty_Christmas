// @ts-check
// Objets à ramasser dans le niveau 2 (les objets communs, platformer/pickups.js) :
//   cœur   rend un cœur
//   café   une tasse fumante : Inès court plus vite pendant BOOST_TIME s
// Souvent en récompense en hauteur : sur la tribune, l'étagère, l'autel, les mezzanines, les créneaux.
import { createPickups as createCommon } from '../platformer/pickups.js';
import { RED, SHEET, RAGS, SWEATER } from './art.js';
import { MAX_HEARTS } from './hero.js';

// x, hauteur d'où chercher le support
const HEARTS = [[1480, 200], [3040, 150], [4064, 200], [5320, 250], [6600, 150], [7920, 250], [8936, 150]];
const COFFEES = [[1200, 250], [2128, 250], [3880, 250], [4776, 250], [6240, 150], [7712, 250], [9064, 150]];
export const COFFEE_GLOW = 0xffc890;

/** la tasse de café (aussi l'icône du HUD) @param {any} b @param {number} x @param {number} y */
export function drawCoffee(b, x, y) {
  b.rect(x - 4, y + 4, 10, 1, SHEET[1]);                                            // la soucoupe
  b.rect(x - 3, y - 3, 7, 7, SHEET[3]); b.rect(x + 3, y - 3, 1, 7, SHEET[1]); b.rect(x - 3, y + 3, 7, 1, SHEET[2]);
  b.rect(x - 2, y - 3, 5, 2, RAGS[1]); b.rect(x - 1, y - 3, 2, 1, RAGS[2]);          // le café
  b.rect(x + 4, y - 1, 2, 1, SHEET[2]); b.rect(x + 5, y, 1, 2, SHEET[2]); b.rect(x + 4, y + 2, 2, 1, SHEET[2]);   // l'anse
  // la vapeur : deux volutes figées (le halo du ramassable la fait vivre)
  b.rect(x - 1, y - 6, 1, 2, SHEET[2]); b.rect(x, y - 8, 1, 2, SHEET[2]); b.rect(x + 2, y - 7, 1, 2, SHEET[2]);
}

/** @param {(x: number, fromY?: number) => number} groundTop */
export function createPickups(groundTop) {
  return createCommon(groundTop, {
    hearts: HEARTS, drinks: COFFEES, maxHearts: MAX_HEARTS, heart: [RED[1], RED[3], SWEATER[3]], heartDark: [RED[0], RED[2]],
    drinkGlow: COFFEE_GLOW, drawDrink: drawCoffee,
  });
}
