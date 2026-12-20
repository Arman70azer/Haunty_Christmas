// @ts-check
// Objets à ramasser dans le niveau 1 :
//   cœur      rend un cœur (seulement s'il en manque : sinon il reste là pour plus tard)
//   boisson   canette énergisante : il court plus vite pendant BOOST_TIME s
// Posés par x seul (le y vient de la grille, comme le décor), ils flottent un peu au-dessus de leur support et
// brillent (halo fx) pour se voir de loin. Souvent en récompense : sur une passerelle, un comptoir, une étagère.
import { makeStyle } from '../../engine/pixelcore.js';
import { CP_RED, TIE, PARTY, POLE, SHIRT } from './art.js';
import { MAX_HEARTS } from './hero.js';

const S_PICK = makeStyle({ z: 0.37, occ: 0, emis: 40, emisGI: null, outline: 0x0a0810, shade: 'flat' });
const HEART_GLOW = 0xff4060, CAN_GLOW = 0x40ff80;

// x, hauteur d'où chercher le support
const HEARTS = [[2180, 150], [3990, 250], [5420, 150], [6120, 150], [8100, 200], [9180, 250], [10000, 150]];
const DRINKS = [[1560, 200], [2900, 250], [4900, 150], [6560, 250], [7248, 200], [8648, 200], [9560, 250]];

/** @param {(x: number, fromY?: number) => number} groundTop */
export function createPickups(groundTop) {
  const list = [
    ...HEARTS.map(([x, from]) => ({ kind: 'heart', x, y: groundTop(x, from) - 10, taken: false })),
    ...DRINKS.map(([x, from]) => ({ kind: 'drink', x, y: groundTop(x, from) - 10, taken: false })),
  ];
  let t = 0;
  return {
    list,
    reset() { for (const p of list) p.taken = false; },
    /**
     * Ramassage au contact. Renvoie l'objet pris (ou null).
     * @param {number} dt @param {any} hero
     */
    update(dt, hero) {
      t += dt;
      const hb = hero.box();
      for (const p of list) {
        if (p.taken) continue;
        if (hb.x < p.x + 6 && hb.x + hb.w > p.x - 6 && hb.y < p.y + 6 && hb.y + hb.h > p.y - 8) {
          if (p.kind === 'heart' && hero.hearts >= MAX_HEARTS) continue;   // plein : il reste là
          p.taken = true;
          return p;
        }
      }
      return null;
    },
    /** @param {any} r @param {number} camX */
    draw(r, camX) {
      const b = r.batch, fx = r.fx;
      for (const p of list) {
        if (p.taken || p.x < camX - 20 || p.x > camX + 660) continue;
        const bob = Math.round(Math.sin(t * 3 + p.x) * 1.5), x = p.x, y = p.y + bob;
        fx.style({ blend: 'add', lit: false, z: 0.372 });
        fx.glow(x, y, 12, p.kind === 'heart' ? HEART_GLOW : CAN_GLOW, 0.25 + 0.1 * Math.sin(t * 5 + p.x));
        b.style(S_PICK);
        if (p.kind === 'heart') {
          // un cœur de 9 × 8, reflet en haut à gauche
          b.rect(x - 4, y - 4, 3, 2, CP_RED[1]); b.rect(x + 1, y - 4, 3, 2, CP_RED[1]);
          b.rect(x - 5, y - 3, 11, 3, CP_RED[1]); b.rect(x - 4, y, 9, 1, CP_RED[1]);
          b.rect(x - 3, y + 1, 7, 1, CP_RED[1]); b.rect(x - 2, y + 2, 5, 1, TIE[1]); b.rect(x - 1, y + 3, 3, 1, TIE[1]);
          b.rect(x - 3, y - 3, 2, 1, CP_RED[2]);
        } else {
          // une canette verte, bandeau clair et éclair, opercule métallique
          b.rect(x - 3, y - 5, 7, 11, PARTY[1][2]); b.rect(x - 3, y - 5, 1, 11, PARTY[1][3]); b.rect(x + 3, y - 5, 1, 11, PARTY[1][1]);
          b.rect(x - 3, y - 7, 7, 2, POLE[2]); b.rect(x - 2, y - 8, 5, 1, POLE[3]); b.rect(x - 3, y + 6, 7, 1, POLE[2]);
          b.rect(x - 3, y - 2, 7, 4, SHIRT[3]);
          b.rect(x, y - 2, 2, 1, PARTY[1][1]); b.rect(x - 1, y - 1, 2, 1, PARTY[1][1]); b.rect(x, y, 2, 1, PARTY[1][1]); b.rect(x - 1, y + 1, 1, 1, PARTY[1][1]);
        }
      }
    },
  };
}
