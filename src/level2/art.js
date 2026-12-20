// @ts-check
// Niveau 2 « Château normand » : couleurs des personnages et des accessoires (rampes sombre → clair).
// Les valeurs sont planifiées : jean sombre, pull vif (l'accent qui se détache de la pierre froide), peau mate,
// cheveux noirs d'une teinte à part ; les monstres dans des teintes « surnaturelles » (vert-gris, bleu, blanc, ombre).
import { rampFrom } from '../../engine/pixelcore.js';

// Inès : peau mate, cheveux noirs, pull framboise, jean bleu, baskets blanches
export const SKIN = rampFrom([0x2a140a, 0x6a3a22, 0xa66a44, 0xcf9466, 0xe8b88a], 4);
export const HAIR = rampFrom([0x060408, 0x16121c, 0x2c2634], 4);
export const SWEATER = rampFrom([0x3a0820, 0x8c1a48, 0xd0386c, 0xf47ca0], 4);
export const JEANS = rampFrom([0x101a34, 0x24386a, 0x3e5c9c, 0x6a8cc8], 4);

// le zombie : peau gris-vert, chemise en loques brune, pantalon sombre
export const ZSKIN = rampFrom([0x1a2414, 0x3e5236, 0x6e8460, 0xa0b48c], 4);
export const RAGS = rampFrom([0x24160c, 0x4e3420, 0x7a5636, 0xa88058], 4);   // aussi le bois du château
export const ZPANTS = rampFrom([0x0e0c14, 0x24202c, 0x403a48], 4);

// le djinn : peau bleue, ceinture et bijoux d'or, gilet violet
export const DSKIN = rampFrom([0x0c1a3e, 0x1e4088, 0x3a74cc, 0x7ab4f4], 4);
export const DCLOTH = rampFrom([0x2a0e3a, 0x5a2478, 0x8c48b0], 4);
export const GOLDR = rampFrom([0x4a3008, 0x9a6c14, 0xe0b040, 0xfae49a], 4);

// le fantôme : drap blanc bleuté (aussi les baskets d'Inès, la tasse de café, la cire des cierges)
export const SHEET = rampFrom([0x5a6478, 0x9aa6bc, 0xd4dcea, 0xf6f8fc], 4);

// la bête d'ombre : presque noire, un reflet violacé
export const SHADOW = rampFrom([0x040208, 0x120c1c, 0x2a1e38], 4);

// le château : pierre, fer, rouge des tentures, lierre, flamme
export const STONE = rampFrom([0x1c1c24, 0x3a3a48, 0x62626e, 0x9090a0], 4);
export const IRON = rampFrom([0x0e0e14, 0x2a2a34, 0x54545e], 4);
export const RED = rampFrom([0x3a0808, 0x7c1414, 0xc02828], 4);
export const IVY = rampFrom([0x0a1e0e, 0x1e4626, 0x3a7a3e], 4);
export const FLAME = rampFrom([0x8a2a04, 0xe07018, 0xffc850], 4);

export const OUTLINE = 0x0a0810;
// toutes les couleurs des sprites et accessoires dessinés en direct (gardées dans la palette du niveau)
export const RAMPS = [SKIN, HAIR, SWEATER, JEANS, ZSKIN, RAGS, ZPANTS, DSKIN, DCLOTH, GOLDR, SHEET, SHADOW, STONE, IRON, RED, IVY, FLAME];
// la vignette du niveau 2 (sélection) : Inès (sa bougie prend la cire blanche de Karl, la flamme est en fx)
export const THUMB_RAMPS = [SKIN, HAIR, SWEATER, JEANS];
