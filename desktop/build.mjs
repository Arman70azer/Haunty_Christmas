// Prépare la version bureau : copie le jeu (seulement ce qu'il charge) dans desktop/game, puis lance electron-builder.
//   node build.mjs              copie + installateur et .exe portable dans desktop/dist
//   node build.mjs --copy-only  copie seulement (pour « npm start »)
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.resolve(HERE, '..');
const OUT = path.join(HERE, 'game');

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
// ce que la page charge : la page, le point d'entrée, le moteur, le code du jeu, les plans compilés (pas leurs sources)
for (const f of ['index.html', 'main.js']) fs.copyFileSync(path.join(GAME, f), path.join(OUT, f));
for (const d of ['engine', 'src']) fs.cpSync(path.join(GAME, d), path.join(OUT, d), { recursive: true });
fs.mkdirSync(path.join(OUT, 'plans'));
for (const f of fs.readdirSync(path.join(GAME, 'plans'))) if (f.endsWith('.json')) fs.copyFileSync(path.join(GAME, 'plans', f), path.join(OUT, 'plans', f));
console.log('jeu copié dans', OUT);

if (!process.argv.includes('--copy-only')) execSync('npx electron-builder --win', { cwd: HERE, stdio: 'inherit' });
