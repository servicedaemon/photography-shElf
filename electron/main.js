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
  mainWindow.loadURL(url).catch((err) => console.error('[window] load failed:', err.message));

  // The window only ever shows Shelf. Links to anywhere else (window.open or
  // a plain navigation) open in the default browser, and only http(s) ones:
  // the preload bridge (trashFiles etc.) must never reach another page.
  const appOrigin = new URL(url).origin;
  const openOutside = (target) => {
    if (/^https?:\/\//i.test(target)) shell.openExternal(target);
  };
  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    openOutside(target);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, target) => {
    if (new URL(target).origin !== appOrigin) {
      event.preventDefault();
      openOutside(target);
    }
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

  await buildMenu({ getWindow, isDev, serverPort });
}

// One window at a time: 'activate' can fire while the first window is still
// being created (createWindow awaits before the BrowserWindow exists).
let windowPending = null;
function ensureWindow() {
  if (mainWindow || quitting) return Promise.resolve();
  windowPending ??= createWindow().finally(() => {
    windowPending = null;
  });
  return windowPending;
}

// Menu items can fire with no window open (macOS keeps the app running after
// the last window closes): reopen one and wait for the page before using it.
async function getWindow() {
  await ensureWindow();
  if (!mainWindow) throw new Error('Shelf is quitting');
  const contents = mainWindow.webContents;
  if (contents.isLoading()) await new Promise((r) => contents.once('did-finish-load', r));
  // The renderer attaches its menu-event listeners after an awaited fetch,
  // so wait for its ready flag too (client/src/main.js sets it).
  await contents.executeJavaScript(
    `window.__shelfReady || new Promise((r) => { window.addEventListener('shelf:ready', () => r(true), { once: true }); setTimeout(() => r(false), 5000); })`,
  );
  return mainWindow;
}

function openWindow() {
  return ensureWindow().catch((err) => {
    if (quitting) return;
    dialog.showErrorBox('Shelf could not open its window', err.message);
    app.quit();
  });
}

// One Shelf at a time. A second launch (double-clicking again on Windows or
// Linux, open -n on macOS) would start a second server writing the same
// config and marks files; instead it hands over to the running one.
const gotLock = app.requestSingleInstanceLock();
let quitting = false;

app.on('before-quit', () => {
  quitting = true;
  stopServer();
});

if (!gotLock) app.quit();

// If the server can't start, say so and quit instead of idling windowless.
// Quitting during startup also rejects here (the server is stopped before it
// reports ready), which is not an error worth a dialog.
const backendReady = gotLock
  ? app
      .whenReady()
      .then(startBackend)
      .then(
        () => !quitting,
        (err) => {
          if (!quitting) {
            dialog.showErrorBox(
              'Shelf could not start',
              `The photo server failed to start: ${err.message}`,
            );
          }
          app.quit();
          return false;
        },
      )
  : Promise.resolve(false);

backendReady.then((ok) => ok && openWindow());

app.on('second-instance', () => {
  backendReady.then(async (ok) => {
    if (!ok || quitting) return;
    await openWindow();
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  backendReady.then((ok) => {
    if (ok && !quitting && BrowserWindow.getAllWindows().length === 0) openWindow();
  });
});
