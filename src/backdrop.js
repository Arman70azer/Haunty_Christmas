// @ts-check
// Un décor éclairé construit depuis un plan (plans/*.json, généré par refkit.mjs depuis plans/briefs/*.json).
// Même recette que la page "ui" de pixelcore : blockout du plan → palette → bake → lampes du plan en lumières.
// Le bake est fait une fois puis réutilisé à chaque retour dans la scène.
import { blockoutScene, bakeScene, buildPalette, registerPalette, withUrlEnv, planShapeBox, hexToLinear } from '../engine/pixelcore.js';

/**
 * @param {string} name  nom de palette unique
 * @param {any} plan
 * @param {{ ramps?: ArrayLike<number>[] }} [o] rampes de sprites dessinés en direct sur ce décor (gardées en palette)
 */
export function makeBackdrop(name, plan, o = {}) {
  const [W, H] = plan.size;
  // des sprites en direct : le décor laisse leurs couleurs libres dans la palette (40 par défaut)
  const spare = o.ramps ? Math.max(40, o.ramps.reduce((n, r) => n + r.length, 0)) : undefined;
  const B = blockoutScene(plan, { view: [W, H], ...(spare ? { spare } : {}) });
  registerPalette(name, buildPalette({ colors: B.colors, ...(o.ramps ? { ramps: o.ramps } : {}) }));
  const ENV = withUrlEnv(B.stack.apply({ ...B.env, palette: name, bloom: { halo: 0 }, lights: { dither: 0.02 } }));
  // lampes du plan → lumières ponctuelles (couleur en rgb LINÉAIRE) ; douce sur une vitre ou une ouverture
  const lights = B.lamps.map((/** @type {any} */ l, /** @type {number} */ i) => {
    const [w, h] = B.layerBox[l.layer], on = [0, 0];
    for (const s of /** @type {any[]} */ (plan.shapes)) {
      const b = B.layerOf[s.plane] === l.layer && !s.figure && planShapeBox(s.shape), u = b && l.x / w - b[0], v = b && l.y / h - b[1];
      if (b && u >= 0 && u <= b[2] && v >= 0 && v <= b[3]) on[/light|opening/.test(s.role) ? 0 : 1]++;
    }
    const soft = on[0] && on[1];
    return { name: `${name}${i + 1}`, ...l, color: hexToLinear(l.color), kind: 'point', ...(soft ? { soft: true, intensity: 0.3 } : {}) };
  });
  // intensité de base de chaque lumière : les scènes la modulent (scintillement, verrou) sans la perdre
  const base = lights.map((/** @type {any} */ l) => l.intensity ?? 1);
  /** @type {any} */ let baked = null;
  return {
    B, ENV, lights, base,
    camera: { x: B.first[0], y: B.first[1] },
    /** @param {any} app */
    enter(app) {
      baked ??= bakeScene({ layers: B.stack.layers, stages: B.stages, view: [W, H], size: B.size, seed: B.seed });
      app.renderer.setEnvironment(ENV);
      app.renderer.preloadPalette(name);
      app.setLayers(baked);
    },
  };
}

/**
 * Scintillement en paliers tenus (pas de sinus privé) : fonction pure du temps, période de 0.1 s.
 * @param {number} t secondes @param {number} seed @param {number} amount 0..1
 */
export function flicker(t, seed, amount) {
  const step = Math.floor(t * 10);
  let h = (step * 374761393 + seed * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  const r = ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  return 1 - amount + amount * r;
}

/** @param {string} url */
export async function loadPlan(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`plan introuvable : ${url}`);
  return res.json();
}
