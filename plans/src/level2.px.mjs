// Brief du niveau 2 « Château normand » écrit en PIXELS (monde 10240×360 = 16 écrans), converti en fractions pour refkit :
//   node plans/src/level2.px.mjs  puis  refkit.mjs plan --brief plans/briefs/level2.json --out plans/level2.json
//
// Même méthode que le niveau 1 : murs et décor de fond des salles sur le plan `play` (form flat, cast none : ils se
// voient mais ne bloquent pas), `far` pour le lointain vu dehors (forêt, tours), seules les formes `cast: 'slab'` font
// la collision (planGrid). TOUT (x, y, w, h) est sur des multiples de 8 : la grille de collision fait 8 px.
//
// Zones (x en px) : forêt et pont-levis 0 · porterie 600 · cour 688 · grande salle 1920 · cuisines 3200 · chapelle 4480 ·
// bibliothèque 5760 · galerie des portraits 7040 · chemin de ronde 8320 (la poursuite) · escalier du donjon 9600 →
// porte de la CAVE (x ≈ 10136).
import fs from 'node:fs';
const W = 10240, H = 360, G = 312;            // G : le haut du sol
const b = (x, y, w, h) => [+(x / W).toFixed(6), +(y / H).toFixed(5), +(w / W).toFixed(6), +(h / H).toFixed(5)];
const o = (pts) => pts.map(([x, y]) => [+(x / W).toFixed(6), +(y / H).toFixed(5)]);
const slab = (id, x, y, w, h, tone, extra = {}) => ({ id, plane: 'play', box: b(x, y, w, h), tone, form: 'relief', cast: 'slab', ...extra });
/** bloc posé sur le sol : de `top` jusqu'au sol */
const step = (id, x, w, top, tone, extra = {}) => slab(id, x, top, w, G - top, tone, extra);
/** décor de salle (mur, meuble au mur) : plan play, ne bloque pas */
const wall = (id, x, y, w, h, tone, extra = {}) => ({ id, plane: 'play', box: b(x, y, w, h), tone, form: 'flat', cast: 'none', ...extra });
const lamp = (id, x, y, w, h, tone, emis = 110, extra = {}) => ({ id, plane: 'play', box: b(x, y, w, h), tone, role: 'light', emis, cast: 'none', ...extra });
const opening = (id, x, y, w, h) => ({ id, plane: 'play', box: b(x, y, w, h), tone: '#0c0a10', role: 'opening', cast: 'none' });

// tons (réutilisés : chaque ton ajoute une rampe)
const T = {
  stone: '#4a4a58', stoneDark: '#34343f', stoneWarm: '#54483e', wood: '#5a3a24', woodDark: '#3e2a1c',
  red: '#5a1418', burgundy: '#3a1c24', night: '#141a2c', forest: '#0e1c18', iron: '#2a2a34', floor: '#3a3844', plaster: '#6a5e50',
};

