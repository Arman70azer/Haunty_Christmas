// Brief du niveau 1 écrit en PIXELS (monde 10240×360 = 16 écrans), converti en fractions pour refkit :
//   node plans/src/level1.px.mjs  puis  refkit.mjs plan --brief plans/briefs/level1.json --out plans/level1.json
//
// Les MURS et tout le décor de fond des salles sont sur le plan `play` (sans cast 'slab' : ils se voient mais ne
// bloquent pas) : ils défilent avec le sol, chaque zone commence pile à sa limite. `far` ne garde que le lointain
// (le ciel et la ville vus depuis la terrasse). Seules les formes `cast: 'slab'` font la collision (planGrid).
//
// Zones (x en px) : VIP 0 · piste 660 · bar 1300 · couloir 1940 · toilettes 2560 · étage 4480 · cuisine 7040 ·
// terrasse 8960 → SORTIE en haut de l'escalier de secours (x ≈ 10150).
// Palette : peu de tons, réutilisés d'une zone à l'autre (chaque ton ajoute une rampe).
import fs from 'node:fs';
const W = 10240, H = 360, G = 312;            // G : le haut du sol
const b = (x, y, w, h) => [+(x / W).toFixed(6), +(y / H).toFixed(5), +(w / W).toFixed(6), +(h / H).toFixed(5)];
const o = (pts) => pts.map(([x, y]) => [+(x / W).toFixed(6), +(y / H).toFixed(5)]);
const slab = (id, x, y, w, h, tone, extra = {}) => ({ id, plane: 'play', box: b(x, y, w, h), tone, form: 'relief', cast: 'slab', ...extra });
/** marche posée sur le sol : de `top` jusqu'au sol */
const step = (id, x, w, top, tone, extra = {}) => slab(id, x, top, w, G - top, tone, extra);
/** décor de salle (mur, meuble au mur) : plan play, ne bloque pas */
const wall = (id, x, y, w, h, tone, extra = {}) => ({ id, plane: 'play', box: b(x, y, w, h), tone, form: 'flat', cast: 'none', ...extra });
const lamp = (id, x, y, w, h, tone, emis = 110, extra = {}) => ({ id, plane: 'play', box: b(x, y, w, h), tone, role: 'light', emis, cast: 'none', ...extra });

// tons (réutilisés)
const T = {
  vip: '#3a1c34', dance: '#24183e', bar: '#2e2230', brick: '#222630', tile: '#4a5058', pale: '#b0b0c8',
  wood: '#5a3a24', woodDark: '#4a3428', metal: '#3a3a44', floor: '#3a3050', speaker: '#1e1a26', night: '#222630',
};

// rangées de bouteilles sur les étagères du bar
function bottles() {
  const tones = ['#1e5a2a', '#8ab0c0'];
  const out = []; let n = 0;
  for (let k = 0; k < 3; k++) for (let x = 1428; x < 1732; x += 9 + ((x * 7 + k * 13) % 5)) {
    const h = 12 + ((x + k * 5) % 3) * 3;
    out.push(wall(`btl${n}`, x, 174 + k * 24 - h, 5, h, tones[(n * 5 + k) % tones.length]));
    n++;
  }
  return out;
}
const cord = (id, x, y) => wall(id, x - 1, 14, 2, y - 14, T.metal);

