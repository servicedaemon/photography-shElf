// IPC handlers wired from the preload bridge.

import { app, ipcMain, dialog, Notification, shell } from 'electron';
import fs from 'fs';

const IMAGE_EXT = /\.(cr3|cr2|arw|nef|raf|dng|jpg|jpeg|tif|tiff)$/i;

// Since Electron 43 the open dialog starts in Downloads unless told
// otherwise, and the OS no longer remembers the last folder. Remember it here.
let lastPickedDir = null;

export function registerIpc(getMainWindow) {
  ipcMain.handle('shelf:pick-folder', async () => {
    const win = getMainWindow();
    const result = await dialog.showOpenDialog(win, {
      properties: ['openDirectory'],
      title: 'Select a photo folder',
      defaultPath: lastPickedDir ?? app.getPath('pictures'),
    });
    if (result.canceled || result.filePaths.length === 0) {
      return { path: null, cancelled: true };
    }
    lastPickedDir = result.filePaths[0];
    return { path: result.filePaths[0] };
  });

  ipcMain.handle('shelf:notification', async (_evt, { title, body }) => {
    const win = getMainWindow();
    // Only notify when the app is unfocused
    if (win && win.isFocused()) return { shown: false };
    if (Notification.isSupported()) {
      // Since Electron 43, macOS notifications go through UNNotification,
      // which refuses apps without a real signature; log it instead of failing silently.
      const n = new Notification({ title, body });
      n.on('failed', (_e, error) => console.warn('[notification] failed:', error));
      n.show();
      return { shown: true };
    }
    return { shown: false };
  });

  ipcMain.handle('shelf:progress', async (_evt, fraction) => {
    const win = getMainWindow();
    if (win) win.setProgressBar(fraction);
    return { ok: true };
  });

  // Move image files to the system trash. Safer than hard-deleting — the user
  // can recover from Trash/Recycle Bin if they regret it.
  //
  // Validation: each path must exist, be a regular file, and end in a known
  // image extension. This prevents a confused caller from trashing a whole
  // directory or an unrelated file.
  ipcMain.handle('shelf:trash-files', async (_evt, paths) => {
    if (!Array.isArray(paths)) return { ok: false, error: 'paths must be an array' };
    let trashed = 0;
    const errors = [];
    for (const p of paths) {
      try {
        if (typeof p !== 'string' || !IMAGE_EXT.test(p)) {
          errors.push({ path: p, error: 'not an image file' });
          continue;
        }
        let stat;
        try {
          stat = fs.statSync(p);
        } catch {
          errors.push({ path: p, error: 'not found' });
          continue;
        }
        if (!stat.isFile()) {
          errors.push({ path: p, error: 'not a regular file' });
          continue;
        }
        await shell.trashItem(p);
        trashed++;
      } catch (e) {
        errors.push({ path: p, error: e.message });
      }
    }
    return { ok: true, trashed, errors };
  });
}
