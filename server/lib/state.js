import path from 'path';
import fs from 'fs';
import os from 'os';
import crypto from 'crypto';

// Config directory
export const CONFIG_DIR =
  process.platform === 'win32'
    ? path.join(process.env.APPDATA || os.homedir(), 'shelf')
    : path.join(os.homedir(), '.shelf');

const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');
const STATE_DIR = path.join(CONFIG_DIR, 'states');

fs.mkdirSync(CONFIG_DIR, { recursive: true });
fs.mkdirSync(STATE_DIR, { recursive: true });

// --- Config ---

let configCache = null;

// Where new sorted shoots get written. Each shoot becomes a folder under
// this root with `unsorted/keeps/favorites/rejects` subfolders. Settable
// via `Set Library Root…` in the File menu (writes via /api/config).
const DEFAULT_LIBRARY_ROOT = path.join(os.homedir(), 'Pictures', 'Shelf');

export function getConfig() {
  if (configCache) return configCache;

  if (fs.existsSync(CONFIG_FILE)) {
    try {
      const loaded = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
      // Migrate legacy `sortDir` → `libraryRoot`. Pre-v1.3 wrote a flat
      // layout under `~/Pictures/sorted/`; the value of the path is still
      // valid (Shelf can read it via the `/folder/:folder/*` routes), so
      // just adopt it as the new library root for now. The user can change
      // it later via the menu.
      if (loaded.sortDir && !loaded.libraryRoot) {
        loaded.libraryRoot = loaded.sortDir;
        delete loaded.sortDir;
        configCache = loaded;
        atomicWrite(CONFIG_FILE, JSON.stringify(configCache, null, 2));
        return configCache;
      }
      configCache = loaded;
      return configCache;
    } catch {
      /* corrupted config, use defaults */
    }
  }

  configCache = {
    libraryRoot: DEFAULT_LIBRARY_ROOT,
    thumbSize: 280,
    theme: 'dark',
  };
  return configCache;
}

export function setConfig(config) {
  configCache = config;
  atomicWrite(CONFIG_FILE, JSON.stringify(config, null, 2));
}

// --- Per-source sorting state ---

// Filesystem-safe key for a source path. Shared with lib/order.js.
// A hash of the WHOLE path: the pre-1.6 key was base64(path).slice(0, 40),
// i.e. only the first 30 bytes, so every folder under the same long
// prefix (all of ~/media/photography/2…) shared one state file.
export function keyFor(source) {
  return crypto
    .createHash('sha1')
    .update(source || 'default')
    .digest('hex');
}

function legacyKeyFor(source) {
  return Buffer.from(source || 'default')
    .toString('base64url')
    .slice(0, 40);
}

function stateFileFor(source) {
  return path.join(STATE_DIR, `${keyFor(source)}.json`);
}

// The latest marks for each folder, kept in memory. Disk writes are
// debounced, so reading the file back would miss a mark made a moment ago:
// quick K/F/X presses reach the server as several requests within
// milliseconds, and each read-modify-write would drop the one before it.
// Reads come from here first; the file is only read the first time.
const stateCache = new Map();

export function getState(source) {
  if (stateCache.has(source)) return { ...stateCache.get(source) };
  let file = stateFileFor(source);
  // Marks made before 1.6 live under the old truncated key. Read them
  // until this folder's first write moves it to its own file. Entries for
  // other folders' filenames ride along but are never looked up here.
  if (!fs.existsSync(file)) file = path.join(STATE_DIR, `${legacyKeyFor(source)}.json`);
  if (fs.existsSync(file)) {
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      return {};
    }
  }
  return {};
}

// Debounced write
const writePending = new Map();

export function setState(source, state) {
  const file = stateFileFor(source);
  const snapshot = { ...state };
  stateCache.set(source, snapshot);

  // Clear any pending write for this source
  if (writePending.has(source)) {
    clearTimeout(writePending.get(source));
  }

  // Write with a short debounce to batch rapid marks
  writePending.set(
    source,
    setTimeout(() => {
      atomicWrite(file, JSON.stringify(snapshot, null, 2));
      writePending.delete(source);
    }, 100),
  );

  // Also write immediately for first call (ensures no data loss on crash)
  if (!writePending.has(source + '_initial')) {
    atomicWrite(file, JSON.stringify(snapshot, null, 2));
    writePending.set(source + '_initial', true);
    setTimeout(() => writePending.delete(source + '_initial'), 200);
  }
}

// --- Undo stack ---

const undoStack = [];
const MAX_UNDO = 50;

export function pushUndo(entry) {
  undoStack.push(entry);
  if (undoStack.length > MAX_UNDO) {
    undoStack.shift();
  }
}

export function popUndo() {
  return undoStack.pop() || null;
}

// --- Atomic file writes ---

export function atomicWrite(filePath, data) {
  const tmpFile = filePath + '.tmp';
  fs.writeFileSync(tmpFile, data);
  fs.renameSync(tmpFile, filePath);
}