const shapes = [
  { id: 'sky', plane: 'sky', box: [0, 0, 1, 1], tone: '#0a0614', form: 'flat' },
  // le lointain, vu seulement là où il n'y a pas de mur (la terrasse) : silhouettes de la ville
  { id: 'city', plane: 'far', outline: o([[0, 360], [0, 250], [400, 250], [400, 200], [900, 200], [900, 240], [1500, 240], [1500, 170], [1900, 170],
    [1900, 230], [2600, 230], [2600, 190], [3300, 190], [3300, 250], [4200, 250], [4200, 180], [4800, 180], [4800, 235], [5600, 235], [5600, 205],
    [6400, 205], [6400, 245], [7300, 245], [7300, 175], [8000, 175], [8000, 225], [8800, 225], [8800, 195], [9600, 195], [9600, 240], [10240, 240], [10240, 360]]),
    tone: T.night, form: 'flat', pattern: { kind: 'cells', cell: 0.016 } },

  // ===== murs des salles (plan play) =====
  wall('wallVip', 0, 14, 660, G - 14, T.vip, { pattern: { kind: 'panels', cell: 0.09 } }),
  wall('wainscot', 0, 236, 660, G - 236, T.wood, { pattern: { kind: 'panels', cell: 0.05 } }),
  wall('wainTop', 0, 234, 660, 3, T.woodDark),
  wall('wallDance', 660, 14, 640, G - 14, T.dance, { pattern: { kind: 'tiles', cell: 0.08 } }),
  wall('wallBar', 1300, 14, 640, G - 14, T.bar, { pattern: { kind: 'boards', cell: 0.04 } }),
  wall('wallCorr', 1940, 14, 620, G - 14, T.brick, { pattern: { kind: 'courses', cell: 0.035 } }),
  wall('wallWc', 2560, 14, 1920, G - 14, T.tile, { pattern: { kind: 'tiles', cell: 0.03 } }),
  wall('wcDado', 2560, 200, 1920, 3, T.metal),
  wall('wallFloor2', 4480, 14, 2560, G - 14, T.dance, { pattern: { kind: 'tiles', cell: 0.08 } }),
  wall('wallKitchen', 7040, 14, 1920, G - 14, T.tile, { pattern: { kind: 'tiles', cell: 0.04 } }),
  wall('kitchenBand', 7040, 236, 1920, G - 236, T.metal, { pattern: { kind: 'panels', cell: 0.05 } }),
  // terrasse : le mur du bâtiment s'arrête ; un muret au fond, la ville derrière
  wall('parapet', 8960, 262, 1280, G - 262, T.bar, { pattern: { kind: 'courses', cell: 0.03 } }),
  wall('buildingEdge', 8940, 14, 20, G - 14, T.brick),

  // ===== VIP =====
  cord('cordVip', 197, 120), lamp('vipLamp', 190, 120, 14, 22, '#ffb060'),
  // ===== piste =====
  lamp('neonA', 700, 50, 240, 5, '#ff40c8', 120),
  lamp('neonB', 1020, 50, 240, 5, '#40e0ff', 120),
  { id: 'ball', plane: 'play', box: b(950, 30, 24, 24), kind: 'ellipse', tone: '#b0b0c8', form: { kind: 'round', of: 'sphere' }, pattern: { kind: 'tiles', cell: 0.01 }, gloss: 0.8, cast: 'none' },
  wall('booth', 920, 240, 110, G - 240, T.speaker, { pattern: { kind: 'panels', cell: 0.01 } }),
  lamp('deck', 935, 236, 80, 5, '#ffd070', 100),
  // ===== bar =====
  wall('backbar', 1420, 150, 320, 74, T.bar),
  lamp('backGlow', 1424, 152, 312, 3, '#ffb060', 90),
  ...[0, 1, 2].map((k) => wall(`shelf${k}`, 1420, 174 + k * 24, 320, 3, T.wood)),
  ...bottles(),
  cord('cordBar1', 1485, 130), lamp('barLamp1', 1480, 130, 10, 12, '#ffd070', 110, { group: 'barlamp' }),
  cord('cordBar2', 1685, 130), lamp('barLamp2', 1680, 130, 10, 12, '#ffd070', 110, { group: 'barlamp' }),
  // ===== couloir : la porte du fond mène aux toilettes =====
  cord('cordMezz', 2175, 100), lamp('mezzLamp', 2170, 100, 10, 12, '#c0a0ff', 105),
  { id: 'wcDoor', plane: 'play', box: b(2500, 222, 52, G - 222), tone: '#1a2a20', role: 'opening', cast: 'none' },
  lamp('wcSign', 2506, 206, 40, 10, '#40ff80', 120),
  // ===== toilettes / loges =====
  ...[0, 1, 2, 3].map((k) => wall(`mirror${k}`, 2980 + k * 90, 196, 60, 44, T.pale)),
  ...[0, 1, 2, 3, 4].map((k) => wall(`cabin${k}`, 3440 + k * 64, 222, 44, G - 222, T.wood, { pattern: { kind: 'panels', cell: 0.01 } })),
  lamp('wcTube1', 2880, 26, 60, 3, '#e8f4fa', 115), lamp('wcTube2', 3560, 26, 60, 3, '#e8f4fa', 115), lamp('wcTube3', 4200, 26, 60, 3, '#e8f4fa', 115),
  // ===== étage : DJ, passerelles =====
  wall('booth2', 5350, 240, 120, G - 240, T.speaker, { pattern: { kind: 'panels', cell: 0.01 } }),
  lamp('deck2', 5365, 236, 90, 5, '#ff40c8', 100),
  lamp('neonC', 4720, 40, 200, 5, '#40e0ff', 120),
  lamp('neonD', 6400, 40, 200, 5, '#ff40c8', 120),
  // ===== cuisine =====
  wall('hood', 7600, 120, 240, 40, T.metal, { pattern: { kind: 'boards', cell: 0.01 } }),
  wall('coldRoom', 8380, 200, 70, G - 200, T.pale, { pattern: { kind: 'boards', cell: 0.008 } }),
  cord('cordK1', 7720, 70), lamp('kLamp1', 7715, 70, 10, 12, '#ffd070', 110),
  lamp('kTube', 8250, 26, 60, 3, '#e8f4fa', 115),
  // ===== terrasse : la porte du bâtiment, la SORTIE en haut de l'escalier de secours =====
  { id: 'terraceDoor', plane: 'play', box: b(8900, 222, 40, G - 222), tone: '#1a2a20', role: 'opening', cast: 'none' },
  lamp('terraceLamp', 9296, 118, 12, 14, '#ffb060', 110),
  wall('terracePole', 9301, 132, 2, 130, T.metal),
  { id: 'exitDoor', plane: 'play', box: b(10150, 144, 48, 72), tone: '#1a2a20', role: 'opening', cast: 'none' },
  lamp('exitSign', 10154, 124, 40, 12, '#40ff80', 125),

  // ===== ce sur quoi l'on marche =====
  slab('ground', 0, G, W, H - G, T.floor, { pattern: { kind: 'tiles', cell: 0.07 } }),
  // VIP, piste, bar, couloir
  slab('table', 304, 296, 64, G - 296, T.woodDark),
  step('spk1', 760, 40, 280, T.speaker, { pattern: { kind: 'cells', cell: 0.03 } }),
  step('spk2', 1112, 48, 280, T.speaker, { pattern: { kind: 'cells', cell: 0.03 } }),
  step('stool', 1360, 24, 288, T.wood),
  step('counter', 1400, 360, 272, T.wood, { pattern: 'boards' }),
  slab('mezz', 2080, 216, 200, 8, T.metal),
  // toilettes : cloisons basses à enjamber, une estrade carrelée
  step('wcWall1', 2800, 16, 280, T.tile),
  step('wcWall2', 3336, 16, 280, T.tile),
  step('wcStage', 3896, 304, 296, T.tile),
  // étage : escalier, trois passerelles avec deux trous, escalier sous le 2e trou, descente
  step('st1', 4520, 40, 288, T.metal), step('st2', 4560, 40, 264, T.metal), step('st3', 4600, 40, 240, T.metal), step('st4', 4640, 40, 216, T.metal),
  slab('walkA', 4680, 200, 424, 8, T.metal),
  step('spk3', 4800, 40, 280, T.speaker, { pattern: { kind: 'cells', cell: 0.03 } }),
  slab('walkB', 5160, 200, 536, 8, T.metal),
  step('up1', 5600, 40, 288, T.metal), step('up2', 5640, 40, 264, T.metal), step('up3', 5680, 40, 240, T.metal), step('up4', 5720, 40, 216, T.metal),
  slab('walkC', 5760, 200, 536, 8, T.metal),
  step('dn1', 6296, 40, 224, T.metal), step('dn2', 6336, 40, 248, T.metal), step('dn3', 6376, 40, 272, T.metal), step('dn4', 6416, 40, 288, T.metal),
  step('spk4', 6696, 48, 280, T.speaker, { pattern: { kind: 'cells', cell: 0.03 } }),
  // cuisine : caisses, fût, plan de travail inox, étagère haute
  step('crate1', 7200, 32, 288, T.wood), step('crate2', 7232, 32, 264, T.wood),
  step('keg1', 7416, 24, 280, T.woodDark),
  step('prep', 7600, 240, 280, T.metal, { pattern: 'boards' }),
  step('crate3', 7960, 32, 280, T.wood),
  slab('shelfK', 8000, 248, 200, 8, T.metal),
  step('crate4', 8600, 32, 288, T.wood), step('crate5', 8632, 32, 264, T.wood), step('crate6', 8664, 32, 288, T.wood),
  // terrasse : bancs, jardinière, escalier de secours jusqu'au palier de la SORTIE
  step('bench1', 9152, 48, 296, T.woodDark),
  step('planter', 9424, 24, 288, T.woodDark),
  step('fe1', 9696, 40, 288, T.metal), step('fe2', 9736, 40, 264, T.metal), step('fe3', 9776, 40, 240, T.metal), step('fe4', 9816, 40, 216, T.metal),
  slab('landing', 9856, 216, 384, 8, T.metal),

  // premier plan : la poutre du plafond (dedans) ; dehors, rien
  { id: 'truss', plane: 'fore', outline: o([[0, 0], [8960, 0], [8960, 14], [7600, 18], [6000, 12], [4400, 18], [2800, 12], [1900, 18], [1300, 12], [700, 18], [0, 12]]), tone: '#0c0810', form: 'relief', edge: { kind: 'chip', amp: 0.008, cell: 0.03 } },
];