const shapes = [
  { id: 'sky', plane: 'sky', box: [0, 0, 1, 1], tone: '#080a18', form: 'flat' },
  // le lointain, vu seulement dehors (forêt, cour, chemin de ronde) : collines boisées et tours du château
  { id: 'hills', plane: 'far', outline: o([[0, 360], [0, 230], [500, 210], [1100, 236], [1800, 200], [2600, 226], [3400, 196], [4300, 230], [5200, 206],
    [6100, 236], [7000, 200], [7900, 228], [8800, 196], [9600, 224], [10240, 206], [10240, 360]]), tone: T.forest, form: 'flat', pattern: { kind: 'cells', cell: 0.02 } },
  { id: 'towers', plane: 'far', outline: o([[700, 360], [700, 150], [760, 150], [760, 120], [820, 120], [820, 150], [900, 150], [900, 200], [1500, 200], [1500, 110],
    [1540, 80], [1580, 110], [1580, 200], [1900, 200], [1900, 360]]), tone: T.night, form: 'flat', pattern: { kind: 'courses', cell: 0.02 } },
  { id: 'keepFar', plane: 'far', outline: o([[8300, 360], [8300, 170], [8700, 170], [8700, 130], [8760, 96], [8820, 130], [8820, 170], [9400, 170], [9400, 120], [9520, 120], [9520, 360]]),
    tone: T.night, form: 'flat', pattern: { kind: 'courses', cell: 0.02 } },

  // ===== murs (plan play) =====
  // porterie : la tour d'entrée et son arche (la herse se baisse dedans après l'intro)
  wall('gatehouse', 600, 40, 88, G - 40, T.stone, { pattern: { kind: 'courses', cell: 0.035 } }),
  opening('gateArch', 624, 216, 48, G - 216),
  // cour : la courtine au fond, crénelée (merlons dessinés par le décor vivant)
  wall('curtain', 688, 184, 1200, G - 184, T.stoneDark, { pattern: { kind: 'courses', cell: 0.03 } }),
  wall('keepFace', 1888, 40, 32, G - 40, T.stone, { pattern: { kind: 'courses', cell: 0.035 } }),
  // grande salle : pierre en bas, enduit au-dessus, une tenture rouge
  wall('wallHall', 1920, 14, 1280, G - 14, T.plaster, { pattern: { kind: 'panels', cell: 0.1 } }),
  wall('hallDado', 1920, 232, 1280, G - 232, T.stoneWarm, { pattern: { kind: 'courses', cell: 0.03 } }),
  wall('hearthHall', 2576, 184, 128, G - 184, T.stone, { pattern: { kind: 'courses', cell: 0.02 } }),
  opening('hearthMouth', 2600, 240, 80, G - 240),
  // cuisines : pierre nue, l'âtre géant
  wall('wallKitchen', 3200, 14, 1280, G - 14, T.stoneWarm, { pattern: { kind: 'courses', cell: 0.035 } }),
  wall('hearthK', 3344, 160, 192, G - 160, T.stone, { pattern: { kind: 'courses', cell: 0.02 } }),
  opening('hearthKMouth', 3376, 216, 128, G - 216),
  // chapelle : pierre claire, trois vitraux (des lumières colorées), l'abside
  wall('wallChapel', 4480, 14, 1280, G - 14, T.stone, { pattern: { kind: 'courses', cell: 0.04 } }),
  lamp('vitrail1', 4664, 72, 40, 96, '#c03050', 90), lamp('vitrail2', 4968, 72, 40, 96, '#3050c0', 90), lamp('vitrail3', 5304, 56, 56, 112, '#d0a030', 90),
  // bibliothèque : boiseries
  wall('wallLibrary', 5760, 14, 1280, G - 14, T.woodDark, { pattern: { kind: 'panels', cell: 0.06 } }),
  // galerie des portraits : enduit rouge sombre et lambris
  wall('wallGallery', 7040, 14, 1280, G - 14, T.burgundy, { pattern: { kind: 'panels', cell: 0.12 } }),
  wall('galDado', 7040, 248, 1280, G - 248, T.wood, { pattern: { kind: 'panels', cell: 0.05 } }),
  // chemin de ronde : dehors, sur la muraille ; le parapet crénelé au fond est dessiné par le décor vivant
  // escalier du donjon : la tour, pierre sombre
  wall('wallKeep', 9600, 14, 640, G - 14, T.stoneDark, { pattern: { kind: 'courses', cell: 0.035 } }),
  opening('keepDoor', 9608, 152, 40, 64),
  opening('cellarDoor', 10136, 232, 56, G - 232),

  // ===== lumières =====
  lamp('gateTorch', 584, 176, 8, 12, '#ffa040'),
  lamp('lantern1', 1032, 200, 10, 12, '#ffb060'), lamp('lantern2', 1592, 200, 10, 12, '#ffb060'),
  lamp('chandelier', 2176, 96, 48, 6, '#ffc860', 100),
  lamp('hallFire', 2608, 280, 64, 12, '#ff7020', 120),
  lamp('hallTorch', 2952, 160, 8, 12, '#ffa040'),
  lamp('kFire', 3392, 280, 96, 14, '#ff7020', 120),
  lamp('kTorch', 4096, 136, 8, 12, '#ffa040'),
  lamp('altarCandles', 5296, 256, 48, 4, '#ffd080', 100),
  lamp('libLamp1', 6192, 112, 10, 12, '#ffb060'), lamp('libLamp2', 6704, 112, 10, 12, '#ffb060'),
  lamp('galTorch1', 7296, 160, 8, 12, '#ffa040'), lamp('galTorch2', 7808, 160, 8, 12, '#ffa040'),
  lamp('rampTorch', 8792, 144, 8, 12, '#ffa040'),
  lamp('keepTorch', 10120, 200, 8, 12, '#ffa040'),

  // ===== ce sur quoi l'on marche =====
  slab('ground', 0, G, W, H - G, T.floor, { pattern: { kind: 'courses', cell: 0.05 } }),
  // la herse de la porterie : bloque le retour vers la forêt (pendant l'intro, le décor la montre levée)
  step('portcullis', 640, 16, 216, T.iron),
  // cour
  step('well', 904, 48, 280, T.stone),
  step('cart', 1168, 64, 280, T.wood),
  step('hay1', 1424, 40, 288, T.plaster), step('hay2', 1464, 40, 264, T.plaster),
  step('crateC', 1720, 32, 280, T.wood),
  // grande salle : deux longues tables, l'escalier de la tribune, la tribune
  step('table1', 2048, 160, 288, T.woodDark),
  step('table2', 2304, 160, 288, T.woodDark),
  step('st1', 2744, 40, 288, T.stoneWarm), step('st2', 2784, 40, 264, T.stoneWarm), step('st3', 2824, 40, 240, T.stoneWarm), step('st4', 2864, 40, 216, T.stoneWarm),
  slab('tribune', 2904, 216, 264, 8, T.woodDark),
  // cuisines : tonneaux, table de travail, étagère, caisses
  step('barrel1', 3600, 32, 280, T.wood), step('barrel2', 3632, 32, 256, T.wood),
  step('worktable', 3800, 160, 280, T.woodDark),
  slab('shelfK', 3992, 248, 160, 8, T.woodDark),
  step('crateK1', 4296, 32, 280, T.wood), step('crateK2', 4328, 32, 256, T.wood),
  // chapelle : bancs, estrade, autel
  step('pew1', 4624, 56, 296, T.woodDark), step('pew2', 4744, 56, 296, T.woodDark), step('pew3', 4864, 56, 296, T.woodDark), step('pew4', 4984, 56, 296, T.woodDark),
  step('dais', 5176, 256, 296, T.stone),
  step('altar', 5288, 64, 272, T.stone),
  // bibliothèque : escalier, deux mezzanines (un trou entre les deux), escalier de descente
  step('up1', 5840, 40, 288, T.wood), step('up2', 5880, 40, 264, T.wood), step('up3', 5920, 40, 240, T.wood), step('up4', 5960, 40, 216, T.wood),
  slab('mezzA', 6000, 208, 400, 8, T.woodDark),
  slab('mezzB', 6464, 208, 360, 8, T.woodDark),
  step('dn1', 6824, 40, 240, T.wood), step('dn2', 6864, 40, 264, T.wood), step('dn3', 6904, 40, 288, T.wood),
  // depuis le sol (tombée dans le trou, ou passée dessous), deux marches remontent sur l'escalier : pas de cul-de-sac
  step('up5', 6744, 40, 288, T.wood), step('up6', 6784, 40, 264, T.wood),
  // galerie : socle de statue, banquette, escalier vers le chemin de ronde
  step('plinth', 7440, 32, 272, T.stone),
  step('bench', 7680, 64, 296, T.burgundy),
  step('chest', 7904, 40, 288, T.woodDark),
  step('ru1', 8160, 40, 288, T.stone), step('ru2', 8200, 40, 264, T.stone), step('ru3', 8240, 40, 240, T.stone), step('ru4', 8280, 40, 216, T.stone),
  // chemin de ronde : la muraille elle-même, et ce qui encombre le passage (à sauter pendant la poursuite)
  step('rampart', 8320, 1280, 216, T.stone, { pattern: { kind: 'courses', cell: 0.04 } }),
  slab('rubble1', 8624, 192, 24, 24, T.stone),
  slab('cannon', 8912, 192, 48, 24, T.iron),
  slab('barrelR1', 9224, 184, 32, 32, T.wood),
  slab('rubble2', 9448, 192, 32, 24, T.stone),
  // escalier du donjon : on descend jusqu'à la porte de la cave
  step('kd1', 9600, 40, 240, T.stoneDark), step('kd2', 9640, 40, 264, T.stoneDark), step('kd3', 9680, 40, 288, T.stoneDark),

  // premier plan : les voûtes (dedans seulement)
  { id: 'vault', plane: 'fore', outline: o([[1920, 0], [8320, 0], [8320, 16], [7680, 12], [7040, 18], [6400, 12], [5760, 18], [5120, 10], [4480, 18], [3840, 12], [3200, 18], [2560, 12], [1920, 18]]), tone: '#0a080e', form: 'relief', edge: { kind: 'chip', amp: 0.008, cell: 0.03 } },
  { id: 'vaultKeep', plane: 'fore', outline: o([[9600, 0], [10240, 0], [10240, 14], [9920, 18], [9600, 14]]), tone: '#0a080e', form: 'relief', edge: { kind: 'chip', amp: 0.008, cell: 0.03 } },
];

