// @ts-check
// Petits outils d'animation communs aux personnages posés à la main.

/** palier tenu : arrondit v au pas `q` (les petits mouvements avancent par crans, comme une animation dessinée) */
export const held = (/** @type {number} */ v, /** @type {number} */ q) => Math.round(v / q) * q;
/** rapproche a de b (mélange de pose sur quelques ticks) */
export const toward = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ k) => (Number.isNaN(a) || Number.isNaN(b) ? b : a + (b - a) * k);
/** 0 → 1 en douceur */
export const ease = (/** @type {number} */ x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
/** remet une pose de biped à zéro (ce que le cycle de course laisse : squash, rebond, pieds posés, mains…) @param {any} p */
export function neutralPose(p) {
  p.legs = 'stand'; p.look = 0; p.seat = NaN; p.sy = 1; p.bob = 0; p.dx = 0; p.air = 0; p.toe = 0; p.yaw = NaN;
  p.feet.fill(NaN); p.hands.fill(NaN); p.crouch = 0; p.lean = 0; p.blink = 0; p.breath = 0; p.bow = 0; p.nod = 0;
}
