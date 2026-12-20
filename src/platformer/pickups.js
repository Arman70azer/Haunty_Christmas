// @ts-check
// Objets à ramasser, communs aux niveaux :
//   cœur    rend un cœur (seulement s'il en manque : sinon il reste là pour plus tard)
//   boost   (boisson énergisante, café…) : course plus rapide pendant un moment ; le niveau donne son dessin
// Posés par x seul (le y vient de la grille, comme le décor), ils flottent un peu au-dessus de leur support et
// brillent (halo fx) pour se voir de loin.
import { makeStyle } from '../../engine/pixelcore.js';

const S_PICK = makeStyle({ z: 0.37, occ: 0, emis: 40, emisGI: null, outline: 0x0a0810, shade: 'flat' });
const HEART_GLOW = 0xff4060;

/**
 * @param {(x: number, fromY?: number) => number} groundTop
 * @param {{ hearts: number[][], drinks: number[][], maxHearts: number, heart: number[], heartDark: number[],
 *   drinkGlow: number, drawDrink: (b: any, x: number, y: number) => void }} o
 *   hearts / drinks : [x, hauteur d'où chercher le support] ; heart / heartDark : rampes du cœur
 */
export function createPickups(groundTop, o) {
  const list = [
    ...o.hearts.map(([x, from]) => ({ kind: 'heart', x, y: groundTop(x, from) - 10, taken: false })),
    ...o.drinks.map(([x, from]) => ({ kind: 'drink', x, y: groundTop(x, from) - 10, taken: false })),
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
          if (p.kind === 'heart' && hero.hearts >= o.maxHearts) continue;   // plein : il reste là
          p.taken = true;
          return p;
        }
      }
      return null;
    },
    /** @param {any} r @param {number} camX */
    draw(r, camX) {
      const b = r.batch, fx = r.fx, C = o.heart, D = o.heartDark;
      for (const p of list) {
        if (p.taken || p.x < camX - 20 || p.x > camX + 660) continue;
        const bob = Math.round(Math.sin(t * 3 + p.x) * 1.5), x = p.x, y = p.y + bob;
        fx.style({ blend: 'add', lit: false, z: 0.372 });
        fx.glow(x, y, 12, p.kind === 'heart' ? HEART_GLOW : o.drinkGlow, 0.25 + 0.1 * Math.sin(t * 5 + p.x));
        b.style(S_PICK);
        if (p.kind === 'heart') {
          // un cœur de 9 × 8, reflet en haut à gauche
          b.rect(x - 4, y - 4, 3, 2, C[1]); b.rect(x + 1, y - 4, 3, 2, C[1]);
          b.rect(x - 5, y - 3, 11, 3, C[1]); b.rect(x - 4, y, 9, 1, C[1]);
          b.rect(x - 3, y + 1, 7, 1, C[1]); b.rect(x - 2, y + 2, 5, 1, D[1]); b.rect(x - 1, y + 3, 3, 1, D[1]);
          b.rect(x - 3, y - 3, 2, 1, C[2]);
        } else o.drawDrink(b, x, y);
      }
    },
  };
}
