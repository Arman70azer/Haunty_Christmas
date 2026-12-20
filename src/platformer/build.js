// @ts-check
// La construction d'un niveau de plateformes depuis son plan (même câblage que la page "game" de pixelcore) :
// UN plan donne l'image et la collision (planGrid sur les formes cast:'slab' du play), blockoutScene peint le reste,
// groundStage peint les tuiles solides. Le résultat est gardé : un niveau ne se construit qu'une fois.
import { blockoutScene, bakeScene, planGrid, createTilemap, buildPalette, registerPalette, withUrlEnv, hexToLinear } from '../../engine/pixelcore.js';
import { groundStage } from './ground.js';

const W = 640, H = 360;

/**
 * @param {any} plan le plan du niveau (plans/levelN.json)
 * @param {{ key: string, ramps: number[][], spare: number }} o key = nom de la palette ; ramps = couleurs des sprites ;
 *   spare = nombre de couleurs de palette laissées aux sprites (le décor prend le reste)
 */
export function buildLevel(plan, o) {
  const isSlab = (/** @type {any} */ s) => s.plane === 'play' && s.material?.cast === 'slab';
  const B = blockoutScene(plan, { view: [W, H], figures: false, spare: o.spare });
  const ART = blockoutScene({ ...plan, shapes: plan.shapes.filter((/** @type {any} */ s) => !isSlab(s)) }, { view: [W, H], figures: false, spare: o.spare });
  // les dalles solides en px monde : le décor vivant redessine leur façade sur leur boîte
  const SLABS = plan.shapes.filter(isSlab).map((/** @type {any} */ s) => {
    const [bx, by, bw, bh] = s.shape.box;
    return { id: s.id, x: Math.round(bx * B.size[0]), y: Math.round(by * B.size[1]), w: Math.round(bw * B.size[0]), h: Math.round(bh * B.size[1]) };
  });
  const GRID = planGrid(plan, [W, H], { slopes: true });
  const MAP = createTilemap(GRID, { inset: 15 });
  const groundShape = plan.shapes.find((/** @type {any} */ s) => s.id === 'ground');
  const GROUND = plan.palette.ramps[groundShape.material.ramp];
  const ground = groundStage(GROUND, Math.min(GROUND.length - 2, Math.max(1, groundShape.material.body ?? 2)));
  registerPalette(o.key, buildPalette({ colors: B.colors, ramps: o.ramps }));
  const ENV = withUrlEnv(B.stack.apply({ ...B.env, palette: o.key, bloom: { halo: 0 }, lights: { dither: 0.02 } }));
  const LIGHTS = B.lamps.map((/** @type {any} */ l, /** @type {number} */ i) => ({ name: `${o.key}lamp${i}`, ...l, color: hexToLinear(l.color), kind: 'point', intensity: 1 }));
  const base = LIGHTS.map((/** @type {any} */ l) => l.intensity);
  /** le haut du sol sous x (px monde), en partant d'en haut @param {number} x @param {number} [fromY] */
  const groundTop = (x, fromY = 0) => {
    const tx = Math.max(0, Math.min(GRID.w - 1, Math.floor(x / 8)));
    for (let ty = Math.max(1, Math.floor(fromY / 8)); ty < GRID.h; ty++) if (GRID.kinds[ty * GRID.w + tx] && !GRID.kinds[(ty - 1) * GRID.w + tx]) return ty * 8;
    return GRID.pxH - 8;
  };
  /** @type {any} */ let baked = null;
  return {
    B, GRID, MAP, ENV, LIGHTS, base, groundTop, SLABS, key: o.key,
    bake() { return (baked ??= bakeScene({ grid: GRID, layers: B.stack.layers, stages: [...ART.stages, ground], view: [W, H], size: B.size, seed: B.seed })); },
  };
}