const L = (x, y, color, radius = 0.5) => ({ x: x / W, y: y / H, radius, color, plane: 'play' });
const brief = {
  size: [640, 360], scene: [16, 1], start: [720 / W, G / H], planes: ['mid', 'far'], backdrop: true, seed: 202,
  shapes,
  light: {
    key: { azimuth: 100, elevation: 65, behind: false, color: '#6a78c0', intensity: 0.6 },
    fill: { near: 0.45, far: 0.5 },
    haze: { color: '#1a2038', from: 0.3, to: 0.7 },
    // l'ordre compte : scene.js garde fixes les vitraux (9, 10, 11) et fait vaciller les feux
    lamps: [
      L(588, 182, '#ffa040', 0.26), L(1037, 206, '#ffb060', 0.4), L(1597, 206, '#ffb060', 0.4),
      L(2200, 100, '#ffc860'), L(2640, 270, '#ff7020', 0.45), L(2956, 166, '#ffa040', 0.4),
      L(3440, 268, '#ff7020', 0.5), L(4100, 142, '#ffa040', 0.4), L(5320, 258, '#ffd080', 0.32),
      L(4684, 120, '#ff4060', 0.4), L(4988, 120, '#4070ff', 0.4), L(5332, 112, '#ffc040', 0.4),
      L(6197, 118, '#ffb060', 0.45), L(6709, 118, '#ffb060', 0.45),
      L(7300, 166, '#ffa040', 0.38), L(7812, 166, '#ffa040', 0.38),
      L(8796, 150, '#ffa040', 0.4), L(10124, 206, '#ffa040', 0.35),
    ],
    mirrors: [],
  },
  motion: [],
  regions: [
    { name: 'forest', box: b(0, 0, 600, H), shape: 'hills' },
    { name: 'gate', box: b(600, 0, 88, H), shape: 'gatehouse' },
    { name: 'court', box: b(688, 0, 1232, H), shape: 'curtain' },
    { name: 'hall', box: b(1920, 0, 1280, H), shape: 'wallHall' },
    { name: 'kitchen', box: b(3200, 0, 1280, H), shape: 'wallKitchen' },
    { name: 'chapel', box: b(4480, 0, 1280, H), shape: 'wallChapel' },
    { name: 'library', box: b(5760, 0, 1280, H), shape: 'wallLibrary' },
    { name: 'gallery', box: b(7040, 0, 1280, H), shape: 'wallGallery' },
    { name: 'rampart', box: b(8320, 0, 1280, H), shape: 'rampart' },
    { name: 'keep', box: b(9600, 0, 640, H), shape: 'wallKeep' },
  ],
};
fs.writeFileSync(new URL('../briefs/level2.json', import.meta.url), JSON.stringify(brief, null, 1));
console.log('brief écrit');
