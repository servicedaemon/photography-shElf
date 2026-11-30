// Native menu with platform-specific branches.

import { Menu, app, dialog } from 'electron';
import { pickPhotoFolder } from './ipc.js';

const isMac = process.platform === 'darwin';

async function openFolder(getWindow, run) {
  const picked = await pickPhotoFolder(await getWindow(), 'Open Folder');
  if (!picked) return;
  await run(
    `window.dispatchEvent(new CustomEvent('shelf:load-folder', { detail: { path: ${JSON.stringify(picked)} } }))`,
  );
}

// Pick a new library root and persist it via /api/config. The renderer
// gets a `shelf:library-root-changed` event so it can show a toast.
async function setLibraryRoot(getWindow, run, serverPort) {
  const result = await dialog.showOpenDialog(await getWindow(), {
    properties: ['openDirectory', 'createDirectory'],
    title: 'Choose where Shelf saves new shoots',
    defaultPath: app.getPath('pictures'),
    message:
      'Each new shoot becomes a folder under this root with unsorted/keeps/favorites/rejects subfolders.',
  });
  if (result.canceled || result.filePaths.length === 0) return;

  const chosenPath = result.filePaths[0];
  try {
    const res = await fetch(`http://localhost:${serverPort}/api/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ libraryRoot: chosenPath }),
    });
    if (!res.ok) throw new Error(`server responded ${res.status}`);
  } catch (e) {
    dialog.showErrorBox(
      'Failed to save library root',
      `Couldn't write to the Shelf config: ${e.message}\nThe folder you picked is unchanged on disk.`,
    );
    return;
  }

  await run(
    `window.dispatchEvent(new CustomEvent('shelf:library-root-changed', { detail: { path: ${JSON.stringify(chosenPath)} } }))`,
  );
}

async function fetchRecentShoots(serverPort) {
  try {
    const res = await fetch(`http://localhost:${serverPort}/api/config`);
    const cfg = await res.json();
    return Array.isArray(cfg.recentShoots) ? cfg.recentShoots : [];
  } catch {
    return [];
  }
}

function recentSubmenu(recent, run) {
  if (recent.length === 0) {
    return [{ label: 'No Recent Shoots', enabled: false }];
  }
  return recent.map((p) => ({
    label: p.split(/[/\\]/).slice(-2).join('/'),
    click: () => {
      run(
        `window.dispatchEvent(new CustomEvent('shelf:load-folder', { detail: { path: ${JSON.stringify(p)} } }))`,
      );
    },
  }));
}

// The menu outlives the window on macOS (the app stays open with no window),
// so items resolve the window when clicked instead of capturing it here:
// getWindow() reopens one if needed and waits for the page to load.
export async function buildMenu({ getWindow, isDev, serverPort }) {
  const recent = await fetchRecentShoots(serverPort);
  const run = async (js) => (await getWindow()).webContents.executeJavaScript(js);

  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' },
              { type: 'separator' },
              { role: 'services' },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit' },
            ],
          },
        ]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'New Shoot',
          accelerator: isMac ? 'Cmd+O' : 'Ctrl+O',
          click: () => openFolder(getWindow, run),
        },
        { label: 'Open Recent', submenu: recentSubmenu(recent, run) },
        { type: 'separator' },
        {
          label: 'Set Library Root…',
          click: () => setLibraryRoot(getWindow, run, serverPort),
        },
        {
          label: 'Set Naming Scheme…',
          click: () => {
            // Renderer owns the modal — dispatch and let main.js show it.
            // The renderer reads + writes /api/config directly; no need for
            // an Electron-native dialog here.
            run(`window.dispatchEvent(new CustomEvent('shelf:open-naming-scheme'))`);
          },
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        {
          label: 'Undo',
          accelerator: isMac ? 'Cmd+Z' : 'Ctrl+Z',
          click: () => {
            run(
              `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true, ctrlKey: true, bubbles: true }))`,
            );
          },
        },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        ...(isDev ? [{ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }] : []),
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        ...(isMac ? [{ role: 'zoom' }, { type: 'separator' }, { role: 'front' }] : []),
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Keyboard Shortcuts',
          accelerator: 'Shift+/',
          click: () => {
            run(
              `document.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }))`,
            );
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
