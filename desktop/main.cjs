// Haunty Christmas, version bureau : une fenêtre Electron qui joue le jeu web copié dans ./game.
// Le jeu charge ses modules et ses plans par fetch : ouvert en file://, Chromium les bloquerait. On sert donc le
// dossier par un protocole privé app://game/ (équivalent à un petit serveur, sans réseau).
const { app, BrowserWindow, Menu, protocol } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const ROOT = path.join(__dirname, 'game');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg',
};

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);
// la carte graphique : on accepte aussi celles que Chromium met sur liste noire (le jeu a besoin de WebGL2)
app.commandLine.appendSwitch('ignore-gpu-blocklist');

if (!app.requestSingleInstanceLock()) app.quit();

/** @type {BrowserWindow | null} */
let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 720, useContentSize: true, minWidth: 640, minHeight: 360,
    backgroundColor: '#000000', title: 'Haunty Christmas', show: false,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, devTools: !app.isPackaged },
  });
  win.once('ready-to-show', () => win && win.show());
  // F11 ou Alt+Entrée : plein écran
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && (input.key === 'F11' || (input.alt && input.key === 'Enter'))) {
      e.preventDefault();
      if (win) win.setFullScreen(!win.isFullScreen());
    }
  });
  // aucun lien ne doit ouvrir d'autre fenêtre ni quitter le jeu
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://game/')) e.preventDefault(); });
  win.loadURL('app://game/index.html');
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(() => {
  protocol.handle('app', async (req) => {
    const url = new URL(req.url);
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    const file = path.normalize(path.join(ROOT, rel));
    if (url.host !== 'game' || !file.startsWith(ROOT + path.sep)) return new Response('Interdit', { status: 403 });
    try {
      const data = await fs.promises.readFile(file);
      return new Response(data, { headers: { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' } });
    } catch {
      return new Response('Introuvable', { status: 404 });
    }
  });
  Menu.setApplicationMenu(null);
  createWindow();
});

app.on('window-all-closed', () => app.quit());