const L = (x, y, color, radius = 0.5) => ({ x: x / W, y: y / H, radius, color, plane: 'play' });
const brief = {
  size: [640, 360], scene: [16, 1], start: [150 / W, G / H], planes: ['mid', 'far'], backdrop: true, seed: 101,
  shapes,
  light: {
    key: { azimuth: 90, elevation: 70, behind: false, color: '#8a78d0', intensity: 0.7 },
    fill: { near: 0.5, far: 0.55 },
    haze: { color: '#2a1840', from: 0.3, to: 0.7 },
    // l'ordre compte : scene.js anime les néons de la piste (1, 2) et garde fixe le panneau vert (7)
    lamps: [
      L(197, 131, '#ffb060'), L(820, 54, '#ff40c8'), L(1140, 54, '#40e0ff'), L(975, 238, '#ffd070', 0.32),
      L(1485, 136, '#ffd070'), L(1685, 136, '#ffd070'), L(2175, 106, '#c0a0ff'), L(2526, 212, '#40ff80'),
      L(2910, 30, '#e8f4fa'), L(3590, 30, '#e8f4fa'), L(4230, 30, '#e8f4fa'),
      L(4820, 44, '#40e0ff'), L(5410, 238, '#ff40c8', 0.32), L(6500, 44, '#ff40c8'),
      L(7720, 76, '#ffd070'), L(8280, 30, '#e8f4fa'),
      L(9302, 125, '#ffb060'), L(10174, 130, '#40ff80', 0.2),
    ],
    mirrors: [],
  },
  motion: [],
  regions: [
    { name: 'vip', box: b(0, 0, 660, H), shape: 'wallVip' },
    { name: 'dance', box: b(660, 0, 640, H), shape: 'wallDance' },
    { name: 'bar', box: b(1300, 0, 640, H), shape: 'wallBar' },
    { name: 'corridor', box: b(1940, 0, 620, H), shape: 'wallCorr' },
    { name: 'toilets', box: b(2560, 0, 1920, H), shape: 'wallWc' },
    { name: 'floor2', box: b(4480, 0, 2560, H), shape: 'wallFloor2' },
    { name: 'kitchen', box: b(7040, 0, 1920, H), shape: 'wallKitchen' },
    { name: 'terrace', box: b(8960, 0, 1280, H), shape: 'parapet' },
  ],
};
fs.writeFileSync(new URL('../briefs/level1.json', import.meta.url), JSON.stringify(brief, null, 1));
console.log('brief écrit');
