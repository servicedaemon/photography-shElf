// Electron main process — spawns server, creates window, wires menu + IPC.

import { app, BrowserWindow, dialog, shell } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import getPort from 'get-port';
import { startServer, stopServer } from './server-process.js';
import { loadBounds, saveBounds } from './window-state.js';
import { registerIpc } from './ipc.js';
import { buildMenu } from './menu.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDev = !app.isPackaged;

let mainWindow = null;
let serverPort = null;

// Runs once per app launch. On macOS the app outlives its window, so the
// server and IPC handlers must not be tied to window creation: reopening
// from the Dock used to spawn a second server (orphaned on quit) and throw
// on the duplicate ipcMain.handle registration.
async function startBackend() {
  if (isDev) {
    // In dev, npm run electron:dev starts Express on env PORT (3457 unless set,
    // matching server/index.js and vite.config.js).
    serverPort = parseInt(process.env.SHELF_SERVER_PORT || process.env.PORT || '3457');
  } else {
    // In packaged mode, pick a free port and spawn the server.
    // The dist/ directory is asar-unpacked so Express's static middleware
    // can read index.html + assets from the real filesystem.
    serverPort = await getPort();
    const asarDistPath = path.join(app.getAppPath(), 'dist');
    const distPath = asarDistPath.replace(/app\.asar(?!\.unpacked)/, 'app.asar.unpacked');
    await startServer({ port: serverPort, distPath });
  }
  registerIpc(() => mainWindow);
}

async function createWindow() {
  const bounds = await loadBounds(serverPort);

  mainWindow = new BrowserWindow({
    ...bounds,
    title: 'Shelf',
    backgroundColor: '#0a0a0c', // --bg in client/styles/base.css, so launch doesn't flash a lighter color
    icon: path.join(__dirname, 'icon', 'source.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // In dev, load Vite's URL (5173). In packaged, load the server directly.
  const url = isDev ? 'http://localhost:5173' : `http://localhost:${serverPort}`;
  mainWindow.loadURL(url);

  // External links open in default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // Save bounds on close
  mainWindow.on('close', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      const b = mainWindow.getBounds();
      saveBounds(serverPort, b).catch(() => {});
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  await buildMenu({ mainWindow, isDev, serverPort });
}

// One window at a time: 'activate' can fire while the first window is still
// being created (createWindow awaits before the BrowserWindow exists).
let windowPending = null;
function ensureWindow() {
  if (mainWindow) return Promise.resolve();
  windowPending ??= createWindow().finally(() => {
    windowPending = null;
  });
  return windowPending;
}

// If the server can't start, say so and quit instead of idling windowless.
let backendFailed = false;
const backendReady = app
  .whenReady()
  .then(startBackend)
  .catch((err) => {
    backendFailed = true;
    dialog.showErrorBox(
      'Shelf could not start',
      `The photo server failed to start: ${err.message}`,
    );
    app.quit();
  });
backendReady.then(() => {
  if (!backendFailed) ensureWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    stopServer();
    app.quit();
  }
});

app.on('activate', () => {
  backendReady.then(() => {
    if (!backendFailed && BrowserWindow.getAllWindows().length === 0) ensureWindow();
  });
});

app.on('before-quit', () => {
  stopServer();
});
